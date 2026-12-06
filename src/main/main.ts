// Pixel, Pixel Helper's own program: its personality, teaching and support desk, for you and the staff you allow (D44).
// The brain stays on the Platform: this program holds no knowledge, no AI key and no spending of its own. It only
// reads and changes what the Platform keeps, through /api/helper-desk, as the person signed in here.
//
// The inside owns the window and the sign-in. The screens (src/renderer) are sealed off and can only ask for the
// short list in src/preload/preload.ts.
import { app, BrowserWindow, ipcMain, net, protocol, safeStorage, screen, session as electronSession, shell, type IpcMainInvokeEvent } from "electron";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CHANNELS, ROUTES, routeOf, type AccountState, type AppInfo, type WindowAction } from "../shared/types.ts";
import { Session } from "./session.ts";
import { ledgerDigest, readLedger } from "./ledger.ts";
import { DEFAULT_PLATFORM, platformOrigin, type TokenStore } from "./signin.ts";

const SCHEME = "tp-helper";
const HOME_PAGE = `${SCHEME}://app/index.html`;
const dataFlag = process.argv.find((a) => a.startsWith("--data-dir="));
/** --pictures=<folder>: sign in to a stand-in Platform, picture every screen into the folder, and leave. */
const picturesFlag = process.argv.find((a) => a.startsWith("--pictures="))?.slice("--pictures=".length) ?? null;
const testing = Boolean(picturesFlag) && (!app.isPackaged || Boolean(dataFlag));
/** Where the Studio Ledger is read from. Test runs read a sample one; otherwise TALKING_PIXELS_LEDGER or the usual folder. */
const ledgerFlag = process.argv.find((a) => a.startsWith("--ledger="))?.slice("--ledger=".length);
const ledgerFolder = testing && ledgerFlag ? path.resolve(ledgerFlag) : undefined;

// Its own data folder, with a fixed neutral name, so renaming the product never moves anyone's sign-in.
app.setPath("userData", dataFlag ? path.resolve(dataFlag.slice("--data-dir=".length)) : path.join(app.getPath("appData"), "Talking Pixels Pixel"));
if (!app.requestSingleInstanceLock()) app.exit(0);
// Pictures are taken at one size whatever this screen's scaling, so each run's pictures match.
if (testing) app.commandLine.appendSwitch("force-device-scale-factor", "1");
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: false, corsEnabled: false } }]);

let win: BrowserWindow | null = null;
let account: Session;
let site = DEFAULT_PLATFORM;

/** Always the real Platform, unless a developer or a test names another (https, or http on this computer only). */
function chooseSite(): string {
  const asked = process.env.TALKING_PIXELS_PLATFORM;
  if (!asked) return DEFAULT_PLATFORM;
  try {
    const origin = platformOrigin(asked);
    if (app.isPackaged && !/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(origin)) return DEFAULT_PLATFORM;
    return origin;
  } catch { return DEFAULT_PLATFORM; }
}

/** The refresh token only, sealed by the system's own protection for this user; in memory when there is none. */
function tokenStore(): { store: TokenStore; protect(plain: string): string; unprotect(stored: string): string; remembers: boolean } {
  const linuxPlain = process.platform === "linux" && safeStorage.getSelectedStorageBackend() === "basic_text";
  const remembers = !testing && safeStorage.isEncryptionAvailable() && !linuxPlain;
  const file = path.join(app.getPath("userData"), "sign-in.json");
  type Saved = { refresh?: string; refreshInFlight?: boolean };
  let memory: Saved = {};
  const read = (): Saved => {
    if (!remembers) return memory;
    try { const v = JSON.parse(fs.readFileSync(file, "utf8")) as Saved; return { refresh: typeof v.refresh === "string" ? v.refresh : undefined, refreshInFlight: v.refreshInFlight === true }; } catch { return {}; }
  };
  return {
    remembers,
    store: {
      read,
      write(change) {
        const next: Saved = { ...read(), ...change };
        if (!next.refresh) delete next.refresh;
        if (!remembers) { memory = next; return; }
        if (!next.refresh && !next.refreshInFlight) { fs.rmSync(file, { force: true }); return; }
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const draft = `${file}.${process.pid}.tmp`;
        fs.writeFileSync(draft, JSON.stringify(next), { mode: 0o600 });
        fs.renameSync(draft, file);
      },
    },
    protect: (plain) => (remembers ? safeStorage.encryptString(plain).toString("base64") : plain),
    unprotect: (stored) => (remembers ? safeStorage.decryptString(Buffer.from(stored, "base64")) : stored),
  };
}

/** Serve the screens' own files, and only those, with a policy that lets them load nothing else. */
function serveScreens(): void {
  const root = path.join(__dirname, "renderer");
  const policy = [
    "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
    "connect-src 'none'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
  ].join("; ");
  protocol.handle(SCHEME, async (request) => {
    const u = new URL(request.url);
    const file = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
    if (u.host !== "app" || request.method !== "GET" || !file.startsWith(root + path.sep)) return new Response("Not found", { status: 404 });
    const answer = await net.fetch(pathToFileURL(file).href).catch(() => null);
    if (!answer || !answer.ok) return new Response("Not found", { status: 404 });
    const headers = new Headers(answer.headers);
    headers.set("content-security-policy", policy);
    headers.set("x-content-type-options", "nosniff");
    return new Response(answer.body, { status: 200, headers });
  });
}

function fromOurScreen(event: IpcMainInvokeEvent): boolean {
  const frame = event.senderFrame;
  return Boolean(win && !win.isDestroyed() && event.sender === win.webContents && frame && frame === win.webContents.mainFrame && frame.url.startsWith(`${SCHEME}://app/`));
}
function handle<Args extends unknown[], Result>(channel: string, run: (...args: Args) => Result | Promise<Result>): void {
  ipcMain.handle(channel, (event, ...args) => {
    if (!fromOurScreen(event)) throw new Error("refused");
    return run(...(args as Args));
  });
}

function createWindow(): BrowserWindow {
  const room = screen.getPrimaryDisplay().workAreaSize;
  const w = new BrowserWindow({
    width: testing ? 1440 : Math.min(1360, room.width), height: testing ? 1000 : Math.min(860, room.height),
    minWidth: Math.min(960, room.width), minHeight: Math.min(640, room.height),
    title: app.getName(), backgroundColor: "#060b26",
    frame: process.platform === "darwin", titleBarStyle: process.platform === "darwin" ? "hiddenInset" : undefined,
    show: false, autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInWorker: false, nodeIntegrationInSubFrames: false,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, spellcheck: true, devTools: !app.isPackaged,
      offscreen: testing,
    },
  });
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.removeMenu();
  if (!testing) w.once("ready-to-show", () => w.show());
  w.on("closed", () => { if (win === w) win = null; });
  void w.loadURL(HOME_PAGE);
  return w;
}

app.on("web-contents-created", (_event, contents) => {
  const ours = () => Boolean(win && !win.isDestroyed() && contents === win.webContents);
  contents.on("will-navigate", (event, url) => { if (ours() && !url.startsWith(HOME_PAGE)) event.preventDefault(); });
  contents.on("will-redirect", (event) => { if (ours()) event.preventDefault(); });
  contents.on("will-attach-webview", (event) => event.preventDefault());
});
app.on("second-instance", () => { if (win && !testing) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on("window-all-closed", () => app.quit());

void app.whenReady().then(async () => {
  site = chooseSite();
  serveScreens();
  const ses = electronSession.defaultSession;
  ses.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  ses.setPermissionCheckHandler(() => false);

  const kept = tokenStore();
  account = new Session({
    origin: site, appName: app.getName(), store: kept.store, protect: kept.protect, unprotect: kept.unprotect,
    changed: (state: AccountState) => { if (win && !win.isDestroyed()) win.webContents.send(CHANNELS.accountChanged, state); },
    // A picture run plays the browser itself: it follows the stand-in's answer back to the one-off listener.
    openBrowser: async (address) => {
      if (!testing) { await shell.openExternal(address); return; }
      const r = await fetch(address, { redirect: "manual" });
      await fetch(r.headers.get("location")!);
    },
  });

  win = createWindow();
  handle(CHANNELS.info, (): AppInfo => ({ version: app.getVersion(), site, remembers: kept.remembers }));
  handle(CHANNELS.account, () => account.state());
  handle(CHANNELS.signIn, () => { void account.signIn(); });
  handle(CHANNELS.cancelSignIn, () => account.cancelSignIn());
  handle(CHANNELS.signOut, () => account.signOut());
  handle(CHANNELS.lock, () => account.lock());
  handle(CHANNELS.pinKept, () => account.pinKept());
  handle(CHANNELS.call, (method: unknown, route: unknown, body: unknown, pin: unknown) => {
    // Only the program's own routes, each with its own methods, and only a plain object as the body.
    const name = typeof route === "string" ? routeOf(route) : null;
    if (!name || typeof method !== "string" || !ROUTES[name].includes(method as never)) return { ok: false as const, problem: { status: 400, error: "not_ours" } };
    const plain = body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : undefined;
    return account.call(method as "GET", route as string, plain, typeof pin === "string" && pin ? pin.slice(0, 32) : undefined);
  });
  handle(CHANNELS.ledger, async () => {
    const read = await readLedger(ledgerFolder);
    return "missing" in read ? read : { ledger: read, digest: ledgerDigest(read) };
  });
  handle(CHANNELS.window, (action: WindowAction) => {
    if (!win) return;
    if (action === "minimize") win.minimize();
    else if (action === "maximize") { if (win.isMaximized()) win.unmaximize(); else win.maximize(); }
    else if (action === "close") win.close();
  });

  if (testing && picturesFlag) {
    const { takePictures } = await import("./pictures.ts");
    await takePictures({ win, account, out: path.resolve(picturesFlag), home: HOME_PAGE });
    app.quit();
  }
});
