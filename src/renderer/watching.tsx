// Watching: questions, Guide answers against AI answers, and spend. Read-only. The master switch and the budgets
// are changed only by the site owner, in Talking Pixels Studio under Owner > Tool spending (D46); this only shows them.
import { Info } from "lucide-react";
import type { Totals, Watch } from "../shared/api.ts";
import { AnswerLabel, Button, Loading, Panel, useLoad, when } from "./ui.tsx";

const MODE_WORDS = { off: "Off: no answers", guide: "Guide: built-in and learned answers only", on: "On: AI answers using credits" } as const;
const ON_FOR = { owner: "the site owner only", staff: "staff only", testers: "testers", everyone: "everyone" } as const;
const money = (n: number) => `$${n.toFixed(2)}`;

function Split({ totals }: { totals: Totals }) {
  const all = Math.max(1, totals.guideAnswers + totals.paidAnswers + totals.unanswered);
  const part = (n: number) => `${(n / all) * 100}%`;
  return (
    <div className="phd-split-bar" role="img" aria-label={`${totals.guideAnswers} Guide answers, ${totals.paidAnswers} AI answers, ${totals.unanswered} with no answer`}>
      <span data-by="guide" style={{ width: part(totals.guideAnswers) }} />
      <span data-by="ai" style={{ width: part(totals.paidAnswers) }} />
      <span data-by="none" style={{ width: part(totals.unanswered) }} />
    </div>
  );
}

function Numbers({ title, totals, cap, reached }: { title: string; totals: Totals; cap: number; reached: boolean }) {
  return (
    <Panel title={title}>
      <div className="phd-stats">
        <div><strong>{totals.questions}</strong><span>Questions</span></div>
        <div><strong>{totals.guideAnswers}</strong><span><AnswerLabel by="guide" /></span></div>
        <div><strong>{totals.paidAnswers}</strong><span><AnswerLabel by="ai" /></span></div>
        <div><strong>{totals.unanswered}</strong><span>No answer</span></div>
      </div>
      <Split totals={totals} />
      <div className="phd-spend">
        <span>Estimated spend <strong>{money(totals.estimatedSpendDollars)}</strong> of {money(cap)}</span>
        <div className="tps-bar" aria-hidden="true"><span style={{ ["--fill" as string]: `${Math.min(100, (totals.estimatedSpendDollars / Math.max(cap, 0.01)) * 100)}%` }} /></div>
        {reached ? <span className="phd-status" data-status="turned_down">Limit reached: On answers are paused, and people are told why</span> : null}
      </div>
    </Panel>
  );
}

export function Watching({ onGo }: { onGo: (place: string, sub: string) => void }) {
  const w = useLoad<Watch>("watch");
  if (!w.data) return <Loading problem={w.problem} onRetry={w.reload} />;
  const d = w.data;
  return (
    <>
      <div className="tps-head phd-head">
        <div><p className="tps-eyebrow">Watching</p><h1>How Pixel Helper is doing</h1></div>
        <Button quiet onClick={w.reload}>Refresh</Button>
      </div>
      <div className="phd-notice tps-glass" role="note">
        <Info aria-hidden="true" />
        <p>The master switch, who gets AI answers, the limits and which AI answers are changed only by the site owner, in Talking Pixels Studio under Owner, then Tool spending. Here you can only see them.</p>
      </div>
      <div className="phd-grid">
        <div className="phd-stack phd-col">
        <Panel title="Master switch">
          <p className="phd-big">{MODE_WORDS[d.master.mode]}</p>
          <ul className="phd-facts">
            <li>AI answers for <strong>{ON_FOR[d.master.onFor]}</strong></li>
            <li><strong>{d.master.dailyQuestions}</strong> AI questions per person per day</li>
            <li>Limits: <strong>{money(d.master.dailyCapDollars)}</strong> a day, <strong>{money(d.master.monthlyCapDollars)}</strong> a month</li>
            <li>{d.paidReady ? "The AI key is set on the server." : "The AI key isn't set on the server, so On can't answer."}</li>
          </ul>
        </Panel>
        <Panel title="Waiting on you">
          <div className="phd-stack">
            <Button quiet onClick={() => onGo("teaching", "approval")}><strong>{d.waiting.lessons}</strong>&nbsp;lessons in the approval line</Button>
            <Button quiet onClick={() => onGo("support", "")}><strong>{d.waiting.support}</strong>&nbsp;questions for a person</Button>
          </div>
        </Panel>
        </div>
        <Numbers title="Today" totals={d.today} cap={d.master.dailyCapDollars} reached={d.caps.dailyReached} />
        <Numbers title="This month" totals={d.month} cap={d.master.monthlyCapDollars} reached={d.caps.monthlyReached} />
      </div>
      <Panel title="Latest questions" note="What people asked, and who answered. Newest first.">
        <ul className="tps-rows phd-recent">
          {d.recent.map((q) => (
            <li key={q.id}><span className="phd-recent-q">{q.question}</span><AnswerLabel by={q.answeredBy} /><small>{q.asker ?? "Someone"} · {q.tool} · {when(q.at)}</small></li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
