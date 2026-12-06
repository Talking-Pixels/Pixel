// Personality: your defaults for everyone's Pixel Helper. Each person's own choices (name, face, colour, tone,
// greeting on or off, and the rest) sit on top of these, in every tool.
import { useEffect, useMemo, useState } from "react";
import { Pin, Plus, Trash2 } from "lucide-react";
import { COLOURS, FACES, TONES, TOOLS, type HelperDefaults, type Lesson, type Seasonal, type Tone, type ToolId } from "../shared/api.ts";
import { fillGreeting, PLACEHOLDERS, pickGreeting, TOOL_NAMES, validMonthDay } from "../shared/greeting.ts";
import { AnswerLabel, bridge, Button, Chip, Choice, COLOUR_NAMES, FACE_NAMES, Field, FocusRing, Loading, Panel, PixelFace, problemWords, Tabs, Toggle, useLoad, usePin, WordList } from "./ui.tsx";

type Loaded = { defaults: HelperDefaults; version: string | null };
type Sub = "look" | "greetings" | "wording" | "answers";
const TONE_WORDS: Record<Tone, { label: string; note: string }> = {
  friendly: { label: "Friendly", note: "Warm, a bit chatty" },
  brief: { label: "Brief", note: "Straight to the point" },
  playful: { label: "Playful", note: "Jokes, arcade energy" },
  formal: { label: "Formal", note: "Plain and professional" },
};
const newId = () => Math.random().toString(36).slice(2, 10);

export function Personality({ sub, onSub }: { sub: string; onSub: (s: string) => void }) {
  const loaded = useLoad<Loaded>("defaults");
  const [draft, setDraft] = useState<HelperDefaults | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const ask = usePin();
  useEffect(() => { if (loaded.data) setDraft(structuredClone(loaded.data.defaults)); }, [loaded.data]);
  const dirty = useMemo(() => !!draft && !!loaded.data && JSON.stringify(draft) !== JSON.stringify(loaded.data.defaults), [draft, loaded.data]);
  if (!loaded.data || !draft) return <Loading problem={loaded.problem} onRetry={loaded.reload} />;
  const tab = (["look", "greetings", "wording", "answers"].includes(sub) ? sub : "look") as Sub;
  const change = (patch: Partial<HelperDefaults>) => { setSaved(null); setDraft({ ...draft, ...patch }); };

  const save = async () => {
    setProblem(null);
    const result = await ask((pin) => bridge().call<Loaded>("PATCH", "defaults", { defaults: draft, version: loaded.data!.version }, pin));
    if (result.ok) { loaded.set(result.data as Loaded); setSaved("Saved. Every tool uses these from now on."); }
    else if (result.problem.error !== "pin_required") setProblem(problemWords(result.problem));
  };

  return (
    <>
      <div className="tps-head phd-head">
        <div><p className="tps-eyebrow">Personality</p><h1>Your defaults for everyone's helper</h1></div>
        <Preview defaults={draft} />
      </div>
      <Tabs label="Personality" current={tab} onPick={onSub} tabs={[
        { id: "look", label: "Name and look" }, { id: "greetings", label: "Greetings" },
        { id: "wording", label: "Tone and wording" }, { id: "answers", label: "Answers and suggestions" },
      ]} />
      {tab === "look" ? <Look draft={draft} change={change} /> : null}
      {tab === "greetings" ? <Greetings draft={draft} change={change} /> : null}
      {tab === "wording" ? <Wording draft={draft} change={change} /> : null}
      {tab === "answers" ? <Answers draft={draft} change={change} /> : null}
      {dirty || saved || problem ? (
        <div className="phd-savebar tps-glass" role="status">
          {problem ? <p className="phd-problem">{problem}</p> : saved && !dirty ? <p>{saved}</p> : <p>You have changes that aren't saved yet.</p>}
          {dirty ? <><Button quiet onClick={() => { setDraft(structuredClone(loaded.data!.defaults)); setProblem(null); }}>Undo changes</Button><Button onClick={() => void save()}>Save for everyone</Button></> : null}
        </div>
      ) : null}
    </>
  );
}

/** What someone sees the first time they open the helper on the website, with your defaults. */
function Preview({ defaults }: { defaults: HelperDefaults }) {
  const now = new Date();
  const helper = defaults.name.trim() || "Pixel Helper";
  const picked = pickGreeting(defaults, { tool: "website", firstTime: true, now });
  return (
    <div className="phd-preview tps-glass" aria-label="Preview">
      <PixelFace face={defaults.face} colour={defaults.colour} size={44} />
      <div><strong>{helper}</strong><p>{fillGreeting(picked.text, { name: "Sam", helper, tool: "website", now }) || "…"}</p></div>
    </div>
  );
}

type Edit = { draft: HelperDefaults; change: (patch: Partial<HelperDefaults>) => void };

function Look({ draft, change }: Edit) {
  return (
    <div className="phd-grid">
      <Panel title="Name" note="The default nickname. People can give theirs another name. Empty means Pixel Helper.">
        <Field label="Default name"><input value={draft.name} maxLength={24} placeholder="Pixel Helper" onChange={(e) => change({ name: e.target.value })} /></Field>
      </Panel>
      <Panel title="Face" note="The face people start with.">
        <div className="phd-faces" role="radiogroup" aria-label="Face">
          {FACES.map((f) => (
            <button key={f} type="button" role="radio" aria-checked={draft.face === f} className="phd-face-pick tps-f" onClick={() => change({ face: f })}>
              <PixelFace face={f} colour={draft.colour} size={40} /><span>{FACE_NAMES[f]}</span><FocusRing />
            </button>
          ))}
        </div>
      </Panel>
      <Panel title="Colour">
        <div className="phd-faces" role="radiogroup" aria-label="Colour">
          {COLOURS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={draft.colour === c} className="phd-face-pick tps-f" onClick={() => change({ colour: c })}>
              <PixelFace face={draft.face} colour={c} size={40} /><span>{COLOUR_NAMES[c]}</span><FocusRing />
            </button>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function GreetingBox({ label, value, onChange, note }: { label: string; value: string; onChange: (v: string) => void; note?: string }) {
  return (
    <Field label={label} note={note}>
      <textarea rows={2} maxLength={280} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function Greetings({ draft, change }: Edit) {
  const g = draft.greetings;
  const set = (patch: Partial<HelperDefaults["greetings"]>) => change({ greetings: { ...g, ...patch } });
  const [tool, setTool] = useState<ToolId>("realmbuilder");
  const [firstTime, setFirstTime] = useState(false);
  const now = new Date();
  const helper = draft.name.trim() || "Pixel Helper";
  const picked = pickGreeting(draft, { tool, firstTime, now });
  const season = (s: Seasonal, patch: Partial<Seasonal>) => set({ seasonal: g.seasonal.map((x) => (x.id === s.id ? { ...x, ...patch } : x)) });
  return (
    <div className="phd-grid phd-grid-wide">
      <Panel title="Default greeting" note={`What Pixel Helper says when it opens. You can use ${PLACEHOLDERS.join(", ")}. People can turn greetings off for themselves.`}>
        <GreetingBox label="The first time someone opens it" value={g.firstTime} onChange={(v) => set({ firstTime: v })} />
        <GreetingBox label="When they come back" value={g.returning} onChange={(v) => set({ returning: v })} />
      </Panel>
      <Panel title="Try it" note="Which greeting someone would see, and how it reads.">
        <Field label="Where they are">
          <select value={tool} onChange={(e) => setTool(e.target.value as ToolId)}>{TOOLS.map((t) => <option key={t} value={t}>{TOOL_NAMES[t]}</option>)}</select>
        </Field>
        <Toggle on={firstTime} onChange={setFirstTime} label="First time" />
        <div className="phd-bubble"><PixelFace face={draft.face} colour={draft.colour} size={36} /><p>{fillGreeting(picked.text, { name: "Sam", helper, tool, now }) || "(empty)"}</p></div>
        <p className="phd-fine">Using {picked.which}.</p>
      </Panel>
      <Panel title="For each tool" note="Leave one empty to use the default greeting there.">
        <div className="phd-two">
          {TOOLS.map((t) => (
            <GreetingBox key={t} label={t === "website" ? "The website" : TOOL_NAMES[t]} value={g.perTool[t] ?? ""} onChange={(v) => set({ perTool: { ...g.perTool, [t]: v } })} />
          ))}
        </div>
      </Panel>
      <Panel title="Seasonal greetings" note="Used instead of every other greeting between the two dates, each year. Dates are month-day, like 12-20." end={
        <Button quiet onClick={() => set({ seasonal: [...g.seasonal, { id: newId(), label: "New season", from: "12-20", to: "01-02", text: "" }].slice(0, 20) })}><Plus aria-hidden="true" />Add a season</Button>
      }>
        {g.seasonal.length === 0 ? <p className="phd-fine">No seasonal greetings yet.</p> : null}
        {g.seasonal.map((s) => (
          <div key={s.id} className="phd-season">
            <Field label="Name"><input value={s.label} maxLength={40} onChange={(e) => season(s, { label: e.target.value })} /></Field>
            <Field label="From" note={validMonthDay(s.from) ? undefined : "Use month-day, like 12-20"}><input value={s.from} maxLength={5} onChange={(e) => season(s, { from: e.target.value })} /></Field>
            <Field label="To" note={validMonthDay(s.to) ? undefined : "Use month-day, like 01-02"}><input value={s.to} maxLength={5} onChange={(e) => season(s, { to: e.target.value })} /></Field>
            <GreetingBox label="Greeting" value={s.text} onChange={(v) => season(s, { text: v })} />
            <Button quiet aria-label={`Remove ${s.label}`} onClick={() => set({ seasonal: g.seasonal.filter((x) => x.id !== s.id) })}><Trash2 aria-hidden="true" /></Button>
          </div>
        ))}
      </Panel>
    </div>
  );
}

function Wording({ draft, change }: Edit) {
  const flip = (t: Tone) => {
    const on = draft.tonesOffered.includes(t);
    const next = on ? draft.tonesOffered.filter((x) => x !== t) : [...draft.tonesOffered, t];
    if (next.length === 0 || (on && t === draft.tone)) return; // the default tone is always offered
    change({ tonesOffered: TONES.filter((x) => next.includes(x)) });
  };
  return (
    <div className="phd-grid phd-grid-wide">
      <Panel title="Default tone" note="Tone changes how Pixel Helper words things. It never changes a tip's own words, so a playful helper can't make a warning sound like a joke.">
        <Choice label="Default tone" value={draft.tone} onPick={(t) => change({ tone: t, tonesOffered: draft.tonesOffered.includes(t) ? draft.tonesOffered : TONES.filter((x) => x === t || draft.tonesOffered.includes(x)) })}
          options={TONES.map((t) => ({ value: t, ...TONE_WORDS[t] }))} />
        <h3 className="phd-sub">Tones people can pick</h3>
        <div className="phd-chips">{TONES.map((t) => <Chip key={t} on={draft.tonesOffered.includes(t)} onClick={() => flip(t)}>{TONE_WORDS[t].label}</Chip>)}</div>
      </Panel>
      <Panel title="House wording" note="Names Pixel Helper always writes exactly this way, in Guide answers and AI answers.">
        <WordList label="Always written this way" words={draft.houseWords} placeholder="Add a name, like RealmBuilder" onChange={(w) => change({ houseWords: w })} />
      </Panel>
      <Panel title="Words to avoid" note="AI answers use the word on the right instead." end={
        <Button quiet onClick={() => change({ avoidWords: [...draft.avoidWords, { word: "", instead: "" }].slice(0, 60) })}><Plus aria-hidden="true" />Add</Button>
      }>
        {draft.avoidWords.map((w, i) => (
          <div key={i} className="phd-pair">
            <Field label="Avoid"><input value={w.word} maxLength={60} onChange={(e) => change({ avoidWords: draft.avoidWords.map((x, j) => (j === i ? { ...x, word: e.target.value } : x)) })} /></Field>
            <Field label="Say instead"><input value={w.instead} maxLength={60} onChange={(e) => change({ avoidWords: draft.avoidWords.map((x, j) => (j === i ? { ...x, instead: e.target.value } : x)) })} /></Field>
            <Button quiet aria-label="Remove" onClick={() => change({ avoidWords: draft.avoidWords.filter((_, j) => j !== i) })}><Trash2 aria-hidden="true" /></Button>
          </div>
        ))}
      </Panel>
      <Panel title="Topics it won't help with" note="When a question is about one of these, Pixel Helper gives your polite reply instead of an answer." end={
        <Button quiet onClick={() => change({ refusedTopics: [...draft.refusedTopics, { id: newId(), topic: "", words: [], reply: "" }].slice(0, 30) })}><Plus aria-hidden="true" />Add a topic</Button>
      }>
        {draft.refusedTopics.length === 0 ? <p className="phd-fine">None yet.</p> : null}
        {draft.refusedTopics.map((t) => {
          const set = (patch: Partial<typeof t>) => change({ refusedTopics: draft.refusedTopics.map((x) => (x.id === t.id ? { ...x, ...patch } : x)) });
          return (
            <div key={t.id} className="phd-topic">
              <div className="phd-pair">
                <Field label="Topic"><input value={t.topic} maxLength={60} onChange={(e) => set({ topic: e.target.value })} /></Field>
                <Button quiet aria-label={`Remove ${t.topic}`} onClick={() => change({ refusedTopics: draft.refusedTopics.filter((x) => x.id !== t.id) })}><Trash2 aria-hidden="true" /></Button>
              </div>
              <WordList label="Words that mean this topic" words={t.words} placeholder="Add a word that means this topic" onChange={(w) => set({ words: w })} />
              <GreetingBox label="Polite reply" value={t.reply} onChange={(v) => set({ reply: v })} />
            </div>
          );
        })}
      </Panel>
    </div>
  );
}

function Answers({ draft, change }: Edit) {
  return (
    <div className="phd-grid phd-grid-wide">
      <Panel title="Answer length" note="For AI answers. Guide answers are the written answers as they are.">
        <Choice label="Answer length" value={draft.answerLength} onPick={(v) => change({ answerLength: v })} options={[
          { value: "short", label: "Short", note: "A few lines" }, { value: "medium", label: "Medium", note: "A short paragraph or steps" }, { value: "long", label: "Long", note: "Full walk-through" },
        ]} />
      </Panel>
      <Panel title="How often Guide suggests things" note="Tips Pixel Helper offers without being asked. People can choose less for themselves.">
        <Choice label="Suggestions" value={draft.suggest} onPick={(v) => change({ suggest: v })} options={[
          { value: "often", label: "Often", note: "Whenever a tip fits" }, { value: "sometimes", label: "Sometimes", note: "Now and then" }, { value: "asked", label: "Only when asked", note: "Never on its own" },
        ]} />
        <Toggle on={draft.quietWhileBuilding} onChange={(v) => change({ quietWhileBuilding: v })} label="Quiet while someone is building" note="No tips pop up in the middle of work" />
      </Panel>
      <Panel title="Send to a person" note="Lets people send a question to you and staff when Pixel Helper can't answer. It shows up on the Support desk.">
        <Toggle on={draft.sendToPerson} onChange={(v) => change({ sendToPerson: v })} label="Send to a person" />
      </Panel>
      <PinnedAnswers />
    </div>
  );
}

/** Pinned answers: your own words, used for their question before anything else. Saved straight away (PIN). */
function PinnedAnswers() {
  const list = useLoad<{ lessons: Lesson[] }>("lessons?pinned=1");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ question: "", answer: "", tool: "all" as ToolId | "all" });
  const [problem, setProblem] = useState<string | null>(null);
  const ask = usePin();
  const add = async () => {
    const r = await ask((pin) => bridge().call("POST", "lessons", { ...form, words: [], pinned: true }, pin));
    if (r.ok) { setAdding(false); setForm({ question: "", answer: "", tool: "all" }); list.reload(); }
    else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  const unpin = async (id: string) => {
    const r = await ask((pin) => bridge().call("PATCH", `lessons/${id}`, { action: "unpin" }, pin));
    if (r.ok) list.reload(); else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  return (
    <Panel title="Pinned answers" note="Your own answer to a question. It always wins, in Guide and On, ahead of anything learned." end={
      <Button quiet onClick={() => setAdding(!adding)}><Pin aria-hidden="true" />Pin an answer</Button>
    }>
      {adding ? (
        <div className="phd-form">
          <Field label="Question"><input value={form.question} maxLength={300} onChange={(e) => setForm({ ...form, question: e.target.value })} placeholder="How do I publish my game?" /></Field>
          <Field label="Answer"><textarea rows={4} maxLength={4000} value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} /></Field>
          <Field label="Where"><select value={form.tool} onChange={(e) => setForm({ ...form, tool: e.target.value as ToolId | "all" })}><option value="all">Everywhere</option>{TOOLS.map((t) => <option key={t} value={t}>{TOOL_NAMES[t]}</option>)}</select></Field>
          <div className="phd-row-end"><Button quiet onClick={() => setAdding(false)}>Cancel</Button><Button disabled={!form.question.trim() || !form.answer.trim()} onClick={() => void add()}>Pin it</Button></div>
        </div>
      ) : null}
      {problem ? <p className="phd-problem">{problem}</p> : null}
      {list.data ? (
        list.data.lessons.length === 0 ? <p className="phd-fine">No pinned answers yet.</p> : (
          <ul className="tps-rows">
            {list.data.lessons.map((l) => (
              <li key={l.id} className="phd-lesson-row">
                <div><strong>{l.question}</strong><p>{l.answer}</p><small><AnswerLabel by="guide" /> {l.tool === "all" ? "Everywhere" : TOOL_NAMES[l.tool]}</small></div>
                <Button quiet onClick={() => void unpin(l.id)}>Unpin</Button>
              </li>
            ))}
          </ul>
        )
      ) : <Loading problem={list.problem} />}
    </Panel>
  );
}
