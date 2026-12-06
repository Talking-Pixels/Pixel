// Sign-in, calls with and without the PIN, and sign-out, against the stand-in Platform (test/fake-platform.mjs).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Session } from "../src/main/session.ts";
import { routeOf } from "../src/shared/types.ts";
import { fillGreeting, inSeason, pickGreeting, validMonthDay } from "../src/shared/greeting.ts";
import { PIN, sampleDefaults, startFakePlatform } from "./fake-platform.mjs";

function session(origin: string) {
  let saved: { refresh?: string; refreshInFlight?: boolean } = {};
  return new Session({
    origin, appName: "Test",
    store: { read: () => saved, write: (change) => { saved = { ...saved, ...change }; if (!saved.refresh) delete saved.refresh; } },
    protect: (plain) => Buffer.from(plain).toString("hex"), unprotect: (stored) => Buffer.from(stored, "hex").toString(),
    openBrowser: async (address) => { const r = await fetch(address, { redirect: "manual" }); await fetch(r.headers.get("location")!); },
    changed: () => {},
  });
}

test("signs in with this program's own client and permission, then reads", async () => {
  const platform = await startFakePlatform();
  try {
    const s = session(platform.origin);
    await s.signIn();
    assert.equal(s.state().phase, "signed-in");
    const me = await s.call<{ owner: boolean }>("GET", "me");
    assert.ok(me.ok && me.data.owner);
  } finally { await platform.close(); }
});

test("a change without a PIN is never sent; a wrong PIN is refused; a right one is kept for the next change", async () => {
  const platform = await startFakePlatform();
  try {
    const s = session(platform.origin);
    await s.signIn();
    const none = await s.call("PATCH", "defaults", { defaults: { tone: "brief" } });
    assert.ok(!none.ok && none.problem.error === "pin_required");
    assert.equal((platform.state.requests as string[]).filter((r) => r.startsWith("PATCH")).length, 0);
    const wrong = await s.call("PATCH", "defaults", { defaults: { tone: "brief" } }, "0000");
    assert.ok(!wrong.ok && wrong.problem.error === "pin_wrong");
    assert.equal(s.pinKept(), false);
    const right = await s.call("PATCH", "defaults", { defaults: { tone: "brief" } }, PIN);
    assert.ok(right.ok);
    assert.equal(s.pinKept(), true);
    const again = await s.call("PATCH", "lessons/l1", { action: "approve" });
    assert.ok(again.ok, "the kept PIN is used");
    s.lock();
    const locked = await s.call("PATCH", "lessons/l2", { action: "approve" });
    assert.ok(!locked.ok && locked.problem.error === "pin_required");
  } finally { await platform.close(); }
});

test("the test bench needs no PIN", async () => {
  const platform = await startFakePlatform();
  try {
    const s = session(platform.origin);
    await s.signIn();
    const r = await s.call<{ guide: { kind: string } }>("POST", "bench", { question: "levels", tool: "realmbuilder", skill: "new", ai: false });
    assert.ok(r.ok && r.data.guide.kind === "guide");
  } finally { await platform.close(); }
});

test("signing out revokes the sign-in and forgets the PIN", async () => {
  const platform = await startFakePlatform();
  try {
    const s = session(platform.origin);
    await s.signIn();
    await s.call("PATCH", "defaults", { defaults: {} }, PIN);
    await s.signOut();
    assert.equal(s.state().phase, "signed-out");
    assert.equal(s.pinKept(), false);
    assert.equal(platform.state.revoked, 1);
    const after = await s.call("GET", "me");
    assert.ok(!after.ok && after.problem.error === "signed_out");
  } finally { await platform.close(); }
});

test("only the program's own routes can be asked for", () => {
  assert.equal(routeOf("lessons/abc_1?status=waiting"), "lessons/:id");
  assert.equal(routeOf("support?status=open"), "support");
  assert.equal(routeOf("../admin"), null);
  assert.equal(routeOf("lessons/a/b"), null);
  assert.equal(routeOf("anything"), null);
});

test("greetings: seasonal beats a tool's own, which beats first-time and returning", () => {
  const d = sampleDefaults();
  assert.ok(pickGreeting(d, { tool: "website", firstTime: true, now: new Date(2026, 11, 25) }).text.startsWith("Happy holidays"));
  assert.ok(pickGreeting(d, { tool: "website", firstTime: true, now: new Date(2027, 0, 2) }).text.startsWith("Happy holidays"), "runs over the new year");
  assert.ok(pickGreeting(d, { tool: "realmbuilder", firstTime: false, now: new Date(2026, 5, 1) }).text.startsWith("Welcome back to RealmBuilder"));
  assert.equal(pickGreeting(d, { tool: "2dforge", firstTime: false, now: new Date(2026, 5, 1) }).which, "the returning greeting");
  assert.equal(fillGreeting("Good {timeofday}, {name}. {helper} in {tool}.", { name: "Sam", helper: "Bitsy", tool: "2dforge", now: new Date(2026, 5, 1, 9) }), "Good morning, Sam. Bitsy in 2DForge.");
  assert.equal(inSeason({ from: "03-01", to: "03-31" }, new Date(2026, 3, 1)), false);
  assert.equal(validMonthDay("02-29"), true);
  assert.equal(validMonthDay("13-01"), false);
});
