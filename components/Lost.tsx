"use client";
// "What if the phone or the paper is stolen?" Left: both secrets together replace every key at once, while the robber tries the old phone.
// Right: the paper alone has to wait a week, and the visitor picks how that week goes, the bad ending included.
// Every number and rule of the recovery stands in FACTS and WEEK, so a change in the contract is a change in one place.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";
import { bring, onSeen, stacked } from "./story";
import type { Mood, Window3D } from "./three/chainStage";

type Stage = { mood: (i: number, m: Mood) => void; look: (i: number, x: number, y: number) => void; loot: (i: number, show: boolean) => void; dispose: () => void };
const FACTS = { days: 7, stop: 3 }; // claimDelay of the main contract; the day in the story on which Leo opens the wallet
const DAY = 620, STEP = 1500; // ms of story for one day, and for one step on the new phone
// The stolen phone: what Leo does on his new phone, and what the robber does with the old one meanwhile.
const PHONE: { head: string; say: string; mood: Mood; ms: number }[] = [
  { head: "Leo gets a new phone", say: "I got his phone!", mood: "win", ms: STEP },
  { head: "Leo types the 12 backup words", say: "Now, open up…", mood: "tap", ms: STEP },
  { head: "Leo adds the 5 words", say: "Come on, come on!", mood: "shake", ms: STEP },
  { head: "Old phone cut off", say: "Hey!", mood: "jolt", ms: 1000 },
  { head: "Old phone cut off", say: "It locked me out.", mood: "lost", ms: 0 },
];
const LAST = PHONE.length - 1;
const SEAL = 450, SLOW = (STEP * 3 - SEAL) / FACTS.stop; // ms from the last day to the ending; a day when both cards play together, so that both thieves lose at the same moment
type Case = "stop" | "away" | "forgot";
const WEEK: Record<Case, { pick: string; name: string; to: number; run: string; end: string; has: string; miss: string; bar: string; say: string; mood: Mood; pic: string; top: string; big: string; text: string }> = {
  stop: { pick: `Leo looks on day ${FACTS.stop}`, name: "The paper is stolen", to: FACTS.stop, run: "Request running", end: "Stopped by Leo", has: "12 backup words", miss: "5 secret words", bar: `Leo has the phone and the 5 words, but no paper. So the new 12 backup words start to work ${FACTS.days} days later.`, say: "Leo stopped me?!", mood: "lost", pic: "paper", top: "The paper alone must wait", big: `${FACTS.days} days`, text: "Leo sees the request and stops it, with the phone and the 5 words. The stolen paper cannot ask again." },
  away: { pick: "Nobody looks", name: "The paper is stolen", to: FACTS.days, run: "Request running", end: "Finished", has: "12 backup words", miss: "nobody said no", bar: "A thief has the paper, and nobody opens the wallet to say no.", say: "It's mine now!", mood: "glad", pic: "paper-glad", top: "This risk remains", big: "He takes over", text: `Nobody opened the wallet for ${FACTS.days} days, so nobody stopped him. Open yours once a week.` },
  forgot: { pick: "Words forgotten", name: "The 5 words are forgotten", to: FACTS.days, run: "Request running", end: "Finished by Leo", has: "12 backup words", miss: "5 secret words", bar: "Leo has the paper, but not the 5 words.", say: "I don't have the paper.", mood: "lost", pic: "lost", top: "Leo gets back in after", big: `${FACTS.days} days`, text: "The slow way in exists for this. Without it, a lost phone and forgotten words would lose everything." },
};
const Pad = () => <svg className="pad" viewBox="0 0 24 24"><path d="M7.5 11V7.6a4.5 4.5 0 0 1 9 0V11" /><rect x="4.5" y="10.5" width="15" height="10.5" rx="3" /></svg>;
const Paper = () => <svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 14.5h7M9 18h4" /></svg>;
const Head = () => <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.5" /><path d="M4 21c.6-4.4 3.8-6.6 8-6.6s7.4 2.2 8 6.6" /></svg>;
const Phone = () => <svg viewBox="0 0 24 24"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6" /><path d="M10.6 18.4h2.8" /></svg>;

export default function Lost() {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), jobs = useRef<ReturnType<typeof setTimeout>[][]>([[], []]);
  const [c, setC] = useState<Case>("stop"), [day, setDay] = useState(FACTS.stop), [end, setEnd] = useState(true), [keys, setKeys] = useState(LAST), [on, setOn] = useState(false);
  const moods = useRef<[Mood, Mood]>(["lost", "lost"]), paper = useRef(true), picked = useRef(false); // does he hold the paper? did the visitor pick a week already?
  const mood = useCallback((i: 0 | 1, m: Mood) => { moods.current[i] = m; stage.current?.mood(i, m); }, []);
  const stop = useCallback((i: 0 | 1) => { jobs.current[i].forEach(clearTimeout); jobs.current[i] = []; }, []);
  const at = useCallback((i: 0 | 1, ms: number, f: () => void) => { jobs.current[i].push(setTimeout(f, ms)); }, []);

  /** the stolen phone, step by step; without motion it stays at the end */
  const phone = useCallback((wait = 0) => {
    stop(0); if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let ms = wait; PHONE.forEach((p, i) => { const go = () => { setKeys(i); mood(0, p.mood); }; if (i) at(0, ms, go); else go(); ms += p.ms; });
  }, [at, mood, stop]);
  /** plays the week of one case; without motion it goes straight to the end */
  const week = useCallback((k: Case, wait = 0, len = DAY) => {
    const w = WEEK[k]; stop(1); setC(k); paper.current = k !== "forgot"; stage.current?.loot(1, paper.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setDay(w.to); setEnd(true); return; }
    setDay(0); setEnd(false); mood(1, k === "forgot" ? "lost" : "type");
    for (let d = 1; d <= w.to; d++) at(1, wait + d * len, () => setDay(d));
    at(1, wait + w.to * len + SEAL, () => { setEnd(true); mood(1, w.mood); });
  }, [at, mood, stop]);
  /** a press may change a card that has scrolled away on a phone: show it first */
  const again = (i: 0 | 1, k: Case = c) => { const wait = bring(box.current?.querySelectorAll(".cc")[i]) ? 700 : 0; if (i) { picked.current = true; week(k, wait); } else phone(wait); };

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
    // side by side, both cards start and end together; stacked, each card waits until it is on screen
    const cards = [...b.querySelectorAll(".cc")], one = stacked(b);
    const unsee = onSeen(one ? cards : cards.slice(0, 1), (i) => { if (!i) phone(); if (!picked.current && (i || !one)) week("stop", i ? 400 : 0, i ? DAY : SLOW); });
    near.observe(b);
    return () => { dead = true; near.disconnect(); unsee(); stop(0); stop(1); stage.current?.dispose(); stage.current = null; };
  }, [phone, week, stop]);

  const w = WEEK[c], bad = c === "away" && end, back = keys >= 3, p = PHONE[keys];
  const got = (top: string, big: string, text: string) => <div className="got"><span>{top}</span><b>{big}</b><p>{text}</p></div>;
  const key = (n: number, icon: React.ReactNode, t: string, d: string) => <li className={keys >= n ? "on" : ""}>{icon}<b>{t}</b><span>{d}</span></li>;
  const replay = (name: string, go: () => void) => <button className="round redo" onClick={go} aria-label={name} title="Play again"><Icon n="again" /></button>;
  return (
    <section id="lost" className="w">
      <h2>What if the phone or the paper is stolen?</h2>
      <p className="lead">Leo’s 12 backup words are on paper, far from home. The 5 secret words are kept somewhere else.</p>
      <div className={`two look${on ? " live" : ""}`} ref={box}>
        <canvas ref={canvas} aria-hidden="true" />
        <article className={`cc lockd ${back ? "is-end" : "is-run"}`}>
          <h3>The phone is stolen</h3>{replay("Play the stolen phone again", () => again(0))}
          <div className={`dev${back ? " found" : ""}`}>
            <div className="dt"><Pad /><b>{p.head}</b></div>
            <ul className="sum">{key(1, <Paper />, "12 backup words", "on paper")}{key(2, <Head />, "5 secret words", "kept apart")}{key(3, <Phone />, "New keys", "for all of it")}</ul>
            <p>The network fee for this was set aside when the account was opened.</p>
          </div>
          <div className="who"><img src={`/scene/robber-phone${back || on ? "" : "-try"}.webp`} alt={back ? "The robber holds Leo’s locked phone and scratches his head." : "The robber taps on Leo’s phone."} loading="lazy" /></div>
          <p className="say" key={p.say}>{p.say}</p>
          {got("Paper and 5 words together", "At once", "The phone has its own key, not made from the 12 backup words, so it can be cut off. Money already sent is gone.")}
        </article>
        <article className={`cc ${bad ? "open" : "lockd"} ${end ? "is-end" : "is-run"}`}>
          <h3>{w.name}</h3>{replay("Play the week again", () => again(1))}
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
        <div className="gs">{(Object.keys(WEEK) as Case[]).map((k) => <button key={k} className={k === c ? "a" : ""} aria-pressed={k === c} onClick={() => again(1, k)}>{WEEK[k].pick}</button>)}</div>
      </div>
    </section>
  );
}
