"use client";
// Clear over the hero, then a floating rounded bar once the page scrolls.
import { useEffect, useState } from "react";
import { GitHub, Icon, Mark } from "./Icons";
import { REPO } from "../lib/site";

const ITEMS = [["Product", "duel", "product"], ["How it works", "wait", "clock"], ["Privacy", "chain", "eyeoff"], ["Limits", "limits", "shield"], ["FAQ", "faq", "faq"]] as const;

export default function Nav({ solid = false }: { solid?: boolean }) {
  const [down, setDown] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const f = () => setDown(scrollY > 40);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    f(); addEventListener("scroll", f, { passive: true }); addEventListener("keydown", esc);
    return () => { removeEventListener("scroll", f); removeEventListener("keydown", esc); };
  }, []);
  return (
    <div className={`bar${down || solid || open ? " float" : ""}${open ? " open" : ""}`}>
      <nav aria-label="Main">
        <a className="logo" href="/#demo" aria-label="Hesokuri home"><Mark />Hesokuri</a>
        <div className="links" id="links">
          {ITEMS.map(([t, id, icon]) => <a key={id} href={`/#${id}`} onClick={() => setOpen(false)}><Icon n={icon} />{t}</a>)}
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
