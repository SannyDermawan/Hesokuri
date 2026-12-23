"use client";
// The vault door: still pictures first, shut and open, the live 3D scene on top once it is ready.
import { useEffect, useRef, useState } from "react";
import type { VaultStage } from "./three/vaultStage";

export default function Vault({ progress, locks }: { progress: number; locks: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<VaultStage | null>(null), now = useRef(progress);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let dead = false;
    const near = new IntersectionObserver(async ([e]) => { // the 3D code loads only when the section is close
      if (!e.isIntersecting) return; near.disconnect();
      const { createVault } = await import("./three/vaultStage"); if (dead) return;
      try { stage.current = createVault(el, () => setOn(true)); stage.current.set(now.current); } catch { /* no WebGL: the pictures stay */ }
    }, { rootMargin: "500px" });
    near.observe(el);
    return () => { dead = true; near.disconnect(); stage.current?.dispose(); stage.current = null; };
  }, []);
  useEffect(() => { now.current = progress; stage.current?.set(progress); }, [progress]);
  useEffect(() => { if (locks) stage.current?.lock(); }, [locks]);

  return (
    <div className={`vault ${on ? "gl-on" : ""}${progress >= 1 ? " open" : ""}`} aria-hidden="true">
      <img src="/scene/vault.webp" alt="" loading="lazy" />
      <img src="/scene/vault-open.webp" alt="" loading="lazy" />
      <canvas ref={canvas} />
    </div>
  );
}
