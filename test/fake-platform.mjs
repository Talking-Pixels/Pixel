// A stand-in for the Platform, for tests and pictures only. It follows the Platform's docs/pixel-helper-desk.md:
// one public client (talking-pixels-pixel), PKCE, loopback redirects, rotating refresh tokens, revocation,
// and the /api/helper-desk routes for the right scope, with a PIN on every change. Sample data only.
// It listens on 127.0.0.1.
import crypto from "node:crypto";
import http from "node:http";

export const CLIENT = "talking-pixels-pixel";
export const SCOPES = "openid profile offline_access helper_desk";
export const PIN = "2468";

const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

export function sampleDefaults() {
  return {
    name: "Pixel", face: "bot", colour: "blue",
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
    { ...base, id: "p1", tool: "all", question: "How do I publish my game?", answer: "Open your game in the Creator Dashboard and press Publish. Pixel will check the cover, the description and the build first, and tell you anything missing.", source: "own", sourceNote: "Pinned by you", status: "approved", pinned: true, decidedBy: "Ada", decidedAt: ago(9000), createdAt: ago(9000), history: [{ what: "pinned", by: "Ada", at: ago(9000) }] },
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

const ACTIONS = {
  support: [
    { id: "reply_support", label: "Send this reply", ready: true, toSomeone: true },
    { id: "close_support", label: "Close it without a reply", ready: true, toSomeone: false },
    { id: "note_only", label: "Just keep a note", ready: true, toSomeone: false },
  ],
  report: [
    { id: "resolve_report", label: "Mark the report dealt with", ready: false, toSomeone: false },
    { id: "hide_content", label: "Hide what was reported", ready: false, toSomeone: false },
    { id: "note_only", label: "Just keep a note", ready: true, toSomeone: false },
  ],
  site: [{ id: "note_only", label: "Just keep a note", ready: true, toSomeone: false }],
};

export function sampleIssues() {
  const found = (at) => [{ what: "found", at }];
  return [
    { id: "i1", source: "support", title: "Priya asked for a person", detail: "Is there a way to share a palette between two projects?", status: "waiting", result: null, suggestion: null, actions: ACTIONS.support, history: found(ago(1020)), createdAt: ago(1020), decidedAt: null },
    { id: "i2", source: "report", title: "A post was reported: spam", detail: "\"Buy cheap followers here\", posted in Showcase, 3 links.", status: "waiting", result: null, suggestion: { action: "hide_content", text: "Looks like spam: three links to the same outside shop." }, actions: ACTIONS.report, history: found(ago(300)), createdAt: ago(300), decidedAt: null },
    { id: "i3", source: "site", title: "The nightly backup is late", detail: "The newest backup is from 2 Dec, 03:10.", status: "waiting", result: null, suggestion: null, actions: ACTIONS.site, history: found(ago(90)), createdAt: ago(90), decidedAt: null },
    { id: "i4", source: "support", title: "Theo asked for a person", detail: "How long does it take for my game to show up in the store after I press Publish?", status: "done", result: "Reply sent.", suggestion: { action: "reply_support", text: "Usually within a minute." }, actions: ACTIONS.support, history: found(ago(2000)), createdAt: ago(2000), decidedAt: ago(1900) },
  ];
}

export function sampleNotes() {
  return [
    { id: "m1", note: "Answer support questions in a warm, short way, and sign off as Talking Pixels.", updatedAt: ago(4000) },
    { id: "m2", note: "Real-money selling stays off until you say so. Don't suggest prices.", updatedAt: ago(9000) },
    { id: "m3", note: "You read the summary in the morning; put anything waiting on you first.", updatedAt: ago(12000) },
  ];
}

export function sampleSummary(issuesWaiting) {
  const facts = {
    site: { up: true, db: "up", email: "up", version: "0.164.0", commit: "4b9c1e2", backups: "late" },
    signUps: { today: 6, week: 41 },
    errors: { today: 3, week: 22, top: [{ source: "upload", count: 2 }, { source: "forms", count: 1 }] },
    support: { open: 1, oldestHours: 17 },
    reports: { open: 1 },
    forums: { topicsToday: 4, repliesToday: 19, unansweredQuestions: 2 },
    helper: { mode: "on", questionsToday: 142, aiAnswersToday: 38, spendTodayDollars: 1.84, spendMonthDollars: 31.4, monthlyCapDollars: 180 },
    master: { spendMonthDollars: 3.12, monthlyCapDollars: 20 },
    waiting: { issues: issuesWaiting, lessons: 2 },
  };
  return { facts, lines: ["The site is up on version 0.164.0.", "The newest nightly backup is more than a day and a half old.", "6 sign-ups today, 41 this week."], at: new Date().toISOString() };
}

export async function startFakePlatform({ owner = true } = {}) {
  const codes = new Map(), refresh = new Map(), access = new Map();
  let defaults = sampleDefaults(), version = new Date().toISOString();
  let lessons = sampleLessons(), support = sampleSupport();
  let staff = [{ id: "u9", username: "kai", name: "Kai", role: "staff", allowed: true }, { id: "u8", username: "noor", name: "Noor", role: "staff", allowed: false }];
  const state = { requests: [], revoked: 0, changes: [] };
  let issues = sampleIssues(), notes = sampleNotes(), masterCap = 20;
  // Lumi's chats (6 Dec), for the Chat picture: one chat that carries on, with a job it raised.
  let chats = [
    { id: "c2", title: "Draft a brief for tidying the store page", updatedAt: "2026-12-06T09:40:00Z", turns: [
      { id: "c2-0", who: "you", text: "How are sign-ups this week?", issueId: null, at: "2026-12-06T09:31:00Z" },
      { id: "c2-1", who: "lumi", text: "41 people signed up this week, 9 more than last week. Most came on Tuesday, the day the RealmBuilder update went out.", spentDollars: 0.0042, issueId: null, at: "2026-12-06T09:31:05Z" },
      { id: "c2-2", who: "you", text: "Good. Draft a brief for tidying the store page so games show before the filters.", issueId: null, at: "2026-12-06T09:39:00Z" },
      { id: "c2-3", who: "lumi", text: "Here is a short brief for a building helper: show the first row of games straight away and fold the filters into one bar above them. I've put it under Waiting on you; nothing happens until you approve it with your PIN.", spentDollars: 0.0051, issueId: "i-chat", at: "2026-12-06T09:39:06Z" },
    ] },
    { id: "c1", title: "What changed in the last week?", updatedAt: "2026-12-05T17:02:00Z", turns: [] },
  ];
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
    const change = req.method !== "GET" && path !== "bench" && path !== "master/ask" && !/^master\/issues\/[^/]+\/suggest$/.test(path) && !/^master\/chats(\/[^/]+)?$/.test(path);
    if (change) {
      if (!body.pin) return json(res, 403, { error: "pin_required", message: "Type your PIN to make this change." });
      if (body.pin !== PIN) return json(res, 403, { error: "pin_wrong", message: "That PIN isn't right." });
      state.changes.push(`${req.method} ${path}`);
    }
    const [head, id] = path.split("/");
    if (head === "master") {
      if (!owner) return json(res, 403, { error: "owner_only" });
      const [, what, which, extra] = path.split("/");
      if (what === "summary") return json(res, 200, sampleSummary(issues.filter((i) => i.status === "waiting").length));
      if (what === "issues" && !which) return json(res, 200, { issues: issues.filter((i) => (u.searchParams.get("status") === "done" ? i.status !== "waiting" : i.status === "waiting")) });
      const found = which ? issues.find((i) => i.id === which) : null;
      if (what === "issues" && !found) return json(res, 404, { error: "not_found" });
      if (what === "issues" && found.status !== "waiting") return json(res, 409, { error: "not_now", message: "This issue is already settled." });
      if (what === "issues" && extra === "suggest") {
        found.suggestion = found.source === "support"
          ? { action: "reply_support", text: "Hi! Thanks for asking. Sorry for the wait. In 2DForge, open Palettes, press Save as shared, then pick it from Shared palettes in your other project." }
          : { action: "note_only", text: "Worth a look today." };
        return json(res, 200, { ok: true, suggestion: found.suggestion, spentDollars: 0.0031 });
      }
      if (what === "issues" && body.action === "dismiss") { Object.assign(found, { status: "dismissed", result: body.note || "Dismissed.", decidedAt: new Date().toISOString() }); return json(res, 200, { ok: true }); }
      if (what === "issues" && body.action === "approve") {
        const action = found.actions.find((a) => a.id === body.do);
        if (!action) return json(res, 400, { error: "invalid_request" });
        if (!action.ready) return json(res, 409, { error: "not_ready", message: "This action comes once its admin route is ready. Do it in the admin area for now." });
        const result = body.do === "reply_support" ? "Reply sent." : body.do === "close_support" ? "Closed without a reply." : "Noted.";
        Object.assign(found, { status: "done", result, decidedAt: new Date().toISOString() });
        state.approved = [...(state.approved ?? []), `${found.id}:${body.do}`];
        return json(res, 200, { ok: true, result });
      }
      if (what === "chats" && req.method === "GET" && !which) return json(res, 200, { chats: chats.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })) });
      if (what === "chats" && req.method === "GET") { const c = chats.find((x) => x.id === which); return c ? json(res, 200, { chat: c, turns: c.turns }) : json(res, 404, { error: "not_found" }); }
      if (what === "chats" && req.method === "DELETE") { chats = which ? chats.filter((x) => x.id !== which) : []; return json(res, 200, { chats: chats.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })) }); }
      if (what === "ask" && body.chat) {
        let c = chats.find((x) => x.id === body.chat);
        if (!c) { c = { id: "c" + (chats.length + 1), title: body.question.slice(0, 80), updatedAt: new Date().toISOString(), turns: [] }; chats = [c, ...chats]; }
        const now = new Date().toISOString(), n = c.turns.length;
        const said = [{ id: `${c.id}-${n}`, who: "you", text: body.question, issueId: null, at: now }, { id: `${c.id}-${n + 1}`, who: "lumi", text: "Yes: 41 this week against 32 last week.", spentDollars: 0.0038, issueId: null, at: now }];
        c.turns.push(...said);
        return json(res, 200, { chat: { id: c.id, title: c.title }, said, answer: said[1].text, spentDollars: 0.0038, issueId: null });
      }
      if (what === "ask") {
        const answer = body.summary
          ? "Good morning. The site is up on 0.164.0 and quiet: 6 sign-ups today, no failed jobs. Two things wait on you: Priya's question about shared palettes (17 hours old) and one report about a forum post. Pixel Helper has spent $1.84 of today's $6.00."
          : "This week 41 people signed up, 9 more than last week. Most came on Tuesday, the day the RealmBuilder update went out.";
        return json(res, 200, { answer, spentDollars: 0.0042 });
      }
      if (what === "notes" && !which && req.method === "GET") return json(res, 200, { notes });
      if (what === "notes" && !which && req.method === "POST") { notes = [{ id: "m" + notes.length, note: body.note, updatedAt: new Date().toISOString() }, ...notes]; return json(res, 200, { notes }); }
      if (what === "notes" && !which && req.method === "DELETE") { notes = []; return json(res, 200, { notes }); }
      if (what === "notes" && which && req.method === "PATCH") { notes = notes.map((n) => (n.id === which ? { ...n, note: body.note, updatedAt: new Date().toISOString() } : n)); return json(res, 200, { notes }); }
      if (what === "notes" && which && req.method === "DELETE") { notes = notes.filter((n) => n.id !== which); return json(res, 200, { notes }); }
      if (what === "settings" && req.method === "GET") return json(res, 200, { settings: { monthlyCapDollars: masterCap }, spentMonthDollars: 3.12, ready: true, changeIn: "talking-pixels-studio" });
      return json(res, 404, { error: "not_found" });
    }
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
        ai: body.ai ? { kind: "ai", text: "Here's how, step by step, since you're new to RealmBuilder:\n\n1. In the Scenes list on the left, press New scene and choose Level.\n2. Build the new level as you did the first.\n3. Back in your first level, add a Door where the player should leave.\n4. Select the door and set Goes to your new scene.\n\nPress Play to try it: walking through the door loads level two.", estimatedCostDollars: 0.0031 } : null,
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
