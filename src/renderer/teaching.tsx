// Teaching: what Pixel Helper may learn from, the approval line (nothing learned is used until it's approved),
// every lesson with where it came from and an undo, and a test bench that puts a Guide answer next to an AI answer.
import { useState } from "react";
import { Check, FlaskConical, Pin, Plus, RotateCcw, X } from "lucide-react";
import { TOOLS, type BenchAnswer, type HelperDefaults, type Lesson, type LessonAction, type LessonSource, type ToolId } from "../shared/api.ts";
import { TOOL_NAMES } from "../shared/greeting.ts";
import { AnswerLabel, bridge, Button, Choice, Field, Loading, Panel, problemWords, Tabs, Toggle, useLoad, usePin, when, WordList } from "./ui.tsx";

type Sub = "approval" | "lessons" | "sources" | "bench";
export const SOURCE_WORDS: Record<LessonSource, string> = {
  manual: "Tool manual", own: "Your own answer", staff_reply: "Staff reply", forum: "Answered forum thread",
};
const STATUS_WORDS = { waiting: "Waiting for approval", approved: "In use", turned_down: "Turned down" } as const;
const toolName = (t: ToolId | "all") => (t === "all" ? "Everywhere" : TOOL_NAMES[t]);

export function Teaching({ sub, onSub }: { sub: string; onSub: (s: string) => void }) {
  const tab = (["approval", "lessons", "sources", "bench"].includes(sub.split("?")[0]) ? sub : "approval") as Sub;
  const waiting = useLoad<{ lessons: Lesson[] }>("lessons?status=waiting");
  return (
    <>
      <div className="tps-head phd-head"><div><p className="tps-eyebrow">Teaching</p><h1>What Pixel Helper knows</h1></div></div>
      <Tabs label="Teaching" current={tab} onPick={onSub} tabs={[
        { id: "approval", label: "Approval line", count: waiting.data?.lessons.length },
        { id: "lessons", label: "All lessons" }, { id: "sources", label: "Sources" }, { id: "bench", label: "Test bench" },
      ]} />
      {tab === "approval" ? <Approval list={waiting} /> : null}
      {tab === "lessons" ? <Lessons /> : null}
      {tab === "sources" ? <Sources /> : null}
      {tab === "bench" ? <Bench /> : null}
    </>
  );
}

function useLessonAction(after: () => void) {
  const ask = usePin();
  const [problem, setProblem] = useState<string | null>(null);
  const act = async (id: string, action: LessonAction | "edit", extra: Record<string, unknown> = {}) => {
    setProblem(null);
    const r = await ask((pin) => bridge().call("PATCH", `lessons/${id}`, { action, ...extra }, pin));
    if (r.ok) after(); else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  return { act, problem };
}

function LessonCard({ lesson, onAct, editable }: { lesson: Lesson; onAct: (action: LessonAction | "edit", extra?: Record<string, unknown>) => void; editable?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState(lesson.answer);
  const [question, setQuestion] = useState(lesson.question);
  return (
    <article className="phd-lesson tps-glass" data-status={lesson.status}>
      <header>
        <span className="phd-source">{SOURCE_WORDS[lesson.source]}{lesson.sourceNote ? ` · ${lesson.sourceNote}` : ""}</span>
        <span className="phd-where">{toolName(lesson.tool)}</span>
        <span className="phd-status" data-status={lesson.status}>{STATUS_WORDS[lesson.status]}</span>
        {lesson.pinned ? <span className="phd-status" data-status="pinned"><Pin aria-hidden="true" />Pinned</span> : null}
      </header>
      {editing ? (
        <div className="phd-form">
          <Field label="Question"><input value={question} maxLength={300} onChange={(e) => setQuestion(e.target.value)} /></Field>
          <Field label="Answer"><textarea rows={5} maxLength={4000} value={answer} onChange={(e) => setAnswer(e.target.value)} /></Field>
        </div>
      ) : (
        <><h3>{lesson.question}</h3><p className="phd-answer">{lesson.answer}</p></>
      )}
      <footer>
        <small>Added {when(lesson.createdAt)}{lesson.createdBy ? ` by ${lesson.createdBy}` : ""}{lesson.decidedAt ? ` · ${lesson.status === "turned_down" ? "turned down" : "approved"} ${when(lesson.decidedAt)}${lesson.decidedBy ? ` by ${lesson.decidedBy}` : ""}` : ""}</small>
        <div className="phd-row-end">
          {editing ? <>
            <Button quiet onClick={() => { setEditing(false); setAnswer(lesson.answer); setQuestion(lesson.question); }}>Cancel</Button>
            <Button onClick={() => { onAct("edit", { question, answer }); setEditing(false); }}>Save the wording</Button>
          </> : <>
            {editable ? <Button quiet onClick={() => setEditing(true)}>Edit</Button> : null}
            {lesson.status === "waiting" ? <>
              <Button quiet onClick={() => onAct("turn_down")}><X aria-hidden="true" />Turn down</Button>
              <Button onClick={() => onAct("approve")}><Check aria-hidden="true" />Approve</Button>
            </> : <Button quiet onClick={() => onAct("undo")} title="Takes it out of use and puts it back in the approval line"><RotateCcw aria-hidden="true" />Undo</Button>}
          </>}
        </div>
      </footer>
    </article>
  );
}

function Approval({ list }: { list: ReturnType<typeof useLoad<{ lessons: Lesson[] }>> }) {
  const { act, problem } = useLessonAction(list.reload);
  if (!list.data) return <Loading problem={list.problem} onRetry={list.reload} />;
  return (
    <div className="phd-stack">
      <p className="phd-explain">Nothing Pixel Helper learns is used until it's approved here. Approved lessons are used for Guide answers and given to AI answers as facts. Edit the wording before approving if it needs it.</p>
      {problem ? <p className="phd-problem">{problem}</p> : null}
      {list.data.lessons.length === 0
        ? <Panel><p className="phd-fine">The approval line is empty. New lessons come from support replies, your own answers and the sources you turn on.</p></Panel>
        : list.data.lessons.map((l) => <LessonCard key={l.id} lesson={l} editable onAct={(a, extra) => void act(l.id, a, extra)} />)}
    </div>
  );
}

function Lessons() {
  const [tool, setTool] = useState<ToolId | "all" | "any">("any");
  const [status, setStatus] = useState<"approved" | "turned_down" | "any">("approved");
  const query = new URLSearchParams();
  if (tool !== "any") query.set("tool", tool);
  if (status !== "any") query.set("status", status);
  const list = useLoad<{ lessons: Lesson[] }>(`lessons?${query}`);
  const { act, problem } = useLessonAction(list.reload);
  const [adding, setAdding] = useState(false);
  return (
    <div className="phd-stack">
      <div className="phd-filters tps-glass">
        <Field label="Tool"><select value={tool} onChange={(e) => setTool(e.target.value as typeof tool)}><option value="any">Every tool</option><option value="all">For everywhere</option>{TOOLS.map((t) => <option key={t} value={t}>{TOOL_NAMES[t]}</option>)}</select></Field>
        <Field label="Showing"><select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="approved">In use</option><option value="turned_down">Turned down</option><option value="any">All</option></select></Field>
        <Button quiet onClick={() => setAdding(!adding)}><Plus aria-hidden="true" />Teach it something</Button>
      </div>
      {adding ? <NewLesson onDone={() => { setAdding(false); list.reload(); }} /> : null}
      {problem ? <p className="phd-problem">{problem}</p> : null}
      {!list.data ? <Loading problem={list.problem} onRetry={list.reload} />
        : list.data.lessons.length === 0 ? <Panel><p className="phd-fine">No lessons here yet.</p></Panel>
        : list.data.lessons.map((l) => <LessonCard key={l.id} lesson={l} onAct={(a, extra) => void act(l.id, a, extra)} />)}
    </div>
  );
}

/** Your own answer, taught as a lesson. It goes to the approval line like every other lesson. */
function NewLesson({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ question: "", answer: "", tool: "all" as ToolId | "all", words: [] as string[] });
  const [problem, setProblem] = useState<string | null>(null);
  const ask = usePin();
  const send = async () => {
    const r = await ask((pin) => bridge().call("POST", "lessons", { ...form, pinned: false }, pin));
    if (r.ok) onDone(); else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  return (
    <Panel title="Teach it something" note="Your own answer. It goes to the approval line first, like every lesson.">
      <div className="phd-form">
        <Field label="The question people ask"><input value={form.question} maxLength={300} onChange={(e) => setForm({ ...form, question: e.target.value })} /></Field>
        <Field label="The answer"><textarea rows={5} maxLength={4000} value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} /></Field>
        <Field label="Which tool"><select value={form.tool} onChange={(e) => setForm({ ...form, tool: e.target.value as ToolId | "all" })}><option value="all">Everywhere</option>{TOOLS.map((t) => <option key={t} value={t}>{TOOL_NAMES[t]}</option>)}</select></Field>
        <WordList label="Other words for it" words={form.words} placeholder="Other words people use for this" onChange={(w) => setForm({ ...form, words: w })} />
        {problem ? <p className="phd-problem">{problem}</p> : null}
        <div className="phd-row-end"><Button quiet onClick={onDone}>Cancel</Button><Button disabled={!form.question.trim() || !form.answer.trim()} onClick={() => void send()}>Send to the approval line</Button></div>
      </div>
    </Panel>
  );
}

function Sources() {
  const loaded = useLoad<{ defaults: HelperDefaults; version: string | null }>("defaults");
  const ask = usePin();
  const [problem, setProblem] = useState<string | null>(null);
  if (!loaded.data) return <Loading problem={loaded.problem} onRetry={loaded.reload} />;
  const sources = loaded.data.defaults.sources;
  const flip = async (key: keyof typeof sources, on: boolean) => {
    setProblem(null);
    const r = await ask((pin) => bridge().call<{ defaults: HelperDefaults; version: string | null }>("PATCH", "defaults", { defaults: { sources: { ...sources, [key]: on } }, version: loaded.data!.version }, pin));
    if (r.ok) loaded.set(r.data as { defaults: HelperDefaults; version: string | null }); else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  return (
    <Panel title="Where Pixel Helper learns from" note="A source that's off is never used, and makes no new lessons. Turning one off takes its lessons out of use at once; turning it on again brings back the ones already approved.">
      <div className="phd-stack">
        <Toggle on={sources.manuals} onChange={(v) => void flip("manuals", v)} label="Tool manuals" note="The manuals written for each tool. Already checked, so used without the approval line." />
        <Toggle on={sources.ownAnswers} onChange={(v) => void flip("ownAnswers", v)} label="Your own answers" note="Lessons you and staff write here." />
        <Toggle on={sources.staffReplies} onChange={(v) => void flip("staffReplies", v)} label="Staff replies" note="Replies on the Support desk that you mark as a lesson." />
        <Toggle on={sources.forum} onChange={(v) => void flip("forum", v)} label="Answered forum threads" note="Discussion threads with a marked answer become lesson ideas in the approval line." />
      </div>
      {problem ? <p className="phd-problem">{problem}</p> : null}
    </Panel>
  );
}

function BenchResult({ title, answer, label }: { title: string; answer: BenchAnswer | null; label: "guide" | "ai" }) {
  return (
    <Panel title={title} end={<AnswerLabel by={label} />}>
      {!answer ? <p className="phd-fine">Not asked yet.</p>
        : answer.kind === "none" ? <p className="phd-fine">{answer.why}</p>
        : <>
          <p className="phd-answer">{answer.text}</p>
          <small className="phd-fine">{answer.kind === "guide" ? `From: ${answer.from}` : `Talking Pixels AI · about $${answer.estimatedCostDollars.toFixed(4)}`}</small>
        </>}
    </Panel>
  );
}

function Bench() {
  const sample = new URLSearchParams(location.hash.split("?")[1] ?? "").get("sample") === "1";
  const [question, setQuestion] = useState(sample ? "How do I add a second level to my RealmBuilder game?" : "");
  const [tool, setTool] = useState<ToolId>("realmbuilder");
  const [skill, setSkill] = useState<"new" | "some" | "experienced">("new");
  const [guide, setGuide] = useState<BenchAnswer | null>(null);
  const [ai, setAi] = useState<BenchAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (withAi: boolean) => {
    setBusy(true); setProblem(null);
    const r = await bridge().call<{ guide: BenchAnswer; ai: BenchAnswer | null }>("POST", "bench", { question, tool, skill, ai: withAi });
    setBusy(false);
    if (r.ok) { setGuide(r.data.guide); if (withAi) setAi(r.data.ai); } else setProblem(problemWords(r.problem));
  };
  const [ran, setRan] = useState(false);
  if (sample && !ran) { setRan(true); void run(true); }
  return (
    <div className="phd-stack">
      <Panel title="Test bench" note="Ask a question the way someone would, and see what Guide and On would answer, side by side. Asking On uses real credits, counted like any other AI answer.">
        <div className="phd-form">
          <Field label="Question"><textarea rows={2} maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
          <div className="phd-pair">
            <Field label="Asked in"><select value={tool} onChange={(e) => setTool(e.target.value as ToolId)}>{TOOLS.map((t) => <option key={t} value={t}>{TOOL_NAMES[t]}</option>)}</select></Field>
            <div className="phd-field"><span className="phd-field-label">Asked by someone who is</span>
              <Choice label="Skill level" value={skill} onPick={setSkill} options={[{ value: "new", label: "New" }, { value: "some", label: "Some experience" }, { value: "experienced", label: "Experienced" }]} />
            </div>
          </div>
          {problem ? <p className="phd-problem">{problem}</p> : null}
          <div className="phd-row-end">
            <Button quiet disabled={busy || !question.trim()} onClick={() => void run(false)}><FlaskConical aria-hidden="true" />Guide answer only</Button>
            <Button disabled={busy || !question.trim()} onClick={() => void run(true)}>Compare Guide and On (uses credits)</Button>
          </div>
        </div>
      </Panel>
      <div className="phd-bench">
        <BenchResult title="Guide" answer={guide} label="guide" />
        <BenchResult title="On" answer={ai} label="ai" />
      </div>
    </div>
  );
}
