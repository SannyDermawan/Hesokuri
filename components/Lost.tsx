"use client";
// "What if the phone or the paper is stolen?" Left: both secrets together replace every key at once.
// Right: the paper alone has to wait a week, and the visitor picks how that week goes, the bad ending included.
// Every number and rule of the recovery stands in FACTS and WEEK, so a change in the contract is a change in one place.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Mood, Window3D } from "./three/chainStage";

type Stage = { mood: (i: number, m: Mood) => void; look: (i: number, x: number, y: number) => void; loot: (i: number, show: boolean) => void; dispose: () => void };
const FACTS = { days: 7, stop: 3 }; // claimDelay of the main contract; the day in the story on which Leo opens the wallet
const DAY = 620; // ms of story for one day
type Case = "stop" | "away" | "forgot";
const WEEK: Record<Case, { pick: string; name: string; to: number; run: string; end: string; has: string; miss: string; bar: string; say: string; mood: Mood; pic: string; top: string; big: string; text: string }> = {
  stop: { pick: `Leo looks on day ${FACTS.stop}`, name: "The paper is stolen", to: FACTS.stop, run: "Request running", end: "Stopped by Leo", has: "12 words", miss: "5 secret words", bar: `Leo has the phone and the 5 words, but no paper. So the new 12 words start to work ${FACTS.days} days later.`, say: "Leo stopped me?!", mood: "lost", pic: "paper", top: "The paper alone must wait", big: `${FACTS.days} days`, text: "Leo sees the request and stops it, with the phone and the 5 words. The stolen paper cannot ask again." },
  away: { pick: "Nobody looks", name: "The paper is stolen", to: FACTS.days, run: "Request running", end: "Finished", has: "12 words", miss: "nobody said no", bar: "A thief has the paper, and nobody opens the wallet to say no.", say: "It's mine now!", mood: "glad", pic: "paper-glad", top: "This risk remains", big: "He takes over", text: `Nobody opened the wallet for ${FACTS.days} days, so nobody stopped him. Open yours once a week.` },
  forgot: { pick: "Words forgotten", name: "The 5 words are forgotten", to: FACTS.days, run: "Request running", end: "Finished by Leo", has: "12 words", miss: "5 secret words", bar: "Leo has the paper, but not the 5 words.", say: "I don't have the paper.", mood: "lost", pic: "lost", top: "Leo gets back in after", big: `${FACTS.days} days`, text: "The slow way in exists for this. Without it, a lost phone and forgotten words would lose everything." },
};
const Pad = () => <svg className="pad" viewBox="0 0 24 24"><path d="M7.5 11V7.6a4.5 4.5 0 0 1 9 0V11" /><rect x="4.5" y="10.5" width="15" height="10.5" rx="3" /></svg>;
const Paper = () => <svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 14.5h7M9 18h4" /></svg>;
const Head = () => <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.5" /><path d="M4 21c.6-4.4 3.8-6.6 8-6.6s7.4 2.2 8 6.6" /></svg>;
const Phone = () => <svg viewBox="0 0 24 24"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6" /><path d="M10.6 18.4h2.8" /></svg>;

export default function Lost() {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), jobs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [c, setC] = useState<Case>("stop"), [day, setDay] = useState(FACTS.stop), [end, setEnd] = useState(true), [keys, setKeys] = useState(3), [on, setOn] = useState(false);
  const moods = useRef<[Mood, Mood]>(["lost", "lost"]), paper = useRef(true); // does he hold the paper?
  const mood = useCallback((i: 0 | 1, m: Mood) => { moods.current[i] = m; stage.current?.mood(i, m); }, []);
  const stop = useCallback(() => { jobs.current.forEach(clearTimeout); jobs.current = []; }, []);
  const at = useCallback((ms: number, f: () => void) => { jobs.current.push(setTimeout(f, ms)); }, []);

  /** plays the week of one case; without motion it goes straight to the end */
  const week = useCallback((k: Case, wait = 0) => {
    const w = WEEK[k]; stop(); setKeys(3); mood(0, "lost"); setC(k); paper.current = k !== "forgot"; stage.current?.loot(1, paper.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setDay(w.to); setEnd(true); return; }
    setDay(0); setEnd(false); mood(1, k === "forgot" ? "lost" : "type");
    for (let d = 1; d <= w.to; d++) at(wait + d * DAY, () => setDay(d));
    at(wait + w.to * DAY + 450, () => { setEnd(true); mood(1, w.mood); });
  }, [at, mood, stop]);
  const play = useCallback(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    week("stop", 2400); setKeys(0); mood(0, "type");
    at(500, () => setKeys(1)); at(1100, () => setKeys(2)); at(1800, () => { setKeys(3); mood(0, "lost"); });
  }, [at, mood, week]);

  useEffect(() => {
    const b = box.current, el = canvas.current; if (!b || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let dead = false;
    // the pictures and the story work without the 3D code, which loads only when the section is close
    const near = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; near.disconnect();
      const [{ createChain }] = await Promise.all([import("./three/chainStage"), document.fonts?.load("800 40px Mulish").catch(() => {})]); if (dead) return;
      const windows = (): Window3D[] => { const o = b.getBoundingClientRect(), rel = (x: Element) => { const r = x.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }; return [...b.querySelectorAll(".cc")].map((k) => ({ card: rel(k), who: rel(k.querySelector(".who")!) })); };
      try { const a = createChain(el, windows, () => setOn(true), ["phone", "paper"]); stage.current = a; for (const i of [0, 1] as const) { a.mood(i, moods.current[i]); a.look(i, .5, .6); } a.loot(1, paper.current); } catch { /* no WebGL: the pictures stay */ }
    }, { rootMargin: "500px" });
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); play(); } }, { threshold: .4 });
    near.observe(b); seen.observe(b.querySelector(".cc")!);
    return () => { dead = true; near.disconnect(); seen.disconnect(); stop(); stage.current?.dispose(); stage.current = null; };
  }, [play, stop]);

  const w = WEEK[c], bad = c === "away" && end, back = keys === 3;
  const got = (top: string, big: string, text: string) => <div className="got"><span>{top}</span><b>{big}</b><p>{text}</p></div>;
  const key = (n: number, icon: React.ReactNode, t: string, d: string) => <li className={keys >= n ? "on" : ""}>{icon}<b>{t}</b><span>{d}</span></li>;
  return (
    <section id="lost" className="w">
      <h2>What if the phone or the paper is stolen?</h2>
      <p className="lead">Leo’s 12 recovery words are on paper, far from home. The 5 secret words are kept somewhere else.</p>
      <div className={`two look${on ? " live" : ""}`} ref={box}>
        <canvas ref={canvas} aria-hidden="true" />
        <article className={`cc lockd ${back ? "is-end" : "is-run"}`}>
          <h3>The phone is stolen</h3>
          <div className={`dev${back ? " found" : ""}`}>
            <div className="dt"><Pad /><b>{back ? "Old phone cut off" : "On a new phone"}</b></div>
            <ul className="sum">{key(1, <Paper />, "12 words", "on paper")}{key(2, <Head />, "5 secret words", "kept apart")}{key(3, <Phone />, "New keys", "for all of it")}</ul>
            <p>The network fee for this was set aside at the first action.</p>
          </div>
          <div className="who"><img src="/scene/robber-phone.webp" alt="The robber holds Leo’s locked phone and scratches his head." loading="lazy" /></div>
          <p className="say">It locked me out.</p>
          {got("Paper and 5 words together", "At once", "The phone has its own key, not made from the 12 words, so it can be cut off. Money already sent is gone.")}
        </article>
        <article className={`cc ${bad ? "open" : "lockd"} ${end ? "is-end" : "is-run"}`}>
          <h3>{w.name}</h3>
          <div className={`dev${end && c !== "away" ? " found" : ""}${bad ? " lostit" : ""}`}>
            <div className="dt"><Pad /><b>{end ? w.end : w.run}</b><time>{day ? `Day ${day} of ${FACTS.days}` : "Asked today"}</time></div>
            <div className="days" aria-hidden="true">{Array.from({ length: FACTS.days }, (_, i) => <span key={i} className={i < day ? (end && i === day - 1 ? "last" : "on") : ""}>{i + 1}</span>)}</div>
            <p>Has the <b>{w.has}</b>. {c === "away" ? <>For a week, <b>{w.miss}</b>.</> : <>Missing: <b>{w.miss}</b>.</>}</p>
          </div>
          <div className="who"><img src={`/scene/robber-${w.pic}.webp`} alt={c === "away" ? "The robber cheers with his mouth open." : "The robber scratches his head."} loading="lazy" /></div>
          <p className="say" key={c + end}>{w.say}</p>
          {got(w.top, w.big, w.text)}
        </article>
      </div>
      <div className="turn now">
        <p aria-live="polite"><b>Your turn. How does the week go?</b><span>{w.bar}</span></p>
        <div className="gs">{(Object.keys(WEEK) as Case[]).map((k) => <button key={k} className={k === c ? "a" : ""} aria-pressed={k === c} onClick={() => week(k)}>{WEEK[k].pick}</button>)}</div>
      </div>
    </section>
  );
}
