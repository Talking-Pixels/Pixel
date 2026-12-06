// Settings: who is signed in, which staff may use this program (the owner chooses), and signing out.
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import type { DeskPerson, Me } from "../shared/api.ts";
import type { AppInfo } from "../shared/types.ts";
import { bridge, Button, Loading, Panel, problemWords, Toggle, useLoad, usePin } from "./ui.tsx";

export function Settings({ me }: { me: Me }) {
  const [info, setInfo] = useState<AppInfo | null>(null);
  useEffect(() => { void bridge().info().then(setInfo); }, []);
  return (
    <>
      <div className="tps-head phd-head"><div><p className="tps-eyebrow">Settings</p><h1>This program</h1></div></div>
      <div className="phd-grid">
        <Panel title="You">
          <ul className="phd-facts">
            <li>Signed in as <strong>{me.name}</strong> ({me.owner ? "owner" : "staff"})</li>
            <li>{me.pinSet ? "Your PIN is set up. Every change asks for it." : "Set up your sign-in PIN on the website first: changes here need it."}</li>
            {info ? <li>{info.remembers ? "This computer keeps you signed in, sealed by Windows." : "You sign in each time this program starts."}</li> : null}
          </ul>
          <Button quiet onClick={() => void bridge().signOut()}><LogOut aria-hidden="true" />Sign out</Button>
        </Panel>
        {me.owner ? <People /> : <Panel title="Who can use this program"><p className="phd-fine">The owner chooses which staff can use Pixel Helper's program.</p></Panel>}
        <Panel title="About">
          <ul className="phd-facts">
            <li>{__PRODUCT_NAME__} {info?.version ?? ""}</li>
            <li>Talks to {info?.site ?? "Talking Pixels"}</li>
            <li>Pixel Helper's knowledge, lessons, AI key and spending all stay on the Talking Pixels server. This program keeps none of them.</li>
          </ul>
        </Panel>
      </div>
    </>
  );
}

function People() {
  const list = useLoad<{ staff: (DeskPerson & { allowed: boolean })[] }>("people");
  const ask = usePin();
  const [problem, setProblem] = useState<string | null>(null);
  if (!list.data) return <Loading problem={list.problem} onRetry={list.reload} />;
  const flip = async (id: string, allowed: boolean) => {
    setProblem(null);
    const r = await ask((pin) => bridge().call("PATCH", "people", { person: id, allowed }, pin));
    if (r.ok) list.reload(); else if (r.problem.error !== "pin_required") setProblem(problemWords(r.problem));
  };
  return (
    <Panel title="Who can use this program" note="You always can. Staff can only once you turn them on here. Turning someone off signs them out of it.">
      {list.data.staff.length === 0 ? <p className="phd-fine">There are no other staff accounts.</p> : (
        <div className="phd-stack">
          {list.data.staff.map((p) => <Toggle key={p.id} on={p.allowed} onChange={(v) => void flip(p.id, v)} label={p.name ?? p.username} note={`@${p.username}`} />)}
        </div>
      )}
      {problem ? <p className="phd-problem">{problem}</p> : null}
    </Panel>
  );
}
