"use client";
// The robber looks Leo up on the blockchain, twice. A normal wallet's public page shows the balance;
// Hesokuri's page shows the two codes that are really stored on BNB testnet (read here, live).
// The story plays once when the section comes into view. After that the visitor can look closer with a
// magnifying glass or guess the savings: no guess is ever confirmed, because the page holds no answer.
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import { createPublicClient, http } from "viem";
import { bscTestnet } from "viem/chains";
import { BSC_RPC, hesokuriAbi, addrUrl } from "../lib/zama/chain";
import deploy from "../deployments/bscTestnet.json";
import { Icon } from "./Icons";
import { bring, onSeen, stacked } from "./story";
import type { Mood, Window3D } from "./three/chainStage";

// Only the public address and id of the demo account; the codes stay on the server.
const demo = { contract: deploy.HesokuriDemo.address as `0x${string}`, accountId: 1n };
// Read from the same contract on 24 Dec 2026. Shown only while the network has not answered.
const RECORDED = { daily: "09a72722a2a06e5b", savings: "8480974d54f6e469" };
type Stage = { mood: (i: number, m: Mood) => void; look: (i: number, x: number, y: number) => void; dispose: () => void };
// what each card shows: nothing yet, the address being typed, the page, and what he makes of it
type Step = "off" | "type" | "page" | "end";
const GUESS = ["$0", "$5,000", "$250,000"], HEX = "0123456789abcdef", ZOOM = 1.75;

export default function Chain() {
  const sec = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null);
  const [code, setCode] = useState({ ...RECORDED, live: false });
  const [step, setStep] = useState<[Step, Step]>(["end", "end"]), [usd, setUsd] = useState(250300), [mix, setMix] = useState(1);
  const [on, setOn] = useState(false), [guess, setGuess] = useState<string | null>(null), [tries, setTries] = useState(0);
  const moods = useRef<[Mood, Mood]>(["glad", "lost"]), jobs = useRef<(() => void)[]>([]), busy = useRef(false), late = useRef<() => void>(() => {}), hover = useRef(false);

  const mood = useCallback((i: 0 | 1, m: Mood) => { moods.current[i] = m; stage.current?.mood(i, m); }, []);
  const stop = useCallback(() => { jobs.current.forEach((f) => f()); jobs.current = []; }, []);
  const at = useCallback((ms: number, f: () => void) => { const t = setTimeout(f, ms); jobs.current.push(() => clearTimeout(t)); }, []);
  const run = useCallback((from: number, ms: number, f: (k: number) => void) => at(from, () => { let id = 0; const t0 = performance.now(), go = () => { const k = Math.min(1, (performance.now() - t0) / ms); f(k); if (k < 1) id = requestAnimationFrame(go); }; go(); jobs.current.push(() => cancelAnimationFrame(id)); }), [at]);

  /** puts the glass on a point of a page (0..1), and turns his eyes there */
  const glass = useCallback((i: number, x: number, y: number, show = true) => {
    const pg = box.current?.querySelectorAll<HTMLElement>(".pg")[i], ln = pg?.querySelector<HTMLElement>(".lens"); if (!pg || !ln) return;
    const w = pg.clientWidth, h = pg.clientHeight, R = ln.offsetWidth / 2, px = x * w, py = y * h, inner = ln.firstElementChild as HTMLElement;
    ln.style.transform = `translate(${px - R}px,${py - R}px)`; inner.style.width = `${w}px`; inner.style.height = `${h}px`; inner.style.transform = `translate(${R - px * ZOOM}px,${R - py * ZOOM}px) scale(${ZOOM})`; ln.classList.toggle("on", show);
    stage.current?.look(i, (x - .3) * 1.7, .9 - y * .7);
  }, []);
  const noGlass = useCallback(() => box.current?.querySelectorAll(".lens").forEach((l) => l.classList.remove("on")), []);

  /** the end of the story: everything readable at once */
  const finish = useCallback(() => { stop(); busy.current = false; noGlass(); setStep(["end", "end"]); setUsd(250300); setMix(1); mood(0, "glad"); mood(1, "lost"); }, [stop, noGlass, mood]);
  const first = useCallback(() => {
    stop(); noGlass(); busy.current = true; setGuess(null); setTries(0); setStep(["type", "off"]); setUsd(0); setMix(0); mood(0, "type"); mood(1, "hide");
    at(1250, () => { setStep(([, r]) => ["page", r]); stage.current?.look(0, .6, .8); });
    run(1350, 800, (k) => setUsd(Math.round(250300 * (1 - (1 - k) ** 3))));
    at(1900, () => mood(0, "glad"));
    at(2500, () => setStep(([, r]) => ["end", r]));
  }, [at, run, stop, noGlass, mood]);
  const second = useCallback((wait: number) => {
    const set = (r: Step) => setStep(([l]) => [l, r]);
    at(wait, () => { set("type"); mood(1, "type"); });
    at(wait + 1250, () => set("page"));
    run(wait + 1300, 800, setMix);
    at(wait + 1600, () => mood(1, "read"));
    // he goes over both rows with the glass: larger, and still a code
    run(wait + 2000, 3200, (k) => { const v = k * 2, u = v % 1; glass(1, .36 + .5 * (.5 - .5 * Math.cos(u * Math.PI * 2)), v < 1 ? .4 : .66, k < 1); });
    at(wait + 5300, () => { mood(1, "lost"); stage.current?.look(1, .5, .7); });
    at(wait + 5600, () => { set("end"); busy.current = false; });
  }, [at, run, glass, mood]);
  const play = useCallback(() => { first(); second(3900); }, [first, second]);
  /** the replay button; stacked on a phone, it goes back to the first page and the second waits until it is on screen */
  const again = () => {
    const b = box.current; if (!b) return; late.current(); if (!stacked(b)) { play(); return; }
    const cards = b.querySelectorAll(".cc"); bring(cards[0]); first();
    const t = setTimeout(() => { late.current = onSeen([cards[1]], () => second(300)); }, 1200); late.current = () => clearTimeout(t);
  };

  useEffect(() => {
    const pc = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC) });
    const get = (functionName: "dailyOf" | "savingsOf") => pc.readContract({ address: demo.contract, abi: hesokuriAbi, functionName, args: [demo.accountId] }) as Promise<string>;
    Promise.all([get("dailyOf"), get("savingsOf")]).then(([d, s]) => setCode({ daily: d.slice(2, 18), savings: s.slice(2, 18), live: true })).catch(() => {});
  }, []);

  useEffect(() => {
    const b = box.current, el = canvas.current, s = sec.current; if (!b || !el || !s || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let dead = false;
    // load the 3D code only when the section is close; the pictures and the story work without it
    const near = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; near.disconnect();
      const [{ createChain }] = await Promise.all([import("./three/chainStage"), document.fonts?.load("800 40px Mulish").catch(() => {})]); if (dead) return;
      const windows = (): Window3D[] => { const o = b.getBoundingClientRect(), rel = (n: Element) => { const r = n.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }; return [...b.querySelectorAll(".cc")].map((c) => ({ card: rel(c), who: rel(c.querySelector(".who")!) })); };
      try { const a = createChain(el, windows, () => setOn(true)); stage.current = a; a.mood(0, moods.current[0]); a.mood(1, moods.current[1]); a.look(0, .5, .7); a.look(1, .5, .7); } catch { /* no WebGL: the pictures stay */ }
    }, { rootMargin: "700px" });
    // side by side, the second page follows the first; stacked on a phone, it waits until it is on screen
    const cards = [...b.querySelectorAll(".cc")], one = stacked(b); let told = 0, early = false;
    const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); if (e.target === cards[0]) { told = performance.now(); if (one && !early) first(); else play(); } else if (!told) early = true; else second(Math.max(300, 3000 - (performance.now() - told))); } }, { threshold: .45 });
    near.observe(b); seen.observe(cards[0]); if (one) seen.observe(cards[1]); late.current = () => seen.disconnect(); // a press goes first
    // his eyes follow the pointer anywhere in the section
    const eyes = (e: PointerEvent) => { if (busy.current) return; b.querySelectorAll(".who").forEach((w, i) => { const r = w.getBoundingClientRect(); stage.current?.look(i, (e.clientX - r.left - r.width * .55) / 260, (r.top + r.height * .3 - e.clientY) / 220); }); };
    s.addEventListener("pointermove", eyes);
    return () => { dead = true; near.disconnect(); late.current(); s.removeEventListener("pointermove", eyes); stop(); stage.current?.dispose(); stage.current = null; };
  }, [first, second, play, stop]);

  // while the story plays, only a press skips it; a mouse that happens to rest here does not
  const over = (i: 0 | 1) => (e: RPE<HTMLDivElement>) => { if (step[1] !== "end") { if (e.type !== "pointerdown") return; finish(); } hover.current = true; const r = e.currentTarget.getBoundingClientRect(); glass(i, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (i && moods.current[1] !== "read") mood(1, "read"); };
  const out = (i: 0 | 1) => () => { hover.current = false; noGlass(); if (i && moods.current[1] === "read") mood(1, "lost"); };
  const ask = (g: string) => { late.current(); finish(); bring(box.current?.querySelectorAll(".cc")[1]); setGuess(g); setTries((n) => n + 1); mood(1, "shrug"); at(3600, () => { mood(1, "lost"); }); };

  // before a code lands, its characters run; they settle on the stored code, never on an amount
  const show = (s: string, off: number) => [...s].map((c, i) => (mix * 22 - off > i ? c : HEX[(i * 7 + off + Math.floor(mix * 40) * 5) % 16])).join("") + "…";
  const plain = <><span className="lab">Balance</span><strong>{`$${usd.toLocaleString("en-US")}`}</strong><span className="ft bad">Readable by everyone</span></>;
  const locked = <><span className="rw"><span className="lab">Everyday money</span><code>{show(code.daily, 0)}</code></span><span className="rw"><span className="lab">Savings</span><code>{show(code.savings, 5)}</code></span><span className="ft">Locked code. Empty savings look the same.</span></>;
  const card = (i: 0 | 1, name: string, body: React.ReactNode, say: string, big: string, text: string, pic: string) => (
    <article className={`cc ${i ? "lockd" : "open"} is-${step[i]}`}>
      <h3>{name}</h3>
      <div className="pg" onPointerMove={over(i)} onPointerDown={over(i)} onPointerLeave={out(i)} onPointerCancel={out(i)}>
        <div className="url"><i /><i /><i /><p><Icon n="search" /><span>Leo&apos;s wallet, public page</span></p></div>
        <div className="body">{body}</div>
        <div className="lens" aria-hidden="true"><div><div className="url" /><div className="body">{body}</div></div></div>
      </div>
      <div className="who"><img src={`/scene/robber-${pic}.webp`} alt={i ? "The robber scratches his head." : "The robber points at the balance with his mouth open."} loading="lazy" /></div>
      <p className="say" key={say}>{say}</p>
      <div className="got"><span>What the robber learns</span><b>{big}</b><p>{text}</p></div>
    </article>
  );
  const sure = guess ? (tries > 1 ? "Maybe again. Every guess gets the same answer." : "Maybe. Nothing on the page says yes or no.") : "";
  return (
    <section id="chain" className="w" ref={sec}>
      <h2>He checks the blockchain. Nothing.</h2>
      <p className="lead">Every wallet has a public page on the blockchain. Anyone can open it, even a robber.</p>
      <div className={`two look${on ? " live" : ""}`} ref={box}>
        <canvas ref={canvas} aria-hidden="true" />
        {card(0, "Normal wallet", plain, "Leo has $250,300!", "Everything", "He knows how much to take before he even meets Leo.", "glad")}
        {card(1, "Hesokuri", locked, guess ? `${guess}? I can't tell.` : "I can't read any of this.", "Nothing", "He cannot tell if there are savings at all.", "lost")}
      </div>
      <div className={`turn${step[1] === "end" ? " now" : ""}`}>
        <p><b>Your turn. How much is in Leo&apos;s savings?</b><span aria-live="polite">{sure || <>Guess, or touch a page to look closer.</>}</span></p>
        <div className="gs" role="group" aria-label="Guess the savings">{GUESS.map((g) => <button key={g} className={guess === g ? "a" : ""} aria-pressed={guess === g} onClick={() => ask(g)}>{g}</button>)}</div>
        <a className="tag" href={addrUrl(demo.contract)} target="_blank" rel="noreferrer"><span className={`dot${code.live ? "" : " rec"}`} />{code.live ? "Codes read live from BNB testnet" : "Codes recorded from BNB testnet"}</a>
        <button className="round again" onClick={again} aria-label="Play the scene again" title="Play again"><Icon n="again" /></button>
      </div>
    </section>
  );
}
