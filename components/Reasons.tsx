"use client";
// "Every part has a reason": six things a robber or a mistake could try, each with the part that answers it.
// The list alone tells everything; the picture on the right shows the one that is picked and moves on by itself.
import { useEffect, useRef, useState } from "react";

const Lock = () => <svg className="pad" viewBox="0 0 24 24"><path d="M7.5 11V7.6a4.5 4.5 0 0 1 9 0V11" /><rect x="4.5" y="10.5" width="15" height="10.5" rx="3" /></svg>;
const Code = ({ children }: { children: string }) => <code>{children}</code>;
const STAY = 5200; // ms for each picture while nobody has chosen one

const ROWS: { ask: string; why: string; say: string; pic: React.ReactNode }[] = [
  { ask: "He looks for a second wallet", why: "Both balances share one address. A second address would show that there is a vault.", say: "Just one address?",
    pic: <div className="r-addr"><b className="plate">Leo’s only address</b><i className="fork" /><div><span><Lock />Balance</span><span><Lock />Savings</span></div><p>Both are always there, and both are encrypted.</p></div> },
  { ask: "He searches the phone", why: "It holds three sealed boxes of the same size, whether savings are used or not.", say: "They all look the same.",
    pic: <div className="r-box"><div>{[0, 1, 2].map((i) => <span key={i}><Lock /></span>)}</div><p>Same size, random order, no labels.</p></div> },
  { ask: "He reads the history", why: "It lists everyday payments only. It says that it is not complete, and never mentions savings.", say: "Coffee money.",
    pic: <div className="r-list"><b>Activity</b>{[["Send", "$12"], ["Receive", "$40"], ["Add money", "$100"]].map(([a, v]) => <span key={a}>{a}<em>{v}</em></span>)}<p>This list is not complete.</p></div> },
  { ask: "He follows the payments", why: "Between Hesokuri wallets, everyone sees who and when. Nobody else sees how much.", say: "How much was it?",
    pic: <div className="r-list pub"><b>Public record</b><span>From, to and time<em>Visible</em></span><span>Amount sent<Code>7f3a9c1e…</Code></span><span>Money added<em>$1,000,000</em></span><p>Every test wallet shows the same $1,000,000 when it adds money. The real part is encrypted. Real dollars cannot do this yet.</p></div> },
  { ask: "He wants the 12 words", why: "They are shown once and never stored. After that, only your paper has them.", say: "They're not in here.",
    pic: <div className="r-words"><div>{Array.from({ length: 12 }, (_, i) => <span key={i}>{i + 1}</span>)}</div><p>Nothing to find on the phone.</p></div> },
  { ask: "You leave the phone open", why: "It locks itself after 5 minutes without use. You can make that 1 or 15.", say: "Too late.",
    pic: <div className="r-auto"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" /><circle className="run" cx="60" cy="60" r="52" pathLength="100" /></svg><Lock /><p>5 minutes without use, then every balance is locked.</p></div> },
];

export default function Reasons() {
  const sec = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0), [auto, setAuto] = useState(false), [mine, setMine] = useState(false);
  useEffect(() => { // moves on only while the section is on screen and nobody has chosen
    const s = sec.current; if (!s || mine || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setAuto(e.isIntersecting), { threshold: .45 }); io.observe(s);
    return () => { io.disconnect(); setAuto(false); };
  }, [mine]);
  useEffect(() => { if (!auto) return; const t = setTimeout(() => setAt((x) => (x + 1) % ROWS.length), STAY); return () => clearTimeout(t); }, [auto, at]);
  const pick = (i: number) => {
    setMine(true); setAt(i);
    // stacked on a phone, the picture sits above the list and may be off the screen
    if (innerWidth <= 900) sec.current?.querySelector(".show")?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const r = ROWS[at];
  return (
    <section id="reasons" className="w" ref={sec}>
      <h2>Every part has a reason</h2>
      <p className="lead">Each one answers something a robber could try, or a mistake you could make.</p>
      <div className={`whys${auto ? " auto" : ""}`} style={{ ["--stay" as any]: `${STAY}ms` }}>
        <ol>{ROWS.map((x, i) => <li key={x.ask}><button className={i === at ? "a" : ""} aria-pressed={i === at} aria-controls="reason" onClick={() => pick(i)}><i>{i + 1}</i><span><b>{x.ask}</b><span>{x.why}</span></span></button></li>)}</ol>
        <div className="show" id="reason">
          <div className="pane" key={at}>{r.pic}</div>
          <img src="/scene/robber-lost.webp" alt="The robber scratches his head." loading="lazy" />
          <p className="say" key={r.say}>{r.say}</p>
        </div>
      </div>
    </section>
  );
}
