// Small shared pieces for the screens, drawn with the shared style's classes (studio.css) plus app.css.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Lock } from "lucide-react";
import type { ApiResult, Colour, Face } from "../shared/api.ts";
import type { Bridge } from "../shared/types.ts";

declare global { interface Window { pixelHelper: Bridge } }
export const bridge = () => window.pixelHelper;

export function FocusRing() { return <span className="tps-ring" aria-hidden="true" />; }

export function Button({ quiet, danger, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { quiet?: boolean; danger?: boolean }) {
  return (
    <button type="button" {...rest} className={`tps-button tps-f${quiet ? " tps-button-quiet" : ""}${danger ? " phd-danger" : ""}${className ? ` ${className}` : ""}`}>
      {children}<FocusRing />
    </button>
  );
}

export function Chip({ on, onClick, children, role = "switch" }: { on: boolean; onClick: () => void; children: ReactNode; role?: "switch" | "radio" }) {
  return (
    <button type="button" role={role} aria-checked={on} className="tps-chip tps-f" onClick={onClick}>
      {children}<FocusRing />
    </button>
  );
}

/** A row of choices where exactly one is picked. */
export function Choice<T extends string>({ value, options, onPick, label }: { value: T; options: { value: T; label: string; note?: string }[]; onPick: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="phd-choices">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className="tps-chip tps-chip-big tps-f" onClick={() => onPick(o.value)}>
          <span className="tps-chip-name">{o.label}</span>
          {o.note ? <span className="tps-chip-note">{o.note}</span> : null}
          <FocusRing />
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label, note }: { on: boolean; onChange: (on: boolean) => void; label: string; note?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="phd-toggle tps-f" onClick={() => onChange(!on)}>
      <span className="phd-toggle-track" aria-hidden="true"><span /></span>
      <span className="phd-toggle-words"><strong>{label}</strong>{note ? <small>{note}</small> : null}</span>
      <span className="phd-toggle-state">{on ? "On" : "Off"}</span>
      <FocusRing />
    </button>
  );
}

export function Field({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <label className="phd-field">
      <span className="phd-field-label">{label}</span>
      {children}
      {note ? <span className="phd-field-note">{note}</span> : null}
    </label>
  );
}

export function Panel({ title, note, children, end }: { title?: string; note?: string; children: ReactNode; end?: ReactNode }) {
  return (
    <section className="tps-glass phd-panel">
      {title ? <header className="phd-panel-head"><div><h2>{title}</h2>{note ? <p>{note}</p> : null}</div>{end}</header> : null}
      {children}
    </section>
  );
}

/** Guide answers and AI answers are always labelled (D42). */
export function AnswerLabel({ by }: { by: "guide" | "model" | "ai" | "none" }) {
  const words = by === "guide" ? "Guide answer" : by === "none" ? "No answer yet" : "AI answer";
  return <span className="phd-label" data-by={by === "model" ? "ai" : by}>{words}</span>;
}

export const HELPER_INK: Record<Colour, string> = { blue: "#2F5BEA", magenta: "#E020A8", gold: "#F5B800", mint: "#1FBF8F", violet: "#8B5CF6", coral: "#FF6B5B" };
export const COLOUR_NAMES: Record<Colour, string> = { blue: "Blue", magenta: "Magenta", gold: "Gold", mint: "Mint", violet: "Violet", coral: "Coral" };
export const FACE_NAMES: Record<Face, string> = { bot: "Bot", ghost: "Ghost", cat: "Cat", cube: "Cube", star: "Star", blob: "Blob" };
/** The same eight-by-eight faces the Platform draws (lib/helper/appearance.ts). */
const FACE_ROWS: Record<Face, string[]> = {
  bot: ["..1111..", ".111111.", "11111111", "11.11.11", "11111111", "11.11.11", ".111111.", "..1..1.."],
  ghost: ["..1111..", ".111111.", "11111111", "1.1111.1", "11111111", "11111111", "11111111", "1.11.11."],
  cat: ["11....11", "111..111", "11111111", "1.1111.1", "11111111", "11.11.11", ".111111.", "..1..1.."],
  cube: ["11111111", "1......1", "1.11.1.1", "1......1", "1.1111.1", "1......1", "1......1", "11111111"],
  star: ["...11...", "...11...", ".111111.", "11111111", ".111111.", "..1111..", ".11..11.", "11....11"],
  blob: ["..1111..", ".111111.", "11.11.11", "11111111", "11111111", "1.1111.1", ".111111.", "..1111.."],
};
export function PixelFace({ face, colour, size = 48 }: { face: Face; colour: Colour; size?: number }) {
  const rows = FACE_ROWS[face] ?? FACE_ROWS.bot;
  return (
    <svg viewBox="0 0 8 8" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true" className="phd-face">
      {rows.flatMap((row, y) => [...row].map((c, x) => (c === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={HELPER_INK[colour]} /> : null)))}
    </svg>
  );
}

/** A list of words edited as chips: type, press Enter or Add. */
export function WordList({ words, onChange, placeholder, label }: { words: string[]; onChange: (w: string[]) => void; placeholder: string; label: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const w = draft.trim();
    if (w && !words.some((x) => x.toLowerCase() === w.toLowerCase())) onChange([...words, w].slice(0, 60));
    setDraft("");
  };
  return (
    <div className="phd-words">
      <ul aria-label={label}>
        {words.map((w) => (
          <li key={w}><span>{w}</span><button type="button" aria-label={`Remove ${w}`} onClick={() => onChange(words.filter((x) => x !== w))}>×</button></li>
        ))}
      </ul>
      <div className="phd-inline">
        <input value={draft} placeholder={placeholder} maxLength={60} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <Button quiet onClick={add} disabled={!draft.trim()}>Add</Button>
      </div>
    </div>
  );
}

export function when(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** The plain sentence for a Platform failure. */
export function problemWords(problem: { error: string; message?: string; status: number }): string {
  if (problem.message) return problem.message;
  switch (problem.error) {
    case "offline": return "Can't reach Talking Pixels just now. Try again in a moment.";
    case "signed_out": return "You've been signed out. Sign in again.";
    case "not_allowed": return "The owner hasn't let this account use Pixel Helper's program.";
    case "staff_only": return "Only the owner and staff can use this program.";
    case "changed_elsewhere": return "Someone else changed this while you were working. Load it again, then make your change.";
    case "pin_wrong": return "That PIN isn't right.";
    case "pin_locked": return "Too many wrong tries. Your PIN is locked for 15 minutes.";
    default: return `That didn't work (${problem.error}).`;
  }
}

// ---- The PIN: every change carries it. Asked once, then kept in the program's memory for five minutes. ----
type Ask = (run: (pin?: string) => Promise<ApiResult<unknown>>) => Promise<ApiResult<unknown>>;
const PinContext = createContext<Ask>(async (run) => run());
export const usePin = () => useContext(PinContext);

export function PinKeeper({ children, startOpen }: { children: ReactNode; startOpen?: boolean }) {
  const [asking, setAsking] = useState<null | { problem?: string; done: (pin: string | null) => void }>(
    startOpen ? { done: () => {} } : null,
  );
  // Pictures move between screens without reloading, so this follows the address too.
  useEffect(() => { if (startOpen) setAsking((now) => now ?? { done: () => {} }); }, [startOpen]);
  const ask = useCallback<Ask>(async (run) => {
    let result = await run();
    // Asked until the PIN works or the person cancels. A locked PIN stops at once.
    let problem: string | undefined;
    while (!result.ok && (result.problem.error === "pin_required" || result.problem.error === "pin_wrong")) {
      if (result.problem.error === "pin_wrong") problem = "That PIN isn't right. Try again.";
      const pin = await new Promise<string | null>((done) => setAsking({ problem, done }));
      setAsking(null);
      if (pin === null) return result;
      result = await run(pin);
    }
    return result;
  }, []);
  return (
    <PinContext.Provider value={ask}>
      {children}
      {asking ? <PinSheet problem={asking.problem} onDone={asking.done} /> : null}
    </PinContext.Provider>
  );
}

function PinSheet({ problem, onDone }: { problem?: string; onDone: (pin: string | null) => void }) {
  const [pin, setPin] = useState("");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  return (
    <div className="tps-scrim" role="presentation" onKeyDown={(e) => { if (e.key === "Escape") onDone(null); }}>
      <form className="tps-sheet tps-glass phd-pin" role="dialog" aria-modal="true" aria-labelledby="pin-title" onSubmit={(e) => { e.preventDefault(); if (pin.trim()) onDone(pin.trim()); }}>
        <div className="phd-pin-icon"><Lock aria-hidden="true" /></div>
        <h2 id="pin-title">Type your PIN</h2>
        <p>Every change to Pixel Helper needs your sign-in PIN. It's kept in this program's memory for five minutes, then asked for again.</p>
        <input ref={box} className="phd-pin-box" type="password" inputMode="numeric" autoComplete="off" maxLength={12} value={pin} onChange={(e) => setPin(e.target.value)} aria-label="Your PIN" />
        {problem ? <p className="phd-problem" role="alert">{problem}</p> : null}
        <div className="phd-row-end">
          <Button quiet onClick={() => onDone(null)}>Cancel</Button>
          <Button type="submit" disabled={!pin.trim()}>Make the change</Button>
        </div>
      </form>
    </div>
  );
}

/** Load one route; `reload` reads it again. */
export function useLoad<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; problem?: string; loading: boolean }>({ loading: true });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    void bridge().call<T>("GET", path).then((r) => {
      if (!live) return;
      setState(r.ok ? { data: r.data, loading: false } : { problem: problemWords(r.problem), loading: false });
    });
    return () => { live = false; };
  }, [path, turn]);
  return { ...state, reload: () => setTurn((t) => t + 1), set: (data: T) => setState({ data, loading: false }) };
}

export function Loading({ problem, onRetry }: { problem?: string; onRetry?: () => void }) {
  if (problem) return <div className="tps-glass phd-panel phd-empty" role="alert"><p>{problem}</p>{onRetry ? <Button quiet onClick={onRetry}>Try again</Button> : null}</div>;
  return <div className="phd-empty" aria-busy="true"><p>Loading…</p></div>;
}

export function Tabs<T extends string>({ tabs, current, onPick, label }: { tabs: { id: T; label: string; count?: number }[]; current: T; onPick: (id: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="phd-tabs">
      {tabs.map((t) => (
        <button key={t.id} role="tab" type="button" aria-selected={current === t.id} className="phd-tab tps-f" onClick={() => onPick(t.id)}>
          {t.label}{t.count ? <span className="tps-count">{t.count}</span> : null}<FocusRing />
        </button>
      ))}
    </div>
  );
}
