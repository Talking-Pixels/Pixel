// Pixel's screens: signing in, then the places along the bottom dock (the same dock and look as Talking Pixels
// Studio): your own assistant (only for you; it takes your Pixel nickname), Personality, Teaching, Support desk, Watching, Settings.
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Eye, Lightbulb, GraduationCap, LifeBuoy, LogIn, Settings as Cog, Sparkles, Lock, Minus, Square, X } from "lucide-react";
import type { AccountState } from "../shared/types.ts";
import type { MasterSettings, Me } from "../shared/api.ts";
import { bridge, Button, FocusRing, PinKeeper, PixelFace, problemWords } from "./ui.tsx";
import { Personality } from "./personality.tsx";
import { Teaching } from "./teaching.tsx";
import { Support } from "./support.tsx";
import { Watching } from "./watching.tsx";
import { Settings } from "./settings.tsx";
import { capital, Master } from "./master.tsx";

type Place = "master" | "personality" | "teaching" | "support" | "watching" | "settings";
const PLACES: { id: Place; label: string; icon: typeof Eye; ownerOnly?: boolean }[] = [
  { id: "master", label: "Your assistant", icon: Lightbulb, ownerOnly: true },
  { id: "personality", label: "Personality", icon: Sparkles },
  { id: "teaching", label: "Teaching", icon: GraduationCap },
  { id: "support", label: "Support desk", icon: LifeBuoy },
  { id: "watching", label: "Watching", icon: Eye },
  { id: "settings", label: "Settings", icon: Cog },
];

/** #teaching/bench?x=1 → { place: "teaching", sub: "bench", query } */
function readHash() {
  const [path, query = ""] = location.hash.slice(1).split("?");
  const [place, sub] = path.split("/");
  return { place: (PLACES.some((p) => p.id === place) ? place : "") as Place | "", sub: sub ?? "", query: new URLSearchParams(query) };
}

function TitleBar({ me, onLock, pinKept }: { me: Me | null; onLock: () => void; pinKept: boolean }) {
  return (
    <header className="tps-top phd-top">
      <div className="tps-brand">
        <PixelFace face="bot" colour="blue" size={28} />
        <span><span className="tps-brand-name">{__PRODUCT_NAME__}</span><span className="tps-brand-mode">Pixel Helper's desk · staff only</span></span>
      </div>
      {me ? (
        <div className="phd-who">
          {pinKept ? <Button quiet onClick={onLock} title="Forget the PIN now"><Lock aria-hidden="true" />Lock</Button> : null}
          <span className="phd-me-letter" aria-hidden="true">{me.name.slice(0, 1).toUpperCase()}</span>
          <span><strong>{me.name}</strong><small>{me.owner ? "Owner" : "Staff"}</small></span>
        </div>
      ) : null}
      <div className="phd-window" aria-label="Window">
        <button type="button" aria-label="Minimise" onClick={() => void bridge().window("minimize")}><Minus /></button>
        <button type="button" aria-label="Maximise" onClick={() => void bridge().window("maximize")}><Square /></button>
        <button type="button" aria-label="Close" onClick={() => void bridge().window("close")}><X /></button>
      </div>
    </header>
  );
}

const SIGN_IN_PROBLEMS: Record<string, string> = {
  denied: "Sign-in was turned down in the browser.",
  timeout: "The browser didn't answer in time. Press Sign in again.",
  unavailable: "Talking Pixels didn't answer. Try again in a moment.",
  offline: "Can't reach Talking Pixels. Check the connection and try again.",
  failed: "That didn't work. Press Sign in again.",
  "not-staff": "This program is for the owner and staff only. That account can't use it.",
  "signed-out-elsewhere": "You were signed out (from the website, or your access changed). Sign in again.",
};

function SignIn({ state }: { state: AccountState }) {
  const waiting = state.phase === "signing-in";
  const problem = state.phase === "signed-out" ? state.problem : undefined;
  return (
    <main className="phd-signin">
      <div className="tps-glass phd-signin-card">
        <PixelFace face="bot" colour="blue" size={96} />
        <h1>Pixel</h1>
        <p className="phd-purpose">"To be a user's personal and customizable game dev assistant."</p>
        <p>This is Pixel Helper's teaching desk, support desk and personality settings. Only the owner, and staff the owner allows, can sign in here. Everyone else keeps the helper panel in each tool and on the website.</p>
        {problem ? <p className="phd-problem" role="alert">{SIGN_IN_PROBLEMS[problem] ?? SIGN_IN_PROBLEMS.failed}</p> : null}
        {waiting
          ? <><p className="phd-wait">Finish signing in in your browser…</p><Button quiet onClick={() => void bridge().cancelSignIn()}>Cancel</Button></>
          : <Button onClick={() => void bridge().signIn()}><LogIn aria-hidden="true" />Sign in with your browser</Button>}
        <p className="phd-fine">Signing in asks Talking Pixels for this program's own staff permission. Each change also asks for your PIN.</p>
      </div>
    </main>
  );
}

function Desk() {
  const [route, setRoute] = useState(readHash);
  const [me, setMe] = useState<Me | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pinKept, setPinKept] = useState(false);
  useEffect(() => {
    const heard = () => setRoute(readHash());
    addEventListener("hashchange", heard);
    return () => removeEventListener("hashchange", heard);
  }, []);
  useEffect(() => {
    void bridge().call<Me>("GET", "me").then((r) => (r.ok ? setMe(r.data) : setProblem(problemWords(r.problem))));
  }, []);
  // Your own assistant's name: your Pixel nickname from Settings, or "your assistant" (the user, 5 Dec).
  const [assistant, setAssistant] = useState("your assistant");
  useEffect(() => {
    if (!me?.owner) return;
    void bridge().call<MasterSettings>("GET", "master/settings").then((r) => { if (r.ok && r.data.name) setAssistant(r.data.name); });
  }, [me?.owner]);
  useEffect(() => {
    const tick = () => void bridge().pinKept().then(setPinKept);
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [route]);
  const go = (place: Place, sub = "") => { location.hash = sub ? `${place}/${sub}` : place; };
  // You open on your assistant; staff open on Personality and never see it.
  const place: Place = route.place && !(route.place === "master" && !me?.owner) ? route.place : me?.owner ? "master" : "personality";
  const sub = (s: string) => go(place, s);

  return (
    <div className="tps phd" data-mode="desktop">
      <PinKeeper startOpen={route.query.get("pin") === "1"}>
        <div className="tps-horizon" aria-hidden="true" /><div className="tps-horizon" aria-hidden="true" />
        <TitleBar me={me} pinKept={pinKept} onLock={() => void bridge().lock().then(() => setPinKept(false))} />
        <main className="tps-main phd-main">
          {problem ? <div className="tps-glass phd-panel" role="alert"><p className="phd-problem">{problem}</p><Button quiet onClick={() => void bridge().signOut()}>Sign out</Button></div>
            : !me ? <p className="phd-empty">Loading…</p>
            : place === "master" ? <Master sub={route.sub} onSub={sub} name={assistant} />
            : place === "personality" ? <Personality sub={route.sub} onSub={sub} />
            : place === "teaching" ? <Teaching sub={route.sub} onSub={sub} />
            : place === "support" ? <Support />
            : place === "watching" ? <Watching onGo={(p, s) => go(p as Place, s)} />
            : <Settings me={me} />}
        </main>
        <nav aria-label="Places" className="tps-dock" data-kind="dock">
          {PLACES.filter((p) => !p.ownerOnly || me?.owner).map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-current={place === id ? "page" : undefined} className="tps-dock-item tps-f" onClick={() => go(id)}>
              <Icon aria-hidden="true" /><span>{id === "master" ? capital(assistant) : label}</span><FocusRing />
            </button>
          ))}
        </nav>
      </PinKeeper>
    </div>
  );
}

function App() {
  const [state, setState] = useState<AccountState | null>(null);
  useEffect(() => {
    void bridge().account().then(setState);
    return bridge().onAccount(setState);
  }, []);
  if (!state) return null;
  if (state.phase !== "signed-in") {
    return (
      <div className="tps phd" data-mode="desktop">
        <div className="tps-horizon" aria-hidden="true" /><div className="tps-horizon" aria-hidden="true" />
        <TitleBar me={null} pinKept={false} onLock={() => {}} />
        <SignIn state={state} />
      </div>
    );
  }
  return <Desk />;
}

createRoot(document.getElementById("app")!).render(<StrictMode><App /></StrictMode>);
