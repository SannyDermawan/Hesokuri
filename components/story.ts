// Small helpers for the sections that tell a story in cards. On a phone the cards are stacked, so each
// story starts when its own card is on screen, and a press brings the card it changes into view.

/** are the two cards of a section under each other? */
export const stacked = (box: Element) => { const [a, b] = box.querySelectorAll<HTMLElement>(".cc"); return !!b && b.offsetTop > a.offsetTop; };

/** scrolls to an element unless all of it is already visible below the navbar; says whether it had to */
export function bring(el: Element | null | undefined) {
  if (!el) return false;
  const r = el.getBoundingClientRect(); if (r.top >= 70 && r.bottom <= innerHeight) return false;
  el.scrollIntoView({ block: r.height > innerHeight - 100 ? "start" : "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return true;
}

/** calls f once for every card, when that card comes on screen; returns the way to stop */
export function onSeen(cards: Element[], f: (i: number) => void, threshold = .4) {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); f(cards.indexOf(e.target)); } }, { threshold });
  cards.forEach((c) => io.observe(c)); return () => io.disconnect();
}
