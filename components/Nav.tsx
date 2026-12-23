"use client";
// Clear over the hero, then a glass pill once the page scrolls. A white pill slides between the links and marks
// the section on screen.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { GitHub, Icon, Mark } from "./Icons";
import { REPO } from "../lib/site";

const S = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round", className: "ic", "aria-hidden": true } as const;
const ITEMS = [
  ["The robbery", "duel", <svg key="i" {...S}><path d="M1.4 5.6c2.2-1 4.4-1 6.6 0 2.2-1 4.4-1 6.6 0 .3 3.2-.9 5.6-3.3 5.6-1.6 0-2.4-1.6-3.3-1.6s-1.7 1.6-3.3 1.6C2.3 11.2 1.1 8.8 1.4 5.6z" /><path d="M4.3 7.7h1.2M10.5 7.7h1.2" /></svg>],
  ["Why 5 words", "why", <svg key="i" {...S}><circle cx="5" cy="11" r="3.2" /><path d="M7.3 8.7 13.8 2.2M11 5l2 2M9 7l1.4 1.4" /></svg>],
  ["72-hour wait", "wait", <svg key="i" {...S}><circle cx="8" cy="8" r="6.2" /><path d="M8 4.6V8l2.3 1.5" /></svg>],
  ["Blockchain", "chain", <svg key="i" {...S}><path d="M6.6 9.4a2.7 2.7 0 0 0 3.9 0l2.3-2.3a2.75 2.75 0 0 0-3.9-3.9l-.9.9" /><path d="M9.4 6.6a2.7 2.7 0 0 0-3.9 0L3.2 8.9a2.75 2.75 0 0 0 3.9 3.9l.9-.9" /></svg>],
  ["FAQ", "faq", <svg key="i" {...S}><circle cx="8" cy="8" r="6.2" /><path d="M6.3 6.2a1.8 1.8 0 0 1 3.5.6c0 1.2-1.8 1.6-1.8 2.6M8 11.6h.01" /></svg>],
] as const;

export default function Nav({ solid = false }: { solid?: boolean }) {
  const [down, setDown] = useState(false);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const links = useRef<HTMLDivElement>(null), pill = useRef<HTMLSpanElement>(null), mark = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);
  const float = down || solid || open, on = (down || solid) && at !== null;

  useEffect(() => {
    const f = () => {
      setDown(scrollY > 10);
      let cur: string | null = null;
      for (const [, id] of ITEMS) { const e = document.getElementById(id); if (e && e.getBoundingClientRect().top <= 140) cur = id; }
      const l = document.getElementById("limits"), q = document.getElementById("faq"); // this section has no link of its own
      if (l && q && l.getBoundingClientRect().top <= 140 && q.getBoundingClientRect().top > 140) cur = null;
      setAt(cur);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    f(); addEventListener("scroll", f, { passive: true }); addEventListener("keydown", esc);
    return () => { removeEventListener("scroll", f); removeEventListener("keydown", esc); };
  }, []);

  // One pill for all links. It slides from link to link, but appears and leaves in place.
  const place = useCallback((slide: boolean) => {
    const p = pill.current, a = links.current?.querySelector<HTMLElement>("[aria-current]");
    if (!p || !a) return;
    p.classList.toggle("jump", !slide);
    p.style.transform = `translateX(${a.offsetLeft}px)`; p.style.width = `${a.offsetWidth}px`;
    if (!slide) { void p.offsetWidth; p.classList.remove("jump"); }
  }, []);
  useLayoutEffect(() => { place(shown.current && on); shown.current = on; }, [at, on, place]);
  useEffect(() => { // the gaps shrink while the bar changes shape, so keep the pill under its link
    const o = new ResizeObserver(() => place(false));
    if (links.current) o.observe(links.current);
    return () => o.disconnect();
  }, [place]);

  // The logo hops once after loading, now and then, and when the pointer touches it.
  const hop = useCallback(() => {
    const m = mark.current;
    if (!m?.animate || m.getAnimations().length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const f = (y: number, r: number, s: number) => ({ transform: `translateY(${y}px) rotate(${r}deg) scale(${s})` });
    m.animate([f(0, 0, 1), f(-7, -7, 1.1), f(0, 6, 1), f(-3, -3, 1.04), f(0, 0, 1)], { duration: 900, easing: "ease-out" });
  }, []);
  useEffect(() => { const a = setTimeout(hop, 1600), b = setInterval(hop, 11000); return () => { clearTimeout(a); clearInterval(b); }; }, [hop]);

  return (
    <div className={`bar${float ? " float" : ""}${open ? " open" : ""}`}>
      <nav aria-label="Main">
        <a className="logo" href="/#demo" aria-label="Hesokuri home" onPointerEnter={hop}><span ref={mark}><Mark /></span>Hesokuri</a>
        <div className="links" id="links" ref={links}>
          <span className={`pil${on ? " on" : ""}`} ref={pill} aria-hidden="true"><i /></span>
          {ITEMS.map(([t, id, icon]) => <a key={id} href={`/#${id}`} aria-current={at === id ? "location" : undefined} onClick={() => setOpen(false)}>{icon}{t}</a>)}
        </div>
        <div className="end">
          <a className="round" href={REPO} target="_blank" rel="noreferrer" aria-label="View code on GitHub" title="View code on GitHub"><GitHub /></a>
          <a className="go" href="/app">Try the wallet<i><Icon n="arrow" /></i></a>
          <button className="round menu" aria-label="Menu" aria-expanded={open} aria-controls="links" onClick={() => setOpen((x) => !x)}><Icon n={open ? "cross" : "menu"} /></button>
        </div>
      </nav>
    </div>
  );
}
