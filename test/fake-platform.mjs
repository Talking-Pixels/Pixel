// A stand-in for the Platform, for tests and pictures only. It follows the Platform's docs/pixel-helper-desk.md:
// one public client (talking-pixels-helper-desk), PKCE, loopback redirects, rotating refresh tokens, revocation,
// and the /api/helper-desk routes for the right scope, with a PIN on every change. Sample data only.
// It listens on 127.0.0.1.
import crypto from "node:crypto";
import http from "node:http";

export const CLIENT = "talking-pixels-helper-desk";
export const SCOPES = "openid profile offline_access helper_desk";
export const PIN = "2468";

const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

export function sampleDefaults() {
  return {
    name: "", face: "bot", colour: "blue",
    greetings: {
      firstTime: "Hi {name}! I'm {helper}. Ask me anything about making your game in {tool}.",
      returning: "Good {timeofday}, {name}. Want to pick up where you left off?",
      perTool: { realmbuilder: "Welcome back to RealmBuilder, {name}. Stuck on a scene? Ask away." },
      seasonal: [{ id: "winter", label: "Winter break", from: "12-20", to: "01-02", text: "Happy holidays, {name}! Building something cosy this winter?" }],
    },
    tone: "friendly", tonesOffered: ["friendly", "brief", "playful", "formal"],
    answerLength: "medium", suggest: "sometimes", quietWhileBuilding: true,
    houseWords: ["2DForge", "RealmBuilder", "RealmHost", "CodeVault", "PixelTone", "Talking Pixels Studio"],
    avoidWords: [{ word: "Pixel Forge", instead: "2DForge" }, { word: "RealmForge", instead: "RealmHost" }],
    refusedTopics: [{ id: "money", topic: "Personal money advice", words: ["invest", "stocks", "crypto"], reply: "I can't help with money decisions, sorry. I'm here for making games." }],
    sendToPerson: true,
    sources: { manuals: true, ownAnswers: true, staffReplies: true, forum: false },
  };
}

export function sampleLessons() {
  const base = { words: [], createdBy: "Ada", decidedBy: null, decidedAt: null, pinned: false };
  return [
    { ...base, id: "l1", tool: "realmbuilder", question: "How do I add a second level?", answer: "Open the Scenes list on the left, press New scene, and pick Level. Then link the two with a Door: select the door, and set Goes to the new scene.", source: "staff_reply", sourceNote: "Support question from Mina", status: "waiting", createdAt: ago(40), history: [{ what: "added", by: "Ada", at: ago(40) }] },
    { ...base, id: "l2", tool: "2dforge", question: "Can I export a sprite sheet as separate frames?", answer: "Yes. In Export, choose Frames instead of Sheet. Each frame is saved as its own PNG, numbered in order.", source: "own", sourceNote: "", status: "waiting", createdAt: ago(180), history: [{ what: "added", by: "Ada", at: ago(180) }] },
    { ...base, id: "l3", tool: "all", question: "Where do I find my Sparks?", answer: "Your Sparks are at the top of your Creator Dashboard. Press them to see how you earned each one.", source: "own", sourceNote: "", status: "approved", decidedBy: "Ada", decidedAt: ago(2000), createdAt: ago(2100), history: [{ what: "approved", by: "Ada", at: ago(2000) }, { what: "added", by: "Ada", at: ago(2100) }] },
    { ...base, id: "l4", tool: "realmhost", question: "Why can't players join my server?", answer: "Check the server shows Running, then that its join code matches the one your players typed. If it still fails, restart the server from its card.", source: "forum", sourceNote: "Thread: \"Players stuck on Connecting\"", status: "approved", decidedBy: "Kai", decidedAt: ago(5000), createdAt: ago(5200), history: [{ what: "approved", by: "Kai", at: ago(5000) }, { what: "added", by: null, at: ago(5200) }] },
    { ...base, id: "p1", tool: "all", question: "How do I publish my game?", answer: "Open your game in the Creator Dashboard and press Publish. Pixel Helper will check the cover, the description and the build first, and tell you anything missing.", source: "own", sourceNote: "Pinned by you", status: "approved", pinned: true, decidedBy: "Ada", decidedAt: ago(9000), createdAt: ago(9000), history: [{ what: "pinned", by: "Ada", at: ago(9000) }] },
  ];
}

export function sampleSupport() {
  return [
    { id: "s1", asker: { id: "u1", name: "Mina" }, tool: "realmbuilder", question: "My character falls through the floor after I resize the tile map. I tried the problem code steps but it still happens.", askedAt: ago(25), status: "open", reply: null, repliedBy: null, repliedAt: null, lessonId: null },
    { id: "s2", asker: { id: "u2", name: "Theo" }, tool: "website", question: "How long does it take for my game to show up in the store after I press Publish?", askedAt: ago(95), status: "open", reply: null, repliedBy: null, repliedAt: null, lessonId: null },
    { id: "s3", asker: { id: "u3", name: "Priya" }, tool: "2dforge", question: "Is there a way to share a palette between two projects?", askedAt: ago(400), status: "open", reply: null, repliedBy: null, repliedAt: null, lessonId: null },
    { id: "s4", asker: { id: "u4", name: "Jo" }, tool: "desktop", question: "Where do I turn Pixel Helper off?", askedAt: ago(3000), status: "answered", reply: "In Settings, under Pixel Helper, choose Off. It works the same in every tool.", repliedBy: "Ada", repliedAt: ago(2900), lessonId: "l3" },
  ];
}

export function sampleWatch() {
  return {
    master: { mode: "on", onFor: "testers", dailyQuestions: 25, dailyCapDollars: 6, monthlyCapDollars: 180 },
    paidReady: true,
    today: { questions: 142, paidAnswers: 38, guideAnswers: 91, unanswered: 13, estimatedSpendDollars: 1.84 },
    month: { questions: 2210, paidAnswers: 611, guideAnswers: 1402, unanswered: 197, estimatedSpendDollars: 31.4 },
    caps: { dailyReached: false, monthlyReached: false },
    recent: [
      { id: "q1", at: ago(2), tool: "realmbuilder", question: "How do I make enemies follow the player?", answeredBy: "model", asker: "Lee" },
      { id: "q2", at: ago(6), tool: "website", question: "Where do I find my Sparks?", answeredBy: "guide", asker: "Ana" },
      { id: "q3", at: ago(11), tool: "2dforge", question: "Can I import an Aseprite file?", answeredBy: "none", asker: "Rui" },
      { id: "q4", at: ago(19), tool: "realmhost", question: "Why can't players join my server?", answeredBy: "guide", asker: "Sol" },
      { id: "q5", at: ago(33), tool: "desktop", question: "What's the difference between Guide and On?", answeredBy: "guide", asker: "Mae" },
    ],
    waiting: { lessons: 2, support: 3 },
  };
}

export async function startFakePlatform({ owner = true } = {}) {
  const codes = new Map(), refresh = new Map(), access = new Map();
  let defaults = sampleDefaults(), version = new Date().toISOString();
  let lessons = sampleLessons(), support = sampleSupport();
  let staff = [{ id: "u9", username: "kai", name: "Kai", role: "staff", allowed: true }, { id: "u8", username: "noor", name: "Noor", role: "staff", allowed: false }];
  const state = { requests: [], revoked: 0, changes: [] };
  let origin = "";
  const issue = () => {
    const a = "access-" + crypto.randomBytes(12).toString("hex"), r = "refresh-" + crypto.randomBytes(12).toString("hex");
    access.set(a, Date.now() + 300_000); refresh.set(r, true);
    return { access_token: a, refresh_token: r, token_type: "Bearer", expires_in: 300, scope: SCOPES };
  };
  const json = (res, status, body) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
  const read = (req) => new Promise((done) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => done(b)); });

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, origin);
    state.requests.push(`${req.method} ${u.pathname}`);
    if (u.pathname === "/.well-known/oauth-authorization-server/api/auth") {
      return json(res, 200, { issuer: `${origin}/api/auth`, authorization_endpoint: `${origin}/api/auth/oauth2/authorize`, token_endpoint: `${origin}/api/auth/oauth2/token`, revocation_endpoint: `${origin}/api/auth/oauth2/revoke`, device_authorization_endpoint: `${origin}/api/auth/device/code`, authorization_response_iss_parameter_supported: true });
    }
    if (u.pathname === "/api/auth/oauth2/authorize") {
      const q = u.searchParams; const r = new URL(q.get("redirect_uri"));
      if (q.get("client_id") !== CLIENT || q.get("resource") !== `${origin}/api/helper-desk` || q.get("scope") !== SCOPES || q.get("code_challenge_method") !== "S256") return json(res, 400, { error: "invalid_request" });
      const code = "code-" + crypto.randomBytes(8).toString("hex");
      codes.set(code, { challenge: q.get("code_challenge"), redirect: q.get("redirect_uri") });
      r.searchParams.set("code", code); r.searchParams.set("state", q.get("state") ?? ""); r.searchParams.set("iss", `${origin}/api/auth`);
      res.writeHead(302, { location: r.href }); return res.end();
    }
    if (u.pathname === "/api/auth/oauth2/token" && req.method === "POST") {
      const b = new URLSearchParams(await read(req));
      if (b.get("client_id") !== CLIENT) return json(res, 401, { error: "invalid_client" });
      if (b.get("grant_type") === "authorization_code") {
        const c = codes.get(b.get("code")); codes.delete(b.get("code"));
        const challenge = crypto.createHash("sha256").update(b.get("code_verifier") ?? "").digest("base64url");
        if (!c || c.redirect !== b.get("redirect_uri") || c.challenge !== challenge) return json(res, 400, { error: "invalid_grant" });
        return json(res, 200, issue());
      }
      if (b.get("grant_type") === "refresh_token") {
        if (!refresh.get(b.get("refresh_token"))) return json(res, 400, { error: "invalid_grant" });
        refresh.set(b.get("refresh_token"), false);
        return json(res, 200, issue());
      }
      return json(res, 400, { error: "unsupported_grant_type" });
    }
    if (u.pathname === "/api/auth/oauth2/revoke") { state.revoked++; refresh.delete(new URLSearchParams(await read(req)).get("token")); return json(res, 200, {}); }

    if (!u.pathname.startsWith("/api/helper-desk/")) return json(res, 404, { error: "not_found" });
    const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
    if (!access.has(token) || access.get(token) < Date.now()) return json(res, 401, { error: "unauthorized" });
    const path = u.pathname.slice("/api/helper-desk/".length);
    const body = req.method === "GET" ? {} : JSON.parse((await read(req)) || "{}");
    const change = req.method !== "GET" && path !== "bench";
    if (change) {
      if (!body.pin) return json(res, 403, { error: "pin_required", message: "Type your PIN to make this change." });
      if (body.pin !== PIN) return json(res, 403, { error: "pin_wrong", message: "That PIN isn't right." });
      state.changes.push(`${req.method} ${path}`);
    }
    const [head, id] = path.split("/");
    if (head === "me") return json(res, 200, { id: "u0", name: "Ada", role: owner ? "owner" : "staff", owner, pinSet: true });
    if (head === "defaults" && req.method === "GET") return json(res, 200, { defaults, version });
    if (head === "defaults" && req.method === "PATCH") {
      if (body.version && body.version !== version) return json(res, 409, { error: "changed_elsewhere" });
      defaults = { ...defaults, ...body.defaults }; version = new Date(Date.now() + 1).toISOString();
      return json(res, 200, { defaults, version });
    }
    if (head === "lessons" && !id && req.method === "GET") {
      const q = u.searchParams;
      let list = lessons.filter((l) => (q.get("pinned") === "1" ? l.pinned : !l.pinned));
      if (q.get("status")) list = list.filter((l) => l.status === q.get("status"));
      if (q.get("tool")) list = list.filter((l) => l.tool === q.get("tool"));
      return json(res, 200, { lessons: list });
    }
    if (head === "lessons" && !id && req.method === "POST") {
      const lesson = { id: "n" + lessons.length, tool: body.tool, question: body.question, answer: body.answer, words: body.words ?? [], source: "own", sourceNote: body.pinned ? "Pinned by you" : "", status: body.pinned ? "approved" : "waiting", pinned: !!body.pinned, createdBy: "Ada", createdAt: new Date().toISOString(), decidedBy: null, decidedAt: null, history: [{ what: body.pinned ? "pinned" : "added", by: "Ada", at: new Date().toISOString() }] };
      lessons = [lesson, ...lessons];
      return json(res, 200, { lesson });
    }
    if (head === "lessons" && id && req.method === "PATCH") {
      const l = lessons.find((x) => x.id === id);
      if (!l) return json(res, 404, { error: "not_found" });
      const now = new Date().toISOString();
      if (body.action === "approve") Object.assign(l, { status: "approved", decidedBy: "Ada", decidedAt: now });
      if (body.action === "turn_down") Object.assign(l, { status: "turned_down", decidedBy: "Ada", decidedAt: now });
      if (body.action === "undo") Object.assign(l, { status: "waiting", decidedBy: null, decidedAt: null });
      if (body.action === "unpin") Object.assign(l, { pinned: false, status: "waiting" });
      if (body.action === "edit") Object.assign(l, { question: body.question, answer: body.answer });
      return json(res, 200, { lesson: l });
    }
    if (head === "support" && !id) return json(res, 200, { requests: support.filter((s) => s.status === (u.searchParams.get("status") ?? "open")) });
    if (head === "support" && id) {
      const s = support.find((x) => x.id === id);
      if (!s) return json(res, 404, { error: "not_found" });
      if (body.action === "reply") Object.assign(s, { status: "answered", reply: body.reply, repliedBy: "Ada", repliedAt: new Date().toISOString(), lessonId: body.makeLesson ? "new" : null });
      else Object.assign(s, { status: "closed" });
      return json(res, 200, { request: s });
    }
    if (head === "bench") {
      return json(res, 200, {
        guide: { kind: "guide", text: "Scenes. Each level is a scene. Press New scene in the Scenes list and choose Level. A Door's Goes to setting moves the player from one scene to another.", from: "RealmBuilder manual, Scenes" },
        ai: body.ai ? { kind: "ai", text: "Here's how, step by step, since you're new to RealmBuilder:\n\n1. In the Scenes list on the left, press New scene and choose Level.\n2. Build the new level as you did the first.\n3. Back in your first level, add a Door where the player should leave.\n4. Select the door and set Goes to your new scene.\n\nPress Play to try it: walking through the door loads level two.", model: "the AI model", estimatedCostDollars: 0.0031 } : null,
      });
    }
    if (head === "watch") return json(res, 200, sampleWatch());
    if (head === "people" && req.method === "GET") return json(res, 200, { staff });
    if (head === "people" && req.method === "PATCH") { staff = staff.map((p) => (p.id === body.person ? { ...p, allowed: !!body.allowed } : p)); return json(res, 200, { staff }); }
    return json(res, 404, { error: "not_found" });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, state, close: () => new Promise((done) => server.close(done)) };
}
