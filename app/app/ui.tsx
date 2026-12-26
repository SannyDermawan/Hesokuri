"use client";
// Small pieces shared by every wallet screen. Nothing here knows about savings.
import { useState, type ReactNode, type RefObject } from "react";
import { txUrl } from "../../lib/zama/chain";
import { qrPath, QR_SIZE } from "./qr";

export type Status = { kind: "wait" | "ok" | "bad"; text: string; tx?: string; sub?: string; at?: number } | null;

const ICONS = {
  home: "M4 11 12 4l8 7M6 9.5V20h12V9.5",
  list: "M4 7h16M4 12h16M4 17h10",
  gear: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  send: "M7 17 17 7M9 7h8v8",
  receive: "M17 7 7 17M15 17H7V9",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  check: "M5 12.5 10 17.5 19 7",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z",
  eyeOff: "M4 4l16 16M9.5 6a9.6 9.6 0 0 1 2.5-.4c6 0 9.5 6.4 9.5 6.4a16 16 0 0 1-3 3.7M6.3 7.7A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.3-1.1",
  out: "M9 5H5v14h14v-4M13 5h6v6M19 5l-8 8",
  close: "M6 6l12 12M18 6 6 18",
  alert: "M12 8v5M12 16.5v.1M12 3.5 21.5 20h-19z",
} as const;
export type IconName = keyof typeof ICONS;
export function Icon({ n }: { n: IconName }) {
  return <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[n]} /></svg>;
}

const Mark = () => <><svg viewBox="0 0 30 24" fill="none" stroke="#ff4b1f" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 15.5 10.5 7q2-2 4.2 0L27 19" /></svg><span>Hesokuri</span></>;
/** `link` only before a wallet exists: the home page explains savings, so the lock screen and the open wallet do not lead there. */
export function Logo({ link }: { link?: boolean }) {
  return link ? <a className="wlogo" href="/"><Mark /></a> : <span className="wlogo"><Mark /></span>;
}

export function StatusLine({ st, act, close }: { st: Status; act?: { label: string; go: () => void }; close?: () => void }) {
  if (!st) return null;
  return (
    <div className={`status ${st.kind}`} role="status">
      {st.kind === "wait" ? <i className="spin" /> : <Icon n={st.kind === "ok" ? "check" : "alert"} />}
      <span>{st.kind === "ok" && !st.tx ? <b>{st.text}</b> : st.text}{st.tx ? <> <a href={txUrl(st.tx)} target="_blank" rel="noreferrer">View on BscScan</a></> : null}{st.sub ? <em>{st.sub}</em> : null}</span>
      {act ? <button className="do" onClick={act.go}>{act.label}</button> : null}
      {close && st.kind !== "wait" ? <button className="x" aria-label="Dismiss" onClick={close}><Icon n="close" /></button> : null}
    </div>
  );
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function Copy({ text, label = "Copy address" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <button className="copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); }).catch(() => {}); }}><Icon n={done ? "check" : "copy"} />{done ? "Copied" : label}</button>;
}

export function Qr({ address }: { address: string }) {
  return <svg className="qr" viewBox={`-3 -3 ${QR_SIZE + 6} ${QR_SIZE + 6}`} role="img" aria-label="QR code of this address" shapeRendering="crispEdges"><path d={`M-3 -3h${QR_SIZE + 6}v${QR_SIZE + 6}h-${QR_SIZE + 6}z`} fill="#fff" /><path d={qrPath(address)} fill="#150504" /></svg>;
}

/** The 12 backup words of the recovery sheet. Stays in the box: React only learns how many words there are. */
export function SheetBox({ id, label, box, count, onCount, onEnter }: { id: string; label: string; box: RefObject<HTMLTextAreaElement | null>; count: number; onCount: (n: number) => void; onEnter: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <div className="lrow"><label htmlFor={id}>{label}</label><button type="button" className="eye2" aria-label="Show what I type" aria-pressed={show} onClick={() => setShow(!show)}><Icon n={show ? "eyeOff" : "eye"} /></button></div>
      <textarea id={id} ref={box} className={`inp${show ? "" : " mask"}`} rows={3} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} data-1p-ignore="" data-lpignore="true" placeholder="12 backup words, in order"
        onInput={(e) => onCount((e.currentTarget.value.match(/[a-z]+/gi) ?? []).length)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(); } }} />
      <div className="count twelve" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} className={count > i ? "on" : ""} />)}<span>{Math.min(count, 12)} of 12</span></div>
    </div>
  );
}

/** Six places for the PIN. The real input lies invisibly on top, so paste and phone keyboards work as usual. */
export function PinBox({ id, label, value, onChange, onEnter }: { id: string; label: string; value: string; onChange: (v: string) => void; onEnter?: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <div className="lrow"><label htmlFor={id}>{label}</label><button type="button" className="eye2" aria-label="Show digits" aria-pressed={show} onClick={() => setShow(!show)}><Icon n={show ? "eyeOff" : "eye"} /></button></div>
      <div className="pinbox">
        {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} aria-hidden="true" className={i < value.length ? "in" : i === value.length ? "at" : ""}>{i < value.length ? (show ? value[i] : "•") : ""}</i>)}
        <input id={id} type="password" inputMode="numeric" maxLength={6} autoFocus autoComplete="off" data-1p-ignore="" data-lpignore="true" value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => { if (e.key === "Enter" && value) onEnter?.(); }} />
      </div>
    </div>
  );
}

/** One box for five words. What is typed stays in the input: React only learns how many words there are. */
export function WordsBox({ id, label, box, onCount, onEnter, count, free }: { id: string; label: string; box: RefObject<HTMLInputElement | null>; onCount: (n: number) => void; onEnter: () => void; count: number; free?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <div className="lrow"><label htmlFor={id}>{label}</label><button type="button" className="eye2" aria-label="Show what I type" aria-pressed={show} onClick={() => setShow(!show)}><Icon n={show ? "eyeOff" : "eye"} /></button></div>
      <input id={id} ref={box} className="inp" type={show ? "text" : "password"} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} data-1p-ignore="" data-lpignore="true" placeholder={free ? "" : "5 words, with spaces"}
        onInput={(e) => onCount(e.currentTarget.value.trim().split(/\s+/).filter(Boolean).length)} onKeyDown={(e) => { if (e.key === "Enter") onEnter(); }} />
      {free ? null : <div className="count" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={count >= i ? "on" : ""} />)}<span>{Math.min(count, 5)} of 5</span></div>}
    </div>
  );
}

export function WordList({ words }: { words: string[] }) {
  return <div className="words">{words.map((x, i) => <span key={i}><i>{i + 1}</i>{x}</span>)}</div>;
}

/** The screens before the wallet is open: the form on the left, one picture on the right. */
export type Art = "savings" | "robber" | "vault" | "sea";
const ART: Record<Art, string> = { savings: "/scene/hero-savings.webp", robber: "/scene/hero-robbed.webp", vault: "/scene/bawah.webp", sea: "/wallet/sea.webp" };
export function Gate({ art, caption, top, children, tall, link }: { art: Art; caption?: ReactNode; top?: ReactNode; children: ReactNode; tall?: boolean; link?: boolean }) {
  return (
    <div className={`gate${tall ? " tall" : ""}`}>
      <div className="gate-l">
        <header className="gate-h"><Logo link={link} />{top}</header>
        <main className="gate-m">{children}</main>
        <footer className="gate-f">BNB testnet prototype. Not audited. Test money only.</footer>
      </div>
      <aside className="gate-r"><img key={art} className={`a-${art}`} src={ART[art]} alt="" />{caption ? <p>{caption}</p> : null}</aside>
    </div>
  );
}

export function Head({ title, back, children }: { title: string; back?: () => void; children?: ReactNode }) {
  return <div className="head">{back ? <button className="round" aria-label="Back" onClick={back}><Icon n="back" /></button> : null}<div><h1>{title}</h1>{children ? <p className="sub">{children}</p> : null}</div></div>;
}

export function Choice({ on, name, text, pick }: { on: boolean; name: string; text: string; pick: () => void }) {
  return <button type="button" className={`choice${on ? " on" : ""}`} aria-label={name} aria-pressed={on} onClick={pick}><i /><span><b>{name}</b>{text}</span></button>;
}
