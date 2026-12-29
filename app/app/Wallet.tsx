"use client";
// The Hesokuri wallet on BNB testnet. Keys stay in this browser; five words never do.
// The lock screen takes a PIN, or 5 words. Every wallet has two sets of 5 words: the everyday ones
// opens what the PIN opens, the secret one opens savings. Rules for every screen:
// - Once open, both wallets are one and the same screen: same picture, labels, buttons, menu, Settings and messages. Only the
//   amount differs, so nobody can say "this is the small one". There is one Home for both, on purpose. What can still differ is
//   what the contract does: a send from savings can only go to the owner's own address, and its time shows after the send.
// - The lock screen and the open wallet never mention savings, a second balance, or a wait.
// - Every code does the same work and every wrong code gets the same answer.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { formatEther, isAddress, parseEventLogs, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import deploy from "../../deployments/bscTestnet.json";
import { CUSDC, USDC, hesokuriAbi, tokenAbi, addrUrl } from "../../lib/zama/chain";
import {
  generateTwoSets, normalizeWords, misspelt, deriveSavings, randomSavingsSlot, newDailyKeys, makeBoxes, openWallet,
  isValidPin, randomSalt, randomTag, newPeekKey, WRONG_CODE, type StoredWallet, type DailyKeys, type Savings,
} from "../../lib/keys";
import { openOuts, sealOuts, type Out } from "../../lib/keys/out";
import { openLog, sealLog, type Entry, type Log } from "../../lib/keys/log";
import { mixNote, noteInside, openOutside, readNote, refillNote, sealNote, settle, type Note } from "../../lib/keys/note";
import { newRecoveryPhrase, readSheet, recoveryKeyOf, type SheetError } from "../../lib/keys/recovery";
import { proveRecovery, signKeys, signPaper } from "../../lib/keys/sign";
import { captionOf, practiceSays } from "../../lib/create";
import { DAILY, SAVINGS } from "../../lib/gift";
import { LOW, RESCUE, RESERVE, enough } from "../../lib/fees";
import { USD, parseUsd } from "../../lib/usd";
import { forget } from "../../lib/forget";
import { Choice, Copy, Gate, Head, Icon, Logo, PinBox, Qr, SheetBox, StatusLine, WordList, WordsBox, short, type Art, type IconName, type Status } from "./ui";

type Which = "Hesokuri" | "HesokuriDemo";
const CONTRACTS: Record<Which, `0x${string}`> = { Hesokuri: (deploy as any).Hesokuri.address, HesokuriDemo: (deploy as any).HesokuriDemo.address };
const STORE = "hesokuri.wallet.v1", NEXT = "hesokuri.next.v1"; // NEXT: new codes on the same phone that wait for a request of the 12 words to finish
const POOL = 1_000_000n * USD; // made in public by every Add money, whatever the amount
const LOGS = "hesokuri.activity.v1", NOTE = "hesokuri.note.v1", OUTS = "hesokuri.out.v1", IDLE = "hesokuri.autolock";
const FAUCET = "https://t.me/bnbchain_official_bot"; // the website asks for real BNB first, this bot does not

type Session = { keys: DailyKeys; wallet: StoredWallet; secret: Savings | null }; // secret: opened with the secret words
type Own = { keys: DailyKeys; wallet: StoredWallet }; // the open wallet that a recovery on the same phone starts from

const isOld = (w: StoredWallet) => w.v !== 3 || !Object.values(CONTRACTS).some((c) => c.toLowerCase() === w.contract.toLowerCase());
const when = (sec: number) => new Date(sec * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const load = (): StoredWallet | null => { try { const s = localStorage.getItem(STORE); return s ? JSON.parse(s) : null; } catch { return null; } };
const save = (w: StoredWallet) => localStorage.setItem(STORE, JSON.stringify(w));
const usd = (v: bigint) => "$" + (Number(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 });
const plain = (v: bigint) => { const f = (v % USD).toString().padStart(6, "0").replace(/0+$/, ""); return `${v / USD}${f ? "." + f : ""}`; };
const bnb = (v: bigint | null) => (v === null ? "…" : `${+Number(formatEther(v)).toFixed(4)} tBNB`);

async function lib() { return import("../../lib/zama/client"); }

export default function Wallet() {
  const [stored, setStored] = useState<StoredWallet | null | undefined>(undefined);
  const [sess, setSess] = useState<Session | null>(null);
  const [mode, setMode] = useState<"home" | "create" | "recover">("home");
  useEffect(() => { setStored(load()); }, []);
  const [idle, setIdle] = useState(false); // locked by itself
  const lock = () => { setIdle(false); setSess(null); };
  const [own, setOwn] = useState<Own | null>(null);
  const enter = (w: StoredWallet, k: DailyKeys) => { if (!own) localStorage.removeItem(LOGS); localStorage.removeItem(NOTE); if (!own) localStorage.removeItem(OUTS); localStorage.removeItem(NEXT); setOwn(null); setStored(w); setSess({ wallet: w, keys: k, secret: null }); setMode("home"); };
  const leave = () => { setOwn(null); setMode("home"); };

  return (
    <div className="wl">
      {stored === undefined ? null
        : sess ? <Home key={sess.wallet.salt} s={sess} keep={(w) => { save(w); setStored(w); setSess((x) => x && { ...x, wallet: w }); }} lock={lock} sleep={() => { setSess(null); setIdle(true); }}
            swap={(w) => { localStorage.removeItem(NEXT); localStorage.removeItem(NOTE); save(w); setStored(w); setSess(null); }} recover={(o) => { setOwn(o); lock(); setMode("recover"); }} />
        : mode === "create" ? <Create onDone={enter} back={leave} />
        : mode === "recover" ? <Recover own={own} onDone={enter} back={leave} />
        : stored && isOld(stored) ? <Replaced create={() => setMode("create")} recover={() => setMode("recover")} />
        : stored ? <Unlock w={stored} idle={idle} onOpen={(k, secret) => setSess({ wallet: load() ?? stored, keys: k, secret })} /* read again: a run from before the lock may have ended while the code was checked */ onRecover={() => setMode("recover")} />
        : <Welcome create={() => setMode("create")} recover={() => setMode("recover")} />}
    </div>
  );
}

function Replaced({ create, recover }: { create: () => void; recover: () => void }) {
  return (
    <Gate art="sea" tall link>
      <h1 className="big">This test wallet has retired</h1>
      <p className="sub">It belongs to an earlier test contract. A newer one has replaced it, and the test money stays behind. Test money is free, so a new wallet takes only a few minutes.</p>
      <div className="stack"><button className="pill hot" onClick={create}>Create a new wallet</button><button className="pill out" onClick={recover}>Use recovery sheet</button></div>
    </Gate>
  );
}

function Welcome({ create, recover }: { create: () => void; recover: () => void }) {
  useEffect(() => { draft ??= newDraft(); }, []);
  return (
    <Gate art="savings" tall link>
      <h1 className="big">One wallet, two balances</h1>
      <p className="sub">Your PIN opens the small one. Your 5 secret words open your savings, which only move after 72 hours.</p>
      <div className="stack">
        <button className="pill hot" onClick={create}>Create wallet</button>
        <button className="pill out" onClick={recover}>Use recovery sheet</button>
      </div>
      <p className="note">No email and no account. Your keys stay in this browser. Want to look first? The <a className="link" href="/#demo">demo on the home page</a> needs nothing.</p>
    </Gate>
  );
}

function Unlock({ w, idle, onOpen, onRecover }: { w: StoredWallet; idle: boolean; onOpen: (k: DailyKeys, secret: Savings | null) => void; onRecover: () => void }) {
  const [way, setWay] = useState<"pin" | "password">("pin");
  const [pin, setPin] = useState("");
  const box = useRef<HTMLInputElement>(null), sure = useRef<HTMLDialogElement>(null); const [n, setN] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const turn = (x: "pin" | "password") => { setWay(x); setPin(""); setN(0); setErr(""); };
  const go = async () => {
    const code = way === "pin" ? pin : box.current?.value ?? "";
    if (busy || !code.trim()) return;
    setBusy(true); setErr(""); setPin(""); setN(0); if (box.current) box.current.value = "";
    // Both sets of words and the PIN take exactly this path. Wrong is always "Wrong code".
    const o = await openWallet(code, w).catch(() => null);
    setBusy(false);
    if (o) onOpen(o.keys, o.secret); else { const hint = way === "pin" ? "" : misspelt(code); setErr(WRONG_CODE + (hint && "." + hint)); }
  };
  return (
    <Gate art="sea" tall>
      <h1 className="big">Welcome back</h1>
      <p className="sub">{idle ? "Locked, because nobody used it for a while." : "Only your codes open this wallet."}</p>
      {way === "pin" ? <PinBox key="pin" id="code" label="6-digit PIN" value={pin} onChange={(x) => { setPin(x); setErr(""); }} onEnter={go} />
        : <WordsBox key="password" id="code" label="5 words" box={box} count={n} onCount={(x) => { setN(x); setErr(""); }} onEnter={go} />}
      <div className="err" role="alert">{err}</div>
      <div className="stack">
        <button className="pill hot" disabled={busy || (way === "pin" ? pin.length < 6 : !n)} onClick={go}>{busy ? <><i className="spin" />Checking…</> : "Open"}</button>
        <button className="pill out" disabled={busy} onClick={() => turn(way === "pin" ? "password" : "pin")}>{way === "pin" ? "Use 5 words" : "Use PIN"}</button>
      </div>
      <p className="note">Lost your phone or codes? <button className="link" onClick={onRecover}>Use your recovery sheet</button></p>
      <p className="note"><button className="link" onClick={() => sure.current?.showModal()}>Remove this wallet from this device</button></p>
      <dialog ref={sure} className="sure" aria-labelledby="rm">
        <h2 id="rm">Remove this wallet?</h2>
        <p>Are you sure? Have you saved your 12 backup words, also called a seed phrase? They are the only way back to this wallet and its money.</p>
        <div className="status bad"><Icon n="alert" /><span>Hesokuri cannot recover it for you. We never have your PIN, your words or your keys.</span></div>
        <div className="stack">
          <button className="pill out" onClick={() => sure.current?.close()}>Keep my wallet</button>
          <button className="pill red" onClick={() => { forget(localStorage); location.reload(); }}>Yes, remove it</button> {/* loading again also ends what still runs for it */}
        </div>
      </dialog>
    </Gate>
  );
}

function Progress({ n, names }: { n: number; names: string[] }) {
  return <div className="prog" role="img" aria-label={`Step ${n + 1} of ${names.length}`}><div className="steps">{names.map((x, i) => <i key={x} className={i <= n ? "on" : ""} />)}</div><p>{n + 1} of {names.length} · {names[n]}</p></div>;
}

/** Typing both sets once, on a screen like the lock screen, is what keeps them apart under stress. */
function Practice({ everyday, secret, done, back }: { everyday: string[]; secret: string[] | null; done: () => void; back: () => void }) {
  const sets = [{ name: "5 everyday words", opens: "the small balance", w: everyday }, ...(secret ? [{ name: "5 secret words", opens: "your savings", w: secret }] : [])];
  const [i, setI] = useState(0); const [n, setN] = useState(0); const [err, setErr] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const check = () => {
    const el = box.current; if (!el) return;
    const typed = normalizeWords(el.value); el.value = ""; setN(0);
    if (typed === sets[i].w.join(" ")) { setErr(""); if (i + 1 < sets.length) setI(i + 1); else done(); }
    else setErr(sets.some((x) => x.w.join(" ") === typed) ? "Those are the other 5 words. Look at your paper and try again." : "Not the same. Look at your paper and try again." + misspelt(typed));
  };
  return <>
    <Head title="Try them once">{practiceSays(!secret)}</Head>
    <WordsBox key={i} id="try" label={`${sets[i].name}, opens ${sets[i].opens}`} box={box} count={n} onCount={(x) => { setN(x); setErr(""); }} onEnter={check} />
    <div className="err" role="alert">{err}</div>
    <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={!n} onClick={check}>Check</button></div>
    <p className="note">Only trying the demo? <button className="link" onClick={done}>Skip this</button></p>
  </>;
}

function Sheet({ phrase }: { phrase: string[] }) {
  return <div className="sheet printable"><b>Hesokuri recovery sheet</b><small>BNB testnet</small>
    <ol>{phrase.map((w, i) => <li key={i}><i>{i + 1}</i>{w}</li>)}</ol>
    <p>Only for “Use recovery sheet”. The lock screen never asks for these 12 backup words. Keep it away from your 5 secret words. Nobody from Hesokuri will ever ask for it.</p></div>;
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
  { q: "Your phone is stolen, but you still have your 12 backup words. Can you set a new PIN, 5 everyday words and 5 secret words?", right: "Yes, and the old phone is locked out", wrong: "No, the wallet is gone",
    yes: "Right. With your 5 secret words it happens at once. Without them the money is held while you wait.", no: "The 12 backup words are made for this. They set new codes and stop the old phone." },
  { q: "You lose your phone and your 12 backup words. Can Hesokuri get your money back?", right: "No, nobody can", wrong: "Yes, support can reset it",
    yes: "Right. We never have a copy of your words or your keys.", no: "We never see your words or your keys, so there is nothing we could reset. Keep the sheet safe." },
  { q: "Someone forces you to open your wallet. What do you type?", right: "My PIN or 5 everyday words", wrong: "My 5 secret words",
    yes: "Right. Both show only the small balance.", no: "Those open your savings. Under pressure, type the PIN or the 5 everyday words." },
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

const SHEET_SAYS = (e: SheetError) => e.why === "count" ? `The sheet has 12 backup words. You typed ${e.n}.`
  : e.why === "word" ? `Word ${e.at}, “${e.word}”, is not a backup word. Check the spelling.`
   : "Every word exists, but together they are not a valid sheet. Check the order, and look for one wrong word.";

const EverydayWords = ({ words }: { words: string[] }) => <>
  <Head title="Your 5 everyday words">The wallet made these for you, on this device. They open the same small balance as your PIN. If someone asks for your 5 words, type these.</Head>
  <WordList words={words} />
  <ul className="plain"><li>Learn them, or keep them on a card you carry.</li></ul>
</>;
const SecretWords = ({ words }: { words: string[] }) => <>
  <Head title="Your 5 secret words">The wallet made these too. They look like the everyday ones and go in the same box, but they open your savings. Type them only when you are alone.</Head>
  <WordList words={words} />
  <ul className="plain"><li>Write them on their own paper. Never keep it with your recovery sheet: together they open everything.</li><li>Do not write what they are for. We never store them.</li><li>The wallet looks the same with every code. You know your savings by the amount, and what you send from them goes to your own address first, after the wait.</li><li>They also stop anyone who finds your recovery sheet.</li><li>So that you can try them, $5,000 of test money goes behind them.</li></ul>
</>;

const CREATE_ART: Art[] = ["robber", "robber", "savings", "sea", "vault", "vault", "sea"];

/** The keys and words of a wallet that may be made. Encrypting takes many seconds, so it starts on the first screen already, before
 *  anyone could skip the secret words: both tags go in, in random order, and one is used. All of it stays in memory until then. */
function newDraft() {
  const daily = newDailyKeys(), salt = randomSalt(), sets = generateTwoSets(), secret = sets.secret.join(" "), me = privateKeyToAccount(daily.phoneKey).address;
  const make = async (C: Hex) => {
    const real = await deriveSavings(secret, salt), none = randomSavingsSlot(), at = crypto.getRandomValues(new Uint8Array(1))[0] & 1;
    const sealed = lib().then(({ encrypt }) => encrypt(C, me, (at ? [none, real] : [real, none]).map((x) => ({ type: "euint128", value: x.tag })))); sealed.catch(() => { delete tags[C]; });
    return { real, none, at, sealed };
  };
  const tags: Record<string, ReturnType<typeof make>> = {}, tagsFor = (C: Hex) => (tags[C] ??= make(C));
  tagsFor(CONTRACTS.HesokuriDemo); return { daily, salt, sets, tagsFor };
}
let draft: ReturnType<typeof newDraft> | null = null;
const takeDraft = () => { const d = draft ?? newDraft(); draft = null; return d; }; // every start gets its own words

function Create({ onDone, back }: { onDone: (w: StoredWallet, k: DailyKeys) => void; back: () => void }) {
  const [{ sets: fresh, tagsFor, ...keys }] = useState(takeDraft);
  const [step, setStep] = useState(0);
  const [which, setWhich] = useState<Which>("HesokuriDemo");
  const [pin, setPin] = useState("");
  const [sets, setSets] = useState<ReturnType<typeof generateTwoSets> | null>(fresh);
  const [skip, setSkip] = useState(false);
  const [err, setErr] = useState("");
  const phoneAddr = privateKeyToAccount(keys.daily.phoneKey).address;
  const prep = useRef<Promise<{ w: StoredWallet }> | null>(null);
  // The phrase exists only until it is on paper. After that only the public address of its key is kept.
  const [phrase, setPhrase] = useState<string[] | null>(null);
  const rec = useRef<{ addr: Hex; proof: (C: Hex) => Promise<Hex> } | null>(null);
  useEffect(() => { const p = newRecoveryPhrase(), key = recoveryKeyOf(p), made: Record<string, Promise<Hex>> = {}; setPhrase(p);
    for (const C of Object.values(CONTRACTS)) made[C] = proveRecovery(key, C, phoneAddr); // signed now, because the words are gone later
    rec.current = { addr: privateKeyToAccount(key).address, proof: (C) => made[C] }; }, [phoneAddr]);
  const [st, setSt] = useState<Status>(null);

  const toWords = () => { if (!isValidPin(pin)) return setErr("Use exactly 6 digits for the PIN."); setErr(""); setStep(1); };
  // The account is opened on the chain in the background, as soon as nothing in it can change any more. If that fails, or there is
  // no test BNB left, the wallet is made all the same and opens its account when test BNB comes.
  // The secret words are gone by then, so their tag is encrypted before and waits on the device in that form. See newDraft.
  const prepare = async () => {
    if (!sets || !rec.current) throw new Error("no words");
    const C = CONTRACTS[which], everyday = sets.everyday.join(" "), secret = skip ? null : sets.secret.join(" ");
    const { real, none, at, sealed } = await tagsFor(C), slot = skip ? none : real;
    const wraps = await makeBoxes({ pin, everyday, secret, savings: slot, salt: keys.salt, keys: keys.daily }), enc = await sealed;
    const w: StoredWallet = { v: 3, chainId: 97, contract: C, accountId: "0", salt: keys.salt, wraps, gift: true, pending: { rec: rec.current.addr, recProof: await rec.current.proof(C), words: privateKeyToAccount(slot.wordsKey).address, tag: enc.encryptedValues[skip ? 1 - at : at], proof: enc.inputProof } };
    return { w };
  };
  const start = () => { prep.current = prepare(); launch({ contract: CONTRACTS[which], gift: true }, keys.daily, prep.current.then(({ w }) => w)).catch(() => {}); };
  const finish = async () => {
    setSt({ kind: "wait", text: "Getting your wallet ready on this device." });
    try {
      const { w } = await (prep.current ?? prepare());
      // The balance behind the secret words starts at zero. A wallet without them gets the same note with random bytes inside.
      const words = skip || !sets ? null : (await deriveSavings(sets.secret.join(" "), keys.salt)).wordsKey;
      save(w); setPin(""); setSets(null); setPhrase(null); // forget the codes as soon as they are used
      onDone(w, keys.daily);
      localStorage.setItem(NOTE, sealNote(noteInside({ bal: "0", waits: [], old: "0" }, words), keys.daily.dailyViewerKey));
    } catch { start(); setSt({ kind: "bad", text: "Could not get the wallet ready. Check your connection, then try again." }); }
  };

  return (
    <Gate art={CREATE_ART[step]} caption={captionOf(step, skip)} top={<Progress n={step} names={["PIN", "Everyday words", "Secret words", "Try them", "Waiting time", "Recovery sheet", "Quick check"]} />} link>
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
        {skip ? <><Head title="Your 5 secret words">Skipped. Your wallet is stored in the same shape as every other wallet, so nobody can tell. But without them, nobody can stop a person who finds your recovery sheet. You can add them later with your 12 backup words, after a wait.</Head><div className="gap" /></> : <SecretWords words={sets.secret} />}
        <div className="row2"><button className="pill out" onClick={() => setSkip((x) => !x)}>{skip ? "Use words" : "Skip for now"}</button><button className="pill hot" onClick={() => setStep(3)}>{skip ? "Continue" : "I wrote them down"}</button></div>
      </>}
      {step === 3 && sets && <Practice everyday={sets.everyday} secret={skip ? null : sets.secret} done={() => setStep(4)} back={() => setStep(2)} />}
      {step === 4 && <>
        <Head title="How long should savings wait?">The real rule is 72 hours. The demo contract waits 30 seconds, so you can watch a move finish.</Head>
        <Choice on={which === "HesokuriDemo"} name="Demo contract" text="Waits 30 seconds. Best for trying it out." pick={() => setWhich("HesokuriDemo")} />
        <Choice on={which === "Hesokuri"} name="Main contract" text="Waits 72 hours. No one can change it." pick={() => setWhich("Hesokuri")} />
        <div className="row2"><button className="pill out" onClick={() => setStep(3)}>Back</button><button className="pill hot" onClick={() => { start(); setStep(5); }}>Next</button></div>
      </>}
      {step === 5 && phrase && <>
        <Head title="Recovery sheet">These are your 12 backup words, also called a seed phrase. If your phone is taken, they stop it. Keep them on paper, away from home.</Head>
        <Sheet phrase={phrase} />
        <div className="row2"><button className="pill out" onClick={() => window.print()}>Print</button><button className="pill hot" onClick={() => setStep(6)}>I saved it</button></div>
      </>}
      {step === 6 && phrase && <SheetCheck phrase={phrase} back={() => setStep(5)} done={() => setPhrase(null)} />}
      {step === 6 && !phrase && !st && <Quiz done={finish} />}
      {step === 6 && st && <>
        <Head title={st.kind === "bad" ? "Not ready yet" : "Almost there"}>One moment.</Head>
        <div className="gap" />
        {st.kind === "bad" ? <div className="stack"><button className="pill hot" onClick={finish}>Try again</button></div> : null}
        <StatusLine st={st} />
      </>}
    </Gate>
  );
}

type Turn = <T>(f: () => Promise<T>) => Promise<T>;
function useAct(s: Session, onDaily: (v: bigint) => void, turn: Turn, open: (say?: (t: string) => void) => Promise<bigint>, fold: RefObject<(id: bigint) => Promise<void>>, acts: RefObject<number>, spent: (v: bigint) => void) {
  return useCallback(async (o: { to?: `0x${string}`; amount?: bigint; move?: bigint; save?: bigint; tag?: bigint; cancel?: boolean }): Promise<{ hash: string; peek: Promise<bigint | null>; head: bigint; slot: bigint }> => {
    // Every action is the same call with the same encrypted fields (PRD 8.1), and every action
    // gets a fresh one-time peek key whose peek is decrypted afterwards, used or not.
    const { encrypt, walletFor, pc, gasPrice, decrypt } = await lib();
    const peekKey = newPeekKey();
    const C = s.wallet.contract;
    const me = privateKeyToAccount(s.keys.phoneKey).address;
    const { hash, id, head, slot } = await turn(async () => {
    // The slow part, encrypting, runs while the account is opened or received money is put in.
    const sealed = encrypt(C, me, [
      { type: "euint64", value: o.amount ?? 0n }, { type: "euint64", value: o.move ?? 0n }, { type: "euint64", value: o.save ?? 0n },
      { type: "euint128", value: o.tag ?? randomTag() }, { type: "ebool", value: o.cancel ?? false },
    ]); sealed.catch(() => {});
    const id = await open(); await fold.current(id);
    const { encryptedValues: e, inputProof } = await sealed;
    const hash = await walletFor(s.keys.phoneKey).writeContract({ address: C, abi: hesokuriAbi, functionName: "act", gas: 3_000_000n, gasPrice: await gasPrice(),
      args: [id, o.to ?? me, privateKeyToAccount(peekKey).address, e[0], e[1], e[2], e[3], e[4], inputProof] });
    // From here on the action is on its way. If the connection drops now, nobody may be told to try again: that would pay twice.
    const sure = async <T,>(f: () => Promise<T>): Promise<T> => { for (let i = 0; ; i++) try { return await f(); } catch { if (i >= 4) throw { say: "The connection dropped after sending. Check your balance before you try again." }; await new Promise((ok) => setTimeout(ok, 1500)); } };
    const r = await sure(() => pc.waitForTransactionReceipt({ hash }));
    if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash });
    acts.current++; spent((o.amount ?? 0n) + (o.save ?? 0n)); // the real balance is read below, and that takes a while
    // Which request slot this action wrote, and how far the contract has settled. Public, and read after every action.
    const a = await sure(() => pc.readContract({ address: C, abi: hesokuriAbi, functionName: "getAccount", args: [id] })) as readonly unknown[];
    return { hash, id, head: BigInt(a[4] as bigint), slot: BigInt(a[5] as bigint) - 1n }; });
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
          const n = acts.current;
          const h = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] });
          const [v] = await decrypt(s.keys.dailyViewerKey, C, [h as Hex]); if (n === acts.current) onDaily(v); return; // a later action reads it again
        } catch { await new Promise((ok) => setTimeout(ok, 3000 * (i + 1))); }
      }
    });
    return { hash, peek, head, slot };
  }, [s.keys, s.wallet.contract, onDaily, turn, open, fold, acts, spent]);
}

type View = "home" | "send" | "receive" | "deposit" | "activity" | "settings";
type Run = (label: string, f: (say: (t: string) => void) => Promise<string | { hash: string; text: string; at?: number }>, after?: () => void, reread?: boolean) => void;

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

function Home({ s, keep, lock, sleep, swap, recover }: { s: Session; keep: (w: StoredWallet) => void; lock: () => void; sleep: () => void; swap: (w: StoredWallet) => void; recover: (own: Own | null) => void }) {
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
  // What the chain says about replacing keys: a request by the 12 words alone, and a new sheet on its way.
  const [rec, setRec] = useState<{ words: Hex; nonce: bigint; claimBy: string; claimAt: number; claimSalt: string; nextAt: number; wait: number } | null>(null);
  const [stopping, setStopping] = useState(false); const [nextWallet, setNextWallet] = useState<StoredWallet | null>(null);
  const [log, setLog] = useState<Log>(() => openLog(localStorage.getItem(LOGS), s.keys.dailyViewerKey)); const logRef = useRef(log);
  const write = useCallback((e: Omit<Entry, "t"> | null, counted?: bigint, sum?: bigint) => {
    const l: Log = { items: e ? [{ ...e, t: Date.now() }, ...logRef.current.items] : logRef.current.items, counted: String(counted ?? logRef.current.counted), total: String(sum ?? logRef.current.total ?? 0) };
    logRef.current = l; setLog(l); try { localStorage.setItem(LOGS, sealLog(l, s.keys.dailyViewerKey)); } catch { /* storage is full or blocked: the list is only a convenience */ }
  }, [s.keys.dailyViewerKey]);
  // The balance behind the 5 secret words. It comes from the note at once, and from the chain with every action.
  const inside = useRef<Uint8Array | null>(null); if (!inside.current) inside.current = openOutside(localStorage.getItem(NOTE), s.keys.dailyViewerKey) ?? noteInside(null, null);
  const [note2, setNote2] = useState<Note | null>(() => (s.secret ? readNote(inside.current!, s.secret.wordsKey) : null)); const noteRef = useRef(note2);
  const [lost, setLost] = useState(false); // it could not be read
  /** Every opening and every action writes the whole note in a new form, whichever code opened the wallet. */
  const jot = useCallback((n?: Note) => {
    if (n && s.secret) { noteRef.current = n; setNote2(n); inside.current = noteInside(n, s.secret.wordsKey); }
    else inside.current = n ? refillNote(inside.current!, n) : mixNote(inside.current!);
    try { localStorage.setItem(NOTE, sealNote(inside.current!, s.keys.dailyViewerKey)); } catch { /* full or blocked: the next opening reads the chain */ }
  }, [s.keys.dailyViewerKey, s.secret]);
  useEffect(() => { jot(); }, [jot]);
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
  const acts = useRef(0), spent = useCallback((v: bigint) => setDaily((d) => (d === null ? d : d > v ? d - v : 0n)), []);
  /** The account number. A new wallet first gets its account and its first test money: $300 to spend and $5,000 behind the 5 secret
   *  words. Every wallet gets both, also one that skipped the words, so nothing here or on the chain tells them apart. It comes
   *  before any other action, so the note still says zero. */
  const open = useCallback(async (say?: (t: string) => void): Promise<bigint> => {
    const { pending, gift, ...rest } = wref.current;
    if (!pending && !gift) { const id = BigInt(rest.accountId); await spare(id); return id; }
    say?.("opening your account, only this once.");
    const { id, filled } = await launch(wref.current, s.keys, wref.current);
    if (filled) { write({ k: "add", v: String(DAILY) }); acts.current++; setDaily((d) => (d ?? 0n) + DAILY); jot({ bal: String(SAVINGS), waits: [], old: "0" }); }
    wref.current = { ...rest, accountId: String(id) }; kref.current(wref.current); return id;
  }, [jot, s.keys, spare, write]);
  const enrollRef = useRef<(b: bigint | null) => Promise<void>>(async () => {});
  const fold = useRef<(id: bigint) => Promise<void>>(async () => {});
  const raw = useAct(s, onDaily, turn, open, fold, acts, spent);
  /** One action. With the 5 secret words its peek also shows the balance behind them. */
  const act = useCallback(async (o: Omit<Parameters<typeof raw>[0], "tag">) => {
    const r = await raw({ ...o, tag: s.secret?.tag }); jot(); setLost(false);
    if (s.secret) {
      // Without a note, requests from before may still wait. They stay counted until their turn has come or a cancel stops them.
      const was = noteRef.current ?? { bal: "0", waits: [], old: String(r.slot) }, now = o.cancel ? { ...was, waits: [], old: "0" } : settle(was, r.head); // a cancel comes before anything settles
      if (o.move) now.waits = [...now.waits, { v: String(o.move), slot: String(r.slot), at: Math.floor(Date.now() / 1000) + await delayOf(s.wallet.contract) }];
      if (noteRef.current) jot(now);
      r.peek.then((v) => { if (v !== null) jot({ ...(noteRef.current ?? now), bal: String(v) }); else if (!noteRef.current) setLost(true); });
    }
    return r;
  }, [raw, jot, s.secret, s.wallet.contract]);
  // ---- sends to an ordinary wallet ----
  const [outs, setOuts] = useState<Out[]>(() => openOuts(localStorage.getItem(OUTS), s.keys.dailyViewerKey)); const outsRef = useRef(outs);
  const keepOut = useCallback((o: Out, gone = false) => {
    // Read again first: after a lock and a new opening, an earlier run may have gone on.
    const now = openOuts(localStorage.getItem(OUTS), s.keys.dailyViewerKey), l = gone ? now.filter((x) => x.key !== o.key) : [...now.filter((x) => x.key !== o.key), { ...o }];
    if (l.length) localStorage.setItem(OUTS, sealOuts(l, s.keys.dailyViewerKey)); else localStorage.removeItem(OUTS);
    outsRef.current = l; if (alive.current) setOuts(l);
  }, [s.keys.dailyViewerKey]);
  /** To an ordinary wallet: the private dollars go to a one-time address, which turns them into ordinary dollars for `to`. */
  const sendOut = async (to: Hex, amt: bigint, say: (t: string) => void) => {
    const { walletFor, pc, gasPrice } = await lib(), o: Out = { key: newPeekKey(), to, v: String(amt), t: Date.now() }, one = privateKeyToAccount(o.key).address;
    running.add(o.key);
    try {
      await turn(async () => { await open(say); const gp = await gasPrice(), h = await walletFor(s.keys.phoneKey).sendTransaction({ to: one, value: (OUT.unwrap + OUT.finish + OUT.back) * gp * 5n / 4n, gasPrice: gp }); const r = await pc.waitForTransactionReceipt({ hash: h }); if (r.status !== "success") throw new Error("fee"); });
      keepOut(o); // before any money moves
      await act({ to: one, amount: amt }).catch((e) => { if (e?.hash) keepOut(o, true); throw e; }); // with a hash it was refused, so nothing has left
      o.left = true; keepOut(o); write({ k: "send", v: o.v, to });
      say("almost there, turning it into ordinary dollars.");
      await finishOut(o, me, keepOut); return `Sent ${usd(amt)}.`;
    } catch (e) { if (o.left) return `${usd(amt)} is on its way. This wallet finishes it by itself.`; // no failure: a second Send would pay twice
      throw (e as any)?.hash || !outsRef.current.some((x) => x.key === o.key) ? e : { say: "The connection dropped. Check your balance before you send again." }; }
    finally { running.delete(o.key); }
  };
  /** Goes on with what an earlier visit or a bad connection left behind. The same for every code. */
  const resume = useCallback(async () => {
    for (const o of outsRef.current) {
      if (running.has(o.key)) continue; running.add(o.key);
      try {
        if (!o.left) {
          const { pc, ZERO_HANDLE } = await lib(); const h = await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "confidentialBalanceOf", args: [privateKeyToAccount(o.key).address] });
          if (h === ZERO_HANDLE) { if (Date.now() - o.t > 86_400_000) keepOut(o, true); continue; } // it never left, or not yet
          o.left = true; keepOut(o); write({ k: "send", v: o.v, to: o.to });
        }
        await finishOut(o, me, keepOut); if (alive.current) setSt((y) => (y?.kind === "wait" ? y : { kind: "ok", text: `Sent ${usd(BigInt(o.v))}.` }));
      } catch { /* again at the next look */ } finally { running.delete(o.key); }
    }
  }, [keepOut, me, write]);
  const busy = st?.kind === "wait";
  // Moving to another screen also clears a finished message, so nothing old is left on show.
  const go = (v: View) => { setNeed(null); setSt((x) => (x?.kind === "wait" ? x : null)); setView(v); window.scrollTo?.(0, 0); };
  const home = () => { setView("home"); window.scrollTo?.(0, 0); };
  const poor = fee !== null && !enough(fee, fresh);
  /** Everything can be looked at for free. Only an action asks for test BNB, and then goes on by itself. */
  const paid = (f: () => void) => { if (poor) { setNeed({ go: f }); window.scrollTo?.(0, 0); } else f(); };

  const readFee = useCallback(async () => { const { pc } = await lib(); const b = await pc.getBalance({ address: me }).catch(() => null); if (b !== null && alive.current) setFee(b); return b; }, [me]);
  const readRec = useCallback(async () => {
    if (wref.current.pending) return null; const { pc } = await lib(); const id = BigInt(wref.current.accountId);
    const [r, wait] = await Promise.all([pc.readContract({ address: C, abi: hesokuriAbi, functionName: "recoveryOf", args: [id] }), pc.readContract({ address: C, abi: hesokuriAbi, functionName: "claimDelay" })]);
    const x = { words: r[0], nonce: r[1], claimBy: r[2].toLowerCase(), claimAt: Number(r[3]), claimSalt: r[6], nextAt: Number(r[5]), wait: Number(wait) }; if (alive.current) setRec(x); return x;
  }, [C]);
  const readDaily = useCallback(async () => {
    setFailed(false); await readFee();
    if (wref.current.pending) return setDaily(0n);
    const { pc, decrypt, ZERO_HANDLE } = await lib(), n = acts.current;
    const id = BigInt(wref.current.accountId);
    const [a, h] = await Promise.all([pc.readContract({ address: C, abi: hesokuriAbi, functionName: "getAccount", args: [id] }) as Promise<readonly unknown[]>, pc.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] })]);
    const r = await readRec();
    if (String(a[0]).toLowerCase() !== me.toLowerCase()) return r?.claimBy === me.toLowerCase() ? undefined : setOut(true); // asked for from here, still waiting
    if (wref.current.asked) { const { asked: _, ...rest } = wref.current; wref.current = rest; kref.current(rest); }
    // New codes that were asked for on this same phone: use them once the chain has them, forget them if it was stopped.
    const nx = (() => { try { return JSON.parse(localStorage.getItem(NEXT)!) as StoredWallet | null; } catch { return null; } })();
    if (nx) { if (nx.salt === a[3]) return swap(nx); if (r && r.claimSalt !== nx.salt) { localStorage.removeItem(NEXT); setNextWallet(null); } else setNextWallet(nx); }
    if (a[3] !== wref.current.salt) return setOut(true); // the same phone, but somebody else's codes
    if (noteRef.current) { const n = settle(noteRef.current, BigInt(a[4] as bigint)); if (n.waits.length !== noteRef.current.waits.length || n.old !== noteRef.current.old) jot(n); }
    pc.getBalance({ address: a[1] as Hex }).then((b) => alive.current && setRescue(b)).catch(() => {});
    if (h === ZERO_HANDLE) return setDaily(0n);
    const [v] = await decrypt(s.keys.dailyViewerKey, C, [h as Hex]);
    if (n === acts.current) setDaily(v);
  }, [C, me, readFee, readRec, jot, s.keys.dailyViewerKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { readDaily().catch(() => { setDaily(null); setFailed(true); }); }, [readDaily]);

  // ---- money from other people ----
  // A send between Hesokuri accounts lands in the other balance by itself. Dollars from outside (an ordinary wallet such as
  // MetaMask, or a private transfer) land at this address. They count as part of the balance as soon as they arrive, and the
  // next action, which has a fee anyway, first puts them into the account (`fold`). Receiving is free either way. All of this
  // runs in the same way whichever code opened the wallet, and always fills the balance that the PIN shows.
  const seen = useRef({ total: "", enc: "", encV: 0n, plain: 0n }), incRef = useRef({ enc: 0n, plain: 0n });
  const arrived = (enc: bigint, plain: bigint) => { incRef.current = { enc, plain }; setInc(enc + plain); };
  const look = useCallback(() => turn(async () => {
    if (!alive.current) return;
    const { pc, decrypt, ZERO_HANDLE } = await lib(); const x = seen.current; let got = 0n;
    const [plain, h, t] = await Promise.all([
      pc.readContract({ address: USDC, abi: tokenAbi, functionName: "balanceOf", args: [me] }),
      pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "confidentialBalanceOf", args: [me] }),
      wref.current.pending ? ZERO_HANDLE as Hex : pc.readContract({ address: C, abi: hesokuriAbi, functionName: "receivedOf", args: [BigInt(wref.current.accountId)] }),
    ]);
    if (t !== x.total && t !== ZERO_HANDLE) {
      const [sum] = await decrypt(s.keys.dailyViewerKey, C, [t]); x.total = t; const old = BigInt(logRef.current.total ?? 0);
      if (sum !== old) { got = sum > old ? sum - old : 0n; write(got ? { k: "in", v: String(got) } : null, undefined, sum); await readDaily(); }
    }
    if (h !== x.enc) { x.encV = h === ZERO_HANDLE ? 0n : (await decrypt(s.keys.phoneKey, CUSDC, [h]))[0]; x.enc = h; }
    if (!alive.current) return;
    const v = x.encV + plain, more = v - BigInt(logRef.current.counted); arrived(x.encV, plain);
    if (more !== 0n) write(more > 0n ? { k: "in", v: String(more) } : null, v);
    if (more > 0n) got += more;
    if (got > 0n) setSt((y) => (y?.kind === "wait" ? y : { kind: "ok", text: `You received ${usd(got)}.` }));
  }), [C, me, readDaily, s.keys, turn, write]);
  fold.current = async (id) => {
    const { enc, plain } = incRef.current, v = enc + plain; if (v === 0n) return;
    const { encrypt, walletFor, pc, gasPrice } = await lib(); const wc = walletFor(s.keys.phoneKey);
    const sealed = encrypt(C, me, [{ type: "euint64", value: v }, { type: "ebool", value: false }]); sealed.catch(() => {});
    const wait = async (hash: Hex) => { const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash }); };
    if (plain > 0n) {
      await wait(await wc.writeContract({ address: USDC, abi: tokenAbi, functionName: "approve", args: [CUSDC, plain], gasPrice: await gasPrice() }));
      await wait(await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "wrap", args: [me, plain], gasPrice: await gasPrice() }));
      arrived(v, 0n);
    }
    await allow(s.keys.phoneKey, C); const { encryptedValues: e, inputProof } = await sealed;
    await wait(await wc.writeContract({ address: C, abi: hesokuriAbi, functionName: "deposit", args: [id, e[0], e[1], inputProof], gas: 3_000_000n, gasPrice: await gasPrice() }));
    arrived(0n, 0n); write(null, 0n); setDaily((d) => (d === null ? d : d + v));
  };
  // Were the keys replaced, here or on another phone? Then the screen has to say so without waiting for the next action.
  const moved = useCallback(async () => {
    if (wref.current.pending) return false; const { pc } = await lib();
    const a = await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "getAccount", args: [BigInt(wref.current.accountId)] }) as readonly unknown[];
    return String(a[0]).toLowerCase() !== me.toLowerCase() || a[3] !== wref.current.salt;
  }, [C, me]);
  const ready = daily !== null || failed;
  useEffect(() => {
    if (!ready && !wref.current.asked) return;
    let stop = false, t: ReturnType<typeof setTimeout>;
    const tick = async () => { const b = await readFee(); if (wref.current.asked) await readDaily().catch(() => {}); else { await readRec().catch(() => {}); if (await moved().catch(() => false)) await readDaily().catch(() => {}); await look().catch(() => {}); resume(); enrollRef.current(b); } if (!stop) t = setTimeout(tick, 12_000); };
    tick(); return () => { stop = true; clearTimeout(t); };
  }, [ready, look, readFee, readRec, readDaily, moved, resume]);

  // A new wallet opens its account by itself, once, as soon as there is enough test BNB. Until then the wallets of others cannot
  // tell it from an ordinary one, and what they send shows its amount. Nothing here depends on the code that was typed.
  const tried = useRef(0);
  const enroll = useCallback(async (b: bigint | null) => {
    const w = wref.current; if (!(w.pending || w.gift) || (w.pending && !launches.has(s.keys.phoneKey) && (b === null || !enough(b, true))) || Date.now() - tried.current < 15_000) return;
    tried.current = Date.now(); try { await turn(async () => { if (wref.current.pending || wref.current.gift) await fold.current(await open()); }); readDaily().catch(() => {}); } catch (e: any) { if (e?.none) tried.current = 0; /* goes on as soon as test BNB comes. Anything else is tried again later, or with the first action */ }
  }, [open, turn, readDaily, s.keys.phoneKey]);
  enrollRef.current = enroll;
  useEffect(() => { if (launches.has(s.keys.phoneKey)) enrollRef.current(null); }, [s.keys.phoneKey]); // Create has started it
  // An address that never had test BNB gets the first bit from us. The server decides, and it may have none left.
  const [none, setNone] = useState(false), begged = useRef(false);
  useEffect(() => {
    if (fee !== 0n || begged.current) return; begged.current = true;
    (launches.get(s.keys.phoneKey) ?? ask(me, C).then(async (ok) => { if (!ok) throw new Error("none"); await enrollRef.current(await readFee()); })).catch(() => setNone(true));
  }, [C, fee, me, readFee, s.keys.phoneKey]);

  // reread: deposits read the balance themselves; actions (act) already decrypt daily in useAct.
  const run: Run = async (label, f, after, reread = true) => {
    const say = (t: string) => setSt({ kind: "wait", text: `${label}: ${t}` });
    say("encrypting and sending to BNB testnet.");
    try { const r = await f(say); setSt(typeof r === "string" ? { kind: "ok", text: `${label}: done.`, tx: r } : { kind: "ok", text: r.text, at: r.at }); after?.(); readFee(); if (reread) readDaily().catch(() => {}); }
    catch (e: any) { setSt({ kind: "bad", text: e?.say ?? `${label} failed. Check your test BNB and try again.`, tx: e?.hash }); }
  };

  const sav = note2 ? BigInt(note2.bal) : fresh ? 0n : null, held = (note2?.waits ?? []).reduce((x, w) => x + BigInt(w.v), 0n);
  const total = daily === null ? null : s.secret ? sav : daily + inc;
  const free = total === null ? null : s.secret ? (total > held ? total - held : 0n) : total; // what is waiting cannot be sent twice
  const bad = failed || (s.secret !== null && total === null && (lost || poor));
  // Only the first opening on a phone has no note to read. It asks the chain with one ordinary action, after a random pause.
  const began = useRef(false), firstRef = useRef(() => {}); firstRef.current = () => { began.current = true; act({}).catch(() => setLost(true)); };
  const first = s.secret !== null && sav === null && ready && !poor && !rec?.claimAt && !s.wallet.asked; // while the 12 words were used, nothing is sent
  useEffect(() => { if (!first || began.current) return; const t = setTimeout(() => firstRef.current(), 2000 + Math.random() * 6000); return () => clearTimeout(t); }, [first]);
  const note = (fresh || s.wallet.gift) && !(none && poor) ? <p className="warn calm"><i className="spin" /><span>Your first test money is on its way: a little test BNB for fees, and test dollars to try everything with. It takes a few seconds. Look around meanwhile.</span></p>
    : !inc && fresh ? <p className="warn calm"><Icon n="eye" /><span>We have no free test BNB to give right now. You can look around, or <button className="link" onClick={() => setNeed({ go: () => {} })}>get some yourself</button>. When a little test BNB arrives, your account opens by itself. From then on your recovery sheet works, with its fee already set aside, and other Hesokuri wallets can pay you in private.</span></p>
    : poor ? <p className="warn"><Icon n="alert" /><span>Your test BNB is almost gone, and every action needs a little. <button className="link" onClick={() => setNeed({ go: () => {} })}>Get more, free</button></span></p> : null;
  const finishAsk = () => run("Finish", () => turn(async () => {
    const { walletFor, pc, gasPrice } = await lib();
    const hash = await walletFor(s.keys.phoneKey).writeContract({ address: C, abi: hesokuriAbi, functionName: "finishRecovery", args: [BigInt(s.wallet.accountId)], gasPrice: await gasPrice() });
    const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash }); return hash;
  }));
  const ownAsk = rec?.claimAt && nextWallet?.salt === rec.claimSalt ? <p className="warn calm"><Icon n="lock" /><span>{Date.now() / 1000 < rec.claimAt ? `Your new codes start to work on ${when(rec.claimAt)}. Until then the old ones do.` : <>Your new codes are ready. <button className="link" disabled={busy} onClick={() => paid(finishAsk)}>Start using them</button></>}</span></p> : null;
  const [clock, setClock] = useState(() => Date.now()); const ticks = !!st?.at; useEffect(() => { if (!ticks) return; setClock(Date.now()); const t = setInterval(() => setClock(Date.now()), 1000); return () => clearInterval(t); }, [ticks]);
  /** The contract stops everything that waits, never one of them. */
  const waits = note2?.waits ?? [], older = !!note2 && note2.old !== "0", many = waits.length > 1 || older;
  const stopAll = () => paid(() => run("Cancel", async () => ({ hash: (await act({ cancel: true })).hash, text: many ? "Canceled. Everything on its way was stopped." : "Canceled. Nothing left your balance." }), undefined, false));
  const demo = C === CONTRACTS.HesokuriDemo;
  const body = view === "send" ? <Send me={me} busy={busy} poor={poor} daily={free} own={s.secret !== null} back={() => go("home")} go={(to, amt, plain) => paid(() => run("Send", async (say) => {
      if (s.secret) { const { hash } = await act({ move: amt }); return { hash, text: `${usd(amt)} is on its way.`, at: Date.now() + await delayOf(C) * 1000 }; }
      if (plain) return { hash: "", text: await sendOut(to, amt, say) };
      const { hash } = await act({ to, amount: amt }); write({ k: "send", v: String(amt), to }); return { hash, text: `Sent ${usd(amt)}.` }; }, home, false))} />
    : view === "receive" ? <Receive me={me} fresh={fresh} back={() => go("home")} deposit={() => go("deposit")} got={inc} />
    : view === "deposit" ? <Deposit s={s} busy={busy} back={() => go("home")} done={home} run={run} mine={s.secret ? daily === null ? null : daily + inc : inc} pull={(v) => paid(() => run("Add money", async () => (await act(s.secret ? { save: v } : {})).hash, home, false))} added={(v) => { if (s.secret && noteRef.current) jot({ ...noteRef.current, bal: String(BigInt(noteRef.current.bal) + v) }); else { jot(); if (s.secret) firstRef.current(); else { acts.current++; spent(-v); } } }} paid={paid} turn={turn} open={open} fee={fee} write={write} />
    : view === "activity" ? <Activity log={log} waits={waits} older={older} busy={busy} stop={stopAll} />
    : view === "settings" ? <Settings me={me} C={C} demo={demo} recover={() => recover(fresh ? null : { keys: s.keys, wallet: wref.current })} mins={mins} pick={(n) => { localStorage.setItem(IDLE, String(n)); setMins(n); }} rescue={fresh ? 0n : rescue} paper={() => paid(() => { if (rec) setStopping(true); })} fresh={fresh} rec={rec} />
    : (
      <div className="cols">
        <div>
          <section className="bcard">
            <div className="blabel"><h1>Balance</h1><button className="eye2" aria-label={hide ? "Show balance" : "Hide balance"} onClick={() => setHide(!hide)}><Icon n={hide ? "eyeOff" : "eye"} /></button></div>
            <div className={`bal${total === null && !bad ? " load" : ""}${total !== null && !hide && usd(total).length > 8 ? " long" : ""}`}>{hide ? "••••" : total === null ? (bad ? "–" : "…") : usd(total)}</div>
            {bad ? <p className="bnote">Could not read the balance. <button className="link" onClick={() => (failed ? readDaily().catch(() => setFailed(true)) : paid(() => { setLost(false); firstRef.current(); }))}>Try again</button></p>
              : <p className="bnote">{total === null ? "Reading your encrypted balance…" : "BNB testnet"}</p>}
          </section>
          <div className="acts">
            <button onClick={() => go("send")}><Icon n="send" />Send</button>
            <button onClick={() => go("receive")}><Icon n="receive" />Receive</button>
            <button onClick={() => go("deposit")}><Icon n="plus" />Add money</button>
            <button disabled={busy} onClick={() => paid(() => run("Refresh", async () => (await act({})).hash, undefined, false))}><Icon n="refresh" />Refresh</button>
          </div>
          {ownAsk}{note}
          {!busy && outs.some((o) => o.left) ? <p className="warn calm"><Icon n="send" /><span>{outs.filter((o) => o.left).map((o) => `${usd(BigInt(o.v))} to ${short(o.to)}`).join(", ")}: on its way, finishing by itself while this wallet is open.</span></p> : null}
          <h2>Tokens</h2>
          <ul className="toks">
            <li><i className="tk usd">$</i><span><b>Test USD</b>Private. The amount is encrypted on the chain.</span><strong>{hide ? "••••" : total === null ? "…" : usd(total)}</strong></li>
            <li><i className="tk">B</i><span><b>Test BNB</b>Pays network fees. Public.</span><strong>{hide ? "••••" : bnb(fee)}</strong></li>
          </ul>
        </div>
        <aside className="rail"><section className="panel mine"><h2>Your address</h2><Qr address={me} /><code>{me}</code><Copy text={me} /></section></aside>
      </div>
    );

  const mine = me.toLowerCase(), nowSec = Date.now() / 1000;
  if (stopping && rec) return <NewSheet s={s} C={C} id={BigInt(s.wallet.accountId)} rec={rec} turn={turn} done={() => { setStopping(false); setSt({ kind: "ok", text: "The new sheet is on its way. Keep the old one until it takes over." }); spared.current = false; readRec(); readDaily().catch(() => {}); }} back={() => setStopping(false)} />;
  if (out) return (
    <Gate art="sea" tall>
      <h1 className="big">This phone was locked out</h1>
      <p className="sub">Someone used this wallet&apos;s recovery sheet on another device. The codes on this phone no longer open the money.</p>
      <ul className="plain"><li>Was it you? Your balance is safe on the other device.</li><li>Got this phone back and want to use it again? Type the 12 backup words of your newest sheet here. This phone gets new codes, and the other device is locked out.</li></ul>
      <div className="stack"><button className="pill hot" onClick={() => recover(null)}>Use my 12 backup words</button><button className="pill out" onClick={lock}>Close</button></div>
    </Gate>
  );
  if (s.wallet.asked) { const at = rec?.claimAt || s.wallet.asked.readyAt, due = nowSec >= at; return (
    <Gate art="vault" tall>
      {need ? <Fund me={me} fee={fee} fresh={fresh} read={readFee} back={() => setNeed(null)} next={() => { const f = need.go; setNeed(null); f(); }} /> : <>
      <h1 className="big">{due ? "Your wallet is ready" : "Almost yours again"}</h1>
      <p className="sub">{due ? "The wait is over. One last step moves it to this phone." : `The old phone can no longer move anything. This phone takes over on ${when(at)}.`}</p>
      <ul className="plain"><li>Did you find your 5 secret words? Use your recovery sheet again, and it happens at once.</li></ul>
      <div className="stack"><button className="pill hot" disabled={!due || busy} onClick={() => paid(finishAsk)}>{busy ? <><i className="spin" />Working…</> : "Finish"}</button><button className="pill out" onClick={() => recover(null)}>Use recovery sheet</button></div>
      <StatusLine st={st} /></>}
    </Gate>); }
  // Also a request in this phone's own name is a stranger's, unless this phone made it. That one does not hold the money.
  if (rec?.claimAt && nextWallet?.salt !== rec.claimSalt) return (
    <Gate art="vault" tall>
      {need ? <Fund me={me} fee={fee} fresh={fresh} read={readFee} back={() => setNeed(null)} next={() => { const f = need.go; setNeed(null); f(); }} /> : <>
      <h1 className="big">Someone used your 12 backup words</h1>
      <p className="sub">They asked for new codes for this wallet. {rec.claimBy !== mine ? "No money can leave until this is settled. " : ""}{nowSec < rec.claimAt ? `On ${when(rec.claimAt)} they take over.` : "They can take over at any moment."}</p>
      <ul className="plain"><li>Was it you? Then there is nothing to do here.</li><li>Not you? Stop it with your 5 secret words. You get a new sheet, and the old one stops working for good.</li></ul>
      <div className="stack"><button className="pill hot" onClick={() => paid(() => setStopping(true))}>Stop them</button><button className="pill out" onClick={lock}>Close</button></div></>}
    </Gate>
  );
  // The form stays mounted behind the test BNB screen, so nothing has to be typed twice.
  return <Shell me={me} view={view} go={go} lock={lock}>
    {need ? <Fund me={me} fee={fee} fresh={fresh} read={readFee} back={() => setNeed(null)} next={() => { const f = need.go; setNeed(null); f(); }} /> : null}
    <div hidden={!!need}>{body}</div><div className="toast"><StatusLine st={st?.at ? { ...st, sub: st.at > clock ? `Ready in ${left(st.at - clock)}` : "Time is up. Press Refresh." } : st} act={st?.at ? { label: many ? "Cancel all" : "Cancel", go: stopAll } : undefined} close={() => setSt(null)} /></div>
  </Shell>;
}

const running = new Set<Hex>(); // sends that are being finished right now, also after a lock
const OUT = { unwrap: 600_000n, finish: 600_000n, back: 21_000n };
/** From the one-time address to the ordinary wallet. Every step can be repeated: the request is signed and kept before it is
 *  sent, and the last step only goes out while the token still waits for it. */
async function finishOut(o: Out, me: Hex, keep: (o: Out, gone?: boolean) => void) {
  const { walletFor, pc, gasPrice, signCall, sendRaw, decryptPublic } = await lib(), wc = walletFor(o.key), one = privateKeyToAccount(o.key).address;
  if (!o.id) {
    if (!o.raw) {
      const h = await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "confidentialBalanceOf", args: [one] });
      Object.assign(o, await signCall(o.key, { address: CUSDC, abi: tokenAbi, functionName: "unwrap", args: [one, o.to, h], gas: OUT.unwrap, gasPrice: await gasPrice() })); keep(o);
    }
    await sendRaw(o.raw!); const r = await pc.waitForTransactionReceipt({ hash: o.hash! });
    if (r.status !== "success") { o.raw = o.hash = undefined; keep(o); throw new Error("reverted"); }
    o.id = parseEventLogs({ abi: tokenAbi, eventName: "UnwrapRequested", logs: r.logs })[0].args.unwrapRequestId; keep(o);
  }
  if (BigInt(await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "unwrapRequester", args: [o.id] })) !== 0n) {
    let p: { value: bigint; proof: Hex } | null = null;
    for (let i = 0; !p; i++) try { p = await decryptPublic(o.id); } catch (e) { if (i > 5) throw e; await new Promise((ok) => setTimeout(ok, 3000)); }
    const hash = await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "finalizeUnwrap", args: [o.id, p.value, p.proof], gas: OUT.finish, gasPrice: await gasPrice() });
    const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw new Error("reverted");
  }
  keep(o, true);
  // What is left of the fee goes back. Nothing depends on it.
  try { const gp = await gasPrice(), left = await pc.getBalance({ address: one }) - OUT.back * gp; if (left > 0n) await wc.sendTransaction({ to: me, value: left, gas: OUT.back, gasPrice: gp }); } catch { /* only small change */ }
}

const delays: Record<string, number> = {};
/** How long the contract holds a move, in seconds. */
async function delayOf(C: Hex) { const { pc } = await lib(); return (delays[C] ??= Number(await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "delay" }))); }

/** Asks our server for what this wallet still misses: test BNB first, test dollars once its account is open. False: it gives none. */
async function ask(to: string, contract: string): Promise<boolean> {
  for (let i = 0; i < 3; i++) {
    try { // anything else, also "used", can be a node that is a moment behind
      const { result } = await (await fetch("/api/gift", { method: "POST", body: JSON.stringify({ to, contract }) })).json(); if (result === "sent" || result === "done") return true; if (result === "limit" || result === "empty") return false;
    } catch { /* again */ }
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  return false;
}
const launches = new Map<Hex, Promise<{ id: bigint; filled: boolean }>>();
/** Opens the account of a new wallet on the chain and fills it. Create starts this while the 12 backup words are being written down,
 *  and the open wallet goes on with the same run. What is already done is read from the chain, so it can also go on after the app
 *  was closed. Nothing here knows whether there are 5 secret words. */
function launch({ contract: C, gift }: Pick<StoredWallet, "contract" | "gift">, keys: DailyKeys, wallet: StoredWallet | Promise<StoredWallet>) {
  const run = async () => {
    const { walletFor, pc, gasPrice } = await lib(), wc = walletFor(keys.phoneKey), me = privateKeyToAccount(keys.phoneKey).address, rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
    const find = () => pc.readContract({ address: C, abi: hesokuriAbi, functionName: "accountOfPhoneKey", args: [me] }) as Promise<bigint>;
    let [id, mine] = await Promise.all([find(), pc.getBalance({ address: me })]);
    if (!id) {
      if (!mine) { if (!gift || !await ask(me, C)) throw { none: true }; for (let i = 0; i < 20 && !mine; i++) { if (i) await rest(300); mine = await pc.getBalance({ address: me }); } } // not every node knows it at once
      const w = await wallet, p = w.pending!, gp = await gasPrice(), nonce = await pc.getTransactionCount({ address: me }), gas = 1_000_000n; // it takes about 700,000
      const sent = [await wc.writeContract({ address: C, abi: hesokuriAbi, functionName: "createAccount", gas, gasPrice: gp, nonce, args: [p.rec, p.words, privateKeyToAccount(keys.dailyViewerKey).address, w.salt, p.recProof, p.tag, p.proof] })];
      if (mine >= gas * gp + RESERVE + LOW) sent.push(await wc.sendTransaction({ to: p.rec, value: RESERVE, gas: 21_000n, gasPrice: gp, nonce: nonce + 1 })); // see spare
      const [r] = await Promise.all(sent.map((hash) => pc.waitForTransactionReceipt({ hash })));
      if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash: sent[0] });
      for (let i = 0; i < 20 && !id; i++) { if (i) await rest(300); id = await find(); }
      if (!id) throw new Error("no account");
    }
    return { id, filled: !!gift && await ask(me, C) };
  };
  const p = launches.get(keys.phoneKey) ?? run().catch((e) => { if (e.none || e.hash) throw e; return run(); }); launches.set(keys.phoneKey, p); p.catch(() => launches.delete(keys.phoneKey)); return p;
}

/** Lets the Hesokuri contract take private dollars from this address. Needed once per address. */
async function allow(pk: Hex, C: `0x${string}`) {
  const { walletFor, pc, gasPrice } = await lib(); const me = privateKeyToAccount(pk).address;
  if (await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "isOperator", args: [me, C] })) return;
  const hash = await walletFor(pk).writeContract({ address: CUSDC, abi: tokenAbi, functionName: "setOperator", args: [C, 2 ** 40], gasPrice: await gasPrice() });
  const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw Object.assign(new Error("reverted"), { hash });
}

/** Shown only when an action needs test BNB and there is none. */
function Fund({ me, fee, fresh, read, back, next }: { me: string; fee: bigint | null; fresh: boolean; read: () => Promise<unknown>; back: () => void; next: () => void }) {
  useEffect(() => { const t = setInterval(read, 5000); return () => clearInterval(t); }, [read]);
  const ok = fee !== null && enough(fee, fresh);
  return (
    <div className="flow">
      <Head title="Get test BNB" back={back}>Sending and adding money have a small network fee, paid in test BNB. Receiving does not. A new wallet gets some by itself. If nothing arrives, ask BNB Chain&apos;s free <a className="link" href={FAUCET} target="_blank" rel="noreferrer">Telegram bot</a> for some, sent to this address. It has no value.</Head>
      <div className="fund"><Qr address={me} /><div><code className="addr">{me}</code><Copy text={me} /></div></div>
      <p className={`arrive${ok ? " in" : ""}`}><i className={ok ? "dotok" : "spin"} />{ok ? `It arrived. You have ${bnb(fee)}.` : `You have ${bnb(fee)}. Waiting for more to arrive.`}</p>
      <div className="row2"><button className="pill out" onClick={back}>Later</button><button className="pill hot" disabled={!ok} onClick={next}>Continue</button></div>
    </div>
  );
}

function Send({ me, own, busy, poor, daily, back, go }: { me: string; own: boolean; busy: boolean; poor: boolean; daily: bigint | null; back: () => void; go: (to: `0x${string}`, amt: bigint, plain: boolean) => void }) {
  const [to, setTo] = useState(""); const [a, setA] = useState(""); const [err, setErr] = useState<ReactNode>("");
  const [amt, setAmt] = useState<bigint | null>(null);
  const [known, setKnown] = useState(true); const [looking, setLooking] = useState(false);
  const review = async () => {
    const v = parseUsd(a), low = to.toLowerCase();
    if (!/^0x[0-9a-fA-F]{40}$/.test(to) || /^0x0{40}$/.test(to)) return setErr("Check the address. It starts with 0x and has 42 characters.");
    if (!isAddress(to)) return setErr("One character of this address is wrong. Copy it again.");
    // The contract lets this money go only to the owner's own address, so another address must never look possible.
    if (own && low !== me.toLowerCase()) return setErr(<>From this balance, money can only go to your own address. To pay someone else, send it to yourself first, then send it on after it arrives. <button type="button" className="link" onClick={() => { setTo(me); setErr(""); }}>Use my address</button></>);
    if (!own && low === me.toLowerCase()) return setErr("This is your own address.");
    if ([CUSDC, USDC, CONTRACTS.Hesokuri, CONTRACTS.HesokuriDemo].some((x) => x.toLowerCase() === low)) return setErr("This is a contract, not a person. Money sent there would be lost.");
    if (v === null || v === 0n) return setErr("Check the amount.");
    if (daily !== null && v > daily) return setErr(`You have ${usd(daily)}.`);
    setErr(""); setLooking(true);
    // A Hesokuri wallet, or an ordinary one? Accounts are public, so this only reads what everyone can read.
    try { const { pc } = await lib(); const ids = await Promise.all(Object.values(CONTRACTS).map((c) => pc.readContract({ address: c, abi: hesokuriAbi, functionName: "accountOfPhoneKey", args: [to as Hex] }))); setKnown(ids.some((x) => BigInt(x as any) > 0n)); }
    catch { setLooking(false); return setErr("Could not check this address. Check your connection and try again."); }
    setLooking(false); setAmt(v);
  };
  if (amt !== null) return (
    <div className="flow">
      <Head title="Review" back={() => setAmt(null)} />
      <div className="sum"><span>You send</span><strong>{usd(amt)}</strong></div>
      <dl className="facts">
        <div><dt>To</dt><dd title={to}>{short(to)}</dd></div>
        <div><dt>From</dt><dd>Your balance</dd></div>
        <div><dt>Network</dt><dd>BNB testnet</dd></div>
        <div><dt>Fee</dt><dd>Paid in test BNB</dd></div>
      </dl>
      {poor ? <p className="warn"><Icon n="alert" /><span>Not enough test BNB for the network fee. It is free, and what you typed here stays.</span></p> : null}
      {!known ? <p className="warn calm"><Icon n="eye" /><span>This is an ordinary wallet, so everyone can see the amount.</span></p> : null}
      <div className="row2"><button className="pill out" disabled={busy} onClick={() => setAmt(null)}>Edit</button><button className="pill hot" disabled={busy} onClick={() => go(to as `0x${string}`, amt, !known)}>{busy ? <><i className="spin" />Sending…</> : poor ? "Get test BNB" : "Send"}</button></div>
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

function Receive({ me, fresh, got, back, deposit }: { fresh: boolean; me: string; got: bigint; back: () => void; deposit: () => void }) {
  return (
    <div className="flow">
      <Head title="Receive" back={back}>Give this address to anyone who pays you in test dollars.</Head>
      <div className="panel qrbig"><Qr address={me} /><code>{me}</code><Copy text={me} /></div>
      <ul className="plain">
        <li>Receiving is free. You need no test BNB, and what they send arrives by itself.{got ? ` ${usd(got)} has arrived.` : ""}</li>
        {fresh ? <li>To receive in private, send a little test BNB here first. Your account then opens by itself.</li> : null}
        <li>From another Hesokuri wallet the amount is private. From an ordinary wallet, such as MetaMask, everyone can see it.</li>
        <li>BNB testnet only. This address takes test USDC, and test BNB for fees.</li>
        <li>After you use your recovery sheet on a new phone, your address changes. Tell people.</li>
        <li>No one to send you money yet? <button className="link" onClick={deposit}>Add test money</button></li>
      </ul>
    </div>
  );
}

const KIND = { send: ["Sent", "send"], in: ["Received", "receive"], add: ["Added test money", "plus"] } as const;
function Activity({ log, waits, older, busy, stop }: { log: Log; waits: Note["waits"]; older: boolean; busy: boolean; stop: () => void }) {
  const [now, setNow] = useState(() => Date.now()); useEffect(() => { if (!waits.length) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [waits.length]);
  const day = (t: number) => { const d = new Date(t), n = new Date(); const y = new Date(n); y.setDate(n.getDate() - 1); return d.toDateString() === n.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
  const days = log.items.reduce<[string, Entry[]][]>((o, e) => { const k = day(e.t), l = o.at(-1); if (l?.[0] === k) l[1].push(e); else o.push([k, [e]]); return o; }, []);
  return (
    <div className="flow">
      <Head title="Activity" />
      {waits.length || older ? <section className="day"><h2>On the way</h2><ul className="acty">{waits.map((w) => (
        <li key={w.slot}><i className="tk send"><Icon n="send" /></i><span><b>Sent to your address</b>{w.at * 1000 > now ? `Ready in ${left(w.at * 1000 - now)}` : "Time is up. Press Refresh."}</span><strong>−{usd(BigInt(w.v))}</strong></li>))}</ul>
        {older ? <p className="hint">Sends from before you opened this wallet on this phone may still be on their way.</p> : null}
        <button className="pill out wide" disabled={busy} onClick={stop}>{waits.length > 1 || older ? "Cancel all" : "Cancel"}</button></section> : null}
      {days.length ? days.map(([k, es]) => <section key={k} className="day"><h2>{k}</h2><ul className="acty">{es.map((e, i) => (
        <li key={i}><i className={`tk ${e.k}`}><Icon n={KIND[e.k][1]} /></i><span><b>{KIND[e.k][0]}</b>{e.to ? <><span className="mono">to {short(e.to)}</span> </> : null}{new Date(e.t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span><strong>{e.k === "send" ? "−" : "+"}{usd(BigInt(e.v))}</strong></li>))}</ul></section>)
        : <div className="empty"><Icon n="list" /><h2>Nothing here yet</h2><p>Send, Receive and Add money show up here.</p></div>}
      <p className="note">This list is kept only on this device, and only your codes can read it. It is not complete: other actions, and anything from before or from another device, are not in it.</p>
    </div>
  );
}

function Settings({ me, C, demo, recover, mins, pick, rescue, paper, rec, fresh }: { paper: () => void; fresh: boolean; rec: { nextAt: number; wait: number } | null; mins: number; pick: (n: number) => void; rescue: bigint | null; me: string; C: string; demo: boolean; recover: () => void }) {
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
        <div><dt>Recovery fee</dt><dd>{rescue === null ? "…" : rescue >= RESCUE ? `Set aside: ${bnb(rescue)}. If your phone is stolen, your 12 backup words can stop it at once.` : "Not set aside yet. It happens by itself with your next action, when you have enough test BNB."}</dd></div>
      </dl>
      <ul className="links">
        {fresh ? null : <li><button onClick={paper}><span><b>Make a new recovery sheet</b>{rec?.nextAt ? `A new one takes over on ${when(rec.nextAt)}.` : `If someone may have seen the old one. It takes over after ${rec ? span(rec.wait) : "a wait"}.`}</span><Icon n="next" /></button></li>}
        <li><button onClick={recover}><span><b>Set new codes</b>With your 12 backup words.</span><Icon n="next" /></button></li>
      </ul>
      <p className="note">Prototype. Not audited. Do not use real money.</p>
    </div>
  );
}

function Deposit({ s, busy, back, done, run, paid, turn, open, fee, write, mine, pull, added }: { mine: bigint | null; pull: (v: bigint) => void; added: (v: bigint) => void; write: (e: Omit<Entry, "t"> | null, counted?: bigint) => void; fee: bigint | null; s: Session; busy: boolean; back: () => void; done: () => void; run: Run; paid: (f: () => void) => void; turn: Turn; open: (say?: (t: string) => void) => Promise<bigint> }) {
  const toSav = s.secret !== null; // the open wallet decides where it goes; on the chain both look the same
  const [a, setA] = useState("300"); const [err, setErr] = useState(""); const [from, setFrom] = useState<"new" | "own">("new");
  const me = privateKeyToAccount(s.keys.phoneKey).address;
  const go = () => {
    const v = parseUsd(a); if (v === null || v === 0n) return setErr("Check the amount.");
    if (from === "own") { if (mine === null || v > mine) return setErr("There is not that much at your address."); setErr(""); return pull(v); }
    if (v > POOL) return setErr(`The most you can add at once is ${usd(POOL)}.`); setErr("");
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
      await wait(h); if (!toSav) write({ k: "add", v: String(v) }); added(v);
      // What is left of the fee goes back. Nothing depends on it.
      try { const left = await pc.getBalance({ address: one }) - GAS.back * gp; if (left > 0n) await wc.sendTransaction({ to: me, value: left, gas: GAS.back, gasPrice: gp }); } catch { /* only small change */ }
      return h;
    }), done));
  };
  return (
    <div className="flow">
      <Head title="Add test money" back={back}>Free test dollars. Your own wallet makes them on BNB testnet, so this has a small network fee in test BNB. You have {bnb(fee)}.</Head>
      <div className="field"><span className="lbl">Where from</span><span className="seg" role="group" aria-label="Where from">{([["new", "New test money"], ["own", "Your address"]] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={from === k} className={from === k ? "on" : ""} onClick={() => { setFrom(k); setErr(""); }}>{t}</button>)}</span></div>
      <div className="field"><label htmlFor="dep">Amount of test money</label><div className="money"><i>$</i><input id="dep" inputMode="decimal" autoComplete="off" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} /></div></div>
      <p className="hint">{from === "new" ? `Your amount stays private. In public, every Add money makes the same ${usd(POOL)}, whatever you type here.` : "Dollars that are already at your address. This puts them into this balance, and nobody can see the amount."}</p>
      <div className="err" role="alert">{err}</div>
      <div className="stack"><button className="pill hot" disabled={busy} onClick={go}>{busy ? <><i className="spin" />Working…</> : "Add money"}</button></div>
    </div>
  );
}

const span = (sec: number) => (sec > 3 * 86400 ? `${Math.round(sec / 86400)} days` : sec >= 3600 ? `${sec / 3600} hours` : sec >= 60 ? `${sec / 60} minutes` : `${sec} seconds`);
function left(ms: number) {
  const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
  return h ? `${h} h ${m} min` : `${m}:${String(x).padStart(2, "0")}`;
}

/** Replaces the 12 words from the phone, with the 5 secret words as the proof. It also stops a request made with the old ones. */
function NewSheet({ s, C, id, rec, turn, done, back }: { s: Session; C: Hex; id: bigint; rec: { words: Hex; nonce: bigint; claimAt: number; wait: number }; turn: Turn; done: () => void; back: () => void }) {
  const [key, setKey] = useState<Hex | null>(null); // asked for in every wallet, also right after it was typed
  const [phrase] = useState(newRecoveryPhrase); const [seen, setSeen] = useState(false); const [ok, setOk] = useState(false);
  const [err, setErr] = useState(""); const [st, setSt] = useState<Status>(null); const [busy, setBusy] = useState(false);
  const box = useRef<HTMLInputElement>(null); const [n, setN] = useState(0); const me = privateKeyToAccount(s.keys.phoneKey).address;
  const check = async () => {
    const t = box.current?.value ?? ""; if (busy || !t.trim()) return; setBusy(true); setErr("");
    const d = await deriveSavings(t, s.wallet.salt); setBusy(false);
    if (privateKeyToAccount(d.wordsKey).address === rec.words) { if (box.current) box.current.value = ""; setKey(d.wordsKey); } else setErr("Those are not the 5 secret words of this wallet." + misspelt(t));
  };
  const send = async () => {
    setOk(true); setSt({ kind: "wait", text: rec.claimAt ? "Stopping them and changing the sheet…" : "Changing the sheet…" });
    try {
      const hash = await turn(async () => {
        const { walletFor, pc, gasPrice } = await lib(); const nk = recoveryKeyOf(phrase), addr = privateKeyToAccount(nk).address;
        const nonce = (await pc.readContract({ address: C, abi: hesokuriAbi, functionName: "recoveryOf", args: [id] }))[1];
        const h = await walletFor(s.keys.phoneKey).writeContract({ address: C, abi: hesokuriAbi, functionName: "replacePaper", gasPrice: await gasPrice(), args: [id, addr, await proveRecovery(nk, C, me), await signPaper(key!, C, id, nonce, addr)] });
        const r = await pc.waitForTransactionReceipt({ hash: h }); if (r.status !== "success") throw new Error("x");
        // Its own fee, so that the new sheet works even if this phone is gone the next day.
        try { if (await pc.getBalance({ address: me }) >= RESERVE + LOW) await pc.waitForTransactionReceipt({ hash: await walletFor(s.keys.phoneKey).sendTransaction({ to: addr, value: RESERVE, gasPrice: await gasPrice() }) }); } catch { /* tried again later */ }
        return h;
      });
      setSt({ kind: "ok", text: "Done.", tx: hash }); setTimeout(done, 1200);
    } catch { setSt({ kind: "bad", text: "That did not go through. Check your test BNB and try again." }); }
  };
  return (
    <Gate art="vault">
      {!key ? <>
        <Head title="Your 5 secret words">They prove that this wallet is yours.</Head>
        <WordsBox id="sw" label="5 secret words" box={box} count={n} onCount={(x) => { setN(x); setErr(""); }} onEnter={check} />
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={!n || busy} onClick={check}>{busy ? <><i className="spin" />Checking…</> : "Next"}</button></div>
        <p className="note">No secret words, or forgotten? Then {rec.claimAt ? "this cannot be stopped" : "the sheet cannot be changed"} from here.</p>
      </> : ok ? <>
        <Head title={rec.claimAt ? "Stopping them" : "Changing your sheet"}>The old sheet stops working after {span(rec.wait)}. Destroy it then, not before.</Head>
        <div className="gap" /><StatusLine st={st} />
        {st?.kind === "bad" ? <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" onClick={send}>Try again</button></div> : null}
      </> : !seen ? <>
        <Head title="Your new recovery sheet">Print or write down these 12 backup words. They take over from the old ones after {span(rec.wait)}.</Head>
        <Sheet phrase={phrase} />
        <div className="row2"><button className="pill out" onClick={() => window.print()}>Print</button><button className="pill hot" onClick={() => setSeen(true)}>I saved it</button></div>
      </> : <SheetCheck phrase={phrase} back={() => setSeen(false)} done={send} />}
    </Gate>
  );
}

type Found = { which: Which; id: bigint; salt: Hex; words: Hex; nonce: bigint; claimBy: string; claimAt: number; nextAt: number; wait: number };
function Recover({ own, onDone, back }: { own: Own | null; onDone: (w: StoredWallet, k: DailyKeys) => void; back: () => void }) {
  const [step, setStep] = useState(0); const go = (n: number) => { setErr(""); setStep(n); };
  const [key, setKey] = useState<Hex | null>(null); const [at, setAt] = useState<Found | null>(null); const [both, setBoth] = useState<Found[] | null>(null);
  const [words, setWords] = useState<Hex | null>(null); // the words key, once the 5 secret words were right
  const [pin, setPin] = useState(""); const [sets] = useState(generateTwoSets); const [phrase] = useState(newRecoveryPhrase); const [checked, setChecked] = useState(false);
  const [err, setErr] = useState(""); const [st, setSt] = useState<Status>(null); const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null); const [n, setN] = useState(0); const wbox = useRef<HTMLInputElement>(null); const [wn, setWn] = useState(0);
  const recAddr = useMemo(() => (key ? privateKeyToAccount(key).address : null), [key]);
  // On the phone that is already open, the same phone key and address stay, so it keeps working while it waits.
  const same = !!own && !!at && own.wallet.contract === CONTRACTS[at.which] && own.wallet.accountId === String(at.id);
  const find = async (which: Which, addr: Hex): Promise<Found | null> => {
    const { pc } = await lib(); const C = CONTRACTS[which], read = (functionName: any, args: any[] = []) => pc.readContract({ address: C, abi: hesokuriAbi, functionName, args } as any) as Promise<any>;
    const id: bigint = await read("accountOfRecoveryKey", [addr]); if (id === 0n) return null;
    const [a, r, wait] = await Promise.all([read("getAccount", [id]), read("recoveryOf", [id]), read("claimDelay")]);
    if (![a[1], r[4]].some((x: string) => x.toLowerCase() === addr.toLowerCase())) return null; // an old sheet whose successor counts now
    return a[1].toLowerCase() === addr.toLowerCase() ? { which, id, salt: a[3], words: r[0], nonce: r[1], claimBy: r[2], claimAt: Number(r[3]), nextAt: Number(r[5]), wait: Number(wait) } : { which, id: 0n, salt: "0x", words: "0x", nonce: 0n, claimBy: "", claimAt: 0, nextAt: 1, wait: Number(wait) };
  };
  const search = async () => {
    if (busy || !box.current) return;
    const got = readSheet(box.current.value);
    if ("error" in got) return setErr(SHEET_SAYS(got.error)); // the words stay in the box, so one typo is easy to fix
    setErr(""); setBusy(true);
    try {
      const addr = privateKeyToAccount(got.key).address, f = (await Promise.all([find("HesokuriDemo", addr), find("Hesokuri", addr)])).filter((x) => x !== null);
      if (!f.length) return setErr("The words are fine, but no wallet on BNB testnet uses them. A new wallet can be found once it has opened its account, and a sheet stops working once a newer one has replaced it.");
      const ok = f.filter((x) => x.id > 0n); if (!ok.length) return setErr("This sheet is new and does not count yet. Use the one before it, or wait until this one takes over.");
      if (box.current) box.current.value = ""; setN(0); setKey(got.key); setAt(ok[0]);
      if (ok.length > 1) setBoth(ok); else go(1);
    } catch { setErr("Could not reach BNB testnet. Try again."); } finally { setBusy(false); }
  };
  const prove = async () => {
    const t = wbox.current?.value ?? ""; if (busy || !t.trim() || !at) return; setBusy(true); setErr("");
    const d = await deriveSavings(t, at.salt); setBusy(false);
    if (privateKeyToAccount(d.wordsKey).address === at.words) { setWords(d.wordsKey); go(2); } else setErr("Those are not the 5 secret words of this wallet." + misspelt(t));
  };
  const alone = () => {
    if (at!.claimAt) return setErr(`Someone already asked for this wallet with these 12 backup words, and it is held until ${when(at!.claimAt)}. Only your 5 secret words can take it back before that.`);
    if (at!.nextAt) return setErr(`A new sheet takes over on ${when(at!.nextAt)}, and until then these 12 backup words need the 5 secret words. After that, use the new sheet.`);
    setWords(null); go(2);
  };
  const restart = () => { setKey(null); setAt(null); setBoth(null); setWords(null); go(0); };
  const toWords = () => { if (!isValidPin(pin)) return setErr("Use exactly 6 digits for the PIN."); go(3); };
  const [has, setHas] = useState<bigint | null>(null);
  useEffect(() => {
    if (step !== 7 || !recAddr) return;
    let stop = false; const tick = async () => { const { pc } = await lib(); const b = await pc.getBalance({ address: recAddr }).catch(() => null); if (!stop) { if (b !== null) setHas(b); setTimeout(() => { if (!stop) tick(); }, 5000); } };
    tick(); return () => { stop = true; };
  }, [step, recAddr]);
  const paidFor = has !== null && has >= RESCUE;
  const finish = async () => {
    if (!at || !key || !recAddr) return;
    setSt({ kind: "wait", text: words ? "Replacing every key and stopping the old phone…" : "Asking for the wallet…" });
    try {
      const { encrypt, walletFor, pc, gasPrice } = await lib();
      const C = CONTRACTS[at.which], salt = randomSalt(), daily = same ? own!.keys : newDailyKeys(), secret = sets.secret.join(" "), d = await deriveSavings(secret, salt), nk = recoveryKeyOf(phrase), phone = privateKeyToAccount(daily.phoneKey).address;
      const { encryptedValues, inputProof } = await encrypt(C, recAddr, [{ type: "euint128", value: d.tag }]);
      const k = { phoneKey: phone, dailyViewer: privateKeyToAccount(daily.dailyViewerKey).address, salt, recoveryKey: privateKeyToAccount(nk).address, wordsKey: privateKeyToAccount(d.wordsKey).address };
      const sig = words ? await signKeys(words, C, at.id, at.nonce, k, encryptedValues[0]) : "0x";
      const hash = await walletFor(key).writeContract({ address: C, abi: hesokuriAbi, functionName: "recover", gasPrice: await gasPrice(), args: [at.id, { ...k, recoveryProof: await proveRecovery(nk, C, phone) }, encryptedValues[0], inputProof, sig] });
      const r = await pc.waitForTransactionReceipt({ hash }); if (r.status !== "success") throw new Error("x");
      const w: StoredWallet = { v: 3, chainId: 97, contract: C, accountId: String(at.id), salt, wraps: await makeBoxes({ pin, everyday: sets.everyday.join(" "), secret, savings: d, salt, keys: daily }), ...(words || same ? {} : { asked: { readyAt: Math.floor(Date.now() / 1000) + at.wait } }) };
      setPin(""); setKey(null); setWords(null);
      if (!words && same) { localStorage.setItem(NEXT, JSON.stringify(w)); setSt({ kind: "ok", text: `Asked. Keep using your old codes for ${span(at.wait)}. Your new codes and the new sheet count after that.`, tx: hash }); setTimeout(back, 5000); return; }
      save(w); setSt({ kind: "ok", text: words ? (same ? "Done. Your new codes and the new sheet count from now on." : "Done. The old phone is cut off. This phone has a new address, so it needs its own test BNB for fees.") : "Asked. The old phone can no longer move anything.", tx: hash });
      setTimeout(() => onDone(w, daily), 2500);
    } catch { setSt({ kind: "bad", text: "That did not go through. Check the network and try again." }); }
  };
  const waiting = st?.kind === "wait" || st?.kind === "ok";
  return (
    <Gate art="sea" top={<Progress n={step} names={["Your sheet", "Proof", "New PIN", "Everyday words", "Secret words", "Try them", "New sheet", "Finish"]} />}>
      {step === 0 && !both && <>
        <Head title="Use your recovery sheet">Type the 12 backup words from your newest sheet. They stop the old phone and set new codes.</Head>
        <SheetBox id="rk" label="12 backup words" box={box} count={n} onCount={(x) => { setN(x); setErr(""); }} onEnter={search} />
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={back}>Back</button><button className="pill hot" disabled={busy || !n} onClick={search}>{busy ? <><i className="spin" />Searching…</> : "Next"}</button></div>
      </>}
      {step === 0 && both && at && <>
        <Head title="Two wallets use this sheet">Choose the one to recover. You can come back for the other.</Head>
        {both.map((x) => <Choice key={x.which} on={at.which === x.which} name={x.which === "Hesokuri" ? "Main contract" : "Demo contract"} text={short(CONTRACTS[x.which])} pick={() => setAt(x)} />)}
        <div className="row2"><button className="pill out" onClick={restart}>Back</button><button className="pill hot" onClick={() => go(1)}>Next</button></div>
      </>}
      {step === 1 && at && <>
        <Head title="Do you know your 5 secret words?">With them you get in right away. This question is the same for every wallet.</Head>
        <WordsBox id="sw" label="5 secret words" box={wbox} count={wn} onCount={(x) => { setWn(x); setErr(""); }} onEnter={prove} />
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={restart}>Back</button><button className="pill hot" disabled={!wn || busy} onClick={prove}>{busy ? <><i className="spin" />Checking…</> : "Next"}</button></div>
        <p className="note">Skipped or forgot them? <button className="link" onClick={alone}>Go on without them</button>. {same ? `Your new codes then count after ${span(at.wait)}, and this phone keeps working.` : `The old phone stops at once, and you get in after ${span(at.wait)}.`}</p>
      </>}
      {step === 2 && <>
        <Head title="Choose a new PIN">The old PIN and both old sets of 5 words stop working{words ? "" : ` after ${at ? span(at.wait) : "the wait"}`}.</Head>
        <PinBox id="np" label="New 6-digit PIN" value={pin} onChange={(x) => { setPin(x); setErr(""); }} onEnter={toWords} />
        <div className="err" role="alert">{err}</div>
        <div className="row2"><button className="pill out" onClick={() => go(1)}>Back</button><button className="pill hot" onClick={toWords}>Next</button></div>
      </>}
      {step === 3 && <>
        <EverydayWords words={sets.everyday} />
        <div className="row2"><button className="pill out" onClick={() => go(2)}>Back</button><button className="pill hot" onClick={() => go(4)}>I have them</button></div>
      </>}
      {step === 4 && <>
        <SecretWords words={sets.secret} />
        <div className="row2"><button className="pill out" onClick={() => go(3)}>Back</button><button className="pill hot" onClick={() => go(5)}>I wrote them down</button></div>
      </>}
      {step === 5 && <Practice everyday={sets.everyday} secret={sets.secret} done={() => go(6)} back={() => go(4)} />}
      {step === 6 && !checked && <>
        <Head title="Your new recovery sheet">The old 12 backup words stop working {words ? "as soon as you finish" : "when the wait is over"}, so nobody can use a copy of them. Keep these instead.</Head>
        <Sheet phrase={phrase} />
        <div className="row2"><button className="pill out" onClick={() => window.print()}>Print</button><button className="pill hot" onClick={() => setChecked(true)}>I saved it</button></div>
      </>}
      {step === 6 && checked && <SheetCheck phrase={phrase} back={() => setChecked(false)} done={() => go(7)} />}
      {step === 7 && at && <>
        <Head title={same ? "Set the new codes" : words ? "Lock out the old phone" : "Ask for your wallet"}>{same ? (words ? "Every old code and the old sheet stop working, and every move that is still waiting is cancelled." : `Your new codes count after ${span(at.wait)}. This phone keeps working with the old ones until then.`)
          : words ? "The phone you lost stops working for this wallet, and every move that is still waiting is cancelled." : `The phone you lost can move nothing from now on. This phone takes over after ${span(at.wait)}.`}</Head>
        <dl className="facts"><div><dt>Changes</dt><dd>PIN, 5 everyday words, 5 secret words, 12 backup words{same ? "" : " and your address"}</dd></div><div><dt>Stays</dt><dd>Your balance and your savings</dd></div></dl>
        <p className="hint">{paidFor || waiting ? "The network fee is already set aside, so you can do this right now." : "The 12 backup words pay a small network fee from their own address. Send about 0.0004 test BNB there first."}</p>
        {recAddr && has !== null && !paidFor && !waiting ? <div className="fund"><Qr address={recAddr} /><div><code className="addr">{recAddr}</code><Copy text={recAddr} /></div></div> : null}
        <div className="gap" />
        <div className="row2"><button className="pill out" disabled={waiting} onClick={() => go(6)}>Back</button><button className="pill hot" disabled={waiting || has === null || !paidFor} onClick={finish}>{same ? "Set new codes" : words ? "Lock out old phone" : "Ask for it"}</button></div>
        <StatusLine st={st} />
      </>}
    </Gate>
  );
}
