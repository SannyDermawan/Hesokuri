// Runs the act cases N times each on BNB testnet and writes docs/TRACE-REPORT.md.
// Usage: npx hardhat run scripts/trace-report.ts --network bscTestnet   (ROUNDS=5 by default)
import { writeFileSync, existsSync, readFileSync, mkdirSync } from "node:fs";
import { keccak256, toHex, type Hex } from "viem";
import { connect, loadDeploy, rand128, userDecrypt, ensureKey, walletFor, sleep } from "./testnet-lib.ts";
import { ensureAccount, deposit, act, safeGasPrice } from "./testnet-account.ts";

const ROUNDS = Number(process.env.ROUNDS ?? 5);
const RAW = "docs/evidence/v3-trace-raw.json";
const base = await connect();
const d = loadDeploy();
const t = { ...base, d };
const phone = base.deployer;
const me = phone.account.address;
const TAG = BigInt(keccak256(toHex("hesokuri trace account tag (test only)"))) >> 128n;
const OTHER = walletFor(ensureKey("TRACE_RECIPIENT_KEY")).account.address;

const acc = await ensureAccount(t, "Hesokuri", "TRACE", phone, TAG, keccak256(toHex("trace-salt")), walletFor(ensureKey("TRACE_WORDS_KEY")).account.address);
// Another user of the same contract, to be paid inside it.
const user = walletFor(ensureKey("TRACE_USER_KEY"));
if ((await base.pc.getBalance({ address: user.account.address })) === 0n) await base.pc.waitForTransactionReceipt({ hash: await phone.sendTransaction({ to: user.account.address, value: 1_000_000_000_000_000n, gasPrice: await safeGasPrice(base.pc) }) });
await ensureAccount(t, "Hesokuri", "TRACE_USER", user, rand128(), keccak256(toHex("trace-user-salt")), walletFor(ensureKey("TRACE_USER_WORDS_KEY")).account.address);
console.log("trace account", acc.id);
const raw: any = existsSync(RAW) ? JSON.parse(readFileSync(RAW, "utf8")) : { runs: [] };
if (!raw.funded) {
  raw.deposits = [await deposit(t, "Hesokuri", phone, acc.id, 1_000n * 1_000_000n, false), await deposit(t, "Hesokuri", phone, acc.id, 10_000n * 1_000_000n, true)];
  raw.funded = true;
  writeFileSync(RAW, JSON.stringify(raw, null, 2));
}

const cases: Record<string, () => any> = {
  send: () => ({ to: OTHER, amount: 1_000_000n, tag: rand128() }),
  "send-user": () => ({ to: user.account.address, amount: 1_000_000n, tag: rand128() }),
  "send-self": () => ({ to: me, amount: 1_000_000n, tag: rand128() }),
  move: () => ({ to: me, move: 100_000_000n, tag: TAG }),
  save: () => ({ to: me, save: 1_000_000n, tag: TAG }),
  cancel: () => ({ to: me, cancel: true, tag: TAG }),
  refresh: () => ({ to: me, tag: rand128() }),
  "wrong-tag": () => ({ to: me, move: 100_000_000n, tag: TAG ^ 1n }),
};
const names = Object.keys(cases);
const done = (n: string) => raw.runs.filter((r: any) => r.case === n).length;
for (let round = 0; round < ROUNDS; round++) {
  // rotate the order every round so no case always comes first
  const order = names.map((_, i) => names[(i + round) % names.length]);
  for (const n of order) {
    if (done(n) > round) continue;
    const res = await act(t, "Hesokuri", phone, acc.id, cases[n]());
    // Like the app: after every action, decrypt this action's peek with its one-time key.
    const peekH = await (await base.viem.getContractAt("Hesokuri", d.Hesokuri.address)).read.lastPeekOf([acc.id]);
    const t1 = Date.now();
    let peek = "";
    try { peek = String((await userDecrypt(base.fhevm, res.peekKey, d.Hesokuri.address, [peekH]))[0]); } catch (e: any) { peek = "error: " + String(e.message ?? e).slice(0, 80); }
    const peekMs = Date.now() - t1;
    const peekViewer = (await import("viem/accounts")).privateKeyToAccount(res.peekKey).address;
    const tx = await base.pc.getTransaction({ hash: res.hash });
    let hcu: any = null;
    try { hcu = await base.fhevm.raw.computeTransactionHCU(res.hash); } catch (e: any) { hcu = { error: String(e.message ?? e).slice(0, 120) }; }
    const logs = res.receipt.logs.map((l: any) => ({ address: l.address.toLowerCase(), topics: l.topics.length, topic0: l.topics[0], dataLen: (l.data.length - 2) / 2 }));
    raw.runs.push({
      case: n, round, hash: res.hash, block: Number(res.receipt.blockNumber), status: res.receipt.status,
      gasUsed: Number(res.receipt.gasUsed), calldataLen: (tx.input.length - 2) / 2, proofLen: res.proofLen,
      logCount: logs.length, logShape: logs.map((l: any) => `${l.address.slice(0, 8)}:${l.topic0.slice(0, 10)}:${l.topics}:${l.dataLen}`).join(" "),
      hcu: hcu?.globalHCU ?? null, hcuDepth: hcu?.maxHCUDepth ?? null, hcuError: hcu?.error ?? null, encMs: res.encMs,
      peekViewer, peek, peekMs, at: new Date().toISOString(),
    });
    writeFileSync(RAW, JSON.stringify(raw, null, 2));
    console.log(round, n, res.receipt.status, res.receipt.gasUsed, logs.length);
  }
}

// Decrypt balances as each viewer (checks the books after the runs).
const dailyH = await (await base.viem.getContractAt("Hesokuri", d.Hesokuri.address)).read.dailyOf([acc.id]);
const savH = await (await base.viem.getContractAt("Hesokuri", d.Hesokuri.address)).read.savingsOf([acc.id]);
raw.finalDaily = String((await userDecrypt(base.fhevm, acc.keys.dailyViewer, d.Hesokuri.address, [dailyH]))[0]);
let dailyOnSavings = "rejected";
try { await userDecrypt(base.fhevm, acc.keys.dailyViewer, d.Hesokuri.address, [savH]); dailyOnSavings = "ALLOWED (bug)"; } catch { }
raw.dailyViewerOnSavings = dailyOnSavings;
raw.dailyViewer = (await import("viem/accounts")).privateKeyToAccount(acc.keys.dailyViewer).address;
writeFileSync(RAW, JSON.stringify(raw, null, 2));
console.log("final", raw.finalDaily, raw.finalSavings, "dailyViewer on savings:", dailyOnSavings);
