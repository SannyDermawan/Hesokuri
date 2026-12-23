"use client";
import { useState } from "react";
import Vault from "./Vault";

export default function Lock() {
  const [h, setH] = useState(0);
  const [cx, setCx] = useState(0);
  const [done, setDone] = useState(false);
  const left = 72 - h;
  const msg = done ? "Old codes are dead. $250,000 stays with Leo." : h === 0 ? "Drag to let time pass. Your recovery sheet can cancel the move before it ends." : h < 72 ? "Locked. Nobody can skip this." : "Time is up. The savings can move.";
  return (
    <section className="lock" id="wait">
      <Vault progress={h / 72} cancelled={cx} />
      <div className="w lk">
        <h2>He got the secret words?<br />He still waits.</h2>
        <div className="hrs" aria-live="polite">{done ? "Cancelled" : `${left}h`}</div>
        <p>{msg}</p>
        <input type="range" min={0} max={72} value={h} aria-label="Hours passed"
          style={{ ["--v" as any]: `${(h / 72) * 100}%` }}
          onChange={(e) => { setDone(false); setH(+e.target.value); }} />
        <button className="pill hot" onClick={() => { setH(0); setDone(true); setCx((x) => x + 1); }}>Cancel with recovery sheet</button>
      </div>
    </section>
  );
}
