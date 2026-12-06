// Signing Pixel Helper's program in to the Platform (Platform: docs/connecting-apps.md, docs/desktop-connect.md).
// This is the sign-in RealmHost and RealmGuard already use (RealmGuard: packages/core/src/signin.ts), copied so
// every Talking Pixels app signs in the same way; only the client below is this program's own:
//
// - through the system browser (authorization code + PKCE, a one-off 127.0.0.1 listener) or with a code (device flow);
// - the access token stays in memory; the rotating refresh token is kept only in the form the app protects it with
//   (the system's own credential protection), and the new one is saved before the new access token is used;
// - refreshes are serialised; a refused refresh means "signed out elsewhere", never a retry loop, and a refresh that
//   may have reached the Platform is never sent again (the provider's reuse detection would end every sign-in).
//
// No Electron and no screens: the app passes in protect/unprotect, how to open the browser, and where tokens live.
import crypto from "node:crypto";
import http from "node:http";

export const DEFAULT_PLATFORM = "https://talkingpixels.games";

/** Error codes are the same ones RealmHost and RealmGuard use. */
export type SignInCode = "ACCOUNT_SIGN_IN_FAILED" | "ACCOUNT_DENIED" | "ACCOUNT_SIGN_IN_TIMEOUT" | "ACCOUNT_UNAVAILABLE" | "ACCOUNT_SIGNED_OUT" | "ACCOUNT_BAD_PLATFORM";
export class SignInError extends Error {
  readonly code: SignInCode;
  readonly details?: string;
  /** The request never left this computer (no connection at all), so nothing was used up on the Platform. */
  readonly notSent: boolean;
  constructor(code: SignInCode, details?: string, notSent = false) {
    super(code + (details ? ": " + details : ""));
    this.name = "SignInError"; this.code = code; this.details = details; this.notSent = notSent;
  }
}

/** One app's Platform client. Each app has its own client, scopes and API resource (Platform: lib/oauth.ts). */
export interface AppClient { clientId: string; scopes: string; resourcePath: string; appName: string }
/** This program's own client. helper_desk is its own sign-in permission: the Platform grants it only to the owner
 *  and staff, checks it again at every refresh, never gives it by sign-in code, and every route checks the role and
 *  the allow list again on each call. The id is neutral so the program can be renamed without breaking sign-in. */
export const HELPER_DESK_CLIENT: AppClient = { clientId: "talking-pixels-helper-desk", scopes: "openid profile offline_access helper_desk", resourcePath: "/api/helper-desk", appName: "" };

/** The Platform address, checked: https anywhere, plain http only on this computer. */
export function platformOrigin(raw: string | undefined): string {
  let u: URL;
  try { u = new URL(raw || DEFAULT_PLATFORM); } catch { throw new SignInError("ACCOUNT_BAD_PLATFORM", `not an address: ${raw}`); }
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && loopback)) throw new SignInError("ACCOUNT_BAD_PLATFORM", `${u.protocol} isn't allowed for ${u.hostname}`);
  if (u.username || u.password || (u.pathname !== "/" && u.pathname !== "")) throw new SignInError("ACCOUNT_BAD_PLATFORM", "the address must be an origin");
  return u.origin;
}

interface Endpoints {
  authorize: string; token: string; revoke: string; device: string;
  /** The authorization server's issuer, which the callback's `iss` must equal (RFC 9207). */
  issuer: string;
  /** The Platform said it always sends `iss` on the callback, so an answer without one is refused. */
  issRequired: boolean;
}
export type TokenAnswer = Record<string, unknown>;
const b64url = (b: Buffer) => b.toString("base64url");

/** The OAuth conversation with one Platform, for one app. Holds no tokens itself. */
export class PlatformOAuth {
  readonly origin: string;
  readonly client: AppClient;
  private readonly doFetch: typeof fetch;
  private readonly requestTimeoutMs: number;
  private readonly browserTimeoutMs: number;
  private endpoints: Endpoints | null = null;

  constructor(cfg: { origin: string; client: AppClient; fetch?: typeof fetch; requestTimeoutMs?: number; browserTimeoutMs?: number }) {
    this.origin = cfg.origin; this.client = cfg.client;
    this.doFetch = cfg.fetch ?? fetch;
    this.requestTimeoutMs = cfg.requestTimeoutMs ?? 15_000;
    this.browserTimeoutMs = cfg.browserTimeoutMs ?? 10 * 60_000;
  }

  /** The app's API resource on this Platform, such as https://talkingpixels.games/api/desktop. */
  get resource(): string { return `${this.origin}${this.client.resourcePath}`; }

  async request(url: string, init: RequestInit = {}): Promise<Response> {
    const abort = AbortSignal.timeout(this.requestTimeoutMs);
    try {
      return await this.doFetch(url, { ...init, signal: abort, redirect: "error" });
    } catch (e) {
      const cause = (e as { cause?: { code?: string } })?.cause?.code ?? "";
      const notSent = ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ENETUNREACH", "EHOSTUNREACH", "ERR_INVALID_URL"].includes(cause);
      throw new SignInError("ACCOUNT_UNAVAILABLE", `${new URL(url).pathname}: ${(e as Error)?.name === "TimeoutError" ? "no answer in time" : "couldn't connect"}`, notSent);
    }
  }

  form(url: string, body: Record<string, string>): Promise<Response> {
    return this.request(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: new URLSearchParams(body).toString() });
  }

  /** Discovery is authoritative; every endpoint must stay on the Platform's own origin. */
  async discover(): Promise<Endpoints> {
    if (this.endpoints) return this.endpoints;
    const fallback: Endpoints = {
      authorize: `${this.origin}/api/auth/oauth2/authorize`, token: `${this.origin}/api/auth/oauth2/token`,
      revoke: `${this.origin}/api/auth/oauth2/revoke`, device: `${this.origin}/api/auth/device/code`,
      issuer: `${this.origin}/api/auth`, issRequired: false,
    };
    const same = (u: unknown, d: string) => { try { return typeof u === "string" && new URL(u).origin === this.origin ? u : d; } catch { return d; } };
    try {
      const r = await this.request(`${this.origin}/.well-known/oauth-authorization-server/api/auth`, { headers: { accept: "application/json" } });
      if (r.ok) {
        const m = await r.json() as Record<string, unknown>;
        this.endpoints = {
          authorize: same(m.authorization_endpoint, fallback.authorize), token: same(m.token_endpoint, fallback.token),
          revoke: same(m.revocation_endpoint, fallback.revoke), device: same(m.device_authorization_endpoint, fallback.device),
          issuer: same(m.issuer, fallback.issuer), issRequired: m.authorization_response_iss_parameter_supported === true,
        };
        return this.endpoints;
      }
    } catch { /* use the documented addresses */ }
    return fallback;
  }

  /**
   * Browser sign-in. `onListening` runs once the one-off listener is up, just before the browser opens (an app shows
   * "waiting for your browser" there). `onStop` receives a function that closes the listener early (cancel). `create`
   * opens the Platform's sign-up first (prompt=create); it ends in the same PKCE answer.
   *
   * The callback's `iss`, when present, must be the Platform's issuer, and must be present when the Platform says it
   * sends one (RFC 9207), so an answer from another authorization server is never taken. No `nonce` is sent: there's
   * no ID token check for it to protect (PKCE and `state` bind the answer to this attempt).
   */
  async browserSignIn(o: { openBrowser(url: string): Promise<void> | void; onListening(): void; onStop(stop: () => void): void; stale(): boolean; create?: boolean }): Promise<TokenAnswer> {
    const ep = await this.discover();
    const verifier = b64url(crypto.randomBytes(32)), state = b64url(crypto.randomBytes(16));
    const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
    const app = this.client.appName;
    let server: http.Server | undefined;
    let timer: NodeJS.Timeout | undefined;
    // Stop listening at once, but let a reply already being sent reach the browser (every reply closes its
    // connection), so the "signed in" page isn't cut off; anything still open a moment later is closed.
    const stop = () => {
      clearTimeout(timer);
      if (!server) return;
      const s = server;
      s.close(); s.closeIdleConnections();
      setTimeout(() => s.closeAllConnections(), 1000).unref();
    };
    o.onStop(stop);
    try {
      const code = await new Promise<{ code: string; redirect: string }>((resolve, reject) => {
        let redirect = "";
        server = http.createServer((req, res) => {
          const u = new URL(req.url ?? "/", "http://127.0.0.1");
          const reply = (ok: boolean) => {
            res.writeHead(ok ? 200 : 400, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", connection: "close" });
            res.end(`<!doctype html><meta charset="utf-8"><title>${app}</title><body style="font-family:sans-serif;background:#0d1320;color:#eef1f6;padding:2em"><h1>${ok ? `You're signed in to ${app}` : "That didn't work"}</h1><p>${ok ? `You can close this tab and go back to ${app}.` : `Go back to ${app} and press Sign in again.`}</p>`);
          };
          // Only GET /callback with our own state. Anything else is ignored, not an answer.
          if (req.method !== "GET" || u.pathname !== "/callback" || u.searchParams.get("state") !== state) { reply(false); return; }
          const err = u.searchParams.get("error"), c = u.searchParams.get("code"), iss = u.searchParams.get("iss");
          // RFC 9207: our own state but another issuer is a mix-up, not an answer from this Platform. Stop.
          if (iss === null ? ep.issRequired : iss !== ep.issuer) {
            reply(false);
            reject(new SignInError("ACCOUNT_SIGN_IN_FAILED", iss === null ? "authorize: the answer didn't name its issuer" : "authorize: the answer came from another issuer"));
            return;
          }
          reply(!err && !!c);
          if (err) reject(new SignInError(err === "access_denied" ? "ACCOUNT_DENIED" : "ACCOUNT_SIGN_IN_FAILED", `authorize: ${err}`));
          else if (c) resolve({ code: c, redirect });
        });
        server.on("error", (e) => reject(new SignInError("ACCOUNT_SIGN_IN_FAILED", `listener: ${e.message}`)));
        server.listen(0, "127.0.0.1", () => {
          const port = (server!.address() as { port: number }).port;
          redirect = `http://127.0.0.1:${port}/callback`;
          const q = new URLSearchParams({
            client_id: this.client.clientId, response_type: "code", redirect_uri: redirect, scope: this.client.scopes, resource: this.resource,
            state, code_challenge: challenge, code_challenge_method: "S256",
          });
          // OpenID "Initiating User Registration": the Platform shows sign-up first. The password is typed on the
          // Platform only; the app still just gets the code back.
          if (o.create) q.set("prompt", "create");
          if (o.stale()) return reject(new SignInError("ACCOUNT_SIGN_IN_FAILED", "cancelled"));
          o.onListening();
          Promise.resolve(o.openBrowser(`${ep.authorize}?${q}`)).catch((e) => reject(new SignInError("ACCOUNT_SIGN_IN_FAILED", `browser: ${String(e)}`)));
        });
        timer = setTimeout(() => reject(new SignInError("ACCOUNT_SIGN_IN_TIMEOUT")), this.browserTimeoutMs);
      });
      const r = await this.form(ep.token, { grant_type: "authorization_code", client_id: this.client.clientId, code: code.code, redirect_uri: code.redirect, code_verifier: verifier });
      const body = await r.json().catch(() => ({})) as TokenAnswer;
      if (!r.ok) throw new SignInError(r.status >= 500 ? "ACCOUNT_UNAVAILABLE" : "ACCOUNT_SIGN_IN_FAILED", `code exchange: ${String(body.error ?? r.status)}`);
      return body;
    } finally {
      stop();
    }
  }

  /** Sign-in with a code (device flow). The secret device_code stays here; only the short code reaches `onCode`. */
  async codeSignIn(o: { onCode(c: { userCode: string; verificationUri: string; verificationUriComplete?: string; expiresAt: string }): void; cancelled(): boolean; stale(): boolean }): Promise<TokenAnswer> {
    const ep = await this.discover();
    const r = await this.form(ep.device, { client_id: this.client.clientId, scope: this.client.scopes, resource: this.resource });
    const d = await r.json().catch(() => ({})) as Record<string, unknown>;
    if (!r.ok || typeof d.device_code !== "string" || typeof d.user_code !== "string") throw new SignInError(r.status >= 500 ? "ACCOUNT_UNAVAILABLE" : "ACCOUNT_SIGN_IN_FAILED", `device code: ${String(d.error ?? r.status)}`);
    const own = (u: unknown) => { try { return typeof u === "string" && new URL(u).origin === this.origin ? u : undefined; } catch { return undefined; } };
    const verificationUri = own(d.verification_uri) ?? `${this.origin}/connect/device`;
    const complete = own(d.verification_uri_complete);
    if (o.stale()) throw new SignInError("ACCOUNT_SIGN_IN_FAILED", "cancelled");
    const expires = Date.now() + Math.min(900, Number(d.expires_in) || 600) * 1000;
    let interval = Math.max(1, Number(d.interval) || 5) * 1000;
    o.onCode({ userCode: d.user_code, verificationUri, verificationUriComplete: complete, expiresAt: new Date(expires).toISOString() });
    for (;;) {
      await new Promise((res) => setTimeout(res, interval));
      if (o.cancelled()) throw new SignInError("ACCOUNT_SIGN_IN_FAILED", "cancelled");
      if (Date.now() > expires) throw new SignInError("ACCOUNT_SIGN_IN_TIMEOUT");
      const p = await this.form(ep.token, { grant_type: "urn:ietf:params:oauth:grant-type:device_code", client_id: this.client.clientId, device_code: d.device_code });
      const body = await p.json().catch(() => ({})) as TokenAnswer;
      if (p.ok) return body;
      if (body.error === "authorization_pending") continue;
      if (body.error === "slow_down") { interval += 5000; continue; }
      if (body.error === "access_denied") throw new SignInError("ACCOUNT_DENIED");
      if (body.error === "expired_token") throw new SignInError("ACCOUNT_SIGN_IN_TIMEOUT");
      throw new SignInError(p.status >= 500 ? "ACCOUNT_UNAVAILABLE" : "ACCOUNT_SIGN_IN_FAILED", `device poll: ${String(body.error ?? p.status)}`);
    }
  }

  /** Revoke a refresh token. true when the Platform confirmed it. */
  async revoke(refreshToken: string): Promise<boolean> {
    const ep = await this.discover();
    const r = await this.form(ep.revoke, { token: refreshToken, token_type_hint: "refresh_token", client_id: this.client.clientId });
    return r.ok;
  }
}

/** Where the app keeps its refresh token (already protected) and whether a refresh is under way. */
export interface TokenStore {
  read(): { refresh?: string; refreshInFlight?: boolean };
  /** Merge these into the saved sign-in and write it to disk before returning. */
  write(change: { refresh?: string; refreshInFlight?: boolean }): void;
}

/**
 * Keeps an app's tokens: the access token in memory only, the refresh token through `store`, protected with `protect`.
 * `onSignedOutHere` runs when this computer has to sign in again (forget everything there); the call then throws
 * SignInError("ACCOUNT_SIGNED_OUT").
 */
export class TokenKeeper {
  private access: { token: string; expires: number } | null = null;
  private refreshing: Promise<string> | null = null;
  private readonly oauth: PlatformOAuth;
  private readonly store: TokenStore;
  private readonly protect: (plain: string) => string;
  private readonly unprotect: (stored: string) => string;
  private readonly onSignedOutHere: (why: string) => void;

  constructor(cfg: { oauth: PlatformOAuth; store: TokenStore; protect(plain: string): string; unprotect(stored: string): string; onSignedOutHere(why: string): void }) {
    this.oauth = cfg.oauth; this.store = cfg.store; this.protect = cfg.protect; this.unprotect = cfg.unprotect; this.onSignedOutHere = cfg.onSignedOutHere;
  }

  /** Keep the new refresh token safe first, then use the new access token. */
  take(t: { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown }): string {
    if (typeof t.access_token !== "string" || typeof t.refresh_token !== "string") throw new SignInError("ACCOUNT_SIGN_IN_FAILED", "the Platform's answer had no tokens");
    this.store.write({ refresh: this.protect(t.refresh_token), refreshInFlight: false });
    const life = Math.max(30, Math.min(3600, Number(t.expires_in) || 300));
    this.access = { token: t.access_token, expires: Date.now() + (life - 20) * 1000 };
    return t.access_token;
  }

  /** Forget the access token in memory (signed out, or the Platform refused it once). */
  dropAccess(): void { this.access = null; }

  /** Wait for a refresh that is under way to finish, whichever way it ends, so nothing is written after this. */
  async settle(): Promise<void> {
    try { await this.refreshing; } catch { /* how it ended does not matter here */ }
  }

  /** A current access token. One refresh at a time; a refused refresh signs this computer out. */
  async accessToken(): Promise<string> {
    if (this.access && this.access.expires > Date.now()) return this.access.token;
    if (this.refreshing) return this.refreshing;
    this.refreshing = (async () => {
      const saved = this.store.read();
      if (!saved.refresh) throw new SignInError("ACCOUNT_SIGNED_OUT");
      const signOutHere = (why: string) => { this.access = null; this.onSignedOutHere(why); return new SignInError("ACCOUNT_SIGNED_OUT", why); };
      // The last refresh may have reached the Platform and rotated the token, with the answer lost or never saved.
      // Sending the old token again would end every sign-in of this app for the account (the provider's reuse
      // detection), so ask the person to sign in again instead.
      if (saved.refreshInFlight) throw signOutHere("an earlier refresh didn't finish");
      const refresh = this.unprotect(saved.refresh);
      const ep = await this.oauth.discover();
      this.store.write({ refreshInFlight: true });
      let r: Response;
      try {
        r = await this.oauth.form(ep.token, { grant_type: "refresh_token", client_id: this.oauth.client.clientId, refresh_token: refresh });
      } catch (e) {
        // Couldn't connect at all: the token never left this computer, so it's still good.
        if ((e as SignInError).notSent) this.store.write({ refreshInFlight: false });
        throw e;
      }
      const body = await r.json().catch(() => ({})) as TokenAnswer;
      if (!r.ok && body.error !== "invalid_grant") {
        // A 5xx, a 429 or a proxy page: the token wasn't used up, so keep it for next time.
        this.store.write({ refreshInFlight: false });
        throw new SignInError("ACCOUNT_UNAVAILABLE", `refresh: HTTP ${r.status}${typeof body.error === "string" ? ` ${body.error.slice(0, 40)}` : ""}`);
      }
      // invalid_grant: disconnected on the website, signed out everywhere, or simply too old. Rotation has no reuse
      // allowance, so never send this token again.
      if (!r.ok) throw signOutHere("refresh: invalid_grant");
      return this.take(body);
    })();
    try { return await this.refreshing; } finally { this.refreshing = null; }
  }
}
