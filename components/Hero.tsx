"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HeroScene from "./HeroScene";
import type { Beat } from "./three/heroStage";
import { useDemo, fmtUsd, short, type Code, type Reading } from "./useDemo";
import { addrUrl } from "../lib/zama/chain";

const ORDER: Beat[] = ["all", "pin", "pw", "w"];
const CODE_OF: Record<Exclude<Beat, "all">, Code> = { pin: "pin", pw: "password", w: "words" };
const DUR: Record<Beat, number> = { all: 4200, pin: 4400, pw: 5800, w: 8600 };
const usd = (r: Reading | undefined, or: string) => (r && Number.isFinite(r.usd) ? fmtUsd(r.usd) : or);

export default function Hero({ repoUrl }: { repoUrl: string }) {
  const [cue, setCue] = useState<{ beat: Beat; n: number }>({ beat: "all", n: 0 });
  const [touched, setTouched] = useState(false);
  const [gl, setGl] = useState(false);
  const { readings, read } = useDemo();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const s = cue.beat;

  // The story plays by itself once the live scene is on screen, and stops at the first tap.
  useEffect(() => {
    if (touched || !gl) return;
    timer.current = setTimeout(() => setCue((x) => ({ beat: ORDER[(ORDER.indexOf(x.beat) + 1) % 4], n: x.n + 1 })), DUR[s]);
    return () => clearTimeout(timer.current);
  }, [cue, s, touched, gl]);

  const pick = (x: Exclude<Beat, "all">) => { setTouched(true); clearTimeout(timer.current); setCue((c) => ({ beat: x, n: c.n + 1 })); read(CODE_OF[x]); };
  const onReady = useCallback(() => setGl(true), []);

  const cur = s === "all" ? undefined : readings[CODE_OF[s]];
  const pin = usd(readings.pin ?? readings.password, "$300"), pw = usd(readings.password, "$300"), w = usd(readings.words, "$250,000");
  const money = useMemo(() => ({ pin, pw, w }), [pin, pw, w]);
  const story = s === "w" ? `Alone, Leo types his 5 secret words. ${w} was hidden under the water.` : s === "all" ? "A robber tells Leo to open his wallet." : `The ${s === "pin" ? "PIN" : "password"} shows the robber ${s === "pin" ? pin : pw}.`;

  return (
    <header className={`hero s-${s}${gl && !touched ? " auto" : ""}`} id="demo">
      <div className="col w">
        <nav className="nav">
          <a className="logo" href="#demo" aria-label="Hesokuri home">
            <svg viewBox="0 0 30 24" fill="none" stroke="#ff4b1f" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 15.5 10.5 7q2-2 4.2 0L27 19" /></svg>
            Hesokuri
          </a>
          <div className="navr">
            <a className="navl" href="/app">Try the wallet</a>
            <a className="pill out" href={repoUrl}>View code</a>
          </div>
        </nav>
        <div className="txt">
          <h1>Robbers see $300.<br />Your savings<br />stay hidden.</h1>
          <p className="lede">A crypto wallet for the day someone forces you to open it.</p>
          <p className="proto">Two encrypted balances on BNB testnet. Savings need 5 words and a 72-hour wait. Prototype, test money only. Tap a code to open Leo&apos;s demo wallet:</p>
          <div className="codes" role="group" aria-label="Try the three codes on the demo wallet">
            {(["pin", "pw", "w"] as const).map((k) => {
              const rd = readings[CODE_OF[k]];
              return (
                <button key={k} className={s === k ? "a" : ""} onClick={() => pick(k)} aria-pressed={s === k} style={{ ["--dur" as any]: `${DUR[k]}ms` }}>
                  <span>{k === "pin" ? "PIN" : k === "pw" ? "Password" : "5 secret words"}</span>
                  <b>{rd && Number.isFinite(rd.usd) ? fmtUsd(rd.usd) : k === "w" ? "$250,000" : "$300"}</b>
                </button>
              );
            })}
          </div>
          <ChainLine cur={cur} s={s} />
        </div>
      </div>
      <div className={`scene${gl ? " live" : ""}`}>
        <img src="/scene/hero-robbed.webp" alt="On a pier at sunset, a masked robber stares at the $300 on Leo's phone" fetchPriority="high" />
        <img className="deep" src="/scene/hero-savings.webp" alt="" loading="lazy" />
        <HeroScene cue={cue} money={money} onReady={onReady} />
      </div>
      <p className="sr" aria-live={touched ? "polite" : "off"}>{story}</p>
    </header>
  );
}

function ChainLine({ cur, s }: { cur?: { live: boolean; pending?: boolean; handle?: string; contract?: string; readAt: string; error?: string }; s: Beat }) {
  if (s === "all" || !cur || (!cur.readAt && !cur.pending)) return <p className="chainline"><span className="tag">Tap a code. The demo wallet is read from BNB testnet.</span></p>;
  if (!cur.readAt) return <p className="chainline"><span className="tag"><i className="dot wait" />Reading BNB testnet…</span></p>;
  const when = cur.readAt ? new Date(cur.readAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <p className="chainline">
      <span className="tag">
        <i className={`dot ${cur.live ? "" : "rec"}`} />
        {cur.live ? "Live from BNB testnet" : `Recorded result, ${when}`}
        {cur.handle ? <> · encrypted balance on chain <a className="u mono" href={addrUrl(cur.contract ?? "")} target="_blank" rel="noreferrer">{short(cur.handle)}</a></> : null}
      </span>
    </p>
  );
}
