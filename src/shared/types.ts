// What the screens and the program's inside say to each other through the door (src/preload/preload.ts).
import type { ApiResult, LedgerRead } from "./api.ts";

export type SignInProblem = "denied" | "timeout" | "unavailable" | "offline" | "failed" | "not-staff" | "signed-out-elsewhere";
export type AccountState =
  | { phase: "signed-out"; problem?: SignInProblem }
  | { phase: "signing-in" }
  | { phase: "signed-in" };

export type AppInfo = { version: string; site: string; remembers: boolean };
export type WindowAction = "minimize" | "maximize" | "close";

/** Only these Platform addresses may be asked for, each with the methods it answers. ":id" is one id. */
export const ROUTES: Record<string, readonly ("GET" | "POST" | "PATCH" | "DELETE")[]> = {
  "me": ["GET"],
  "defaults": ["GET", "PATCH"],
  "lessons": ["GET", "POST"],
  "lessons/:id": ["PATCH"],
  "support": ["GET"],
  "support/:id": ["POST"],
  "bench": ["POST"],
  "watch": ["GET"],
  "people": ["GET", "PATCH"],
  // Master Pixel Helper (D45), owner only.
  "master/summary": ["GET"],
  "master/issues": ["GET"],
  "master/issues/:id": ["POST"],
  "master/issues/:id/suggest": ["POST"],
  "master/ask": ["POST"],
  "master/notes": ["GET", "POST", "DELETE"],
  "master/notes/:id": ["PATCH", "DELETE"],
  "master/settings": ["GET"],
  // Lumi's chats (6 Dec): past chats, one chat, delete.
  "master/chats": ["GET", "DELETE"],
  "master/chats/:id": ["GET", "DELETE"],
};

/** Calls that need no PIN: the test bench, asking Lumi, drafting a suggestion (they change nothing), and deleting your
 *  own chats with Lumi (they act on nothing but the chat). */
export const NO_PIN = new Set(["bench", "master/ask", "master/issues/:id/suggest", "master/chats", "master/chats/:id"]);

const PATTERNS = Object.keys(ROUTES).map((name) => name.split("/"));

/** Turn "lessons/abc_123?status=waiting" into its route name, or null when it isn't one of ours. */
export function routeOf(path: string): string | null {
  const [bare] = path.split("?");
  const parts = bare.split("/");
  if (!parts.every((part) => /^[A-Za-z0-9_-]{1,64}$/.test(part))) return null;
  // Each word in the pattern must match exactly; ":id" takes any one id. No two patterns can match the same path.
  const found = PATTERNS.find((pattern) => pattern.length === parts.length && pattern.every((word, i) => word === ":id" || word === parts[i]));
  return found ? found.join("/") : null;
}

/** Does this call need the PIN? Every change does, except the few in NO_PIN. */
export function needsPin(method: string, path: string) {
  if (method === "GET") return false;
  const route = routeOf(path);
  return !route || !NO_PIN.has(route);
}

export const CHANNELS = {
  info: "phd:info",
  account: "phd:account",
  accountChanged: "phd:account-changed",
  signIn: "phd:sign-in",
  cancelSignIn: "phd:cancel-sign-in",
  signOut: "phd:sign-out",
  call: "phd:call",
  lock: "phd:lock",
  pinKept: "phd:pin-kept",
  window: "phd:window",
  ledger: "phd:ledger",
} as const;

export interface Bridge {
  info(): Promise<AppInfo>;
  account(): Promise<AccountState>;
  onAccount(listener: (state: AccountState) => void): () => void;
  signIn(): Promise<void>;
  cancelSignIn(): Promise<void>;
  signOut(): Promise<void>;
  call<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: Record<string, unknown>, pin?: string): Promise<ApiResult<T>>;
  lock(): Promise<void>;
  pinKept(): Promise<boolean>;
  window(action: WindowAction): Promise<void>;
  /** The Studio Ledger on this PC, read now (read only). */
  ledger(): Promise<LedgerRead>;
}
