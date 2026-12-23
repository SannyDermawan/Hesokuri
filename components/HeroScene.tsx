"use client";
// Mounts the live 3D hero (components/three/heroStage.ts). A still of the same scene stays underneath
// until the first frame is drawn, and is all that shows with reduced motion or no WebGL.
import { useEffect, useRef } from "react";
import type { Beat, Money } from "./three/heroStage";

export type Cue = { beat: Beat; n: number }; // n changes when the same beat is asked for again
type Stage = { setBeat: (b: Beat) => void; setMoney: (m: Money) => void; dispose: () => void };

export default function HeroScene({ cue, money, onReady }: { cue: Cue; money: Money; onReady: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), api = useRef<Stage | null>(null), now = useRef({ cue, money });
  now.current = { cue, money };
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let dead = false;
    (async () => {
      const [{ createHero }] = await Promise.all([import("./three/heroStage"), document.fonts?.load("800 40px Mulish").catch(() => {})]);
      if (dead) return;
      try { const s = createHero(el, onReady); s.setMoney(now.current.money); s.setBeat(now.current.cue.beat); api.current = s; } catch { /* no WebGL: the still picture stays */ }
    })();
    return () => { dead = true; api.current?.dispose(); api.current = null; };
  }, [onReady]);
  useEffect(() => { api.current?.setBeat(cue.beat); }, [cue]);
  useEffect(() => { api.current?.setMoney(money); }, [money]);
  return <canvas ref={ref} className="gl" aria-hidden="true" />;
}
