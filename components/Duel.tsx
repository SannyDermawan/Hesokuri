"use client";
// Same robbery, two wallets. The 3D scenes live in components/three/duelStage.ts; the amounts above them follow the story.
import { useEffect, useRef, useState } from "react";
import { fmtUsd } from "./useDemo";

export default function Duel() {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), api = useRef<{ restart: () => void; dispose: () => void } | null>(null);
  const [live, setLive] = useState(false);
  const [m, setM] = useState({ left: 250300, right: 300 });
  const [still, setStill] = useState(false); // pictures only: has the robbery happened?
  useEffect(() => {
    const el = canvas.current, b = box.current;
    if (!el || !b || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let dead = false;
    // load the 3D code only when the section is close
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const [{ createDuel }] = await Promise.all([import("./three/duelStage"), document.fonts?.load("800 40px Mulish").catch(() => {})]);
      if (dead) return;
      const panels = () => { const o = b.getBoundingClientRect(); return [...b.querySelectorAll(".pn")].map((p) => { const r = p.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }); };
      try { api.current = createDuel(el, panels, (s) => setM({ left: s.left, right: s.right }), () => setLive(true)); } catch { /* no WebGL: the pictures stay */ }
    }, { rootMargin: "600px" });
    io.observe(b);
    return () => { dead = true; io.disconnect(); api.current?.dispose(); api.current = null; };
  }, []);
  const left = live ? m.left : still ? 0 : 250300, right = live ? m.right : still ? 0 : 300, pic = still ? "after" : "before";
  return (
    <section id="duel" className="w">
      <h2>Same robbery. Different ending.</h2>
      <div className={`two duel${live ? " live" : ""}`} ref={box}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="pn">
          <img src={`/scene/duel-normal-${pic}.webp`} alt={still ? "The robber took every bundle of cash. Leo is on his knees." : "All of Leo's money is piled up on the pier, in front of the robber."} loading="lazy" />
          <div className="top"><h3>Normal wallet</h3><b>{left === 0 ? "Lost $250,300" : fmtUsd(left)}</b></div>
        </div>
        <div className="pn">
          <img src={`/scene/duel-hesokuri-${pic}.webp`} alt={still ? "The robber left with $300. $250,000 is still in the safe under the water." : "Only $300 is on the pier. $250,000 is in a safe under the water."} loading="lazy" />
          <div className="top"><h3>Hesokuri</h3><b>{right === 0 ? "Lost $300" : fmtUsd(right)}</b></div>
        </div>
      </div>
      <div className="act"><button className="pill hot" onClick={() => (live ? api.current?.restart() : setStill((x) => !x))}>{!live && still ? "Reset" : "Rob both wallets"}</button></div>
    </section>
  );
}
