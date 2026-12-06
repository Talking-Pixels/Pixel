// Support desk: questions people sent to a person, and your replies. The person gets the reply as a notification
// on Talking Pixels. A reply can also become a lesson, which goes to the approval line.
import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import type { SupportRequest } from "../shared/api.ts";
import { TOOL_NAMES } from "../shared/greeting.ts";
import { bridge, Button, Field, FocusRing, Loading, Panel, problemWords, Tabs, Toggle, useLoad, usePin, when } from "./ui.tsx";

export function Support() {
  const [status, setStatus] = useState<"open" | "answered" | "closed">("open");
  const list = useLoad<{ requests: SupportRequest[] }>(`support?status=${status}`);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { if (list.data && !list.data.requests.some((r) => r.id === picked)) setPicked(list.data.requests[0]?.id ?? null); }, [list.data, picked]);
  const current = list.data?.requests.find((r) => r.id === picked) ?? null;
  return (
    <>
      <div className="tps-head phd-head"><div><p className="tps-eyebrow">Support desk</p><h1>Questions sent to a person</h1></div></div>
      <Tabs label="Which questions" current={status} onPick={setStatus} tabs={[{ id: "open", label: "Waiting for a reply" }, { id: "answered", label: "Answered" }, { id: "closed", label: "Closed" }]} />
      {!list.data ? <Loading problem={list.problem} onRetry={list.reload} /> : list.data.requests.length === 0 ? (
        <Panel><p className="phd-fine">{status === "open" ? "Nobody is waiting. Questions people send to a person show up here." : "Nothing here yet."}</p></Panel>
      ) : (
        <div className="phd-split">
          <ul className="tps-glass phd-inbox" aria-label="Questions">
            {list.data.requests.map((r) => (
              <li key={r.id}>
                <button type="button" className="phd-inbox-item tps-f" aria-current={r.id === picked ? "true" : undefined} onClick={() => setPicked(r.id)}>
                  <strong>{r.asker.name}</strong><span>{r.question}</span><small>{TOOL_NAMES[r.tool]} · {when(r.askedAt)}</small><FocusRing />
                </button>
              </li>
            ))}
          </ul>
          {current ? <Reply key={current.id} request={current} onDone={list.reload} /> : null}
        </div>
      )}
    </>
  );
}

function Reply({ request, onDone }: { request: SupportRequest; onDone: () => void }) {
  const [reply, setReply] = useState("");
  const [lesson, setLesson] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const ask = usePin();
  const send = async (action: "reply" | "close") => {
    setProblem(null);
    const r = await ask((pin) => bridge().call("POST", `support/${request.id}`, action === "reply" ? { action, reply, makeLesson: lesson } : { action }, pin));
    if (r.ok) onDone(); else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  return (
    <Panel title={request.asker.name} note={`Asked in ${TOOL_NAMES[request.tool]}, ${when(request.askedAt)}`}>
      <blockquote className="phd-question">{request.question}</blockquote>
      {request.reply ? (
        <div className="phd-replied">
          <p className="phd-answer">{request.reply}</p>
          <small>Replied by {request.repliedBy ?? "staff"}, {when(request.repliedAt)}{request.lessonId ? " · sent to the approval line as a lesson" : ""}</small>
        </div>
      ) : request.status === "open" ? (
        <div className="phd-form">
          <Field label="Your reply" note="They get this as a notification on Talking Pixels, in plain words.">
            <textarea rows={6} maxLength={4000} value={reply} onChange={(e) => setReply(e.target.value)} />
          </Field>
          <Toggle on={lesson} onChange={setLesson} label="Also teach this to Pixel Helper" note="The question and your reply go to the approval line. Nothing is used until it's approved." />
          {problem ? <p className="phd-problem">{problem}</p> : null}
          <div className="phd-row-end">
            <Button quiet onClick={() => void send("close")}>Close without a reply</Button>
            <Button disabled={!reply.trim()} onClick={() => void send("reply")}><Send aria-hidden="true" />Send reply</Button>
          </div>
        </div>
      ) : <p className="phd-fine">Closed without a reply.</p>}
    </Panel>
  );
}
