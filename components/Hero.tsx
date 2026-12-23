"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import WaterScene, { type SceneState } from "./WaterScene";
import { useDemo, fmtUsd, short, type Code } from "./useDemo";
import { addrUrl } from "../lib/zama/chain";

const ORDER: SceneState[] = ["all", "pin", "pw", "w"];
const SAY: Record<SceneState, string> = { all: "Open your wallet!", pin: "Open your wallet!", pw: "Now the password!", w: "" };
const CODE_OF: Record<Exclude<SceneState, "all">, Code> = { pin: "pin", pw: "password", w: "words" };
const SRCS = { closed: "/scene/tertutup.webp", open: "/scene/terbuka.webp", solo: "/scene/sendiri.webp" };

export default function Hero({ repoUrl }: { repoUrl: string }) {
  const [s, setS] = useState<SceneState>("all");
  const [touched, setTouched] = useState(false);
  const [gl, setGl] = useState(false);
  const { readings, read } = useDemo();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (touched || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer.current = setTimeout(() => setS((x) => ORDER[(ORDER.indexOf(x) + 1) % 4]), s === "all" ? 4200 : 2600);
    return () => clearTimeout(timer.current);
  }, [s, touched]);

  const pick = (x: Exclude<SceneState, "all">) => { setTouched(true); clearTimeout(timer.current); setS(x); read(CODE_OF[x]); };
  const onReady = useCallback(() => setGl(true), []);

  const cur = s === "all" ? undefined : readings[CODE_OF[s]];
  const dailyShown = readings.pin ?? readings.password;
  const phoneAmount = s === "w" ? readings.words : s === "pw" ? readings.password : readings.pin ?? dailyShown;
  const sav = readings.words;

  return (
    <header className={`hero s-${s}`} id="demo">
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
                <button key={k} className={s === k ? "a" : ""} onClick={() => pick(k)} aria-pressed={s === k}>
                  <span>{k === "pin" ? "PIN" : k === "pw" ? "Password" : "5 secret words"}</span>
                  <b>{rd && Number.isFinite(rd.usd) ? fmtUsd(rd.usd) : k === "w" ? "$250,000" : "$300"}</b>
                </button>
              );
            })}
          </div>
          <ChainLine cur={cur} s={s} />
        </div>
      </div>
      <div className="scene">
        <div className={`pics${gl ? " gl-on" : ""}`}>
          <img src={SRCS.closed} alt="A masked robber points at Leo, who holds up his phone on a pier" />
          <img className="solo" src={SRCS.solo} alt="" />
          <img className="open" src={SRCS.open} alt="Under the water, an open safe full of money" />
          <i className="surf" />
          <WaterScene state={s} srcs={SRCS} onReady={onReady} />
        </div>
        <span className="say" aria-hidden={s === "w"}>{SAY[s] || "Open your wallet!"}</span>
        <span className="show" aria-live="polite">{phoneAmount && Number.isFinite(phoneAmount.usd) ? fmtUsd(phoneAmount.usd) : s === "w" ? "$250,000" : "$300"}</span>
        <span className="sav">{sav && Number.isFinite(sav.usd) ? fmtUsd(sav.usd) : "$250,000"}<small>hidden savings</small></span>
      </div>
    </header>
  );
}

function ChainLine({ cur, s }: { cur?: { live: boolean; pending?: boolean; handle?: string; contract?: string; readAt: string; error?: string }; s: SceneState }) {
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
