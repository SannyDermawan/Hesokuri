"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HeroScene from "./HeroScene";
import type { Beat } from "./three/heroStage";
import { Icon } from "./Icons";
import { useDemo, fmtUsd, type Code, type Reading } from "./useDemo";
import { addrUrl } from "../lib/zama/chain";

const ORDER: Beat[] = ["all", "pin", "pw", "w"];
const CODE_OF: Record<Exclude<Beat, "all">, Code> = { pin: "pin", pw: "password", w: "words" };
// What the three buttons say. "or" shows until the testnet answers.
const KEYS: { beat: Exclude<Beat, "all">; label: string; or: string }[] = [
  { beat: "pin", label: "PIN", or: "$300" },
  { beat: "pw", label: "5 everyday words", or: "$300" },
  { beat: "w", label: "5 secret words", or: "$250,000" },
];
const DUR: Record<Beat, number> = { all: 4200, pin: 4400, pw: 5800, w: 8600 };
const usd = (r: Reading | undefined, or: string) => (r && Number.isFinite(r.usd) ? fmtUsd(r.usd) : or);

export default function Hero() {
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
  const story = s === "w" ? `Alone, Leo types his 5 secret words. ${w} was hidden under the water.` : s === "all" ? "A robber tells Leo to open his wallet." : `The ${s === "pin" ? "PIN" : "5 everyday words"} show${s === "pin" ? "s" : ""} the robber ${s === "pin" ? pin : pw}.`;

  return (
    <header className={`hero s-${s}${gl && !touched ? " auto" : ""}`} id="demo">
      <div className="col w">
        <div className="txt">
          <h1>Robbers see only<br />your everyday money.</h1>
          <p className="lede">Your savings stay hidden, even on&#8209;chain. Nothing on the screen or the blockchain shows there is more.</p>
          <div className="try"><h2 id="try">Open Leo&apos;s wallet with</h2><Source r={cur ?? readings.words ?? readings.pin} /></div>
          <div className="codes" role="group" aria-labelledby="try">
            {KEYS.map(({ beat: k, label, or }) => (
              <button key={k} className={`k-${k}${s === k ? " a" : ""}`} onClick={() => pick(k)} aria-pressed={s === k} style={{ ["--dur" as any]: `${DUR[k]}ms` }}>
                <span>{label}</span><b>{usd(readings[CODE_OF[k]], or)}</b><i><Icon n="arrow" /></i>
              </button>
            ))}
          </div>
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

/** says whether the amounts are live, and links to the contract they come from */
function Source({ r }: { r?: Reading }) {
  if (!r?.readAt) return <span className="tag"><i className="dot wait" />Reading BNB testnet</span>;
  const day = new Date(r.readAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return <a className="tag" href={addrUrl(r.contract ?? "")} target="_blank" rel="noreferrer"><i className={`dot${r.live ? "" : " rec"}`} />{r.live ? "Live from BNB testnet" : `Recorded ${day}`}</a>;
}
