"use client";
// The Hesokuri wallet on BNB testnet. Keys stay in this browser; five words never do.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatEther, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import deploy from "../../deployments/bscTestnet.json";
import { CUSDC, USDC, hesokuriAbi, tokenAbi, txUrl, addrUrl } from "../../lib/zama/chain";
import {
  generateSecretWords, deriveSavings, randomSavingsSlot, newDailyKeys, newRecoveryKey, makeWraps, unwrapDaily,
  isValidPin, isValidPassword, looksLikeFiveWords, randomSalt, randomTag, newPeekKey, WRONG_CODE, type StoredWallet, type DailyKeys,
} from "../../lib/keys";

type Which = "Hesokuri" | "HesokuriDemo";
const CONTRACTS: Record<Which, `0x${string}`> = { Hesokuri: (deploy as any).Hesokuri.address, HesokuriDemo: (deploy as any).HesokuriDemo.address };
const STORE = "hesokuri.wallet.v1";
const USD = 1_000_000n;
const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";

type Status = { kind: "wait" | "ok" | "bad"; text: string; tx?: string } | null;
type Session = { keys: DailyKeys; wallet: StoredWallet };
type Savings = { tag: bigint };

const load = (): StoredWallet | null => { try { const s = localStorage.getItem(STORE); return s ? JSON.parse(s) : null; } catch { return null; } };
const save = (w: StoredWallet) => localStorage.setItem(STORE, JSON.stringify(w));
const usd = (v: bigint) => "$" + (Number(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 });
const parseUsd = (s: string): bigint | null => { const m = s.trim().replace(/[$,]/g, ""); if (!/^\d+(\.\d{1,6})?$/.test(m)) return null; const [a, b = ""] = m.split("."); return BigInt(a) * USD + BigInt((b + "000000").slice(0, 6)); };

async function lib() { return import("../../lib/zama/client"); }

export default function Wallet() {
  const [stored, setStored] = useState<StoredWallet | null | undefined>(undefined);
  const [sess, setSess] = useState<Session | null>(null);
  const [sav, setSav] = useState<Savings | null>(null);
  const [mode, setMode] = useState<"home" | "create" | "recover">("home");
  useEffect(() => { setStored(load()); }, []);
  const lock = () => { setSess(null); setSav(null); };

  return (
    <div className="wl">
      <div className="w"><nav className="nav">
        <a className="logo" href="/"><svg viewBox="0 0 30 24" fill="none" stroke="#ff4b1f" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 15.5 10.5 7q2-2 4.2 0L27 19" /></svg>Hesokuri</a>
        <span className="tag"><i className="dot rec" />BNB testnet · test money only</span>
      </nav></div>
      <main className="wl-main w">
        {stored === undefined ? null
          : sess ? <Home s={sess} sav={sav} setSav={setSav} lock={lock} />
          : mode === "create" ? <Create onDone={(w, k) => { setStored(w); setSess({ wallet: w, keys: k }); setMode("home"); }} back={() => setMode("home")} />
          : mode === "recover" ? <Recover onDone={(w, k) => { setStored(w); setSess({ wallet: w, keys: k }); setMode("home"); }} back={() => setMode("home")} />
          : stored ? <Unlock w={stored} onDaily={(k) => setSess({ wallet: stored, keys: k })} onRecover={() => setMode("recover")} />
          : <Welcome create={() => setMode("create")} recover={() => setMode("recover")} />}
      </main>
    </div>
  );
}

function Welcome({ create, recover }: { create: () => void; recover: () => void }) {
  return (
    <div className="card">
      <h1>Your wallet</h1>
      <p className="sub">A PIN for every day. Five words for savings that only move after 72 hours. Everything runs on BNB testnet with test money.</p>
      <div className="row2"><button className="pill hot" onClick={create}>Create wallet</button><button className="pill out" onClick={recover}>Use recovery sheet</button></div>
      <p className="note">Want to look first? The <a className="link" href="/#demo">demo on the home page</a> needs nothing.</p>
    </div>
  );
}

function Unlock({ w, onDaily, onRecover }: { w: StoredWallet; onDaily: (k: DailyKeys) => void; onRecover: () => void }) {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setErr("");
    const code = v; setV("");
    // The same box takes the PIN, the password or the five words. Wrong is always "Wrong code".
    const k = await unwrapDaily(code, w.salt, w.wraps);
    setBusy(false);
    if (k) onDaily(k); else setErr(WRONG_CODE);
  };
  return (
    <div className="card">
      <h1>Unlock</h1>
      <p className="sub">History is not kept on this device.</p>
      <label htmlFor="code">PIN or password</label>
      <input id="code" className="inp" type="password" autoComplete="off" autoCapitalize="off" spellCheck={false} value={v}
        onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && v && go()} />
      <div className="err" role="alert">{err}</div>
      <div className="row2"><button className="pill hot" disabled={!v || busy} onClick={go}>{busy ? "Checking…" : "Open"}</button></div>
      <p className="note">Lost your phone or codes? <button className="link" onClick={onRecover}>Use your recovery sheet</button></p>
    </div>
  );
}

function Steps({ n, of }: { n: number; of: number }) { return <div className="steps">{Array.from({ length: of }, (_, i) => <i key={i} className={i <= n ? "on" : ""} />)}</div>; }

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

  return (
    <div className="card">
      <Steps n={step} of={5} />
      {step === 0 && <>
        <h1>Choose your codes</h1>
        <p className="sub">Your PIN and your password open the same everyday money. Give either one if someone forces you.</p>
        <label htmlFor="pin">6-digit PIN</label>
        <input id="pin" className="inp" inputMode="numeric" type="password" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        <label htmlFor="pw">Password (8+ characters)</label>
        <input id="pw" className="inp" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <div className="err">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button>
          <button className="pill hot" onClick={() => { if (!isValidPin(pin)) return setErr("Use exactly 6 digits for the PIN."); if (!isValidPassword(pw)) return setErr("Use 8 or more characters for the password."); setErr(""); setStep(1); }}>Next</button></div>
      </>}
      {step === 1 && <>
        <h1>Which contract?</h1>
        <p className="sub">The real rule is 72 hours. The demo contract waits 2 minutes so you can watch a move finish.</p>
        <div className="seg"><button className={which === "HesokuriDemo" ? "on" : ""} onClick={() => setWhich("HesokuriDemo")}>Demo · 2 min</button><button className={which === "Hesokuri" ? "on" : ""} onClick={() => setWhich("Hesokuri")}>Real · 72 h</button></div>
        <div className="row2"><button className="pill out" onClick={() => setStep(0)}>Back</button><button className="pill hot" onClick={() => setStep(2)}>Next</button></div>
      </>}
      {step === 2 && <>
        <h1>Your 5 secret words</h1>
        <p className="sub">They open your savings. Write them on paper. We never store them, not even on this phone.</p>
        {words && !skip && <div className="words">{words.map((x, i) => <span key={i}><i>{i + 1}</i>{x}</span>)}</div>}
        {skip && <p className="note">No words. Your wallet still has a savings slot, and it looks the same as everyone else&apos;s. You can add words later with your recovery sheet.</p>}
        <div className="row2"><button className="pill out" onClick={() => setSkip((x) => !x)}>{skip ? "Use words" : "Skip for now"}</button><button className="pill hot" onClick={() => setStep(3)}>I wrote them down</button></div>
      </>}
      {step === 3 && <>
        <h1>Recovery sheet</h1>
        <p className="sub">If your phone is taken, this sheet cuts it off and cancels every pending move. Keep it away from your home and your phone.</p>
        <div className="sheet printable"><b>Hesokuri recovery sheet (BNB testnet)</b><br />Contract: {CONTRACTS[which]}<br />Recovery key:<span className="addr">{keys.recovery}</span></div>
        <div className="row2"><button className="pill out" onClick={() => window.print()}>Print</button><button className="pill hot" onClick={() => setStep(4)}>I saved it</button></div>
      </>}
      {step === 4 && <>
        <h1>Add test fees</h1>
        <p className="sub">Your phone key pays the network fee in test BNB. Send about 0.01 tBNB from the <a className="link" href={FAUCET} target="_blank" rel="noreferrer">official faucet</a> to:</p>
        <code className="addr">{phoneAddr}</code>
        <p className="note">Balance: {bal === null ? "checking…" : `${formatEther(bal)} tBNB`}</p>
        <div className="row2"><button className="pill hot" disabled={!bal || bal === 0n || st?.kind === "wait"} onClick={finish}>Create wallet</button></div>
        <StatusLine st={st} />
      </>}
    </div>
  );
}

function StatusLine({ st }: { st: Status }) {
  if (!st) return null;
  return <div className={`status ${st.kind === "ok" ? "ok" : st.kind === "bad" ? "bad" : ""}`} role="status">{st.kind === "wait" ? <i className="spin" /> : null}<span>{st.text}{st.tx ? <> <a href={txUrl(st.tx)} target="_blank" rel="noreferrer">View on BscScan</a></> : null}</span></div>;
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

function Home({ s, sav, setSav, lock }: { s: Session; sav: Savings | null; setSav: (x: Savings | null) => void; lock: () => void }) {
  const [view, setView] = useState<"daily" | "send" | "deposit" | "savings" | "open-savings">("daily");
  const [daily, setDaily] = useState<bigint | null>(null);
  const [st, setSt] = useState<Status>(null);
  const [fee, setFee] = useState<bigint | null>(null);
  const act = useAct(s, setDaily);
  const C = s.wallet.contract; const id = BigInt(s.wallet.accountId);
  const me = privateKeyToAccount(s.keys.phoneKey).address;
  const busy = st?.kind === "wait";

  const readDaily = useCallback(async () => {
    const { pc, decrypt, ZERO_HANDLE } = await lib();
    setFee(await pc.getBalance({ address: me }).catch(() => null));
    const h = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] });
    if (h === ZERO_HANDLE) return setDaily(0n);
    const [v] = await decrypt(s.keys.dailyViewerKey, C, [h as Hex]);
    setDaily(v);
  }, [C, id, me, s.keys.dailyViewerKey]);
  useEffect(() => { readDaily().catch(() => setDaily(null)); }, [readDaily]);

  // reread: deposits read the balance themselves; actions (act) already decrypt daily in useAct.
  const run = async (label: string, f: () => Promise<string>, after?: () => void, reread = true) => {
    setSt({ kind: "wait", text: `${label}… encrypting and sending to BNB testnet.` });
    try { const tx = await f(); setSt({ kind: "ok", text: `${label}: done.`, tx }); after?.(); if (reread) readDaily().catch(() => {}); }
    catch (e: any) { setSt({ kind: "bad", text: `${label} failed. Nothing was revealed. Check your test BNB and try again.`, tx: e?.hash }); }
  };

  if (view === "open-savings") return <OpenSavings s={s} onOpen={(x) => { setSav(x); setView("savings"); }} back={() => setView("daily")} />;
  if (view === "savings" && sav) return <SavingsView s={s} sav={sav} act={act} back={() => { setSav(null); setView("daily"); }} />;

  return (
    <div className="card">
      <div className="tabs"><span className="on">Everyday money</span></div>
      <div className="bal">{daily === null ? "…" : usd(daily)}</div>
      <span className="k">{s.wallet.contract === CONTRACTS.HesokuriDemo ? "Demo contract · 2-minute wait" : "72-hour contract"} · <a className="link" href={addrUrl(C)} target="_blank" rel="noreferrer">BscScan</a></span>
      {view === "daily" && <>
        <div className="acts">
          <button onClick={() => setView("send")}><Icon d="M5 12h14M13 6l6 6-6 6" />Send</button>
          <button onClick={() => setView("deposit")}><Icon d="M12 5v14M6 13l6 6 6-6" />Add money</button>
          <button disabled={busy} onClick={() => run("Refresh", async () => (await act({})).hash, undefined, false)}><Icon d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" />Refresh</button>
        </div>
        <p className="note">Savings open with your 5 words. Every wallet has a savings slot, used or not. <button className="link" onClick={() => setView("open-savings")}>Open savings</button></p>
        <p className="note">History is not kept on this device. Fee balance: {fee === null ? "…" : `${Number(formatEther(fee)).toFixed(4)} tBNB`}</p>
      </>}
      {view === "send" && <Send busy={busy} back={() => setView("daily")} go={(to, amt) => run("Send", async () => (await act({ to, amount: amt })).hash, () => setView("daily"), false)} />}
      {view === "deposit" && <Deposit s={s} busy={busy} back={() => setView("daily")} run={run} />}
      <StatusLine st={st} />
      <div className="row2"><button className="pill out" onClick={lock}>Lock</button></div>
    </div>
  );
}

function Icon({ d }: { d: string }) { return <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>; }

function Send({ busy, back, go }: { busy: boolean; back: () => void; go: (to: `0x${string}`, amt: bigint) => void }) {
  const [to, setTo] = useState(""); const [a, setA] = useState(""); const [err, setErr] = useState("");
  return <>
    <label htmlFor="to">To address</label><input id="to" className="inp mono" value={to} onChange={(e) => setTo(e.target.value.trim())} placeholder="0x…" />
    <label htmlFor="amt">Amount (test USD)</label><input id="amt" className="inp" inputMode="decimal" value={a} onChange={(e) => setA(e.target.value)} placeholder="50" />
    <div className="err">{err}</div>
    <p className="note">If the amount is more than your everyday money, zero is sent and nothing is revealed.</p>
    <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={busy} onClick={() => {
      const v = parseUsd(a); if (!/^0x[0-9a-fA-F]{40}$/.test(to)) return setErr("Check the address."); if (v === null) return setErr("Check the amount."); setErr(""); go(to as `0x${string}`, v);
    }}>Send</button></div>
  </>;
}

function Deposit({ s, busy, back, run }: { s: Session; busy: boolean; back: () => void; run: (l: string, f: () => Promise<string>, after?: () => void) => void }) {
  const [a, setA] = useState("300"); const [toSav, setToSav] = useState(false); const [err, setErr] = useState("");
  const me = privateKeyToAccount(s.keys.phoneKey).address;
  const go = () => {
    const v = parseUsd(a); if (v === null || v === 0n) return setErr("Check the amount."); setErr("");
    run(toSav ? "Add to savings" : "Add to everyday money", async () => {
      const { encrypt, walletFor, pc, gasPrice } = await lib();
      const wc = walletFor(s.keys.phoneKey); const gp = await gasPrice();
      const wait = async (h: Hex) => { const r = await pc.waitForTransactionReceipt({ hash: h }); if (r.status !== "success") throw Object.assign(new Error("x"), { hash: h }); };
      // Test money: mint Zama's public mock USDC, wrap it into the confidential token, then deposit.
      await wait(await wc.writeContract({ address: USDC, abi: tokenAbi, functionName: "mint", args: [me, v], gasPrice: gp }));
      await wait(await wc.writeContract({ address: USDC, abi: tokenAbi, functionName: "approve", args: [CUSDC, v], gasPrice: gp }));
      await wait(await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "wrap", args: [me, v], gasPrice: gp }));
      const op = await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "isOperator", args: [me, s.wallet.contract] });
      if (!op) await wait(await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "setOperator", args: [s.wallet.contract, 2 ** 40], gasPrice: gp }));
      const { encryptedValues: e, inputProof } = await encrypt(s.wallet.contract, me, [{ type: "euint64", value: v }, { type: "ebool", value: toSav }]);
      const h = await wc.writeContract({ address: s.wallet.contract, abi: hesokuriAbi, functionName: "deposit", args: [BigInt(s.wallet.accountId), e[0], e[1], inputProof], gas: 3_000_000n, gasPrice: gp });
      await wait(h); return h;
    }, back);
  };
  return <>
    <label htmlFor="dep">Amount of test money</label><input id="dep" className="inp" inputMode="decimal" value={a} onChange={(e) => setA(e.target.value)} />
    <label>Where it goes (encrypted)</label>
    <div className="seg"><button className={!toSav ? "on" : ""} onClick={() => setToSav(false)}>Everyday</button><button className={toSav ? "on" : ""} onClick={() => setToSav(true)}>Savings</button></div>
    <div className="err">{err}</div>
    <p className="note">The amount you wrap into private money is public on the chain. Where it goes, and every amount after, is not.</p>
    <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={busy} onClick={go}>Add money</button></div>
  </>;
}

function OpenSavings({ s, onOpen, back }: { s: Session; onOpen: (x: Savings) => void; back: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async () => {
    const el = ref.current; if (!el) return;
    const words = el.value; el.value = ""; // never kept in state or storage
    setBusy(true); setErr("");
    try {
      if (!looksLikeFiveWords(words)) { setErr(WRONG_CODE); return; }
      const d = await deriveSavings(words, s.wallet.salt);
      onOpen({ tag: d.tag });
    } catch { setErr(WRONG_CODE); } finally { setBusy(false); }
  };
  return (
    <div className="card">
      <h1>Savings</h1>
      <p className="sub">Type your 5 secret words. They are turned into a key on this device and forgotten when you close savings. Reading savings sends one action that looks exactly like Refresh.</p>
      <textarea ref={ref} className="inp" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="5 secret words" />
      <div className="err" role="alert">{err}</div>
      <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={busy} onClick={go}>{busy ? "Checking…" : "Open savings"}</button></div>
    </div>
  );
}

function SavingsView({ s, sav, act, back }: { s: Session; sav: Savings; act: ReturnType<typeof useAct>; back: () => void }) {
  const [bal, setBal] = useState<bigint | null>(null);
  const [delay, setDelay] = useState<number>(0);
  const [st, setSt] = useState<Status>(null); const [a, setA] = useState("");
  const C = s.wallet.contract;
  const run = useCallback(async (label: string, o: { move?: bigint; cancel?: boolean }) => {
    setSt({ kind: "wait", text: `${label}… on the chain this looks exactly like a Refresh.` });
    try {
      const { hash, peek } = await act({ ...o, tag: sav.tag });
      setSt({ kind: "ok", text: `${label}: done.`, tx: hash });
      const v = await peek; if (v !== null) setBal(v);
    } catch (e: any) { setSt({ kind: "bad", text: `${label} failed. Nothing was revealed. Check your test BNB.`, tx: e?.hash }); }
  }, [act, sav.tag]);
  useEffect(() => {
    lib().then(({ pc }) => pc.readContract({ address: C, abi: hesokuriAbi, functionName: "delay" })).then((d) => setDelay(Number(d))).catch(() => {});
    run("Reading savings", {});
  }, [C, run]);
  return (
    <div className="card">
      <div className="tabs"><span className="on">Savings</span></div>
      <div className="bal">{bal === null ? "…" : usd(bal)}</div>
      <span className="k">Moves to everyday money {delay ? (delay >= 3600 ? `${delay / 3600} hours` : `${delay / 60} minutes`) : "…"} after you ask. Nobody can skip the wait.</span>
      <label htmlFor="mv">Move to everyday money</label>
      <input id="mv" className="inp" inputMode="decimal" value={a} onChange={(e) => setA(e.target.value)} placeholder="1000" />
      <div className="row2">
        <button className="pill hot" disabled={st?.kind === "wait"} onClick={() => { const v = parseUsd(a); if (v) run("Ask to move", { move: v }); }}>Ask to move</button>
        <button className="pill out" disabled={st?.kind === "wait"} onClick={() => run("Cancel all requests", { cancel: true })}>Cancel all</button>
      </div>
      <p className="note">A request moves only if it was not cancelled and savings still cover it. Up to two ready requests settle per action, so you may need to press Refresh. Requests are not listed: history is not kept on this device. If you see $0, check your words: wrong words and empty savings look the same.</p>
      <StatusLine st={st} />
      <div className="row2"><button className="pill out" disabled={st?.kind === "wait"} onClick={() => run("Refresh", {})}>Refresh</button><button className="pill out" onClick={back}>Close savings</button></div>
    </div>
  );
}

function Recover({ onDone, back }: { onDone: (w: StoredWallet, k: DailyKeys) => void; back: () => void }) {
  const [step, setStep] = useState(0);
  const [rec, setRec] = useState(""); const [which, setWhich] = useState<Which>("HesokuriDemo");
  const [pin, setPin] = useState(""); const [pw, setPw] = useState("");
  const [words] = useState(() => generateSecretWords(5));
  const [err, setErr] = useState(""); const [st, setSt] = useState<Status>(null);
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
  const finish = async () => {
    if (!isValidPin(pin) || !isValidPassword(pw)) return setErr("Use a 6-digit PIN and an 8+ character password.");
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
  return (
    <div className="card">
      <Steps n={step} of={3} />
      {step === 0 && <>
        <h1>Recovery sheet</h1>
        <p className="sub">This cuts off the old phone, sets new codes and cancels every pending move.</p>
        <div className="seg"><button className={which === "HesokuriDemo" ? "on" : ""} onClick={() => setWhich("HesokuriDemo")}>Demo · 2 min</button><button className={which === "Hesokuri" ? "on" : ""} onClick={() => setWhich("Hesokuri")}>Real · 72 h</button></div>
        <label htmlFor="rk">Recovery key from your sheet</label>
        <input id="rk" className="inp mono" type="password" value={rec} onChange={(e) => setRec(e.target.value.trim())} />
        <div className="err">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" onClick={find}>Next</button></div>
      </>}
      {step === 1 && <>
        <h1>New codes</h1>
        <label htmlFor="np">New 6-digit PIN</label><input id="np" className="inp" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        <label htmlFor="npw">New password</label><input id="npw" className="inp" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <p className="note">Your new 5 words:</p>
        <div className="words">{words.map((x, i) => <span key={i}><i>{i + 1}</i>{x}</span>)}</div>
        <p className="note">The recovery key pays this fee. Send a little test BNB to <code className="addr">{recAddr}</code></p>
        <div className="err">{err}</div>
        <div className="row2"><button className="pill out" onClick={() => setStep(0)}>Back</button><button className="pill hot" disabled={st?.kind === "wait"} onClick={finish}>Replace keys</button></div>
        <StatusLine st={st} />
      </>}
    </div>
  );
}
