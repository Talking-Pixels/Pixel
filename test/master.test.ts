// Master Pixel Helper in the program: which calls need the PIN, that nothing is approved without it, and reading
// the Studio Ledger (read only), against the stand-in Platform and the sample ledger.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Session } from "../src/main/session.ts";
import { ledgerDigest, parseLedger, readLedger, tableRows } from "../src/main/ledger.ts";
import { needsPin, routeOf, ROUTES } from "../src/shared/types.ts";
import { PIN, startFakePlatform } from "./fake-platform.mjs";

function session(origin: string) {
  let saved: { refresh?: string } = {};
  return new Session({
    origin, appName: "Test",
    store: { read: () => saved, write: (change) => { saved = { ...saved, ...change }; if (!saved.refresh) delete saved.refresh; } },
    protect: (plain) => Buffer.from(plain).toString("hex"), unprotect: (stored) => Buffer.from(stored, "hex").toString(),
    openBrowser: async (address) => { const r = await fetch(address, { redirect: "manual" }); await fetch(r.headers.get("location")!); },
    changed: () => {},
  });
}

test("Master's routes are known, and only asking and drafting go without a PIN", () => {
  assert.equal(routeOf("master/issues/i1/suggest"), "master/issues/:id/suggest");
  assert.equal(routeOf("master/issues/i1"), "master/issues/:id");
  assert.equal(routeOf("master/issues?status=done"), "master/issues");
  assert.equal(routeOf("master/notes/m1"), "master/notes/:id");
  assert.equal(routeOf("master/anything"), null);
  assert.equal(routeOf("master/issues/i1/approve"), null);
  assert.equal(needsPin("POST", "master/ask"), false);
  assert.equal(needsPin("POST", "master/issues/i1/suggest"), false);
  assert.equal(needsPin("POST", "bench"), false);
  assert.equal(needsPin("POST", "master/issues/i1"), true, "approving or dismissing an issue needs the PIN");
  assert.equal(needsPin("DELETE", "master/notes"), true, "wiping the notes needs the PIN");
  assert.deepEqual(ROUTES["master/settings"], ["GET"], "the budget is only shown here: it is changed in Talking Pixels Studio");
});

test("an issue is approved only with the PIN, only that one, and a drafted suggestion acts on nothing", async () => {
  const platform = await startFakePlatform();
  try {
    const s = session(platform.origin);
    await s.signIn();
    const suggested = await s.call<{ suggestion: { action: string } }>("POST", "master/issues/i1/suggest");
    assert.ok(suggested.ok && suggested.data.suggestion.action === "reply_support");
    assert.equal((platform.state as { approved?: string[] }).approved, undefined, "drafting did nothing");
    const noPin = await s.call("POST", "master/issues/i1", { action: "approve", do: "reply_support", text: "Hi!" });
    assert.ok(!noPin.ok && noPin.problem.error === "pin_required");
    const done = await s.call("POST", "master/issues/i1", { action: "approve", do: "reply_support", text: "Hi!" }, PIN);
    assert.ok(done.ok);
    assert.deepEqual((platform.state as { approved?: string[] }).approved, ["i1:reply_support"], "only that one issue");
    const notReady = await s.call("POST", "master/issues/i2", { action: "approve", do: "hide_content" });
    assert.ok(!notReady.ok && notReady.problem.error === "not_ready", "actions without their admin route can't be approved yet");
  } finally { await platform.close(); }
});

test("the Studio Ledger: open work, open questions only, newest decisions first", async () => {
  const read = await readLedger(path.join(import.meta.dirname, "sample-ledger"));
  assert.ok(!("missing" in read));
  assert.equal(read.work.length, 3);
  assert.equal(read.waitingOnYou, 1);
  assert.deepEqual(read.questions.map((q) => q.number), [12, 21], "answered questions are left out");
  assert.equal(read.questions[1].question, "Keep the old Launcher news routes, or remove them? See contracts.md.", "plain words");
  assert.equal(read.decisions.newest[0].id, "D45");
  assert.equal(read.decisions.newest[0].title, "Master Pixel Helper: your own assistant for running Talking Pixels.");
  assert.match(ledgerDigest(read), /Question 21 for you/);
  const missing = await readLedger(path.join(import.meta.dirname, "no-such-folder"));
  assert.ok("missing" in missing, "a missing ledger is said plainly, never read as 'nothing open'");
});

test("the ledger reader only reads", () => {
  const source = fs.readFileSync(path.join(import.meta.dirname, "..", "src", "main", "ledger.ts"), "utf8");
  assert.doesNotMatch(source, /writeFile|appendFile|rm\(|unlink|rename/);
  assert.deepEqual(tableRows("| a | b |\n|---|---|\n| 1 | 2 |"), [["1", "2"]]);
  assert.equal(parseLedger("", "", "").questions.length, 0);
});
