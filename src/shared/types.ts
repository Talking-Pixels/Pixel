// What the screens and the program's inside say to each other through the door (src/preload/preload.ts).
import type { ApiResult } from "./api.ts";

export type SignInProblem = "denied" | "timeout" | "unavailable" | "offline" | "failed" | "not-staff" | "signed-out-elsewhere";
export type AccountState =
  | { phase: "signed-out"; problem?: SignInProblem }
  | { phase: "signing-in" }
  | { phase: "signed-in" };

export type AppInfo = { version: string; site: string; remembers: boolean };
export type WindowAction = "minimize" | "maximize" | "close";

/** Only these Platform addresses may be asked for, each with the methods it answers. */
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
};

/** Turn "lessons/abc_123?status=waiting" into its route name, or null when it isn't one of ours. */
export function routeOf(path: string): string | null {
  const [bare] = path.split("?");
  if (!/^[a-z-]+(\/[A-Za-z0-9_-]{1,64})?$/.test(bare)) return null;
  const [head, id] = bare.split("/");
  const name = id ? `${head}/:id` : head;
  return Object.hasOwn(ROUTES, name) ? name : null;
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
}
