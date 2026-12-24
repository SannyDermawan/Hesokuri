"use client";
// "Why not two PINs?" The same robber guesses the same number of codes on two locks. He runs out of PINs in hours;
// against five words the same work is nothing. The race is sped up. The amounts of work are real:
// one guess takes about 0.26 s on one core (Argon2id, lib/keys), and we assume a laptop with 8 cores.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";
import { bring, onSeen, stacked } from "./story";
import type { Mood, Window3D } from "./three/chainStage";

type Stage = { mood: (i: number, m: Mood) => void; look: (i: number, x: number, y: number) => void; dispose: () => void };
type Step = "run" | "end";
const PIN = 739204, PINS = 1_000_000, WORDS = "28,430,288,029,929,701,376"; // 7,776 words, five times
const GUESS_S = .26, CORES = 8, RUN = 6200;
const SOME = ["abacus", "marble", "tulip", "gravel", "onion", "zebra", "pencil", "harbor", "velvet", "cactus", "lantern", "muffin", "pebble", "rocket", "saddle", "walnut", "igloo", "jigsaw", "kettle", "yogurt", "bucket", "dragon", "ember"];
const clock = (n: number) => { const m = Math.round((n * GUESS_S) / CORES / 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`; };

export default function Why() {
  const sec = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null);
  const [n, setN] = useState<[number, number]>([PIN, PIN]), [step, setStep] = useState<[Step, Step]>(["end", "end"]), [on, setOn] = useState(false);
  const moods = useRef<[Mood, Mood]>(["glad", "lost"]), raf = useRef([0, 0]), late = useRef<() => void>(() => {});
  const mood = useCallback((i: 0 | 1, m: Mood) => { moods.current[i] = m; stage.current?.mood(i, m); }, []);
  const stop = useCallback((i: 0 | 1) => cancelAnimationFrame(raf.current[i]), []);

  const run = useCallback((i: 0 | 1) => {
    stop(i); if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const put = (v: number) => setN((x) => (i ? [x[0], v] : [v, x[1]])), phase = (s: Step) => setStep((x) => (i ? [x[0], s] : [s, x[1]]));
    phase("run"); put(0); mood(i, "type"); stage.current?.look(i, .6, .8);
    const t0 = performance.now();
    const go = () => {
      const k = Math.min(1, (performance.now() - t0) / RUN); put(Math.floor(PIN * k * (.35 + .65 * k)));
      if (k < 1) raf.current[i] = requestAnimationFrame(go); else { put(PIN); phase("end"); mood(i, i ? "lost" : "glad"); }
    };
    go();
  }, [mood, stop]);
  /** side by side both race at once; stacked, each card starts when it is on screen */
  const watch = useCallback(() => {
    const b = box.current; if (!b) return; late.current();
    const cards = [...b.querySelectorAll(".cc")], one = stacked(b);
    late.current = onSeen(one ? cards : cards.slice(0, 1), (i) => { run(i as 0 | 1); if (!one) run(1); });
  }, [run]);
  const again = () => {
    const b = box.current; if (!b) return; if (!stacked(b)) { run(0); run(1); return; }
    const [first, second] = b.querySelectorAll(".cc"); late.current(); bring(first); run(0);
    const t = setTimeout(() => { late.current = onSeen([second], () => run(1)); }, 1200); late.current = () => clearTimeout(t);
  };

  useEffect(() => {
    const b = box.current, el = canvas.current; if (!b || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let dead = false;
    // the pictures and the race work without the 3D code, which loads only when the section is close
    const near = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; near.disconnect();
      const [{ createChain }] = await Promise.all([import("./three/chainStage"), document.fonts?.load("800 40px Mulish").catch(() => {})]); if (dead) return;
      const windows = (): Window3D[] => { const o = b.getBoundingClientRect(), rel = (x: Element) => { const r = x.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }; return [...b.querySelectorAll(".cc")].map((c) => ({ card: rel(c), who: rel(c.querySelector(".who")!) })); };
      try { const a = createChain(el, windows, () => setOn(true)); stage.current = a; for (const i of [0, 1] as const) { a.mood(i, moods.current[i]); a.look(i, .5, .7); } } catch { /* no WebGL: the pictures stay */ }
    }, { rootMargin: "500px" });
    near.observe(b); watch();
    return () => { dead = true; near.disconnect(); late.current(); stop(0); stop(1); stage.current?.dispose(); stage.current = null; };
  }, [watch, stop]);

  const done = [step[0] === "end", step[1] === "end"], tick = Math.floor(n[1] / 6000);
  const card = (i: 0 | 1, name: string, cells: string[], of: string, say: string, big: string, text: string, pic: string) => { const end = done[i]; return (
    <article className={`cc ${i ? "lockd" : "open"} is-${step[i]}`}>
      <h3>{name}</h3>
      <div className={`dev${i ? " ws" : ""}${end && !i ? " found" : ""}`} aria-hidden="true">
        <div className="dt"><svg className="pad" viewBox="0 0 24 24"><path d="M7.5 11V7.6a4.5 4.5 0 0 1 9 0V11" /><rect x="4.5" y="10.5" width="15" height="10.5" rx="3" /></svg><b>{end && !i ? "Open" : "Locked"}</b><time>{clock(n[i])}</time></div>
        <div className="cells">{cells.map((c, j) => <span key={j}>{c}</span>)}</div>
        <div className="try1"><i style={{ transform: `scaleX(${i ? 0 : n[0] / PINS})` }} /></div>
        <p>Tried {n[i].toLocaleString("en-US")} of <b>{of}</b></p>
      </div>
      <div className="who"><img src={`/scene/robber-${pic}.webp`} alt={i ? "The robber scratches his head." : "The robber cheers with his mouth open."} loading="lazy" /></div>
      <p className="say" key={say}>{say}</p>
      <div className="got"><span>To try every code</span><b>{big}</b><p>{text}</p></div>
    </article>
  ); };
  return (
    <section id="why" className="w" ref={sec}>
      <h2>Why not two PINs?</h2>
      <p className="lead">A robber can copy the locked data off your phone and guess on his own computer. Nothing there limits his tries.</p>
      <div className={`two look${on ? " live" : ""}`} ref={box}>
        <canvas ref={canvas} aria-hidden="true" />
        {card(0, "Savings behind a PIN", [...String(n[0]).padStart(6, "0")], "1,000,000", done[0] ? "Found it!" : "Next… next…", "About 9 hours", "Then he knows about your savings, and has the code.", "glad")}
        {card(1, "Savings behind 5 words", Array.from({ length: 5 }, (_, j) => SOME[(tick * (j + 3) + j * 5) % SOME.length]), WORDS, done[1] ? "Still nothing." : "Next… next…", "Billions of years", "He finds only the small balance, and no sign of more.", "lost")}
      </div>
      <div className="turn now">
        <p><b>Why an everyday password too?</b><span>Every wallet shows “Use password”, so he will ask for it. Your everyday words give him a harmless answer: the same $300.</span></p>
        <small>Sped up. Our estimate for a laptop with 8 cores. Faster computers need less time.</small>
        <button className="pill hot" onClick={again}>Guess again</button>
      </div>
    </section>
  );
}
