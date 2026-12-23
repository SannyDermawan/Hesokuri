"use client";
// The Hesokuri wallet on BNB testnet. Keys stay in this browser; five words never do.
// Rule for every screen: what opens with the PIN or the password looks the same whether savings are
// used or not. No label, message, picture or wait on those screens may depend on savings.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatEther, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import deploy from "../../deployments/bscTestnet.json";
import { CUSDC, USDC, hesokuriAbi, tokenAbi, addrUrl } from "../../lib/zama/chain";
import {
  generateSecretWords, deriveSavings, randomSavingsSlot, newDailyKeys, newRecoveryKey, makeWraps, unwrapDaily,
  isValidPin, isValidPassword, looksLikeFiveWords, randomSalt, randomTag, newPeekKey, WRONG_CODE, type StoredWallet, type DailyKeys,
} from "../../lib/keys";
import { Choice, Copy, Gate, Head, Icon, Logo, Qr, Secret, StatusLine, short, type Art, type IconName, type Status } from "./ui";

type Which = "Hesokuri" | "HesokuriDemo";
const CONTRACTS: Record<Which, `0x${string}`> = { Hesokuri: (deploy as any).Hesokuri.address, HesokuriDemo: (deploy as any).HesokuriDemo.address };
const STORE = "hesokuri.wallet.v1";
const USD = 1_000_000n;
const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";

type Session = { keys: DailyKeys; wallet: StoredWallet };
type Savings = { tag: bigint };

const load = (): StoredWallet | null => { try { const s = localStorage.getItem(STORE); return s ? JSON.parse(s) : null; } catch { return null; } };
const save = (w: StoredWallet) => localStorage.setItem(STORE, JSON.stringify(w));
const usd = (v: bigint) => "$" + (Number(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 });
const plain = (v: bigint) => { const f = (v % USD).toString().padStart(6, "0").replace(/0+$/, ""); return `${v / USD}${f ? "." + f : ""}`; };
const parseUsd = (s: string): bigint | null => { const m = s.trim().replace(/[$,]/g, ""); if (!/^\d+(\.\d{1,6})?$/.test(m)) return null; const [a, b = ""] = m.split("."); return BigInt(a) * USD + BigInt((b + "000000").slice(0, 6)); };
const bnb = (v: bigint | null) => (v === null ? "…" : `${Number(formatEther(v)).toFixed(4)} tBNB`);

async function lib() { return import("../../lib/zama/client"); }

export default function Wallet() {
  const [stored, setStored] = useState<StoredWallet | null | undefined>(undefined);
  const [sess, setSess] = useState<Session | null>(null);
  const [sav, setSav] = useState<Savings | null>(null);
  const [mode, setMode] = useState<"home" | "create" | "recover">("home");
  useEffect(() => { setStored(load()); }, []);
  const lock = () => { setSess(null); setSav(null); };
  const enter = (w: StoredWallet, k: DailyKeys) => { setStored(w); setSess({ wallet: w, keys: k }); setMode("home"); };

  return (
    <div className="wl">
      {stored === undefined ? null
        : sess ? <Home s={sess} sav={sav} setSav={setSav} lock={lock} recover={() => { lock(); setMode("recover"); }} />
        : mode === "create" ? <Create onDone={enter} back={() => setMode("home")} />
        : mode === "recover" ? <Recover onDone={enter} back={() => setMode("home")} />
        : stored ? <Unlock w={stored} onDaily={(k) => setSess({ wallet: stored, keys: k })} onRecover={() => setMode("recover")} />
        : <Welcome create={() => setMode("create")} recover={() => setMode("recover")} />}
    </div>
  );
}

function Welcome({ create, recover }: { create: () => void; recover: () => void }) {
  return (
    <Gate art="savings" tall>
      <h1 className="big">One wallet, two balances</h1>
      <p className="sub">Your PIN opens everyday money. Five secret words open savings, which only move after 72 hours.</p>
      <div className="stack">
        <button className="pill hot" onClick={create}>Create wallet</button>
        <button className="pill out" onClick={recover}>Use recovery sheet</button>
      </div>
      <p className="note">No email and no account. Your keys stay in this browser. Want to look first? The <a className="link" href="/#demo">demo on the home page</a> needs nothing.</p>
    </Gate>
  );
}

function Unlock({ w, onDaily, onRecover }: { w: StoredWallet; onDaily: (k: DailyKeys) => void; onRecover: () => void }) {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true); setErr("");
    const code = v; setV("");
    // The same box takes the PIN, the password or the five words. Wrong is always "Wrong code".
    const k = await unwrapDaily(code, w.salt, w.wraps);
    setBusy(false);
    if (k) onDaily(k); else setErr(WRONG_CODE);
  };
  return (
    <Gate art="sea" tall>
      <h1 className="big">Welcome back</h1>
      <p className="sub">History is not kept on this device.</p>
      <Secret id="code" label="PIN or password" value={v} onChange={(x) => { setV(x); if (err) setErr(""); }} onEnter={go} eye="Show what I type" focus />
      <div className="err" role="alert">{err}</div>
      <div className="stack"><button className="pill hot" disabled={!v || busy} onClick={go}>{busy ? <><i className="spin" />Checking…</> : "Open"}</button></div>
      <p className="note">Lost your phone or codes? <button className="link" onClick={onRecover}>Use your recovery sheet</button></p>
    </Gate>
  );
}

function Progress({ n, names }: { n: number; names: string[] }) {
  return <div className="prog" role="img" aria-label={`Step ${n + 1} of ${names.length}`}><div className="steps">{names.map((x, i) => <i key={x} className={i <= n ? "on" : ""} />)}</div><p>{n + 1} of {names.length} · {names[n]}</p></div>;
}

const CREATE_ART: [Art, string][] = [
  ["robber", "Both codes open the same balance. This is all they show."],
  ["vault", "Nobody can skip the wait. Not a robber, not you, not us."],
  ["savings", "Only these words open the savings."],
  ["vault", "The sheet cancels every move that is still waiting."],
  ["sea", "Test BNB is free and has no value."],
];

function Create({ onDone, back }: { onDone: (w: StoredWallet, k: DailyKeys) => void; back: () => void }) {
  const [step, setStep] = useState(0);
  const [which, setWhich] = useState<Which>("HesokuriDemo");
  const [pin, setPin] = useState(""); const [pw, setPw] = useState("");
  const [words, setWords] = useState<string[] | null>(null);
  const [skip, setSkip] = useState(false);
  const [err, setErr] = useState("");
  const keys = useMemo(() => ({ daily: newDailyKeys(), recovery: newRecoveryKey(), salt: randomSalt() }), []);
  const phoneAddr = privateKeyToAccount(keys.daily.phoneKey).address;
  const recAddr = privateKeyToAccount(keys.recovery).address;
  const [st, setSt] = useState<Status>(null);
  const [bal, setBal] = useState<bigint | null>(null);

  useEffect(() => { if (step === 2 && !words) setWords(generateSecretWords(5)); }, [step, words]);
  useEffect(() => {
    if (step !== 4) return;
    let stop = false;
    const tick = async () => { const { pc } = await lib(); const b = await pc.getBalance({ address: phoneAddr }).catch(() => null); if (!stop) { setBal(b); setTimeout(tick, 5000); } };
    tick(); return () => { stop = true; };
  }, [step, phoneAddr]);

  const codes = () => {
    if (!isValidPin(pin)) return setErr("Use exactly 6 digits for the PIN.");
    if (!isValidPassword(pw)) return setErr("Use 8 or more characters for the password.");
    setErr(""); setStep(1);
  };

  const finish = async () => {
    setSt({ kind: "wait", text: "Creating your wallet on BNB testnet. This takes about a minute." });
    try {
      const { encrypt, walletFor, pc, gasPrice } = await lib();
      const C = CONTRACTS[which];
      const slot = skip || !words ? randomSavingsSlot() : await deriveSavings(words.join(" "), keys.salt);
      setWords(null); // forget the words as soon as they are used
      const { encryptedValues, inputProof } = await encrypt(C, phoneAddr, [{ type: "euint128", value: slot.tag }]);
      const wc = walletFor(keys.daily.phoneKey);
      const hash = await wc.writeContract({ address: C, abi: hesokuriAbi, functionName: "createAccount", gasPrice: await gasPrice(),
        args: [recAddr, privateKeyToAccount(keys.daily.dailyViewerKey).address, keys.salt, encryptedValues[0], inputProof] });
      const r = await pc.waitForTransactionReceipt({ hash });
      if (r.status !== "success") throw new Error("reverted");
      const id = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "accountOfPhoneKey", args: [phoneAddr] });
      const wraps = await makeWraps(pin, pw, keys.salt, keys.daily);
      const w: StoredWallet = { v: 1, chainId: 97, contract: C, accountId: String(id), salt: keys.salt, wraps };
      save(w); setPin(""); setPw("");
      setSt({ kind: "ok", text: "Wallet created.", tx: hash });
      setTimeout(() => onDone(w, keys.daily), 900);
    } catch {
      setSt({ kind: "bad", text: "Could not create the wallet. Check that the address has test BNB, then try again." });
    }
  };

  const waiting = st?.kind === "wait" || st?.kind === "ok";
  return (
    <Gate art={CREATE_ART[step][0]} caption={CREATE_ART[step][1]} top={<Progress n={step} names={["Codes", "Waiting time", "Secret words", "Recovery sheet", "Test fees"]} />}>
      {step === 0 && <>
        <Head title="Choose your codes">Your PIN and your password open the same everyday money. Give either one if someone forces you.</Head>
        <Secret id="pin" label="6-digit PIN" numeric maxLength={6} value={pin} onChange={(x) => { setPin(x.replace(/\D/g, "")); setErr(""); }} eye="Show PIN" focus />
        <Secret id="pw" label="Password (8+ characters)" value={pw} onChange={(x) => { setPw(x); setErr(""); }} onEnter={codes} eye="Show password" />
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" onClick={codes}>Next</button></div>
      </>}
      {step === 1 && <>
        <Head title="How long should savings wait?">The real rule is 72 hours. The demo contract waits 2 minutes, so you can watch a move finish.</Head>
        <Choice on={which === "HesokuriDemo"} name="Demo contract" text="Waits 2 minutes. Best for trying it out." pick={() => setWhich("HesokuriDemo")} />
        <Choice on={which === "Hesokuri"} name="Real contract" text="Waits 72 hours. No one can change it." pick={() => setWhich("Hesokuri")} />
        <div className="row2"><button className="pill out" onClick={() => setStep(0)}>Back</button><button className="pill hot" onClick={() => setStep(2)}>Next</button></div>
      </>}
      {step === 2 && <>
        <Head title="Your 5 secret words">They open your savings. Write them on paper. We never store them, not even on this phone.</Head>
        {words && !skip && <div className="words">{words.map((x, i) => <span key={i}><i>{i + 1}</i>{x}</span>)}</div>}
        {!skip && <ul className="plain"><li>Do not take a screenshot.</li><li>Do not send them to anyone, including us.</li></ul>}
        {skip && <p className="note">No words. Your wallet still has a savings slot, and it looks the same as everyone else&apos;s. You can add words later with your recovery sheet.</p>}
        <div className="row2"><button className="pill out" onClick={() => setSkip((x) => !x)}>{skip ? "Use words" : "Skip for now"}</button><button className="pill hot" onClick={() => setStep(3)}>{skip ? "Continue" : "I wrote them down"}</button></div>
      </>}
      {step === 3 && <>
        <Head title="Recovery sheet">If your phone is taken, this sheet cuts it off and cancels every pending move. Keep it away from your home and your phone.</Head>
        <div className="sheet printable"><b>Hesokuri recovery sheet</b><small>BNB testnet</small><dl><dt>Contract</dt><dd>{CONTRACTS[which]}</dd><dt>Recovery key</dt><dd className="addr">{keys.recovery}</dd></dl></div>
        <div className="row2"><button className="pill out" onClick={() => window.print()}>Print</button><button className="pill hot" onClick={() => setStep(4)}>I saved it</button></div>
      </>}
      {step === 4 && <>
        <Head title="Add test fees">Your phone key pays the network fee in test BNB. Send about 0.01 tBNB from the <a className="link" href={FAUCET} target="_blank" rel="noreferrer">official faucet</a> to this address.</Head>
        <div className="fund"><Qr address={phoneAddr} /><div><code className="addr">{phoneAddr}</code><Copy text={phoneAddr} /></div></div>
        <p className={`arrive${bal ? " in" : ""}`}><i className={bal ? "dotok" : "spin"} />Balance: {bal === null ? "checking…" : `${formatEther(bal)} tBNB`}{bal === 0n ? ". Waiting for it to arrive." : ""}</p>
        <div className="stack"><button className="pill hot" disabled={!bal || bal === 0n || waiting} onClick={finish}>Create wallet</button></div>
        <StatusLine st={st} />
      </>}
    </Gate>
  );
}

function useAct(s: Session, onDaily: (v: bigint) => void) {
  return useCallback(async (o: { to?: `0x${string}`; amount?: bigint; move?: bigint; tag?: bigint; cancel?: boolean }): Promise<{ hash: string; peek: Promise<bigint | null> }> => {
    // Every action is the same call with the same encrypted fields (PRD 8.1), and every action
    // gets a fresh one-time peek key whose peek is decrypted afterwards, used or not.
    const { encrypt, walletFor, pc, gasPrice, decrypt } = await lib();
    const peekKey = newPeekKey();
    const C = s.wallet.contract;
    const me = privateKeyToAccount(s.keys.phoneKey).address;
    const { encryptedValues: e, inputProof } = await encrypt(C, me, [
      { type: "euint64", value: o.amount ?? 0n }, { type: "euint64", value: o.move ?? 0n },
      { type: "euint128", value: o.tag ?? randomTag() }, { type: "ebool", value: o.cancel ?? false },
    ]);
    const hash = await walletFor(s.keys.phoneKey).writeContract({ address: C, abi: hesokuriAbi, functionName: "act", gas: 3_000_000n, gasPrice: await gasPrice(),
      args: [BigInt(s.wallet.accountId), o.to ?? me, privateKeyToAccount(peekKey).address, e[0], e[1], e[2], e[3], inputProof] });
    const r = await pc.waitForTransactionReceipt({ hash });
    if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash });
    const peek = (async () => {
      const h = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "lastPeekOf", args: [BigInt(s.wallet.accountId)] });
      // A failed request leaves no record at the gateway, so retry until it is recorded, like every other action.
      for (let i = 0; ; i++) {
        try { const [v] = await decrypt(peekKey, C, [h as Hex]); return v; }
        catch (err) { if (i >= 3) throw err; await new Promise((ok) => setTimeout(ok, 3000 * (i + 1))); }
      }
    })().catch(() => null);
    // Every action is also followed by one daily decryption, whatever screen it came from, so the
    // gateway's public log shows the same pattern for every action (peek, then daily).
    peek.finally(async () => {
      for (let i = 0; i < 4; i++) {
        try {
          const h = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [BigInt(s.wallet.accountId)] });
          const [v] = await decrypt(s.keys.dailyViewerKey, C, [h as Hex]); onDaily(v); return;
        } catch { await new Promise((ok) => setTimeout(ok, 3000 * (i + 1))); }
      }
    });
    return { hash, peek };
  }, [s, onDaily]);
}

type View = "home" | "send" | "receive" | "deposit" | "activity" | "settings" | "savings" | "open-savings";
type Run = (label: string, f: (say: (t: string) => void) => Promise<string>, after?: () => void, reread?: boolean) => void;

/** The frame around the open wallet: a side menu on wide screens, a top and a bottom bar on phones. */
function Shell({ me, view, go, lock, children }: { me: string; view: View; go: (v: View) => void; lock: () => void; children: ReactNode }) {
  const nav: [View, string, IconName][] = [["home", "Home", "home"], ["activity", "Activity", "list"], ["settings", "Settings", "gear"]];
  const here: View = view === "activity" || view === "settings" ? view : "home";
  return (
    <div className="shell">
      <aside className="side">
        <Logo />
        <div className="who"><i className="ava" /><div><b>Your wallet</b><span className="mono">{short(me)}</span></div></div>
        <nav>{nav.map(([v, name, ic]) => <button key={v} className={here === v ? "on" : ""} aria-current={here === v ? "page" : undefined} onClick={() => go(v)}><Icon n={ic} /><span>{name}</span></button>)}</nav>
        <p className="net"><i />BNB testnet<br />Test money only</p>
        <button className="lock" aria-label="Lock" onClick={lock}><Icon n="lock" /><span>Lock</span></button>
      </aside>
      <main className="pane">{children}</main>
    </div>
  );
}

function Home({ s, sav, setSav, lock, recover }: { s: Session; sav: Savings | null; setSav: (x: Savings | null) => void; lock: () => void; recover: () => void }) {
  const [view, setView] = useState<View>("home");
  const [daily, setDaily] = useState<bigint | null>(null);
  const [failed, setFailed] = useState(false);
  const [hide, setHide] = useState(false);
  const [st, setSt] = useState<Status>(null);
  const [fee, setFee] = useState<bigint | null>(null);
  const onDaily = useCallback((v: bigint) => { setDaily(v); setFailed(false); }, []);
  const act = useAct(s, onDaily);
  const C = s.wallet.contract; const id = BigInt(s.wallet.accountId);
  const me = privateKeyToAccount(s.keys.phoneKey).address;
  const busy = st?.kind === "wait";
  // Moving to another screen also clears a finished message, so nothing old is left on show.
  const go = (v: View) => { if (v !== "savings") setSav(null); setSt((x) => (x?.kind === "wait" ? x : null)); setView(v); window.scrollTo?.(0, 0); };
  const home = () => { setView("home"); window.scrollTo?.(0, 0); };

  const readDaily = useCallback(async () => {
    setFailed(false);
    const { pc, decrypt, ZERO_HANDLE } = await lib();
    setFee(await pc.getBalance({ address: me }).catch(() => null));
    const h = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] });
    if (h === ZERO_HANDLE) return setDaily(0n);
    const [v] = await decrypt(s.keys.dailyViewerKey, C, [h as Hex]);
    setDaily(v);
  }, [C, id, me, s.keys.dailyViewerKey]);
  useEffect(() => { readDaily().catch(() => { setDaily(null); setFailed(true); }); }, [readDaily]);

  // reread: deposits read the balance themselves; actions (act) already decrypt daily in useAct.
  const run: Run = async (label, f, after, reread = true) => {
    const say = (t: string) => setSt({ kind: "wait", text: `${label}: ${t}` });
    say("encrypting and sending to BNB testnet.");
    try { const tx = await f(say); setSt({ kind: "ok", text: `${label}: done.`, tx }); after?.(); if (reread) readDaily().catch(() => {}); }
    catch (e: any) { setSt({ kind: "bad", text: `${label} failed. Nothing was revealed. Check your test BNB and try again.`, tx: e?.hash }); }
  };

  const demo = C === CONTRACTS.HesokuriDemo;
  const body = view === "open-savings" ? <OpenSavings s={s} onOpen={(x) => { setSav(x); setView("savings"); }} back={() => go("home")} />
    : view === "savings" && sav ? <SavingsView s={s} sav={sav} act={act} back={() => go("home")} />
    : view === "send" ? <Send busy={busy} daily={daily} fee={fee} back={() => go("home")} go={(to, amt) => run("Send", async () => (await act({ to, amount: amt })).hash, home, false)} />
    : view === "receive" ? <Receive me={me} fee={fee} back={() => go("home")} deposit={() => go("deposit")} />
    : view === "deposit" ? <Deposit s={s} busy={busy} back={() => go("home")} done={home} run={run} />
    : view === "activity" ? <Activity me={me} />
    : view === "settings" ? <Settings me={me} C={C} demo={demo} recover={recover} />
    : (
      <div className="cols">
        <div>
          <section className="bcard">
            <div className="blabel"><h1>Everyday money</h1><button className="eye2" aria-label={hide ? "Show balance" : "Hide balance"} onClick={() => setHide(!hide)}><Icon n={hide ? "eyeOff" : "eye"} /></button></div>
            <div className={`bal${daily === null && !failed ? " load" : ""}`}>{hide ? "••••" : daily === null ? (failed ? "–" : "…") : usd(daily)}</div>
            {failed ? <p className="bnote">Could not read the balance. <button className="link" onClick={() => readDaily().catch(() => setFailed(true))}>Try again</button></p>
              : <p className="bnote">{daily === null ? "Reading your encrypted balance…" : demo ? "Demo contract" : "72-hour contract"}</p>}
          </section>
          <div className="acts">
            <button onClick={() => go("send")}><Icon n="send" />Send</button>
            <button onClick={() => go("receive")}><Icon n="receive" />Receive</button>
            <button onClick={() => go("deposit")}><Icon n="plus" />Add money</button>
            <button disabled={busy} onClick={() => run("Refresh", async () => (await act({})).hash, undefined, false)}><Icon n="refresh" />Refresh</button>
          </div>
          {fee === 0n && <p className="warn"><Icon n="alert" /><span>You need a little test BNB before you can do anything. Get it free from the <a className="link" href={FAUCET} target="_blank" rel="noreferrer">official faucet</a> with the address under Receive.</span></p>}
          <h2>Tokens</h2>
          <ul className="toks">
            <li><i className="tk usd">$</i><span><b>Test USD</b>Private. The amount is encrypted on the chain.</span><strong>{hide ? "••••" : daily === null ? "…" : usd(daily)}</strong></li>
            <li><i className="tk">B</i><span><b>Test BNB</b>Pays network fees. Public.</span><strong>{hide ? "••••" : bnb(fee)}</strong></li>
          </ul>
          <p className="note">Savings open with your 5 words. Every wallet has a savings slot, used or not. <button className="link" onClick={() => go("open-savings")}>Open savings</button></p>
        </div>
        <aside className="rail"><section className="panel mine"><h2>Your address</h2><Qr address={me} /><code>{me}</code><Copy text={me} /></section></aside>
      </div>
    );

  return <Shell me={me} view={view} go={go} lock={lock}>{body}{view === "savings" ? null : <div className="toast"><StatusLine st={st} close={() => setSt(null)} /></div>}</Shell>;
}

function Send({ busy, daily, fee, back, go }: { busy: boolean; daily: bigint | null; fee: bigint | null; back: () => void; go: (to: `0x${string}`, amt: bigint) => void }) {
  const [to, setTo] = useState(""); const [a, setA] = useState(""); const [err, setErr] = useState("");
  const [amt, setAmt] = useState<bigint | null>(null);
  const review = () => {
    const v = parseUsd(a);
    if (!/^0x[0-9a-fA-F]{40}$/.test(to) || /^0x0{40}$/.test(to)) return setErr("Check the address. It starts with 0x and has 42 characters.");
    if (v === null || v === 0n) return setErr("Check the amount.");
    setErr(""); setAmt(v);
  };
  if (amt !== null) return (
    <div className="flow">
      <Head title="Review" back={() => setAmt(null)} />
      <div className="total"><span>You send</span><strong>{usd(amt)}</strong></div>
      <dl className="facts">
        <div><dt>To</dt><dd className="mono">{to}</dd></div>
        <div><dt>From</dt><dd>Everyday money</dd></div>
        <div><dt>Network</dt><dd>BNB testnet</dd></div>
        <div><dt>Fee</dt><dd>Paid in test BNB. You have {bnb(fee)}.</dd></div>
        <div><dt>Others can see</dt><dd>Both addresses and the time. Never the amount.</dd></div>
      </dl>
      {daily !== null && amt > daily ? <p className="warn"><Icon n="alert" /><span>This is more than your everyday money. Zero will be sent and nothing is revealed.</span></p> : null}
      <div className="row2"><button className="pill out" disabled={busy} onClick={() => setAmt(null)}>Edit</button><button className="pill hot" disabled={busy} onClick={() => go(to as `0x${string}`, amt)}>{busy ? <><i className="spin" />Sending…</> : "Send"}</button></div>
    </div>
  );
  return (
    <div className="flow">
      <Head title="Send" back={back} />
      <div className="field"><label htmlFor="to">To address</label><input id="to" className="inp mono" autoComplete="off" spellCheck={false} value={to} onChange={(e) => { setTo(e.target.value.trim()); setErr(""); }} placeholder="0x…" autoFocus /></div>
      <div className="field"><label htmlFor="amt">Amount (test USD)</label>
        <div className="money"><i>$</i><input id="amt" inputMode="decimal" autoComplete="off" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} onKeyDown={(e) => e.key === "Enter" && review()} placeholder="0" />{daily ? <button type="button" className="chip" onClick={() => setA(plain(daily))}>Max</button> : null}</div>
        <p className="hint">You have {daily === null ? "…" : usd(daily)}.</p></div>
      <div className="err" role="alert">{err}</div>
      <div className="stack"><button className="pill hot" onClick={review}>Review</button></div>
    </div>
  );
}

function Receive({ me, fee, back, deposit }: { me: string; fee: bigint | null; back: () => void; deposit: () => void }) {
  return (
    <div className="flow">
      <Head title="Receive" back={back}>Use this address on BNB testnet only.</Head>
      <div className="panel qrbig"><Qr address={me} /><code>{me}</code><Copy text={me} /></div>
      <ul className="plain">
        <li>Send test BNB here. It pays your network fees. You have {bnb(fee)}. <a className="link" href={FAUCET} target="_blank" rel="noreferrer">Official faucet</a></li>
        <li>Test dollars sent straight to this address do not join your balance in this prototype. Use <button className="link" onClick={deposit}>Add money</button> instead.</li>
      </ul>
    </div>
  );
}

function Activity({ me }: { me: string }) {
  return (
    <div className="flow">
      <Head title="Activity" />
      <div className="empty">
        <Icon n="list" />
        <h2>History is not kept on this device</h2>
        <p>It works this way in every Hesokuri wallet. The chain keeps a public list of addresses and times. The amounts in it stay encrypted.</p>
        <a className="pill out" href={addrUrl(me)} target="_blank" rel="noreferrer">See it on BscScan<Icon n="out" /></a>
      </div>
    </div>
  );
}

function Settings({ me, C, demo, recover }: { me: string; C: string; demo: boolean; recover: () => void }) {
  return (
    <div className="flow">
      <Head title="Settings" />
      <h2>This wallet</h2>
      <dl className="facts">
        <div><dt>Address</dt><dd className="mono">{short(me)} <Copy text={me} label="Copy" /></dd></div>
        <div><dt>Network</dt><dd>BNB testnet. Test money only.</dd></div>
        <div><dt>Contract</dt><dd>{demo ? "Demo contract · 2-minute wait" : "72-hour contract"} <a className="link" href={addrUrl(C)} target="_blank" rel="noreferrer">BscScan</a></dd></div>
      </dl>
      <h2>Safety</h2>
      <ul className="links">
        <li><button onClick={recover}><span><b>Use a recovery sheet</b>Cut off a lost phone and set new codes.</span><Icon n="next" /></button></li>
        <li><a href="/privacy"><span><b>What stays encrypted</b>And who can read it.</span><Icon n="next" /></a></li>
        <li><a href="/limits"><span><b>What it cannot do</b>Not audited. Do not use real money.</span><Icon n="next" /></a></li>
      </ul>
    </div>
  );
}

function Deposit({ s, busy, back, done, run }: { s: Session; busy: boolean; back: () => void; done: () => void; run: Run }) {
  const [a, setA] = useState("300"); const [toSav, setToSav] = useState(false); const [err, setErr] = useState("");
  const me = privateKeyToAccount(s.keys.phoneKey).address;
  const go = () => {
    const v = parseUsd(a); if (v === null || v === 0n) return setErr("Check the amount."); setErr("");
    // One label for both places, so the message left on the everyday screen never says "savings".
    run("Add money", async (say) => {
      const { encrypt, walletFor, pc, gasPrice } = await lib();
      const wc = walletFor(s.keys.phoneKey); const gp = await gasPrice();
      const wait = async (h: Hex) => { const r = await pc.waitForTransactionReceipt({ hash: h }); if (r.status !== "success") throw Object.assign(new Error("x"), { hash: h }); };
      // Test money: mint Zama's public mock USDC, wrap it into the confidential token, then deposit.
      say("step 1 of 5, making test dollars.");
      await wait(await wc.writeContract({ address: USDC, abi: tokenAbi, functionName: "mint", args: [me, v], gasPrice: gp }));
      say("step 2 of 5, allowing the private token to take them.");
      await wait(await wc.writeContract({ address: USDC, abi: tokenAbi, functionName: "approve", args: [CUSDC, v], gasPrice: gp }));
      say("step 3 of 5, turning them into private dollars.");
      await wait(await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "wrap", args: [me, v], gasPrice: gp }));
      say("step 4 of 5, allowing your wallet to take them.");
      const op = await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "isOperator", args: [me, s.wallet.contract] });
      if (!op) await wait(await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "setOperator", args: [s.wallet.contract, 2 ** 40], gasPrice: gp }));
      say("step 5 of 5, encrypting and adding them.");
      const { encryptedValues: e, inputProof } = await encrypt(s.wallet.contract, me, [{ type: "euint64", value: v }, { type: "ebool", value: toSav }]);
      const h = await wc.writeContract({ address: s.wallet.contract, abi: hesokuriAbi, functionName: "deposit", args: [BigInt(s.wallet.accountId), e[0], e[1], inputProof], gas: 3_000_000n, gasPrice: gp });
      await wait(h); return h;
    }, done);
  };
  return (
    <div className="flow">
      <Head title="Add test money" back={back}>Free test dollars, made for you on BNB testnet.</Head>
      <div className="field"><label htmlFor="dep">Amount of test money</label><div className="money"><i>$</i><input id="dep" inputMode="decimal" autoComplete="off" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} /></div></div>
      <p className="lbl">Where it goes (encrypted)</p>
      <div className="pair"><Choice on={!toSav} name="Everyday" text="Send it any time." pick={() => setToSav(false)} /><Choice on={toSav} name="Savings" text="Opens with your 5 words." pick={() => setToSav(true)} /></div>
      <p className="hint">The amount you add is public on the chain. Where it goes, and every amount after, is not.</p>
      <div className="err" role="alert">{err}</div>
      <div className="stack"><button className="pill hot" disabled={busy} onClick={go}>{busy ? <><i className="spin" />Working…</> : "Add money"}</button></div>
    </div>
  );
}

function OpenSavings({ s, onOpen, back }: { s: Session; onOpen: (x: Savings) => void; back: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [n, setN] = useState(0); // only how many words are typed, never the words
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async () => {
    const el = ref.current; if (!el || busy) return;
    const words = el.value; el.value = ""; setN(0); // never kept in state or storage
    setBusy(true); setErr("");
    try {
      if (!looksLikeFiveWords(words)) { setErr(WRONG_CODE); return; }
      const d = await deriveSavings(words, s.wallet.salt);
      onOpen({ tag: d.tag });
    } catch { setErr(WRONG_CODE); } finally { setBusy(false); }
  };
  return (
    <div className="flow">
      <Head title="Savings" back={back}>Type your 5 secret words. They become a key on this device and are forgotten when you close savings.</Head>
      <textarea ref={ref} className="inp" rows={3} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="5 secret words" autoFocus
        onInput={(e) => setN(e.currentTarget.value.trim().split(/\s+/).filter(Boolean).length)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); go(); } }} />
      <div className="count" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={n >= i ? "on" : ""} />)}<span>{n} of 5</span></div>
      <div className="err" role="alert">{err}</div>
      <div className="stack"><button className="pill hot" disabled={busy} onClick={go}>{busy ? <><i className="spin" />Checking…</> : "Open savings"}</button></div>
      <p className="note">On the chain, reading savings looks exactly like pressing Refresh.</p>
    </div>
  );
}

const span = (sec: number) => (sec >= 3600 ? `${sec / 3600} hours` : `${sec / 60} minutes`);
function left(ms: number) {
  const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
  return h ? `${h} h ${m} min` : `${m}:${String(x).padStart(2, "0")}`;
}

function SavingsView({ s, sav, act, back }: { s: Session; sav: Savings; act: ReturnType<typeof useAct>; back: () => void }) {
  const [bal, setBal] = useState<bigint | null>(null);
  const [failed, setFailed] = useState(false);
  const [delay, setDelay] = useState<number>(0);
  const [st, setSt] = useState<Status>(null); const [a, setA] = useState(""); const [err, setErr] = useState("");
  // Requests made while savings are open. Only in memory: closing savings forgets them.
  const [asked, setAsked] = useState<{ v: bigint; since: number }[]>([]);
  const [now, setNow] = useState(0);
  const C = s.wallet.contract; const busy = st?.kind === "wait";
  const run = useCallback(async (label: string, o: { move?: bigint; cancel?: boolean }, after?: () => void) => {
    setSt({ kind: "wait", text: `${label}… on the chain this looks exactly like a Refresh.` }); setFailed(false);
    try {
      const { hash, peek } = await act({ ...o, tag: sav.tag });
      setSt({ kind: "ok", text: `${label}: done.`, tx: hash }); after?.();
      const v = await peek; if (v !== null) setBal(v); else setFailed(true);
    } catch (e: any) { setFailed(true); setSt({ kind: "bad", text: `${label} failed. Nothing was revealed. Check your test BNB.`, tx: e?.hash }); }
  }, [act, sav.tag]);
  useEffect(() => {
    lib().then(({ pc }) => pc.readContract({ address: C, abi: hesokuriAbi, functionName: "delay" })).then((d) => setDelay(Number(d))).catch(() => {});
    run("Reading savings", {});
  }, [C, run]);
  useEffect(() => { if (!asked.length) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [asked.length]);
  const ask = () => {
    const v = parseUsd(a); if (v === null || v === 0n) return setErr("Check the amount."); setErr("");
    run("Ask to move", { move: v }, () => { setNow(Date.now()); setAsked((x) => [...x, { v, since: Date.now() }]); setA(""); });
  };
  return (
    <div className="cols">
      <div>
        <section className="bcard vault">
          <div className="blabel"><h1>Savings</h1></div>
          <div className={`bal${bal === null && !failed ? " load" : ""}`}>{bal === null ? (failed ? "–" : "…") : usd(bal)}</div>
          <p className="bnote">{bal === null && !failed ? "Reading your encrypted savings…" : bal === null ? "Could not read savings. Press Refresh." : bal === 0n ? "Expected more? Check your words: wrong words and empty savings look the same." : "Only your 5 words open this."}</p>
          <div className="bbtn"><button className="pill out" disabled={busy} onClick={() => run("Refresh", {})}><Icon n="refresh" />Refresh</button><button className="pill out" onClick={back}><Icon n="lock" />Close savings</button></div>
        </section>
        <div className="spot"><StatusLine st={st} close={() => setSt(null)} /></div>
        <section className="panel move">
          <div className="field"><label htmlFor="mv">Move to everyday money</label>
            <div className="money"><i>$</i><input id="mv" inputMode="decimal" autoComplete="off" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} placeholder="0" />{bal ? <button type="button" className="chip" onClick={() => setA(plain(bal))}>Max</button> : null}</div></div>
          <div className="err" role="alert">{err}</div>
          <div className="stack"><button className="pill hot" disabled={busy} onClick={ask}>Ask to move</button></div>
        </section>
      </div>
      <aside className="rail">
        <section className="panel">
          <h2>Waiting</h2>
          {asked.length ? <ul className="wait">{asked.map((x, i) => <li key={i}><b>{usd(x.v)}</b><span>{!delay ? "waiting" : x.since + delay * 1000 > now ? `ready in ${left(Math.min(delay * 1000, x.since + delay * 1000 - now))}` : "time is up, press Refresh"}</span></li>)}</ul>
            : <p className="dimtxt">Nothing asked since you opened savings.</p>}
          <button className="pill out wide" disabled={busy} onClick={() => run("Cancel all requests", { cancel: true }, () => setAsked([]))}>Cancel all</button>
          <p className="hint">Cancel also stops older requests that are still waiting. This list is forgotten when you close savings.</p>
        </section>
        <section className="panel">
          <h2>How the wait works</h2>
          <ol className="how"><li>You ask to move an amount.</li><li>It waits {delay ? span(delay) : "…"}. Nobody can skip this.</li><li>After that, a Refresh moves it, if savings still cover it. You may need to press twice.</li></ol>
        </section>
      </aside>
    </div>
  );
}

function Recover({ onDone, back }: { onDone: (w: StoredWallet, k: DailyKeys) => void; back: () => void }) {
  const [step, setStep] = useState(0);
  const [rec, setRec] = useState(""); const [which, setWhich] = useState<Which>("HesokuriDemo");
  const [pin, setPin] = useState(""); const [pw, setPw] = useState("");
  const [words] = useState(() => generateSecretWords(5));
  const [err, setErr] = useState(""); const [st, setSt] = useState<Status>(null);
  const [finding, setFinding] = useState(false);
  const [acct, setAcct] = useState<bigint | null>(null);
  const recAddr = /^0x[0-9a-fA-F]{64}$/.test(rec) ? privateKeyToAccount(rec as Hex).address : null;
  const find = async () => {
    if (!recAddr) return setErr("Check the recovery key.");
    const { pc } = await lib();
    // Find the account whose recovery key matches (scan; the demo has few accounts).
    const C = CONTRACTS[which];
    const n = Number(await pc.readContract({ address: C, abi: [{ type: "function", name: "accountCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] }] as const, functionName: "accountCount" }));
    for (let i = n; i >= 1; i--) {
      const a: any = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "getAccount", args: [BigInt(i)] });
      if (a[1].toLowerCase() === recAddr.toLowerCase()) { setAcct(BigInt(i)); setErr(""); setStep(1); return; }
    }
    setErr("No account uses this recovery key on that contract.");
  };
  // A network error must not leave the button silent.
  const search = async () => { if (finding) return; setErr(""); setFinding(true); try { await find(); } catch { setErr("Could not reach BNB testnet. Try again."); } finally { setFinding(false); } };
  const finish = async () => {
    if (!isValidPin(pin) || !isValidPassword(pw)) return setErr("Use a 6-digit PIN and an 8+ character password.");
    setErr("");
    setSt({ kind: "wait", text: "Replacing your keys and cancelling every pending move…" });
    try {
      const { encrypt, walletFor, pc, gasPrice } = await lib();
      const C = CONTRACTS[which]; const salt = randomSalt(); const daily = newDailyKeys();
      const d = await deriveSavings(words.join(" "), salt);
      const { encryptedValues, inputProof } = await encrypt(C, recAddr!, [{ type: "euint128", value: d.tag }]);
      const hash = await walletFor(rec as Hex).writeContract({ address: C, abi: hesokuriAbi, functionName: "recover", gasPrice: await gasPrice(),
        args: [acct!, privateKeyToAccount(daily.phoneKey).address, privateKeyToAccount(daily.dailyViewerKey).address, salt, encryptedValues[0], inputProof] });
      const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw new Error("x");
      const w: StoredWallet = { v: 1, chainId: 97, contract: C, accountId: String(acct), salt, wraps: await makeWraps(pin, pw, salt, daily) };
      save(w); setPin(""); setPw(""); setRec(""); setSt({ kind: "ok", text: "Done. The old phone is cut off. Send a little test BNB to your new phone key for fees.", tx: hash });
      setTimeout(() => onDone(w, daily), 1500);
    } catch { setSt({ kind: "bad", text: "Recovery failed. The recovery key needs a little test BNB for the fee." }); }
  };
  const waiting = st?.kind === "wait" || st?.kind === "ok";
  return (
    <Gate art="sea" top={<Progress n={step} names={["Your sheet", "New codes"]} />}>
      {step === 0 && <>
        <Head title="Use your recovery sheet">This cuts off the old phone, sets new codes and cancels every pending move.</Head>
        <Secret id="rk" label="Recovery key from your sheet" mono value={rec} onChange={(x) => { setRec(x.trim()); setErr(""); }} onEnter={search} eye="Show the key" focus />
        <p className="lbl">Contract on your sheet</p>
        <div className="pair"><Choice on={which === "HesokuriDemo"} name="Demo contract" text={`2-minute wait. ${short(CONTRACTS.HesokuriDemo)}`} pick={() => setWhich("HesokuriDemo")} /><Choice on={which === "Hesokuri"} name="Real contract" text={`72-hour wait. ${short(CONTRACTS.Hesokuri)}`} pick={() => setWhich("Hesokuri")} /></div>
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={finding} onClick={search}>{finding ? <><i className="spin" />Searching…</> : "Next"}</button></div>
      </>}
      {step === 1 && <>
        <Head title="Set new codes">The old PIN, password and 5 words stop working.</Head>
        <Secret id="np" label="New 6-digit PIN" numeric maxLength={6} value={pin} onChange={(x) => { setPin(x.replace(/\D/g, "")); setErr(""); }} eye="Show PIN" focus />
        <Secret id="npw" label="New password" value={pw} onChange={(x) => { setPw(x); setErr(""); }} eye="Show password" />
        <p className="lbl">Your new 5 words. Write them on paper.</p>
        <div className="words">{words.map((x, i) => <span key={i}><i>{i + 1}</i>{x}</span>)}</div>
        <p className="lbl">The recovery key pays this fee. Send it a little test BNB.</p>
        <code className="addr">{recAddr}</code>{recAddr ? <Copy text={recAddr} /> : null}
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" disabled={waiting} onClick={() => setStep(0)}>Back</button><button className="pill hot" disabled={waiting} onClick={finish}>Replace keys</button></div>
        <StatusLine st={st} />
      </>}
    </Gate>
  );
}
