"use client";
import { useEffect, useRef, useState } from "react";
import { SOURCES } from "../lib/sources";

export default function Real() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e], o) => { if (e.isIntersecting) { setSeen(true); o.disconnect(); } }, { threshold: .25 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <section id="real" className="w">
      <h2>This is really happening.</h2>
      <div className={`two ${seen ? "seen" : ""}`} ref={ref}>
        <div className="bars">
          <h3>Money at stake in verified physical attacks on crypto holders</h3>
          <div className="plot"><div style={{ height: "6.35%" }}><b>$10.5M</b></div><div style={{ height: "75%" }}><b>$124.1M</b></div></div>
          <div className="bl"><span>Jan–Jun 2025</span><span>Jan–Jun 2026</span></div>
          <p className="src">52 attacks in six months. Source: <a href={SOURCES.certik.url} target="_blank" rel="noreferrer">CertiK</a></p>
        </div>
        <ul className="cs">
          <li><time>Dec 2024</time><div>Bali. Taken to a villa and forced to send about $214,000, police say.<br /><a href={SOURCES.bali2024.url} target="_blank" rel="noreferrer">Jakarta Globe</a></div></li>
          <li><time>Oct 2025</time><div>Bali. A man reported being kidnapped and forced to send about $4,600.<br /><a href={SOURCES.bali2025.url} target="_blank" rel="noreferrer">The Jakarta Post</a></div></li>
          <li><time>Jul 2026</time><div>Bali. A man reported being held 30 hours until he gave up his password.<br /><a href={SOURCES.bali2026.url} target="_blank" rel="noreferrer">BaliNews</a></div></li>
        </ul>
      </div>
    </section>
  );
}
