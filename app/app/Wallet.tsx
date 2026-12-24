"use client";
// The Hesokuri wallet on BNB testnet. Keys stay in this browser; five words never do.
// The lock screen takes a PIN, or a password of 5 words. Every wallet has two such passwords: the everyday one
// opens what the PIN opens, the secret one opens savings. Rules for every screen:
// - The lock screen and the wallet that opens with the PIN or the everyday password never mention savings, a
//   second balance, a wait, or that another password exists.
// - Every code does the same work and every wrong code gets the same answer.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { formatEther, isAddress, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import deploy from "../../deployments/bscTestnet.json";
import { CUSDC, USDC, hesokuriAbi, tokenAbi, addrUrl } from "../../lib/zama/chain";
import {
  generateTwoSets, normalizeWords, deriveSavings, randomSavingsSlot, newDailyKeys, makeBoxes, openWallet,
  isValidPin, randomSalt, randomTag, newPeekKey, WRONG_CODE, type StoredWallet, type DailyKeys,
} from "../../lib/keys";
import { openLog, sealLog, type Entry, type Log } from "../../lib/keys/log";
import { newRecoveryPhrase, readSheet, recoveryKeyOf, type SheetError } from "../../lib/keys/recovery";
import { Choice, Copy, Gate, Head, Icon, Logo, PinBox, Qr, SheetBox, StatusLine, WordList, WordsBox, short, type Art, type IconName, type Status } from "./ui";

type Which = "Hesokuri" | "HesokuriDemo";
const CONTRACTS: Record<Which, `0x${string}`> = { Hesokuri: (deploy as any).Hesokuri.address, HesokuriDemo: (deploy as any).HesokuriDemo.address };
const STORE = "hesokuri.wallet.v1";
const USD = 1_000_000n;
const POOL = 1_000_000n * USD; // made in public by every Add money, whatever the amount
const LOGS = "hesokuri.activity.v1", IDLE = "hesokuri.autolock";
const RESERVE = 300_000_000_000_000n; // 0.0003 tBNB kept at the recovery address: enough for a few recoveries
const RESCUE = 100_000_000_000_000n; // one recovery costs about 0.00007
const LOW = 500_000_000_000_000n; // 0.0005 tBNB: below this an action may not get through
const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";

type Session = { keys: DailyKeys; wallet: StoredWallet; tag: bigint | null }; // tag: opened with the secret words

const load = (): StoredWallet | null => { try { const s = localStorage.getItem(STORE); return s ? JSON.parse(s) : null; } catch { return null; } };
const save = (w: StoredWallet) => localStorage.setItem(STORE, JSON.stringify(w));
const usd = (v: bigint) => "$" + (Number(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 });
const plain = (v: bigint) => { const f = (v % USD).toString().padStart(6, "0").replace(/0+$/, ""); return `${v / USD}${f ? "." + f : ""}`; };
const parseUsd = (s: string): bigint | null => { const m = s.trim().replace(/[$,]/g, ""); if (!/^\d+(\.\d{1,6})?$/.test(m)) return null; const [a, b = ""] = m.split("."); return BigInt(a) * USD + BigInt((b + "000000").slice(0, 6)); };
const bnb = (v: bigint | null) => (v === null ? "…" : `${+Number(formatEther(v)).toFixed(4)} tBNB`);

async function lib() { return import("../../lib/zama/client"); }

export default function Wallet() {
  const [stored, setStored] = useState<StoredWallet | null | undefined>(undefined);
  const [sess, setSess] = useState<Session | null>(null);
  const [mode, setMode] = useState<"home" | "create" | "recover">("home");
  useEffect(() => { setStored(load()); }, []);
  const [idle, setIdle] = useState(false); // locked by itself
  const lock = () => { setIdle(false); setSess(null); };
  const enter = (w: StoredWallet, k: DailyKeys) => { localStorage.removeItem(LOGS); setStored(w); setSess({ wallet: w, keys: k, tag: null }); setMode("home"); };

  return (
    <div className="wl">
      {stored === undefined ? null
        : sess ? <Home s={sess} keep={(w) => { save(w); setStored(w); setSess((x) => x && { ...x, wallet: w }); }} lock={lock} sleep={() => { setSess(null); setIdle(true); }} recover={() => { lock(); setMode("recover"); }} />
        : mode === "create" ? <Create onDone={enter} back={() => setMode("home")} />
        : mode === "recover" ? <Recover onDone={enter} back={() => setMode("home")} />
        : stored ? <Unlock w={stored} idle={idle} onOpen={(k, tag) => setSess({ wallet: stored, keys: k, tag })} onRecover={() => setMode("recover")} />
        : <Welcome create={() => setMode("create")} recover={() => setMode("recover")} />}
    </div>
  );
}

function Welcome({ create, recover }: { create: () => void; recover: () => void }) {
  return (
    <Gate art="savings" tall link>
      <h1 className="big">One wallet, two balances</h1>
      <p className="sub">Your PIN opens the small one. Five secret words open your savings, which only move after 72 hours.</p>
      <div className="stack">
        <button className="pill hot" onClick={create}>Create wallet</button>
        <button className="pill out" onClick={recover}>Use recovery sheet</button>
      </div>
      <p className="note">No email and no account. Your keys stay in this browser. Want to look first? The <a className="link" href="/#demo">demo on the home page</a> needs nothing.</p>
    </Gate>
  );
}

function Unlock({ w, idle, onOpen, onRecover }: { w: StoredWallet; idle: boolean; onOpen: (k: DailyKeys, tag: bigint | null) => void; onRecover: () => void }) {
  const [way, setWay] = useState<"pin" | "password">("pin");
  const [pin, setPin] = useState("");
  const box = useRef<HTMLInputElement>(null); const [n, setN] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const old = w.v !== 2;
  const turn = (x: "pin" | "password") => { setWay(x); setPin(""); setN(0); setErr(""); };
  const go = async () => {
    const code = way === "pin" ? pin : box.current?.value ?? "";
    if (busy || !code.trim()) return;
    setBusy(true); setErr(""); setPin(""); setN(0); if (box.current) box.current.value = "";
    // Both passwords and the PIN take exactly this path. Wrong is always "Wrong code".
    const o = await openWallet(code, w).catch(() => null);
    setBusy(false);
    if (o) onOpen(o.keys, o.tag); else setErr(WRONG_CODE);
  };
  return (
    <Gate art="sea" tall>
      <h1 className="big">Welcome back</h1>
      <p className="sub">{idle ? "Locked, because nobody used it for a while." : "Only your codes open this wallet."}</p>
      {way === "pin" ? <PinBox key="pin" id="code" label="6-digit PIN" value={pin} onChange={(x) => { setPin(x); setErr(""); }} onEnter={go} />
        : <WordsBox key="password" id="code" label="Password" box={box} count={n} free={old} onCount={(x) => { setN(x); setErr(""); }} onEnter={go} />}
      <div className="err" role="alert">{err}</div>
      <div className="stack">
        <button className="pill hot" disabled={busy || (way === "pin" ? pin.length < 6 : !n)} onClick={go}>{busy ? <><i className="spin" />Checking…</> : "Open"}</button>
        <button className="pill out" disabled={busy} onClick={() => turn(way === "pin" ? "password" : "pin")}>{way === "pin" ? "Use password" : "Use PIN"}</button>
      </div>
      {old ? <p className="note">This wallet was made before passwords became 5 words. Your old codes still open it. To get new ones, use your recovery sheet.</p> : null}
      <p className="note">Lost your phone or codes? <button className="link" onClick={onRecover}>Use your recovery sheet</button></p>
    </Gate>
  );
}

function Progress({ n, names }: { n: number; names: string[] }) {
  return <div className="prog" role="img" aria-label={`Step ${n + 1} of ${names.length}`}><div className="steps">{names.map((x, i) => <i key={x} className={i <= n ? "on" : ""} />)}</div><p>{n + 1} of {names.length} · {names[n]}</p></div>;
}

/** Typing both sets once, on a screen like the lock screen, is what keeps them apart under stress. */
function Practice({ everyday, secret, done, back }: { everyday: string[]; secret: string[] | null; done: () => void; back: () => void }) {
  const sets = [{ name: "Everyday password", opens: "the small balance", w: everyday }, ...(secret ? [{ name: "5 secret words", opens: "your savings", w: secret }] : [])];
  const [i, setI] = useState(0); const [n, setN] = useState(0); const [err, setErr] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const check = () => {
    const el = box.current; if (!el) return;
    const typed = normalizeWords(el.value); el.value = ""; setN(0);
    if (typed === sets[i].w.join(" ")) { setErr(""); if (i + 1 < sets.length) setI(i + 1); else done(); }
    else setErr(sets.some((x) => x.w.join(" ") === typed) ? "Those are the other 5 words. Look at your paper and try again." : "Not the same. Look at your paper and try again.");
  };
  return <>
    <Head title="Try them once">Both are typed in the same password box later, so make sure you know which is which.</Head>
    <WordsBox key={i} id="try" label={`${sets[i].name}, opens ${sets[i].opens}`} box={box} count={n} onCount={(x) => { setN(x); setErr(""); }} onEnter={check} />
    <div className="err" role="alert">{err}</div>
    <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={!n} onClick={check}>Check</button></div>
    <p className="note">Only trying the demo? <button className="link" onClick={done}>Skip this</button></p>
  </>;
}

/** Two taps that show the sheet is really on paper. */
function SheetCheck({ phrase, done, back }: { phrase: string[]; done: () => void; back: () => void }) {
  const [qs] = useState(() => {
    const mix = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    return mix([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).slice(0, 2).sort((a, b) => a - b).map((at) => ({ at, from: mix([phrase[at], ...mix([...new Set(phrase)].filter((w) => w !== phrase[at])).slice(0, 2)]) }));
  });
  const [picked, setPicked] = useState<(string | null)[]>([null, null]); const [err, setErr] = useState("");
  const check = () => { if (qs.every((q, i) => picked[i] === phrase[q.at])) done(); else { setErr("Not the same. Look at your sheet and try again."); setPicked([null, null]); } };
  return <>
    <Head title="Check your sheet">Look at the paper, not the screen.</Head>
    {qs.map((q, i) => <div key={q.at} className="ask" role="group" aria-label={`Word ${q.at + 1}`}><p className="lbl">Which is word {q.at + 1}?</p><div>{q.from.map((w) => <button key={w} type="button" aria-pressed={picked[i] === w} className={picked[i] === w ? "on" : ""} onClick={() => { setErr(""); setPicked((p) => p.map((x, k) => (k === i ? w : x))); }}>{w}</button>)}</div></div>)}
    <div className="err" role="alert">{err}</div>
    <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={picked.includes(null)} onClick={check}>Check</button></div>
    <p className="note">Only trying the demo? <button className="link" onClick={done}>Skip this</button></p>
  </>;
}

const QUIZ: { q: string; right: string; wrong: string; yes: string; no: string }[] = [
  { q: "Your phone is stolen, but you still have your 12 words. Can you set a new PIN, everyday password and 5 secret words?", right: "Yes, and the old phone is locked out", wrong: "No, the wallet is gone",
    yes: "Right. Choose “Use recovery sheet” on any other phone.", no: "The 12 words are made for this. They set new codes and lock out the old phone." },
  { q: "You lose your phone and your 12 words. Can Hesokuri get your money back?", right: "No, nobody can", wrong: "Yes, support can reset it",
    yes: "Right. We never have a copy of your words or your keys.", no: "We never see your words or your keys, so there is nothing we could reset. Keep the sheet safe." },
  { q: "Someone forces you to open your wallet. What do you type?", right: "My PIN or everyday password", wrong: "My 5 secret words",
    yes: "Right. Both show only the small balance.", no: "Those open your savings. Under pressure, type the PIN or the everyday password." },
];
/** Three questions with one tap each. The wallet is being made ready in the background meanwhile. */
function Quiz({ done }: { done: () => void }) {
  const [i, setI] = useState(0); const [pick, setPick] = useState<boolean | null>(null);
  const [flip] = useState(() => QUIZ.map(() => Math.random() < .5));
  const x = QUIZ[i]; const opts: [string, boolean][] = [[x.right, true], [x.wrong, false]]; if (flip[i]) opts.reverse();
  return <>
    <Head title={x.q}>Question {i + 1} of {QUIZ.length}</Head>
    <div className="quiz">{opts.map(([t, ok]) => <Choice key={t} on={pick === ok} name={t} text="" pick={() => { if (pick !== true) setPick(ok); }} />)}</div>
    <p className={`says${pick === true ? " ok" : ""}`} role="status">{pick === null ? "" : pick ? x.yes : x.no}</p>
    <div className="stack"><button className="pill hot" disabled={pick !== true} onClick={() => { if (i + 1 < QUIZ.length) { setI(i + 1); setPick(null); } else done(); }}>{i + 1 < QUIZ.length ? "Next question" : "Open my wallet"}</button></div>
    <p className="note">Only trying the demo? <button className="link" onClick={done}>Skip this</button></p>
  </>;
}

const SHEET_SAYS = (e: SheetError) => e.why === "count" ? `The sheet has 12 words. You typed ${e.n}.`
  : e.why === "word" ? `Word ${e.at}, “${e.word}”, is not a recovery word. Check the spelling.`
  : e.why === "key" ? "This key is not complete. It has 0x and then 64 characters."
  : "Every word exists, but together they are not a valid sheet. Check the order, and look for one wrong word.";

const EverydayWords = ({ words }: { words: string[] }) => <>
  <Head title="Your everyday password">The wallet made these 5 words for you, on this device. They open the same small balance as your PIN. If someone asks for your password, type these.</Head>
  <WordList words={words} />
  <ul className="plain"><li>Learn them, or keep them on a card you carry.</li></ul>
</>;
const SecretWords = ({ words }: { words: string[] }) => <>
  <Head title="Your 5 secret words">The wallet made these 5 words too. They open your savings. Type them in the same password box, but only when you are alone.</Head>
  <WordList words={words} />
  <ul className="plain"><li>Write them on a different paper. Keep it with your recovery sheet, away from home.</li><li>Do not write what they are for. We never store them.</li></ul>
</>;

const CREATE_ART: [Art, string][] = [
  ["robber", "If someone forces you, this is the balance they see."],
  ["robber", "“Now the password!” It opens the same balance again."],
  ["savings", "Only the secret words open the savings."],
  ["sea", "Two sets of 5 words, one password box."],
  ["vault", "Nobody can skip the wait. Not a robber, not you, not us."],
  ["vault", "The sheet cancels every move that is still waiting."],
  ["sea", "Only you can open this wallet. We cannot reset it."],
];

function Create({ onDone, back }: { onDone: (w: StoredWallet, k: DailyKeys) => void; back: () => void }) {
  const [step, setStep] = useState(0);
  const [which, setWhich] = useState<Which>("HesokuriDemo");
  const [pin, setPin] = useState("");
  const [sets, setSets] = useState<ReturnType<typeof generateTwoSets> | null>(null);
  const [skip, setSkip] = useState(false);
  const [err, setErr] = useState("");
  const keys = useMemo(() => ({ daily: newDailyKeys(), salt: randomSalt() }), []);
  const phoneAddr = privateKeyToAccount(keys.daily.phoneKey).address;
  const prep = useRef<Promise<{ w: StoredWallet }> | null>(null);
  // The phrase exists only until it is on paper. After that only the public address of its key is kept.
  const [phrase, setPhrase] = useState<string[] | null>(null);
  const [recAddr, setRecAddr] = useState<`0x${string}` | null>(null);
  useEffect(() => { const p = newRecoveryPhrase(); setPhrase(p); setRecAddr(privateKeyToAccount(recoveryKeyOf(p)).address); }, []);
  const [st, setSt] = useState<Status>(null);

  useEffect(() => { setSets((x) => x ?? generateTwoSets()); }, []);

  const toWords = () => { if (!isValidPin(pin)) return setErr("Use exactly 6 digits for the PIN."); setErr(""); setStep(1); };
  // Making a wallet costs nothing and sends no transaction. The account is opened on the chain by the first action.
  // The secret words are gone by then, so their tag is encrypted now and waits on the device in that form.
  const prepare = async () => {
    const { encrypt } = await lib();
    if (!sets || !recAddr) throw new Error("no words");
    const C = CONTRACTS[which], everyday = sets.everyday.join(" "), secret = skip ? null : sets.secret.join(" ");
    const slot = secret === null ? randomSavingsSlot() : await deriveSavings(secret, keys.salt);
    const { encryptedValues, inputProof } = await encrypt(C, phoneAddr, [{ type: "euint128", value: slot.tag }]);
    const wraps = await makeBoxes({ pin, everyday, secret, tag: slot.tag, salt: keys.salt, keys: keys.daily });
    const w: StoredWallet = { v: 2, chainId: 97, contract: C, accountId: "0", salt: keys.salt, wraps, pending: { rec: recAddr, tag: encryptedValues[0], proof: inputProof } };
    return { w };
  };
  const start = () => { prep.current = prepare(); prep.current.catch(() => {}); };
  const finish = async () => {
    setSt({ kind: "wait", text: "Getting your wallet ready on this device." });
    try {
      const { w } = await (prep.current ?? prepare());
      save(w); setPin(""); setSets(null); setPhrase(null); // forget the codes as soon as they are used
      onDone(w, keys.daily);
    } catch { start(); setSt({ kind: "bad", text: "Could not get the wallet ready. Check your connection, then try again." }); }
  };

  const waiting = st?.kind === "wait" || st?.kind === "ok";
  return (
    <Gate art={CREATE_ART[step][0]} caption={CREATE_ART[step][1]} top={<Progress n={step} names={["PIN", "Everyday password", "Secret words", "Try them", "Waiting time", "Recovery sheet", "Quick check"]} />} link>
      {step === 0 && <>
        <Head title="Choose a PIN">You choose this one. You use it every day, and it opens the small balance.</Head>
        <PinBox id="pin" label="6-digit PIN" value={pin} onChange={(x) => { setPin(x); setErr(""); }} onEnter={toWords} />
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" onClick={toWords}>Next</button></div>
      </>}
      {step === 1 && sets && <>
        <EverydayWords words={sets.everyday} />
        <div className="row2"><button className="pill out" onClick={() => setStep(0)}>Back</button><button className="pill hot" onClick={() => setStep(2)}>I have them</button></div>
      </>}
      {step === 2 && sets && <>
        {skip ? <><Head title="Your 5 secret words">Skipped. Your wallet is stored in the same shape as every other wallet, so nobody can tell. You can add them later with your recovery sheet.</Head><div className="gap" /></> : <SecretWords words={sets.secret} />}
        <div className="row2"><button className="pill out" onClick={() => setSkip((x) => !x)}>{skip ? "Use words" : "Skip for now"}</button><button className="pill hot" onClick={() => setStep(3)}>{skip ? "Continue" : "I wrote them down"}</button></div>
      </>}
      {step === 3 && sets && <Practice everyday={sets.everyday} secret={skip ? null : sets.secret} done={() => setStep(4)} back={() => setStep(2)} />}
      {step === 4 && <>
        <Head title="How long should savings wait?">The real rule is 72 hours. The demo contract waits 2 minutes, so you can watch a move finish.</Head>
        <Choice on={which === "HesokuriDemo"} name="Demo contract" text="Waits 2 minutes. Best for trying it out." pick={() => setWhich("HesokuriDemo")} />
        <Choice on={which === "Hesokuri"} name="Main contract" text="Waits 72 hours. No one can change it." pick={() => setWhich("Hesokuri")} />
        <div className="row2"><button className="pill out" onClick={() => setStep(3)}>Back</button><button className="pill hot" onClick={() => { start(); setStep(5); }}>Next</button></div>
      </>}
      {step === 5 && phrase && <>
        <Head title="Recovery sheet">The wallet made these 12 words for you. If your phone is taken, they cut it off. Keep them on paper, away from home.</Head>
        <div className="sheet printable"><b>Hesokuri recovery sheet</b><small>BNB testnet</small>
          <ol>{phrase.map((w, i) => <li key={i}><i>{i + 1}</i>{w}</li>)}</ol>
          <p>Only for “Use recovery sheet”. The lock screen never asks for 12 words. Whoever has this sheet can take over the wallet. Nobody from Hesokuri will ever ask for it.</p></div>
        <div className="row2"><button className="pill out" onClick={() => window.print()}>Print</button><button className="pill hot" onClick={() => setStep(6)}>I saved it</button></div>
      </>}
      {step === 6 && phrase && <SheetCheck phrase={phrase} back={() => setStep(5)} done={() => setPhrase(null)} />}
      {step === 6 && !phrase && !st && <Quiz done={finish} />}
      {step === 6 && st && <>
        <Head title={st.kind === "bad" ? "Not ready yet" : "Almost there"}>No fee and no transaction. You can look around first.</Head>
        <div className="gap" />
        {st.kind === "bad" ? <div className="stack"><button className="pill hot" onClick={finish}>Try again</button></div> : null}
        <StatusLine st={st} />
      </>}
    </Gate>
  );
}

type Turn = <T>(f: () => Promise<T>) => Promise<T>;
function useAct(s: Session, onDaily: (v: bigint) => void, turn: Turn, open: (say?: (t: string) => void) => Promise<bigint>, fold: RefObject<(id: bigint) => Promise<void>>) {
  return useCallback(async (o: { to?: `0x${string}`; amount?: bigint; move?: bigint; tag?: bigint; cancel?: boolean }): Promise<{ hash: string; peek: Promise<bigint | null> }> => {
    // Every action is the same call with the same encrypted fields (PRD 8.1), and every action
    // gets a fresh one-time peek key whose peek is decrypted afterwards, used or not.
    const { encrypt, walletFor, pc, gasPrice, decrypt } = await lib();
    const peekKey = newPeekKey();
    const C = s.wallet.contract;
    const me = privateKeyToAccount(s.keys.phoneKey).address;
    const { hash, id } = await turn(async () => {
    // The slow part, encrypting, runs while the account is opened or received money is put in.
    const sealed = encrypt(C, me, [
      { type: "euint64", value: o.amount ?? 0n }, { type: "euint64", value: o.move ?? 0n },
      { type: "euint128", value: o.tag ?? randomTag() }, { type: "ebool", value: o.cancel ?? false },
    ]); sealed.catch(() => {});
    const id = await open(); await fold.current(id);
    const { encryptedValues: e, inputProof } = await sealed;
    const hash = await walletFor(s.keys.phoneKey).writeContract({ address: C, abi: hesokuriAbi, functionName: "act", gas: 3_000_000n, gasPrice: await gasPrice(),
      args: [id, o.to ?? me, privateKeyToAccount(peekKey).address, e[0], e[1], e[2], e[3], inputProof] });
    const r = await pc.waitForTransactionReceipt({ hash });
    if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash });
    return { hash, id }; });
    const peek = (async () => {
      const h = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "lastPeekOf", args: [id] });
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
          const h = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] });
          const [v] = await decrypt(s.keys.dailyViewerKey, C, [h as Hex]); onDaily(v); return;
        } catch { await new Promise((ok) => setTimeout(ok, 3000 * (i + 1))); }
      }
    });
    return { hash, peek };
  }, [s.keys, s.wallet.contract, onDaily, turn, open, fold]);
}

type View = "home" | "send" | "receive" | "deposit" | "activity" | "settings";
type Run = (label: string, f: (say: (t: string) => void) => Promise<string>, after?: () => void, reread?: boolean) => void;

/** The frame around the open wallet: a side menu on wide screens, a top and a bottom bar on phones. */
function Shell({ me, list, view, go, lock, children }: { me: string; list: boolean; view: View; go: (v: View) => void; lock: () => void; children: ReactNode }) {
  const nav: [View, string, IconName][] = [["home", "Home", "home"], ...(list ? [["activity", "Activity", "list"] as [View, string, IconName]] : []), ["settings", "Settings", "gear"]];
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

function Home({ s, keep, lock, sleep, recover }: { s: Session; keep: (w: StoredWallet) => void; lock: () => void; sleep: () => void; recover: () => void }) {
  const [view, setView] = useState<View>("home");
  const [daily, setDaily] = useState<bigint | null>(null);
  const [failed, setFailed] = useState(false);
  const [hide, setHide] = useState(false);
  const [st, setSt] = useState<Status>(null);
  const [fee, setFee] = useState<bigint | null>(null);
  const [need, setNeed] = useState<{ go: () => void } | null>(null); // an action that waits for test BNB
  const [inc, setInc] = useState(0n); // private dollars at this address that other people sent, not yet put into the account
  const onDaily = useCallback((v: bigint) => { setDaily(v); setFailed(false); }, []);
  const C = s.wallet.contract, fresh = !!s.wallet.pending;
  const me = privateKeyToAccount(s.keys.phoneKey).address;
  const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const line = useRef<Promise<unknown>>(Promise.resolve());
  // One transaction at a time, so an action and money coming in never get in each other's way.
  const working = useRef(0);
  const turn: Turn = useCallback((f) => { working.current++; const p = line.current.then(f, f); line.current = p.catch(() => {}).finally(() => { working.current--; }); return p; }, []);
  // Locks by itself when nobody touches the wallet, whichever code opened it. Never in the middle of a transaction.
  const [mins, setMins] = useState(() => { const n = Number(localStorage.getItem(IDLE)); return [1, 5, 15].includes(n) ? n : 5; });
  const away = useRef({ mins, sleep, slow: false }); away.current = { mins, sleep, slow: !!need };
  useEffect(() => {
    let last = Date.now(); const touch = () => { last = Date.now(); };
    // Getting test BNB happens in another tab and takes a while, so that screen waits longer.
    const check = () => { const a = away.current; if (!working.current && Date.now() - last >= Math.max(a.mins, a.slow ? 15 : 0) * 60_000) a.sleep(); };
    const on = ["pointerdown", "keydown", "wheel", "touchstart"] as const; on.forEach((e) => window.addEventListener(e, touch, { passive: true })); document.addEventListener("visibilitychange", check);
    const t = setInterval(check, 5000);
    return () => { on.forEach((e) => window.removeEventListener(e, touch)); document.removeEventListener("visibilitychange", check); clearInterval(t); };
  }, []);
  const [out, setOut] = useState(false); // the recovery sheet moved this account to another phone
  const [log, setLog] = useState<Log>(() => openLog(localStorage.getItem(LOGS), s.keys.dailyViewerKey)); const logRef = useRef(log);
  const write = useCallback((e: Omit<Entry, "t"> | null, counted?: bigint) => {
    const l: Log = { items: e ? [{ ...e, t: Date.now() }, ...logRef.current.items] : logRef.current.items, counted: String(counted ?? logRef.current.counted) };
    logRef.current = l; setLog(l); try { localStorage.setItem(LOGS, sealLog(l, s.keys.dailyViewerKey)); } catch { /* storage is full or blocked: the list is only a convenience */ }
  }, [s.keys.dailyViewerKey]);
  const wref = useRef(s.wallet), kref = useRef(keep); kref.current = keep;
  /** Locking out a stolen phone is a transaction, and its fee can only come from the recovery address. So a little test BNB
   *  is put there in advance, with the first action that can afford it. The same for every wallet and every code. */
  const spared = useRef(false); const [rescue, setRescue] = useState<bigint | null>(null);
  const spare = useCallback(async (id: bigint) => {
    if (spared.current) return;
    try {
      const { walletFor, pc, gasPrice } = await lib();
      const a = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "getAccount", args: [id] }) as readonly unknown[], rec = a[1] as Hex;
      const [has, mine] = await Promise.all([pc.getBalance({ address: rec }), pc.getBalance({ address: me })]); setRescue(has);
      if (has >= RESERVE / 2n) { spared.current = true; return; }
      if (mine < RESERVE + LOW) return; // not enough yet: tried again with the next action
      const hash = await walletFor(s.keys.phoneKey).sendTransaction({ to: rec, value: RESERVE, gasPrice: await gasPrice() });
      const r = await pc.waitForTransactionReceipt({ hash }); if (r.status === "success") { spared.current = true; setRescue(has + RESERVE); }
    } catch { /* never stops the action itself */ }
  }, [C, me, s.keys.phoneKey]);
  /** The account number. The first action opens the account on the chain. */
  const open = useCallback(async (say?: (t: string) => void): Promise<bigint> => {
    const w = wref.current;
    const { walletFor, pc, gasPrice } = await lib();
    if (!w.pending) { const id = BigInt(w.accountId); await spare(id); return id; }
    const find = () => pc.readContract({ address: C, abi: hesokuriAbi, functionName: "accountOfPhoneKey", args: [me] }) as Promise<bigint>;
    let id = await find();
    if (id === 0n) {
      say?.("opening your account, only this once.");
      const hash = await walletFor(s.keys.phoneKey).writeContract({ address: C, abi: hesokuriAbi, functionName: "createAccount", gasPrice: await gasPrice(),
        args: [w.pending.rec, privateKeyToAccount(s.keys.dailyViewerKey).address, w.salt as Hex, w.pending.tag, w.pending.proof] });
      const r = await pc.waitForTransactionReceipt({ hash });
      if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash });
      for (let i = 0; i < 6 && id === 0n; i++) { if (i) await new Promise((ok) => setTimeout(ok, 1500)); id = await find(); }
      if (id === 0n) throw new Error("no account");
    }
    const { pending: _, ...rest } = w; wref.current = { ...rest, accountId: String(id) }; kref.current(wref.current); await spare(id);
    return id;
  }, [C, me, s.keys, spare]);
  const fold = useRef<(id: bigint) => Promise<void>>(async () => {});
  const act = useAct(s, onDaily, turn, open, fold);
  const busy = st?.kind === "wait";
  // Moving to another screen also clears a finished message, so nothing old is left on show.
  const go = (v: View) => { setNeed(null); setSt((x) => (x?.kind === "wait" ? x : null)); setView(v); window.scrollTo?.(0, 0); };
  const home = () => { setView("home"); window.scrollTo?.(0, 0); };
  const poor = fee !== null && fee < (fresh ? LOW + RESERVE + RESCUE : LOW);
  /** Everything can be looked at for free. Only an action asks for test BNB, and then goes on by itself. */
  const paid = (f: () => void) => { if (poor) { setNeed({ go: f }); window.scrollTo?.(0, 0); } else f(); };

  const readFee = useCallback(async () => { const { pc } = await lib(); const b = await pc.getBalance({ address: me }).catch(() => null); if (b !== null && alive.current) setFee(b); return b; }, [me]);
  const readDaily = useCallback(async () => {
    setFailed(false); await readFee();
    if (wref.current.pending) return setDaily(0n);
    const { pc, decrypt, ZERO_HANDLE } = await lib();
    const id = BigInt(wref.current.accountId);
    const [a, h] = await Promise.all([pc.readContract({ address: C, abi: hesokuriAbi, functionName: "getAccount", args: [id] }) as Promise<readonly unknown[]>, pc.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] })]);
    if (String(a[0]).toLowerCase() !== me.toLowerCase()) return setOut(true);
    pc.getBalance({ address: a[1] as Hex }).then((b) => alive.current && setRescue(b)).catch(() => {});
    if (h === ZERO_HANDLE) return setDaily(0n);
    const [v] = await decrypt(s.keys.dailyViewerKey, C, [h as Hex]);
    setDaily(v);
  }, [C, me, readFee, s.keys.dailyViewerKey]);
  useEffect(() => { readDaily().catch(() => { setDaily(null); setFailed(true); }); }, [readDaily]);

  // ---- money from other people ----
  // Send pays the other wallet's address in private dollars. Receiving is free: they count as part of the balance as soon
  // as they arrive. The next action, which has a fee anyway, first puts them into the account (`fold`). All of this runs in
  // the same way whichever code opened the wallet, and always fills the balance that the PIN shows.
  const seen = useRef(""), incRef = useRef(0n);
  const arrived = (v: bigint) => { incRef.current = v; setInc(v); };
  const look = useCallback(() => turn(async () => {
    if (!alive.current) return;
    const { pc, decrypt, ZERO_HANDLE } = await lib();
    const h = await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "confidentialBalanceOf", args: [me] }) as Hex;
    if (h === seen.current) return;
    const v = h === ZERO_HANDLE ? 0n : (await decrypt(s.keys.phoneKey, CUSDC, [h]))[0]; seen.current = h;
    if (!alive.current) return;
    const more = v - BigInt(logRef.current.counted); arrived(v);
    if (more !== 0n) write(more > 0n ? { k: "in", v: String(more) } : null, v);
    if (more > 0n) setSt((x) => (x?.kind === "wait" ? x : { kind: "ok", text: `You received ${usd(more)}.` }));
  }), [me, s.keys.phoneKey, turn, write]);
  fold.current = async (id) => {
    const v = incRef.current; if (v === 0n) return;
    const { encrypt, walletFor, pc, gasPrice } = await lib();
    await allow(s.keys.phoneKey, C);
    const { encryptedValues: e, inputProof } = await encrypt(C, me, [{ type: "euint64", value: v }, { type: "ebool", value: false }]);
    const hash = await walletFor(s.keys.phoneKey).writeContract({ address: C, abi: hesokuriAbi, functionName: "deposit", args: [id, e[0], e[1], inputProof], gas: 3_000_000n, gasPrice: await gasPrice() });
    const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash });
    arrived(0n); write(null, 0n); setDaily((d) => (d === null ? d : d + v));
  };
  const ready = daily !== null || failed;
  useEffect(() => {
    if (!ready) return;
    let stop = false, t: ReturnType<typeof setTimeout>;
    const tick = async () => { await readFee(); await look().catch(() => {}); if (!stop) t = setTimeout(tick, 12_000); };
    tick(); return () => { stop = true; clearTimeout(t); };
  }, [ready, look, readFee]);

  // reread: deposits read the balance themselves; actions (act) already decrypt daily in useAct.
  const run: Run = async (label, f, after, reread = true) => {
    const say = (t: string) => setSt({ kind: "wait", text: `${label}: ${t}` });
    say("encrypting and sending to BNB testnet.");
    try { const tx = await f(say); setSt({ kind: "ok", text: `${label}: done.`, tx }); after?.(); readFee(); if (reread) readDaily().catch(() => {}); }
    catch (e: any) { setSt({ kind: "bad", text: e?.say ?? `${label} failed. Check your test BNB and try again.`, tx: e?.hash }); }
  };

  const total = daily === null ? null : daily + inc;
  const note = !inc && fresh ? <p className="warn calm"><Icon n="eye" /><span>Look around, nothing here costs anything. Your first action opens your account on BNB testnet, and from then on your recovery sheet works too, with its fee already set aside.</span></p>
    : poor ? <p className="warn"><Icon n="alert" /><span>Your test BNB is almost gone, and every action needs a little. <button className="link" onClick={() => setNeed({ go: () => {} })}>Get more, free</button></span></p> : null;
  const demo = C === CONTRACTS.HesokuriDemo;
  const body = view === "send" ? <Send me={me} busy={busy} poor={poor} daily={total} fee={fee} back={() => go("home")} go={(to, amt) => paid(() => run("Send", async () => { const { hash } = await act({ to, amount: amt }); write({ k: "send", v: String(amt), to }); return hash; }, home, false))} />
    : view === "receive" ? <Receive me={me} back={() => go("home")} deposit={() => go("deposit")} got={inc} />
    : view === "deposit" ? <Deposit s={s} busy={busy} back={() => go("home")} done={home} run={run} paid={paid} turn={turn} open={open} fee={fee} write={write} />
    : view === "activity" ? <Activity log={log} />
    : view === "settings" ? <Settings me={me} C={C} demo={demo} recover={recover} mins={mins} pick={(n) => { localStorage.setItem(IDLE, String(n)); setMins(n); }} rescue={fresh ? 0n : rescue} />
    : s.tag !== null ? null : (
      <div className="cols">
        <div>
          <section className="bcard">
            <div className="blabel"><h1>Balance</h1><button className="eye2" aria-label={hide ? "Show balance" : "Hide balance"} onClick={() => setHide(!hide)}><Icon n={hide ? "eyeOff" : "eye"} /></button></div>
            <div className={`bal${daily === null && !failed ? " load" : ""}`}>{hide ? "••••" : total === null ? (failed ? "–" : "…") : usd(total)}</div>
            {failed ? <p className="bnote">Could not read the balance. <button className="link" onClick={() => readDaily().catch(() => setFailed(true))}>Try again</button></p>
              : <p className="bnote">{daily === null ? "Reading your encrypted balance…" : inc ? `Includes ${usd(inc)} that you received.` : demo ? "Demo contract" : "BNB testnet"}</p>}
          </section>
          <div className="acts">
            <button onClick={() => go("send")}><Icon n="send" />Send</button>
            <button onClick={() => go("receive")}><Icon n="receive" />Receive</button>
            <button onClick={() => go("deposit")}><Icon n="plus" />Add money</button>
            <button disabled={busy} onClick={() => paid(() => run("Refresh", async () => (await act({})).hash, undefined, false))}><Icon n="refresh" />Refresh</button>
          </div>
          {note}
          <h2>Tokens</h2>
          <ul className="toks">
            <li><i className="tk usd">$</i><span><b>Test USD</b>Private. The amount is encrypted on the chain.</span><strong>{hide ? "••••" : total === null ? "…" : usd(total)}</strong></li>
            <li><i className="tk">B</i><span><b>Test BNB</b>Pays network fees. Public.</span><strong>{hide ? "••••" : bnb(fee)}</strong></li>
          </ul>
        </div>
        <aside className="rail"><section className="panel mine"><h2>Your address</h2><Qr address={me} /><code>{me}</code><Copy text={me} /></section></aside>
      </div>
    );

  if (out) return (
    <Gate art="sea" tall>
      <h1 className="big">This phone was locked out</h1>
      <p className="sub">Someone used this wallet&apos;s recovery sheet on another device. The codes on this phone no longer open the money.</p>
      <ul className="plain"><li>Was it you? Your balance is safe on the other device.</li><li>Got this phone back and want to use it again? Type the same 12 words here. This phone gets new codes, and the other device is locked out.</li></ul>
      <div className="stack"><button className="pill hot" onClick={recover}>Use my 12 words here</button><button className="pill out" onClick={lock}>Close</button></div>
    </Gate>
  );
  // Savings stay mounted behind the other screens, so coming back does not send another action.
  // The form stays mounted behind the test BNB screen, so nothing has to be typed twice.
  return <Shell me={me} list={s.tag === null} view={view} go={go} lock={lock}>
    {s.tag !== null ? <div hidden={view !== "home" || !!need}>{note}<SavingsView s={s} tag={s.tag} act={act} daily={total} ready={ready} fresh={fresh} poor={poor} paid={paid} add={() => go("deposit")} close={lock} /></div> : null}
    {need ? <Fund me={me} fee={fee} read={readFee} back={() => setNeed(null)} next={() => { const f = need.go; setNeed(null); f(); }} /> : null}
    <div hidden={!!need}>{body}</div><div className="toast"><StatusLine st={st} close={() => setSt(null)} /></div>
  </Shell>;
}

/** Lets the Hesokuri contract take private dollars from this address. Needed once per address. */
async function allow(pk: Hex, C: `0x${string}`) {
  const { walletFor, pc, gasPrice } = await lib(); const me = privateKeyToAccount(pk).address;
  if (await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "isOperator", args: [me, C] })) return;
  const hash = await walletFor(pk).writeContract({ address: CUSDC, abi: tokenAbi, functionName: "setOperator", args: [C, 2 ** 40], gasPrice: await gasPrice() });
  const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash });
}

/** Shown only when an action needs test BNB and there is none. */
function Fund({ me, fee, read, back, next }: { me: string; fee: bigint | null; read: () => Promise<unknown>; back: () => void; next: () => void }) {
  useEffect(() => { const t = setInterval(read, 5000); return () => clearInterval(t); }, [read]);
  const ok = fee !== null && fee >= LOW;
  return (
    <div className="flow">
      <Head title="Get test BNB" back={back}>Sending and adding money have a small network fee, paid in test BNB. Receiving does not. Test BNB is free and has no value. Get about 0.01 tBNB from the <a className="link" href={FAUCET} target="_blank" rel="noreferrer">official faucet</a>, sent to this address.</Head>
      <div className="fund"><Qr address={me} /><div><code className="addr">{me}</code><Copy text={me} /></div></div>
      <p className={`arrive${ok ? " in" : ""}`}><i className={ok ? "dotok" : "spin"} />{ok ? `It arrived. You have ${bnb(fee)}.` : `You have ${bnb(fee)}. Waiting for more to arrive.`}</p>
      <div className="row2"><button className="pill out" onClick={back}>Later</button><button className="pill hot" disabled={!ok} onClick={next}>Continue</button></div>
    </div>
  );
}

function Send({ me, busy, poor, daily, fee, back, go }: { me: string; busy: boolean; poor: boolean; daily: bigint | null; fee: bigint | null; back: () => void; go: (to: `0x${string}`, amt: bigint) => void }) {
  const [to, setTo] = useState(""); const [a, setA] = useState(""); const [err, setErr] = useState("");
  const [amt, setAmt] = useState<bigint | null>(null);
  const [known, setKnown] = useState<boolean | null>(null); const [looking, setLooking] = useState(false);
  const review = async () => {
    const v = parseUsd(a), low = to.toLowerCase();
    if (!/^0x[0-9a-fA-F]{40}$/.test(to) || /^0x0{40}$/.test(to)) return setErr("Check the address. It starts with 0x and has 42 characters.");
    if (!isAddress(to)) return setErr("One character of this address is wrong. Copy it again.");
    if (low === me.toLowerCase()) return setErr("This is your own address.");
    if ([CUSDC, USDC, CONTRACTS.Hesokuri, CONTRACTS.HesokuriDemo].some((x) => x.toLowerCase() === low)) return setErr("This is a contract, not a person. Money sent there would be lost.");
    if (v === null || v === 0n) return setErr("Check the amount.");
    if (daily !== null && v > daily) return setErr(`You have ${usd(daily)}.`);
    setErr(""); setLooking(true); setKnown(null);
    // Is anyone there? Accounts are public, so this only reads what everyone can read.
    try { const { pc } = await lib(); const ids = await Promise.all(Object.values(CONTRACTS).map((c) => pc.readContract({ address: c, abi: hesokuriAbi, functionName: "accountOfPhoneKey", args: [to as Hex] }))); setKnown(ids.some((x) => BigInt(x as any) > 0n)); }
    catch { /* unknown: the review screen says so */ }
    setLooking(false); setAmt(v);
  };
  if (amt !== null) return (
    <div className="flow">
      <Head title="Review" back={() => setAmt(null)} />
      <div className="total"><span>You send</span><strong>{usd(amt)}</strong></div>
      <dl className="facts">
        <div><dt>To</dt><dd><span className="mono">{to}</span><br />{known ? "A Hesokuri wallet. It arrives in their balance." : null}</dd></div>
        <div><dt>From</dt><dd>Your balance</dd></div>
        <div><dt>Network</dt><dd>BNB testnet</dd></div>
        <div><dt>Fee</dt><dd>Paid in test BNB. You have {bnb(fee)}.</dd></div>
        <div><dt>Others can see</dt><dd>Both addresses and the time. Never the amount.</dd></div>
      </dl>
      {poor ? <p className="warn"><Icon n="alert" /><span>Not enough test BNB for the network fee. You have {bnb(fee)} and need about 0.001. It is free, and what you typed here stays.</span></p> : null}
      {known === false ? <p className="warn"><Icon n="alert" /><span>No Hesokuri account uses this address yet. If the wallet is new, the money waits there until they open it. Check the address with them, because a send cannot be undone.</span></p> : null}
      {known === null ? <p className="warn"><Icon n="alert" /><span>Could not check who uses this address. A send cannot be undone, so check it with them.</span></p> : null}
      <div className="row2"><button className="pill out" disabled={busy} onClick={() => setAmt(null)}>Edit</button><button className="pill hot" disabled={busy} onClick={() => go(to as `0x${string}`, amt)}>{busy ? <><i className="spin" />Sending…</> : poor ? "Get test BNB" : "Send"}</button></div>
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
      <div className="stack"><button className="pill hot" disabled={looking} onClick={review}>{looking ? <><i className="spin" />Checking…</> : "Review"}</button></div>
    </div>
  );
}

function Receive({ me, got, back, deposit }: { me: string; got: bigint; back: () => void; deposit: () => void }) {
  return (
    <div className="flow">
      <Head title="Receive" back={back}>Give this address to another Hesokuri user.</Head>
      <div className="panel qrbig"><Qr address={me} /><code>{me}</code><Copy text={me} /></div>
      <ul className="plain">
        <li>Receiving is free. You need no test BNB, and what they send shows in your balance by itself.{got ? ` ${usd(got)} has arrived.` : ""}</li>
        <li>BNB testnet only. This address also takes test BNB for fees.</li>
        <li>A recovery sheet gives you a new address. Tell people when it changes.</li>
        <li>No one to send you money yet? <button className="link" onClick={deposit}>Add test money</button></li>
      </ul>
    </div>
  );
}

const KIND = { send: ["Sent", "send"], in: ["Received", "receive"], add: ["Added test money", "plus"] } as const;
function Activity({ log }: { log: Log }) {
  const day = (t: number) => { const d = new Date(t), n = new Date(); const y = new Date(n); y.setDate(n.getDate() - 1); return d.toDateString() === n.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
  const days = log.items.reduce<[string, Entry[]][]>((o, e) => { const k = day(e.t), l = o.at(-1); if (l?.[0] === k) l[1].push(e); else o.push([k, [e]]); return o; }, []);
  return (
    <div className="flow">
      <Head title="Activity" />
      {days.length ? days.map(([k, es]) => <section key={k} className="day"><h2>{k}</h2><ul className="acty">{es.map((e, i) => (
        <li key={i}><i className={`tk ${e.k}`}><Icon n={KIND[e.k][1]} /></i><span><b>{KIND[e.k][0]}</b>{e.to ? <><span className="mono">to {short(e.to)}</span> </> : null}{new Date(e.t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span><strong>{e.k === "send" ? "−" : "+"}{usd(BigInt(e.v))}</strong></li>))}</ul></section>)
        : <div className="empty"><Icon n="list" /><h2>Nothing here yet</h2><p>Send, Receive and Add money show up here.</p></div>}
      <p className="note">This list is kept only on this device, and only your codes can read it. It is not complete: other actions, and anything from before or from another device, are not in it.</p>
    </div>
  );
}

function Settings({ me, C, demo, recover, mins, pick, rescue }: { mins: number; pick: (n: number) => void; rescue: bigint | null; me: string; C: string; demo: boolean; recover: () => void }) {
  return (
    <div className="flow">
      <Head title="Settings" />
      <h2>This wallet</h2>
      <dl className="facts">
        <div><dt>Address</dt><dd className="mono">{short(me)} <Copy text={me} label="Copy" /></dd></div>
        <div><dt>Network</dt><dd>BNB testnet. Test money only.</dd></div>
        <div><dt>Contract</dt><dd>{demo ? "Demo contract" : "Main contract"} <a className="link" href={addrUrl(C)} target="_blank" rel="noreferrer">BscScan</a></dd></div>
      </dl>
      <h2>Safety</h2>
      <dl className="facts">
        <div><dt>Lock by itself</dt><dd><span className="seg" role="group" aria-label="Lock by itself after">{[1, 5, 15].map((n) => <button key={n} type="button" aria-pressed={mins === n} className={mins === n ? "on" : ""} onClick={() => pick(n)}>{n} min</button>)}</span></dd></div>
        <div><dt>Recovery fee</dt><dd>{rescue === null ? "…" : rescue >= RESCUE ? `Set aside: ${bnb(rescue)}. If your phone is stolen, your 12 words can lock it out at once.` : "Not set aside yet. It happens by itself with your next action, when you have enough test BNB."}</dd></div>
      </dl>
      <ul className="links">
        <li><button onClick={recover}><span><b>Use a recovery sheet</b>Cut off a lost phone and set new codes.</span><Icon n="next" /></button></li>
      </ul>
      <p className="note">Prototype. Not audited. Do not use real money.</p>
    </div>
  );
}

function Deposit({ s, busy, back, done, run, paid, turn, open, fee, write }: { write: (e: Omit<Entry, "t"> | null, counted?: bigint) => void; fee: bigint | null; s: Session; busy: boolean; back: () => void; done: () => void; run: Run; paid: (f: () => void) => void; turn: Turn; open: (say?: (t: string) => void) => Promise<bigint> }) {
  const toSav = s.tag !== null; // the open wallet decides where it goes; on the chain both look the same
  const [a, setA] = useState("300"); const [err, setErr] = useState("");
  const me = privateKeyToAccount(s.keys.phoneKey).address;
  const go = () => {
    const v = parseUsd(a); if (v === null || v === 0n) return setErr("Check the amount."); if (v > POOL) return setErr(`The most you can add at once is ${usd(POOL)}.`); setErr("");
    paid(() => run("Add money", (say) => turn(async () => {
      // Making test dollars and turning them into private ones shows an amount to everyone. So the public part is the same
      // for every wallet and every time: a one-time address makes POOL dollars. How many of them it then puts in, and into
      // which balance, is encrypted, and its key is thrown away, so nobody can look it up later, not even with this phone.
      const { encrypt, walletFor, pc, gasPrice } = await lib(); const C = s.wallet.contract;
      const id = await open(say); const gp = await gasPrice(), key = newPeekKey(), one = privateKeyToAccount(key).address, wc = walletFor(key);
      const wait = async (h: Hex) => { const r = await pc.waitForTransactionReceipt({ hash: h }); if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash: h }); };
      const GAS = { mint: 90_000n, approve: 70_000n, wrap: 600_000n, operator: 80_000n, deposit: 1_700_000n, back: 21_000n };
      const sealed = encrypt(C, one, [{ type: "euint64", value: v }, { type: "ebool", value: toSav }]); sealed.catch(() => {}); // the slow part, meanwhile
      say("step 1 of 3, paying the network fee.");
      await wait(await walletFor(s.keys.phoneKey).sendTransaction({ to: one, value: Object.values(GAS).reduce((x, y) => x + y, 0n) * gp, gasPrice: gp }));
      say("step 2 of 3, making test dollars and turning them into private dollars.");
      await wait(await wc.writeContract({ address: USDC, abi: tokenAbi, functionName: "mint", args: [one, POOL], gas: GAS.mint, gasPrice: gp }));
      await wait(await wc.writeContract({ address: USDC, abi: tokenAbi, functionName: "approve", args: [CUSDC, POOL], gas: GAS.approve, gasPrice: gp }));
      await wait(await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "wrap", args: [one, POOL], gas: GAS.wrap, gasPrice: gp }));
      await wait(await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "setOperator", args: [C, 2 ** 40], gas: GAS.operator, gasPrice: gp }));
      say("step 3 of 3, adding your amount, encrypted.");
      const { encryptedValues: e, inputProof } = await sealed;
      const h = await wc.writeContract({ address: C, abi: hesokuriAbi, functionName: "deposit", args: [id, e[0], e[1], inputProof], gas: GAS.deposit, gasPrice: gp });
      await wait(h); if (!toSav) write({ k: "add", v: String(v) });
      // What is left of the fee goes back. Nothing depends on it.
      try { const left = await pc.getBalance({ address: one }) - GAS.back * gp; if (left > 0n) await wc.sendTransaction({ to: me, value: left, gas: GAS.back, gasPrice: gp }); } catch { /* only small change */ }
      return h;
    }), done));
  };
  return (
    <div className="flow">
      <Head title="Add test money" back={back}>Free test dollars. Your own wallet makes them on BNB testnet, so this has a small network fee in test BNB. You have {bnb(fee)}.</Head>
      <div className="field"><label htmlFor="dep">Amount of test money</label><div className="money"><i>$</i><input id="dep" inputMode="decimal" autoComplete="off" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} /></div></div>
      <p className="hint">Your amount stays private. In public, every Add money makes the same {usd(POOL)}, whatever you type here.{toSav ? " This goes to your savings. Press Refresh there to see it." : ""}</p>
      <div className="err" role="alert">{err}</div>
      <div className="stack"><button className="pill hot" disabled={busy} onClick={go}>{busy ? <><i className="spin" />Working…</> : "Add money"}</button></div>
    </div>
  );
}

const span = (sec: number) => (sec >= 3600 ? `${sec / 3600} hours` : `${sec / 60} minutes`);
function left(ms: number) {
  const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
  return h ? `${h} h ${m} min` : `${m}:${String(x).padStart(2, "0")}`;
}

function SavingsView({ s, tag, act, daily, ready, fresh, poor, paid, add, close }: { s: Session; tag: bigint; act: ReturnType<typeof useAct>; daily: bigint | null; ready: boolean; fresh: boolean; poor: boolean; paid: (f: () => void) => void; add: () => void; close: () => void }) {
  const [bal, setBal] = useState<bigint | null>(null);
  const [failed, setFailed] = useState(false);
  const [delay, setDelay] = useState<number>(0);
  const [st, setSt] = useState<Status>(null); const [a, setA] = useState(""); const [err, setErr] = useState("");
  // Requests made while savings are open. Only in memory: closing savings forgets them.
  const [asked, setAsked] = useState<{ v: bigint; since: number }[]>([]);
  const [now, setNow] = useState(0);
  const C = s.wallet.contract; const busy = st?.kind === "wait" || (bal === null && !failed);
  const run = useCallback(async (label: string, o: { move?: bigint; cancel?: boolean }, after?: () => void) => {
    setSt({ kind: "wait", text: `${label}… on the chain this looks exactly like a Refresh.` }); setFailed(false);
    try {
      const { hash, peek } = await act({ ...o, tag });
      setSt({ kind: "ok", text: `${label}: done.`, tx: hash }); after?.();
      const v = await peek; if (v !== null) setBal(v); else setFailed(true);
    } catch (e: any) { setFailed(true); setSt({ kind: "bad", text: `${label} failed. Check your test BNB.`, tx: e?.hash }); }
  }, [act, tag]);
  useEffect(() => {
    lib().then(({ pc }) => pc.readContract({ address: C, abi: hesokuriAbi, functionName: "delay" })).then((d) => setDelay(Number(d))).catch(() => {});
  }, [C]);
  // Opening any wallet reads the everyday balance first. The action that reads savings follows after a random
  // pause, so the two do not form a fixed pair in the public log. Locking before that sends nothing.
  const began = useRef(false);
  useEffect(() => {
    if (fresh) { setBal((x) => x ?? 0n); began.current = true; return; } // nothing on the chain yet, so nothing to read
    if (!ready || began.current) return;
    if (poor) { setFailed(true); return; }
    const t = setTimeout(() => { began.current = true; run("Reading savings", {}); }, 2000 + Math.random() * 6000);
    return () => clearTimeout(t);
  }, [ready, run, fresh, poor]);
  useEffect(() => { if (!asked.length) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [asked.length]);
  const ask = () => {
    const v = parseUsd(a); if (v === null || v === 0n) return setErr("Check the amount."); setErr("");
    paid(() => run("Ask to move", { move: v }, () => { setNow(Date.now()); setAsked((x) => [...x, { v, since: Date.now() }]); setA(""); }));
  };
  return (
    <div className="cols">
      <div>
        <section className="bcard vault">
          <div className="blabel"><h1>Savings</h1></div>
          <div className={`bal${bal === null && !failed ? " load" : ""}`}>{bal === null ? (failed ? "–" : "…") : usd(bal)}</div>
          <p className="bnote">{bal === null && !failed ? "Reading your encrypted savings…" : bal === null ? (poor ? "Reading savings needs a little test BNB. Press Refresh." : "Could not read savings. Press Refresh.") : bal === 0n ? "Nothing here yet. Add money to start." : "Opened with your 5 secret words."}</p>
          <div className="bbtn"><button className="pill out" disabled={busy} onClick={() => paid(() => run("Refresh", {}))}><Icon n="refresh" />Refresh</button><button className="pill out" onClick={add}><Icon n="plus" />Add money</button><button className="pill out" onClick={close}><Icon n="lock" />Close savings</button></div>
        </section>
        <div className="spot"><StatusLine st={st} close={() => setSt(null)} /></div>
        <section className="panel move">
          <div className="field"><label htmlFor="mv">Move to everyday money</label>
            <div className="money"><i>$</i><input id="mv" inputMode="decimal" autoComplete="off" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} placeholder="0" />{bal ? <button type="button" className="chip" onClick={() => setA(plain(bal))}>Max</button> : null}</div></div>
          <p className="hint">Everyday money is {daily === null ? "…" : usd(daily)} now. To send some to another person, move it there first, then open with your PIN.</p>
          <div className="err" role="alert">{err}</div>
          <div className="stack"><button className="pill hot" disabled={busy} onClick={ask}>Ask to move</button></div>
        </section>
      </div>
      <aside className="rail">
        <section className="panel">
          <h2>Waiting</h2>
          {asked.length ? <ul className="wait">{asked.map((x, i) => <li key={i}><b>{usd(x.v)}</b><span>{!delay ? "waiting" : x.since + delay * 1000 > now ? `ready in ${left(Math.min(delay * 1000, x.since + delay * 1000 - now))}` : "time is up, press Refresh"}</span></li>)}</ul>
            : <p className="dimtxt">Nothing asked since you opened savings.</p>}
          <button className="pill out wide" disabled={busy} onClick={() => paid(() => run("Cancel all requests", { cancel: true }, () => setAsked([])))}>Cancel all</button>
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
  const [pin, setPin] = useState("");
  const [sets] = useState(generateTwoSets);
  const [err, setErr] = useState(""); const [st, setSt] = useState<Status>(null);
  const [finding, setFinding] = useState(false);
  const [acct, setAcct] = useState<bigint | null>(null);
  const box = useRef<HTMLTextAreaElement>(null); const [n, setN] = useState(0);
  const [both, setBoth] = useState<Record<Which, bigint> | null>(null);
  const recAddr = useMemo(() => (rec ? privateKeyToAccount(rec as Hex).address : null), [rec]);
  // Finds the account that this recovery sheet controls (scan; the testnet contracts hold few accounts).
  const scan = async (w: Which, addr: string): Promise<bigint | null> => {
    const { pc } = await lib(); const C = CONTRACTS[w];
    const total = Number(await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "accountCount" }));
    for (let i = total; i >= 1; i--) {
      const a: any = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "getAccount", args: [BigInt(i)] });
      if (a[1].toLowerCase() === addr.toLowerCase()) return BigInt(i);
    }
    return null;
  };
  const use = (w: Which, id: bigint) => { setWhich(w); setAcct(id); setErr(""); setStep(1); };
  const search = async () => {
    if (finding || !box.current) return;
    const got = readSheet(box.current.value);
    if ("error" in got) return setErr(SHEET_SAYS(got.error)); // the words stay in the box, so one typo is easy to fix
    setErr(""); setFinding(true);
    try {
      const addr = privateKeyToAccount(got.key).address;
      const [demo, main] = await Promise.all([scan("HesokuriDemo", addr), scan("Hesokuri", addr)]);
      if (demo === null && main === null) return setErr("The words are fine, but no wallet on BNB testnet uses them. A new wallet can be found after its first action. Is this the right sheet?");
      if (box.current) box.current.value = ""; setN(0); setRec(got.key);
      if (demo !== null && main !== null) setBoth({ HesokuriDemo: demo, Hesokuri: main });
      else if (demo !== null) use("HesokuriDemo", demo); else use("Hesokuri", main!);
    } catch { setErr("Could not reach BNB testnet. Try again."); } finally { setFinding(false); }
  };
  const restart = () => { setRec(""); setBoth(null); setErr(""); setStep(0); };
  const toWords = () => { if (!isValidPin(pin)) return setErr("Use exactly 6 digits for the PIN."); setErr(""); setStep(2); };
  const finish = async () => {
    setSt({ kind: "wait", text: "Locking out the old phone and cancelling every move that is waiting…" });
    try {
      const { encrypt, walletFor, pc, gasPrice } = await lib();
      const C = CONTRACTS[which]; const salt = randomSalt(); const daily = newDailyKeys();
      const secret = sets.secret.join(" "), d = await deriveSavings(secret, salt);
      const { encryptedValues, inputProof } = await encrypt(C, recAddr!, [{ type: "euint128", value: d.tag }]);
      const hash = await walletFor(rec as Hex).writeContract({ address: C, abi: hesokuriAbi, functionName: "recover", gasPrice: await gasPrice(),
        args: [acct!, privateKeyToAccount(daily.phoneKey).address, privateKeyToAccount(daily.dailyViewerKey).address, salt, encryptedValues[0], inputProof] });
      const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw new Error("x");
      const w: StoredWallet = { v: 2, chainId: 97, contract: C, accountId: String(acct), salt, wraps: await makeBoxes({ pin, everyday: sets.everyday.join(" "), secret, tag: d.tag, salt, keys: daily }) };
      save(w); setPin(""); setRec(""); setSt({ kind: "ok", text: "Done. The old phone is cut off. This phone has a new address, so it needs its own test BNB for fees.", tx: hash });
      setTimeout(() => onDone(w, daily), 1500);
    } catch { setSt({ kind: "bad", text: "Recovery failed. The recovery address needs a little test BNB for the fee." }); }
  };
  const [has, setHas] = useState<bigint | null>(null);
  useEffect(() => {
    if (step !== 5 || !recAddr) return;
    let stop = false; const tick = async () => { const { pc } = await lib(); const b = await pc.getBalance({ address: recAddr }).catch(() => null); if (!stop) { if (b !== null) setHas(b); setTimeout(() => { if (!stop) tick(); }, 5000); } };
    tick(); return () => { stop = true; };
  }, [step, recAddr]);
  const paidFor = has !== null && has >= RESCUE;
  const waiting = st?.kind === "wait" || st?.kind === "ok";
  return (
    <Gate art="sea" top={<Progress n={step} names={["Your sheet", "New PIN", "Everyday password", "Secret words", "Try them", "Lock out"]} />}>
      {step === 0 && !both && <>
        <Head title="Use your recovery sheet">Type the 12 words from your sheet. This cuts off the old phone and sets new codes.</Head>
        <SheetBox id="rk" label="12 recovery words" box={box} count={n} onCount={(x) => { setN(x); setErr(""); }} onEnter={search} />
        <p className="hint">Older sheets have one long key that starts with 0x. It works here too.</p>
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={finding || !n} onClick={search}>{finding ? <><i className="spin" />Searching…</> : "Next"}</button></div>
      </>}
      {step === 0 && both && <>
        <Head title="Two wallets use this sheet">Choose the one to recover. You can come back for the other.</Head>
        <Choice on={which === "HesokuriDemo"} name="Demo contract" text={short(CONTRACTS.HesokuriDemo)} pick={() => setWhich("HesokuriDemo")} />
        <Choice on={which === "Hesokuri"} name="Main contract" text={short(CONTRACTS.Hesokuri)} pick={() => setWhich("Hesokuri")} />
        <div className="row2"><button className="pill out" onClick={restart}>Back</button><button className="pill hot" onClick={() => use(which, both[which])}>Next</button></div>
      </>}
      {step === 1 && <>
        <Head title="Choose a new PIN">The old PIN and both old passwords stop working.</Head>
        <PinBox id="np" label="New 6-digit PIN" value={pin} onChange={(x) => { setPin(x); setErr(""); }} onEnter={toWords} />
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={restart}>Back</button><button className="pill hot" onClick={toWords}>Next</button></div>
      </>}
      {step === 2 && <>
        <EverydayWords words={sets.everyday} />
        <div className="row2"><button className="pill out" onClick={() => setStep(1)}>Back</button><button className="pill hot" onClick={() => setStep(3)}>I have them</button></div>
      </>}
      {step === 3 && <>
        <SecretWords words={sets.secret} />
        <div className="row2"><button className="pill out" onClick={() => setStep(2)}>Back</button><button className="pill hot" onClick={() => setStep(4)}>I wrote them down</button></div>
      </>}
      {step === 4 && <Practice everyday={sets.everyday} secret={sets.secret} done={() => setStep(5)} back={() => setStep(3)} />}
      {step === 5 && <>
        <Head title="Lock out the old phone">The phone you lost stops working for this wallet, and every move that is still waiting is cancelled.</Head>
        <dl className="facts"><div><dt>Changes</dt><dd>PIN, everyday password, 5 secret words and your address</dd></div><div><dt>Stays</dt><dd>Your balance, your savings and these 12 words</dd></div></dl>
        <p className="hint">{paidFor || st?.kind === "ok" ? "The network fee is already set aside, so you can do this right now." : "The 12 words pay a small network fee from their own address. Send about 0.0003 test BNB there first."}</p>
        {recAddr && has !== null && !paidFor && !waiting ? <div className="fund"><Qr address={recAddr} /><div><code className="addr">{recAddr}</code><Copy text={recAddr} /></div></div> : null}
        <div className="gap" />
        <div className="row2"><button className="pill out" disabled={waiting} onClick={() => setStep(4)}>Back</button><button className="pill hot" disabled={waiting || has === null || !paidFor} onClick={finish}>Lock out old phone</button></div>
        <StatusLine st={st} />
      </>}
    </Gate>
  );
}
