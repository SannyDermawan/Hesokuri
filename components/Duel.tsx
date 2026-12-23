"use client";
import { useEffect, useRef, useState } from "react";

const Pile = ({ n, cls }: { n: number; cls: string }) => (
  <div className={`pile ${cls}`}>{Array.from({ length: n }, (_, i) => <img key={i} src="/scene/uang.webp" alt="" loading="lazy" />)}</div>
);

export default function Duel() {
  const [robbed, setRobbed] = useState(false);
  const [n, setN] = useState(20);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setN(innerWidth <= 900 ? 15 : 20);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !ref.current) return;
    const io = new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); setTimeout(() => setRobbed(true), 1200); } }, { threshold: .25 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <section id="duel" className="w">
      <h2>Same robbery. Different ending.</h2>
      <div className={`two ${robbed ? "go" : ""}`} ref={ref}>
        <div className="pn">
          <div className="top"><h3>Normal wallet</h3><b className={robbed ? "lost" : ""}>{robbed ? "Lost $250,300" : "$250,300"}</b></div>
          <img className="th" src="/scene/perampok.webp" alt="Robber" loading="lazy" />
          <Pile n={n} cls="up" />
          <img className="le" src="/scene/leo.webp" alt="Leo" loading="lazy" />
          <div className="bot">{robbed ? "Nothing left" : "Nothing hidden"}</div>
        </div>
        <div className="pn us">
          <div className="top"><h3>Hesokuri</h3><b className={robbed ? "lost" : ""}>{robbed ? "Lost $300" : "$300"}</b></div>
          <img className="th" src="/scene/perampok.webp" alt="Robber" loading="lazy" />
          <Pile n={1} cls="up" />
          <img className="le" src="/scene/leo.webp" alt="Leo" loading="lazy" />
          <div className="bot">$250,000 hidden in savings</div>
          <Pile n={18} cls="dn" />
        </div>
      </div>
      <div className="act"><button className="pill hot" onClick={() => setRobbed((r) => !r)}>{robbed ? "Reset" : "Rob both wallets"}</button></div>
    </section>
  );
}
