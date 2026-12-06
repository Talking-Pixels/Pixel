// One person's sign-in on this computer, and every call to the Platform's /api/helper-desk routes.
// No Electron here: the program passes in how to protect a secret, where to keep it and how to open the browser,
// so the whole file is tested against a stand-in Platform (test/session.test.ts).
//
// Signing in is through the system browser only. The Platform never gives this program's permission by sign-in
// code, so there is no code option here.
import { HELPER_DESK_CLIENT, PlatformOAuth, SignInError, TokenKeeper, type TokenStore } from "./signin.ts";
import type { ApiResult } from "../shared/api.ts";
import { needsPin, type AccountState, type SignInProblem } from "../shared/types.ts";

export type SessionParts = {
  origin: string;
  appName: string;
  store: TokenStore;
  protect(plain: string): string;
  unprotect(stored: string): string;
  openBrowser(address: string): Promise<void> | void;
  changed(state: AccountState): void;
  browserTimeoutMs?: number;
};

const PROBLEMS: Record<string, SignInProblem> = {
  ACCOUNT_DENIED: "denied", ACCOUNT_SIGN_IN_TIMEOUT: "timeout", ACCOUNT_UNAVAILABLE: "unavailable", ACCOUNT_SIGN_IN_FAILED: "failed", ACCOUNT_BAD_PLATFORM: "failed",
};

/** How long a PIN, once accepted, is kept in memory for the next change. Never written to disk. */
export const PIN_KEPT_MS = 5 * 60_000;

export class Session {
  readonly oauth: PlatformOAuth;
  private readonly keeper: TokenKeeper;
  private readonly parts: SessionParts;
  private now: AccountState;
  private attempt = 0;
  private stopListening: (() => void) | null = null;
  /** The PIN, kept for a few minutes after the Platform accepted it, so a run of changes asks once. */
  private pin: { value: string; until: number } | null = null;

  constructor(parts: SessionParts) {
    this.parts = parts;
    this.oauth = new PlatformOAuth({ origin: parts.origin, client: { ...HELPER_DESK_CLIENT, appName: parts.appName }, browserTimeoutMs: parts.browserTimeoutMs });
    this.keeper = new TokenKeeper({ oauth: this.oauth, store: parts.store, protect: parts.protect, unprotect: parts.unprotect, onSignedOutHere: () => this.forget() });
    this.now = parts.store.read().refresh ? { phase: "signed-in" } : { phase: "signed-out" };
  }

  state(): AccountState { return this.now; }
  private set(state: AccountState): void { this.now = state; this.parts.changed(state); }

  private forget(problem?: SignInProblem): void {
    this.attempt++;
    this.pin = null;
    this.keeper.dropAccess();
    this.parts.store.write({ refresh: undefined, refreshInFlight: false });
    this.set(problem ? { phase: "signed-out", problem } : { phase: "signed-out" });
  }

  async signIn(): Promise<void> {
    if (this.now.phase !== "signed-out") return;
    const mine = ++this.attempt;
    const stale = () => mine !== this.attempt;
    this.set({ phase: "signing-in" });
    try {
      const answer = await this.oauth.browserSignIn({
        openBrowser: this.parts.openBrowser, stale, onListening: () => {},
        onStop: (stop) => { this.stopListening = stop; },
      });
      if (stale()) return;
      this.keeper.take(answer);
      this.set({ phase: "signed-in" });
    } catch (e) {
      if (stale()) return;
      const err = e as SignInError;
      const offline = err.code === "ACCOUNT_UNAVAILABLE" && (err.notSent || err.details?.includes("couldn't connect"));
      // Asking for this program's permission from an account that isn't staff is refused as a bad scope.
      const notStaff = err.details?.includes("invalid_scope");
      this.set({ phase: "signed-out", problem: offline ? "offline" : notStaff ? "not-staff" : PROBLEMS[err.code] ?? "failed" });
    } finally {
      if (!stale()) this.stopListening = null;
    }
  }

  cancelSignIn(): void {
    if (this.now.phase !== "signing-in") return;
    this.attempt++;
    this.stopListening?.(); this.stopListening = null;
    this.set({ phase: "signed-out" });
  }

  async signOut(problem?: SignInProblem): Promise<void> {
    this.attempt++;
    this.stopListening?.(); this.stopListening = null;
    await this.keeper.settle();
    const saved = this.parts.store.read().refresh;
    this.forget(problem);
    if (saved) {
      try { await this.oauth.revoke(this.parts.unprotect(saved)); } catch { /* offline: forgotten here, ends on its own */ }
    }
  }

  /** Forget the kept PIN now (the Lock button). */
  lock(): void { this.pin = null; }
  pinKept(): boolean { return !!this.pin && this.pin.until > Date.now(); }

  /**
   * One call to /api/helper-desk/{path}. A change passes `pin` (typed just now) or uses the kept one; a change
   * with neither comes back as pin_required without being sent, so the screen asks for it.
   */
  async call<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: Record<string, unknown>, typedPin?: string): Promise<ApiResult<T>> {
    if (this.now.phase !== "signed-in") return { ok: false, problem: { status: 401, error: "signed_out" } };
    const mine = this.attempt;
    // The test bench, asking Master and drafting a suggestion change nothing, so they need no PIN (types.ts NO_PIN).
    const change = needsPin(method, path);
    const pin = typedPin ?? (this.pinKept() ? this.pin!.value : undefined);
    if (change && !pin) return { ok: false, problem: { status: 403, error: "pin_required", message: "Type your PIN to make this change." } };
    let token: string;
    try { token = await this.keeper.accessToken(); } catch (e) {
      const err = e as SignInError;
      return { ok: false, problem: { status: err.code === "ACCOUNT_SIGNED_OUT" ? 401 : 503, error: err.code === "ACCOUNT_SIGNED_OUT" ? "signed_out" : "offline" } };
    }
    const address = `${this.oauth.resource}/${path.replace(/^\//, "")}`;
    let r: Response;
    try {
      r = await this.oauth.request(address, {
        method,
        headers: { authorization: `Bearer ${token}`, accept: "application/json", ...(method !== "GET" ? { "content-type": "application/json" } : {}) },
        body: method === "GET" ? undefined : JSON.stringify(change ? { ...(body ?? {}), pin } : body ?? {}),
      });
    } catch {
      return { ok: false, problem: { status: 503, error: "offline", message: "Can't reach Talking Pixels just now." } };
    }
    if (mine !== this.attempt) return { ok: false, problem: { status: 401, error: "signed_out" } };
    const answer = await r.json().catch(() => ({})) as Record<string, unknown>;
    if (r.status === 401) {
      // The Platform turned this sign-in down (disconnected, or no longer allowed): sign in again.
      this.keeper.dropAccess();
      await this.signOut("signed-out-elsewhere");
      return { ok: false, problem: { status: 401, error: "signed_out" } };
    }
    if (!r.ok) {
      const error = typeof answer.error === "string" ? answer.error : `http_${r.status}`;
      if (error.startsWith("pin_")) this.pin = null;
      return { ok: false, problem: { status: r.status, error, message: typeof answer.message === "string" ? answer.message : undefined } };
    }
    if (change && pin) this.pin = { value: pin, until: Date.now() + PIN_KEPT_MS };
    return { ok: true, data: answer as T };
  }
}
