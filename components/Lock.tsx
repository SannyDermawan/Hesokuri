"use client";
import { useState } from "react";
import Vault from "./Vault";

export default function Lock() {
  const [h, setH] = useState(0);
  const [done, setDone] = useState(false); // cancelled: the vault stays shut until the visitor starts over
  const [locks, setLocks] = useState(0);
  const up = h === 72 && !done, over = up || done;
  const msg = done ? "Every key is new, and the old codes are dead. $250,000 stays with Leo." : up ? "Time is up. The savings can move, and it is too late to cancel." : h ? "Locked. Nobody can skip this." : "Drag to let time pass. Your recovery sheet and your secret words can cancel the move before it ends.";
  return (
    <section className="lock" id="wait" data-vault={done ? "locked" : up ? "open" : "shut"}>
      <Vault progress={done ? 0 : h / 72} locks={locks} />
      <div className="w lk">
        <h2>He got the secret words?<br />He still waits.</h2>
        <div className="hrs" aria-live="polite">{done ? "Cancelled" : `${72 - h}h`}</div>
        <p>{msg}</p>
        <input type="range" min={0} max={72} value={h} disabled={done} aria-label="Hours passed"
          style={{ ["--v" as any]: `${(h / 72) * 100}%` }} onChange={(e) => setH(+e.target.value)} />
        <button className={`pill ${over ? "out" : "hot"}`} onClick={() => { if (over) { setH(0); setDone(false); } else { setDone(true); setLocks((x) => x + 1); } }}>{over ? "Start over" : "Cancel with sheet and words"}</button>
      </div>
    </section>
  );
}
