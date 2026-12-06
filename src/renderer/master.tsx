// Lumi (D45): your own assistant for running Talking Pixels. Only you see this place.
//
// Today: the site in plain words (free, from the Platform's own numbers), a written summary and questions (paid, on
// its own monthly budget), and the Studio Ledger read on this PC. Inbox: each thing it found, one at a time. It
// suggests; you approve, edit or dismiss that one issue; your OK never carries over to another (your rule, 5 Dec).
// Notes: what it remembers, yours to read, edit and wipe, plus its budget.
import { useEffect, useState } from "react";
import { BookOpen, Check, Crown, MessageSquare, PenLine, Plus, Send, Trash2, X } from "lucide-react";
import type { Ledger, LedgerRead, MasterChatReply, MasterChatRow, MasterIssue, MasterNote, MasterSettings, MasterSummary, MasterTurn } from "../shared/api.ts";
import { bridge, Button, Choice, Field, FocusRing, Loading, Panel, problemWords, Tabs, useLoad, usePin, when } from "./ui.tsx";

type Sub = "today" | "chat" | "inbox" | "notes";
const SOURCE_WORDS: Record<MasterIssue["source"], string> = { support: "Support question", report: "Report", site: "The site", chat: "From a chat" };
const money = (n: number) => `$${n.toFixed(2)}`;

export function Master({ sub, onSub }: { sub: string; onSub: (s: string) => void }) {
  const current: Sub = sub === "chat" || sub === "inbox" || sub === "notes" ? sub : "today";
  const summary = useLoad<MasterSummary>("master/summary");
  const waiting = summary.data?.facts.waiting.issues ?? 0;
  return (
    <>
      <div className="tps-head phd-head">
        <div><p className="tps-eyebrow">Lumi</p><h1>Running Talking Pixels</h1></div>
        <span className="phd-only"><Crown aria-hidden="true" />Only you</span>
      </div>
      <Tabs label="Lumi" current={current} onPick={(t) => onSub(t)} tabs={[
        { id: "today", label: "Today" }, { id: "chat", label: "Chat" }, { id: "inbox", label: "Waiting on you", count: waiting }, { id: "notes", label: "Notes and budget" },
      ]} />
      {current === "today" ? <Today summary={summary.data} problem={summary.problem} onRetry={summary.reload} onInbox={() => onSub("inbox")} onChat={() => onSub("chat")} />
        : current === "chat" ? <Chat onRaised={summary.reload} />
        : current === "inbox" ? <Inbox onChanged={summary.reload} />
        : <Notes />}
    </>
  );
}

// ── Today ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function useLedger() {
  const [read, setRead] = useState<LedgerRead | null>(null);
  useEffect(() => { void bridge().ledger().then(setRead); }, []);
  return read;
}

function Today({ summary, problem, onRetry, onInbox, onChat }: { summary?: MasterSummary; problem?: string; onRetry: () => void; onInbox: () => void; onChat: () => void }) {
  const ledger = useLedger();
  const auto = new URLSearchParams(location.hash.split("?")[1] ?? "").get("sample") === "1";
  if (!summary) return <Loading problem={problem} onRetry={onRetry} />;
  const f = summary.facts;
  return (
    <div className="phd-master">
      <div className="phd-stack phd-col">
        <Talk ledger={ledger && "ledger" in ledger ? ledger.digest : ""} auto={auto} lines={summary.lines} onChat={onChat} />
      </div>
      <div className="phd-stack phd-col">
        <div className="phd-tiles">
          <Tile title="The site" big={f.site.up ? "Up" : "Down"} tone={f.site.up ? "good" : "bad"}
            lines={[`Version ${f.site.version}${f.site.commit ? ` · ${f.site.commit.slice(0, 7)}` : ""}`, f.site.email === "up" ? "Email is sending" : "Email is off", BACKUP_WORDS[f.site.backups]]} />
          <Tile title="Sign-ups" big={String(f.signUps.today)} lines={["today", `${f.signUps.week} this week`]} />
          <Tile title="Errors" big={String(f.errors.today)} tone={f.errors.today > 10 ? "bad" : undefined} lines={["today", f.errors.top[0] ? `Most from ${f.errors.top.map((t) => t.source).join(", ")}` : `${f.errors.week} this week`]} />
          <Tile title="Forums" big={String(f.forums.repliesToday)} lines={["replies today", `${f.forums.topicsToday} new topics · ${f.forums.unansweredQuestions} unanswered questions`]} />
        </div>
        <Panel title="Waiting on you" note="Each one waits for your answer. Nothing is done without you.">
          <div className="phd-stack">
            <Button quiet onClick={onInbox}><strong>{f.waiting.issues}</strong>&nbsp;in Lumi's inbox</Button>
            <p className="phd-fine">{f.support.open} support question{f.support.open === 1 ? "" : "s"}{f.support.oldestHours !== null ? ` (oldest ${f.support.oldestHours} hours)` : ""} · {f.reports.open} open report{f.reports.open === 1 ? "" : "s"} · {f.waiting.lessons} lesson{f.waiting.lessons === 1 ? "" : "s"} to approve</p>
          </div>
        </Panel>
        <Panel title="Pixel Helper and spending">
          <p className="phd-fine">Pixel Helper today: {f.helper.questionsToday} questions, {f.helper.aiAnswersToday} Talking Pixels AI answers, about {money(f.helper.spendTodayDollars)}.</p>
          <Bar label="Pixel Helper this month" spent={f.helper.spendMonthDollars} cap={f.helper.monthlyCapDollars} />
          <Bar label="Lumi this month (its own budget)" spent={f.master.spendMonthDollars} cap={f.master.monthlyCapDollars} />
        </Panel>
      </div>
      <LedgerPanel read={ledger} />
    </div>
  );
}

const BACKUP_WORDS: Record<MasterSummary["facts"]["site"]["backups"], string> = {
  ok: "Nightly backup is fresh", late: "Nightly backup is late", none: "No backups found", outside: "Backups run outside the site", unreadable: "Backups can't be read",
};

function Tile({ title, big, lines, tone }: { title: string; big: string; lines: string[]; tone?: "good" | "bad" }) {
  return (
    <section className="tps-glass phd-tile" data-tone={tone}>
      <h2>{title}</h2>
      <p className="phd-tile-big">{big}</p>
      {lines.map((line) => <p key={line} className="phd-fine">{line}</p>)}
    </section>
  );
}

function Bar({ label, spent, cap }: { label: string; spent: number; cap: number }) {
  return (
    <div className="phd-spend">
      <span>{label}: <strong>{money(spent)}</strong> of {money(cap)}</span>
      <div className="tps-bar" aria-hidden="true"><span style={{ ["--fill" as string]: `${Math.min(100, (spent / Math.max(cap, 0.01)) * 100)}%` }} /></div>
    </div>
  );
}

type Said = { who: "you" | "master"; text: string; spent?: number };

/** The free facts, and a written summary paid from its own budget. Questions go to Chat, which remembers them. */
function Talk({ ledger, auto, lines, onChat }: { ledger: string; auto: boolean; lines: string[]; onChat: () => void }) {
  const [said, setSaid] = useState<Said[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const summary = async () => {
    setBusy(true); setProblem(null);
    const r = await bridge().call<{ answer: string; spentDollars: number }>("POST", "master/ask", { summary: true, ledger });
    setBusy(false);
    if (r.ok) setSaid([{ who: "master", text: r.data.answer, spent: r.data.spentDollars }]);
    else setProblem(problemWords(r.problem));
  };
  useEffect(() => {
    if (auto) void summary();
    // Pictures only: shows a summary.
  }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Panel title="Today, in plain words" note="These lines are the site's own numbers, and free. A written summary uses Lumi's own budget.">
      <ul className="phd-facts">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
      <div className="phd-talk" aria-live="polite">
        {said.map((s, i) => (
          <div key={i} className="phd-said" data-who={s.who}>
            <small>Lumi</small>
            <p className="phd-answer">{s.text}</p>
            {s.spent !== undefined ? <small className="phd-fine">Talking Pixels AI · about ${s.spent.toFixed(4)}</small> : null}
          </div>
        ))}
      </div>
      {problem ? <p className="phd-problem" role="alert">{problem}</p> : null}
      <div className="phd-row-end">
        <Button quiet disabled={busy} onClick={() => void summary()}><BookOpen aria-hidden="true" />{busy ? "Writing…" : "Write today's summary"}</Button>
        <Button onClick={onChat}><MessageSquare aria-hidden="true" />Chat with Lumi</Button>
      </div>
    </Panel>
  );
}

// ── Chat (6 Dec): Lumi remembers the rest of the chat ─────────────────────────────────────────────────────────────
/** Your chats with Lumi. Each answer is paid from its own budget; a job it raises waits under Waiting on you. */
function Chat({ onRaised }: { onRaised: () => void }) {
  const ledgerRead = useLedger();
  const ledger = ledgerRead && "ledger" in ledgerRead ? ledgerRead.digest : "";
  const auto = new URLSearchParams(location.hash.split("?")[1] ?? "").get("sample") === "1";
  const list = useLoad<{ chats: MasterChatRow[] }>("master/chats");
  const [chat, setChat] = useState<string>("new");
  const [turns, setTurns] = useState<MasterTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const open = async (id: string) => {
    setChat(id); setProblem(null);
    if (id === "new") { setTurns([]); return; }
    const r = await bridge().call<{ turns: MasterTurn[] }>("GET", `master/chats/${id}`);
    if (r.ok) setTurns(r.data.turns); else setProblem(problemWords(r.problem));
  };
  const send = async (text: string) => {
    if (text.length < 2 || busy) return;
    setBusy(true); setProblem(null);
    const r = await bridge().call<MasterChatReply>("POST", "master/ask", { chat, question: text, ledger });
    setBusy(false);
    if (!r.ok) { setProblem(problemWords(r.problem)); return; }
    setQuestion("");
    setTurns((t) => [...t, ...r.data.said]);
    if (r.data.issueId) onRaised();
    if (chat === "new") { setChat(r.data.chat.id); list.reload(); }
  };
  const remove = async (id: string | "all") => {
    const r = await bridge().call<{ chats: MasterChatRow[] }>("DELETE", id === "all" ? "master/chats" : `master/chats/${id}`);
    if (!r.ok) { setProblem(problemWords(r.problem)); return; }
    list.set(r.data);
    if (id === "all" || id === chat) { setChat("new"); setTurns([]); }
  };
  useEffect(() => {
    if (!auto || !list.data?.chats[0]) return;
    void open(list.data.chats[0].id);
    // Pictures only: opens the newest chat.
  }, [auto, list.data]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="phd-chat">
      <Panel title="Your chats" end={list.data?.chats.length ? <Button quiet danger onClick={() => void remove("all")}><Trash2 aria-hidden="true" />Delete all</Button> : null}>
        <Button onClick={() => void open("new")}><Plus aria-hidden="true" />New chat</Button>
        {!list.data ? <Loading problem={list.problem} onRetry={list.reload} /> : (
          <ul className="phd-chat-list">
            {list.data.chats.map((row) => (
              <li key={row.id} data-current={row.id === chat || undefined}>
                <button type="button" className="phd-chat-pick tps-f" onClick={() => void open(row.id)}><span>{row.title}</span><small>{when(row.updatedAt)}</small><FocusRing /></button>
                <Button quiet onClick={() => void remove(row.id)} aria-label={`Delete the chat ${row.title}`}><Trash2 aria-hidden="true" /></Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={chat === "new" ? "New chat" : list.data?.chats.find((row) => row.id === chat)?.title ?? "Chat"}
        note="Lumi remembers the rest of this chat. It never acts on its own: anything it should do waits under Waiting on you for your PIN.">
        <div className="phd-talk" aria-live="polite">
          {turns.map((t) => (
            <div key={t.id} className="phd-said" data-who={t.who === "you" ? "you" : "master"}>
              <small>{t.who === "you" ? "You" : "Lumi"}</small>
              <p className="phd-answer">{t.text}</p>
              {t.spentDollars !== undefined ? <small className="phd-fine">Talking Pixels AI · about ${t.spentDollars.toFixed(4)}</small> : null}
              {t.issueId ? <small className="phd-raised">Added to Waiting on you, for your approval.</small> : null}
            </div>
          ))}
        </div>
        {problem ? <p className="phd-problem" role="alert">{problem}</p> : null}
        <Field label="Your message to Lumi">
          <textarea rows={2} maxLength={2000} value={question} placeholder="What needs my attention today?" onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(question.trim()); } }} />
        </Field>
        <div className="phd-row-end">
          <Button disabled={busy || question.trim().length < 2} onClick={() => void send(question.trim())}><Send aria-hidden="true" />{busy ? "Thinking…" : "Send"}</Button>
        </div>
      </Panel>
    </div>
  );
}

function LedgerPanel({ read }: { read: LedgerRead | null }) {
  if (!read) return <Panel title="Studio Ledger"><p className="phd-fine">Reading…</p></Panel>;
  if ("missing" in read) return <Panel title="Studio Ledger"><p className="phd-fine">The Studio Ledger isn't at {read.missing} on this PC, so Lumi can't see what's open there.</p></Panel>;
  const l: Ledger = read.ledger;
  return (
    <Panel title="Studio Ledger" note={`Read on this PC from ${l.folder}, ${when(l.readAt)}. Read only.`}>
      <div className="phd-ledger">
        <div>
          <h3>Work going on</h3>
          <ul className="tps-rows">{l.work.map((w) => <li key={w.chat}><span>{w.chat}</span><span className="phd-status" data-status={/waiting/i.test(w.status) ? "waiting" : /ready/i.test(w.status) ? "approved" : undefined}>{w.status}</span><small>{w.product}</small></li>)}</ul>
        </div>
        <div>
          <h3>Questions for you ({l.questions.length})</h3>
          <ul className="tps-rows">{l.questions.map((q) => <li key={q.number}><span>{q.number}. {q.question}</span><small>{q.date}</small></li>)}</ul>
        </div>
        <div>
          <h3>Newest decisions ({l.decisions.count} in all)</h3>
          <ul className="tps-rows">{l.decisions.newest.map((d) => <li key={d.id}><span><strong>{d.id}</strong> {d.title}</span><small>{d.date}</small></li>)}</ul>
        </div>
      </div>
    </Panel>
  );
}

// ── The inbox: one issue at a time ────────────────────────────────────────────────────────────────────────────────
function Inbox({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState<"waiting" | "done">("waiting");
  const list = useLoad<{ issues: MasterIssue[] }>(`master/issues?status=${status}`);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { if (list.data && !list.data.issues.some((i) => i.id === picked)) setPicked(list.data.issues[0]?.id ?? null); }, [list.data, picked]);
  const current = list.data?.issues.find((i) => i.id === picked) ?? null;
  const changed = () => { list.reload(); onChanged(); };
  return (
    <>
      <div className="phd-notice tps-glass" role="note">
        <Crown aria-hidden="true" />
        <p>Lumi never answers or acts on its own. It waits for you on each issue, and your OK covers only that one issue, never the next one like it.</p>
      </div>
      <Tabs label="Which issues" current={status} onPick={setStatus} tabs={[{ id: "waiting", label: "Waiting on you" }, { id: "done", label: "Settled" }]} />
      {!list.data ? <Loading problem={list.problem} onRetry={list.reload} /> : list.data.issues.length === 0 ? (
        <Panel><p className="phd-fine">{status === "waiting" ? "Nothing is waiting on you. New support questions, reports and site problems show up here." : "Nothing settled yet."}</p></Panel>
      ) : (
        <div className="phd-split">
          <ul className="tps-glass phd-inbox" aria-label="Issues">
            {list.data.issues.map((i) => (
              <li key={i.id}>
                <button type="button" className="phd-inbox-item tps-f" aria-current={i.id === picked ? "true" : undefined} onClick={() => setPicked(i.id)}>
                  <strong>{i.title}</strong><span>{i.detail}</span><small>{SOURCE_WORDS[i.source]} · {when(i.createdAt)}{i.result ? ` · ${i.result}` : ""}</small><FocusRing />
                </button>
              </li>
            ))}
          </ul>
          {current ? <Issue key={current.id} issue={current} onDone={changed} /> : null}
        </div>
      )}
    </>
  );
}

function Issue({ issue, onDone }: { issue: MasterIssue; onDone: () => void }) {
  const ready = issue.actions.filter((a) => a.ready);
  const later = issue.actions.filter((a) => !a.ready);
  const [suggestion, setSuggestion] = useState(issue.suggestion);
  const [action, setAction] = useState(() => ready.find((a) => a.id === issue.suggestion?.action)?.id ?? ready[0]?.id ?? "");
  const [text, setText] = useState(issue.suggestion?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ask = usePin();
  const auto = new URLSearchParams(location.hash.split("?")[1] ?? "").get("sample") === "1";
  const suggest = async () => {
    setBusy(true); setProblem(null);
    const r = await bridge().call<{ suggestion: { action: string; text: string } }>("POST", `master/issues/${issue.id}/suggest`);
    setBusy(false);
    if (!r.ok) { setProblem(problemWords(r.problem)); return; }
    setSuggestion(r.data.suggestion); setText(r.data.suggestion.text);
    if (ready.some((a) => a.id === r.data.suggestion.action)) setAction(r.data.suggestion.action);
  };
  useEffect(() => { if (auto && !issue.suggestion && issue.status === "waiting") void suggest(); }, [auto]);
  const decide = async (body: Record<string, unknown>) => {
    setProblem(null);
    const r = await ask((pin) => bridge().call("POST", `master/issues/${issue.id}`, body, pin));
    if (r.ok) onDone(); else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  const chosen = ready.find((a) => a.id === action);
  const suggestedLabel = issue.actions.find((a) => a.id === suggestion?.action)?.label;
  return (
    <Panel title={issue.title} note={`${SOURCE_WORDS[issue.source]}, found ${when(issue.createdAt)}`}>
      {issue.detail ? <blockquote className="phd-question">{issue.detail}</blockquote> : null}
      {issue.status !== "waiting" ? (
        <p className="phd-fine">{issue.result ?? "Settled."} {issue.decidedAt ? `(${when(issue.decidedAt)})` : ""}</p>
      ) : (
        <div className="phd-form">
          {suggestion ? (
            <p className="phd-fine">Lumi suggests: <strong>{suggestedLabel ?? "a note"}</strong>{suggestedLabel && !ready.some((a) => a.id === suggestion.action) ? " (not available yet)" : ""}. Change anything before you approve.</p>
          ) : (
            <div className="phd-row-end phd-row-start">
              <Button quiet disabled={busy} onClick={() => void suggest()}><PenLine aria-hidden="true" />{busy ? "Thinking…" : "Suggest what to do"}</Button>
              <span className="phd-fine">Uses its own budget. Nothing is done or sent.</span>
            </div>
          )}
          {ready.length > 1 ? <Choice label="What to do" value={action} onPick={setAction} options={ready.map((a) => ({ value: a.id, label: a.label, note: a.toSomeone ? "Goes to the person" : undefined }))} /> : null}
          {action !== "close_support" ? (
            <Field label={action === "reply_support" ? "The reply they'll get" : "Your note"} note={action === "reply_support" ? "They get this as a notification on Talking Pixels." : undefined}>
              <textarea rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
          ) : null}
          {later.length ? <p className="phd-fine">Comes once its admin route is ready: {later.map((a) => a.label).join(", ")}. Until then, do it in the admin area.</p> : null}
          {problem ? <p className="phd-problem" role="alert">{problem}</p> : null}
          <div className="phd-row-end">
            <Button quiet onClick={() => void decide({ action: "dismiss" })}><X aria-hidden="true" />Dismiss</Button>
            <Button disabled={!chosen || (action === "reply_support" && !text.trim())} onClick={() => void decide({ action: "approve", do: action, text })}>
              {chosen?.toSomeone ? <Send aria-hidden="true" /> : <Check aria-hidden="true" />}Approve: {chosen?.label ?? "nothing to approve yet"}
            </Button>
          </div>
        </div>
      )}
      <ul className="phd-history" aria-label="What happened">
        {issue.history.map((h, i) => <li key={i}><small>{HISTORY_WORDS[h.what] ?? h.what}{h.note ? `: ${h.note}` : ""} · {when(h.at)}</small></li>)}
      </ul>
    </Panel>
  );
}

const HISTORY_WORDS: Record<string, string> = {
  found: "Found", suggested: "Suggestion written", edited: "You changed the words", approved: "You approved it", done: "Done by Lumi for you",
  failed: "It didn't work", dismissed: "You dismissed it",
};

// ── Notes and budget ──────────────────────────────────────────────────────────────────────────────────────────────
function Notes() {
  const notes = useLoad<{ notes: MasterNote[] }>("master/notes");
  const settings = useLoad<MasterSettings>("master/settings");
  const [adding, setAdding] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const ask = usePin();
  const change = async (method: "POST" | "PATCH" | "DELETE", path: string, body: Record<string, unknown> = {}) => {
    setProblem(null);
    const r = await ask((pin) => bridge().call<{ notes: MasterNote[] }>(method, path, body, pin));
    if (r.ok) { notes.set(r.data as { notes: MasterNote[] }); return true; }
    if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
    return false;
  };
  return (
    <div className="phd-grid phd-grid-wide">
      <Panel title="What it remembers" note="Your decisions and preferences, given to Lumi with every answer. Read, change or remove any of them." end={
        notes.data?.notes.length ? <Button quiet danger onClick={() => void change("DELETE", "master/notes")}><Trash2 aria-hidden="true" />Wipe all</Button> : null
      }>
        {!notes.data ? <Loading problem={notes.problem} onRetry={notes.reload} /> : (
          <ul className="phd-notes">
            {notes.data.notes.map((n) => <NoteRow key={n.id} note={n} onSave={(text) => change("PATCH", `master/notes/${n.id}`, { note: text })} onRemove={() => void change("DELETE", `master/notes/${n.id}`)} />)}
          </ul>
        )}
        <Field label="Add a note">
          <textarea rows={2} maxLength={400} value={adding} placeholder="Always sign off support replies as Talking Pixels." onChange={(e) => setAdding(e.target.value)} />
        </Field>
        {problem ? <p className="phd-problem" role="alert">{problem}</p> : null}
        <div className="phd-row-end"><Button disabled={!adding.trim()} onClick={() => void change("POST", "master/notes", { note: adding.trim() }).then((ok) => { if (ok) setAdding(""); })}>Remember this</Button></div>
      </Panel>
      <Budget settings={settings.data} problem={settings.problem} onRetry={settings.reload} />
    </div>
  );
}

function NoteRow({ note, onSave, onRemove }: { note: MasterNote; onSave: (text: string) => Promise<boolean>; onRemove: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <li className="phd-note">
      {editing === null ? <p>{note.note}</p> : <textarea rows={2} maxLength={400} value={editing} aria-label="The note" onChange={(e) => setEditing(e.target.value)} />}
      <div className="phd-inline">
        {editing === null ? <Button quiet onClick={() => setEditing(note.note)}>Edit</Button>
          : <Button quiet disabled={!editing.trim()} onClick={() => void onSave(editing.trim()).then((ok) => { if (ok) setEditing(null); })}>Save</Button>}
        <Button quiet onClick={onRemove} aria-label="Remove this note"><Trash2 aria-hidden="true" /></Button>
      </div>
    </li>
  );
}

/** Shown, not changed: you set the budget in your own copy of Talking Pixels Studio, Owner > Tool spending (D45, D46). */
function Budget({ settings, problem, onRetry }: { settings?: MasterSettings; problem?: string; onRetry: () => void }) {
  if (!settings) return <Loading problem={problem} onRetry={onRetry} />;
  const cap = settings.settings.monthlyCapDollars;
  return (
    <Panel title="Its own budget" note="Lumi always uses Talking Pixels AI, paid from this monthly budget. It's kept apart from everyone else's Pixel Helper limits. When it's used up, it stops and says so.">
      <Bar label="This month" spent={settings.spentMonthDollars} cap={cap} />
      {!settings.ready ? <p className="phd-problem">The AI key isn't set on the server, so it can't answer yet.</p> : null}
      <p>To change the budget, open your own copy of Talking Pixels Studio, then Owner, then Tool spending. Only you have it there.</p>
    </Panel>
  );
}
