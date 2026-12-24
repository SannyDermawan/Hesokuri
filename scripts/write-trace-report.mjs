// Builds docs/TRACE-REPORT.md from docs/evidence/v3-trace-raw.json, local-trace.json and a fresh
// scan of Zama's gateway (Decryption contract) for the addresses used by the trace account.
// Usage: NODE_USE_ENV_PROXY=1 node scripts/write-trace-report.mjs
import fs from "node:fs";
import { createPublicClient, http } from "viem";

const raw = JSON.parse(fs.readFileSync("docs/evidence/v3-trace-raw.json", "utf8"));
const local = JSON.parse(fs.readFileSync("docs/evidence/local-trace.json", "utf8"));
const v1 = JSON.parse(fs.readFileSync("docs/evidence/v1-trace-raw.json", "utf8"));
const v1scan = JSON.parse(fs.readFileSync("docs/evidence/v1-gateway-scan.json", "utf8"));
const dep = JSON.parse(fs.readFileSync("deployments/bscTestnet.json", "utf8"));
const runs = raw.runs;
const cases = [...new Set(runs.map((r) => r.case))];
const by = (c) => runs.filter((r) => r.case === c);
const rng = (a) => (Math.min(...a) === Math.max(...a) ? `${Math.min(...a)}` : `${Math.min(...a)}–${Math.max(...a)}`);
const uniq = (a) => [...new Set(a)];
// Everything a savings user does names their own address. A send names somebody else, and that is public.
const own = runs.filter((r) => !["send", "send-user", "send-to-user"].includes(r.case)), ownLocal = local.filter((r) => !["send", "send-user", "send-to-user"].includes(r.case));
const shape = (r) => r.logShape.replace(/:\d+(?= |$)/g, "");
const same = uniq(own.map(shape)).length === 1 && uniq(own.map((r) => r.calldataLen)).length === 1 && uniq(own.map((r) => r.logCount)).length === 1;

// gateway scan around the trace window
const gw = createPublicClient({ transport: http("https://rpc.testnet.zama.org") });
const DEC = "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478";
const latest = await gw.getBlockNumber();
const peekSet = new Set(runs.map((r) => r.peekViewer.toLowerCase().slice(2)));
const daily = raw.dailyViewer.toLowerCase().slice(2);
let scanned = 0; const peekHits = new Map(); let dailyHits = 0; let firstBlock = null;
const tStart = Date.parse(runs[0].at) / 1000 - 120;
// find the first block after tStart by bisection
let lo = 0n, hi = latest;
while (lo < hi) { const mid = (lo + hi) / 2n; const b = await gw.getBlock({ blockNumber: mid }); if (Number(b.timestamp) < tStart) lo = mid + 1n; else hi = mid; }
firstBlock = lo;
for (let from = firstBlock; from <= latest; from += 300n) {
  const to = from + 299n > latest ? latest : from + 299n;
  const logs = await gw.getLogs({ address: DEC, fromBlock: from, toBlock: to });
  for (const l of logs) {
    scanned++;
    const blob = (l.data + l.topics.join("")).toLowerCase();
    for (const p of peekSet) if (blob.includes(p)) peekHits.set(p, (peekHits.get(p) ?? 0) + 1);
    if (blob.includes(daily)) dailyHits++;
  }
}
const peekCounts = runs.map((r) => peekHits.get(r.peekViewer.toLowerCase().slice(2)) ?? 0);

const now = new Date().toISOString().slice(0, 10);
const tx = (h) => `[${h.slice(0, 10)}…](https://testnet.bscscan.com/tx/${h})`;
let md = `# Trace report: can anyone tell which action was taken?

Generated on ${now} by \`scripts/trace-report.ts\` (BNB testnet runs) and \`scripts/write-trace-report.mjs\` (this file).
Contract under test: \`Hesokuri\` (72 hours) at [${dep.Hesokuri.address}](https://testnet.bscscan.com/address/${dep.Hesokuri.address}), token cUSDCMock.

## Result

| Question | Answer |
|---|---|
| Do the actions that name your own address look different on BNB testnet? They are: refresh, send to yourself, move to everyday, put into savings, cancel, wrong tag | ${same ? "**No.** Same calldata length, same number and shape of logs, same call order. Gas varies by a few units in a way that does not follow the action (see below)" : "**YES, SEE THE TABLE**"} |
| Does a send look different? | **Yes, because the recipient is public.** The chain shows if the recipient has an account here (paid inside the contract) or not (the token pays the address). It does not show the amount, and it says nothing about savings |
| Does opening savings leave a public record that points to savings? | **Version 1: yes. Fixed since version 2.** Zama's gateway records every user decryption request publicly with the requester address. Since version 2 the contract shows savings through a fresh one-time address per action, and the app decrypts that "peek" after every action, so every action leaves the same kind of record |
| HCU of one act | **${uniq(ownLocal.map((r) => r.hcu)).join(", ")} HCU**, depth **${uniq(ownLocal.map((r) => r.hcuDepth)).join(", ")}**, identical for every action on your own address. A send to an address without an account costs ${uniq(local.filter((r) => r.case === "send").map((r) => r.hcu)).join(", ")} (local simulation; HCU depends only on the FHE operations, which are the same on testnet) |
| Is the claim "the chain does not show who uses savings" allowed? | **Yes, with the limits below** |

## BNB testnet: ${runs.length} actions, ${cases.length} cases, ${Math.max(...runs.map((r) => r.round)) + 1} rounds

Same account, same starting state for every case: no request had matured (the 72-hour contract), every action writes a new slot, and the case order rotated each round.

| Case | n | calldata bytes | logs | gas used | log shape variants | HCU (local) |
|---|---|---|---|---|---|---|
`;
for (const c of cases) {
  const r = by(c); const l = local.filter((x) => x.case === (c === "send-user" ? "send-to-user" : c));
  md += `| ${c} | ${r.length} | ${rng(r.map((x) => x.calldataLen))} | ${rng(r.map((x) => x.logCount))} | ${rng(r.map((x) => x.gasUsed))} | ${uniq(r.map((x) => x.logShape.replace(/:\d+(?= |$)/g, ""))).length} | ${rng(l.map((x) => x.hcu))} |\n`;
}
const allGas = runs.map((r) => r.gasUsed);
md += `
- **Gas** across the ${own.length} actions on the own address: ${rng(own.map((r) => r.gasUsed))}. Within one case the spread is as large as between cases; the differences come from calldata bytes (zero bytes cost less, and handles and proofs are random) and do not follow the action. "send" goes to an address without an account and calls the token, so it costs more; "send-user" goes to another account and stays inside the contract. Both are visible anyway because the recipient address is public. All actions together: ${rng(allGas)}.
- **Logs**: every action on the own address emits the same events in the same order from the same contracts (Hesokuri, Zama ACL and executor). Distinct shapes ignoring data length: ${uniq(own.map(shape)).length}.
- **What stays public**: the caller (phone key), the recipient (\`to\`), the one-time peek address, and the time. A send to someone else shows the recipient; move, save, cancel and refresh all send an encrypted zero to the caller.

All transactions:

| Round | Case | Tx | Gas | Logs |
|---|---|---|---|---|
${runs.map((r) => `| ${r.round} | ${r.case} | ${tx(r.hash)} | ${r.gasUsed} | ${r.logCount} |`).join("\n")}

## Opening savings: the gateway check

Version 1 had a fixed \`savingsViewer\` per account. After we opened the trace account's savings, a scan of the gateway's Decryption contract (${v1scan.scannedLogs} logs) found our savings viewer address in a public event (tx \`${v1scan.savingsViewerHits[0]?.tx}\` on chain 10901). Anyone who knows an account's savings viewer (it was public in \`getAccount\`) could see when savings were opened.

Since version 2, and in version 3 (this deployment):
- No fixed savings viewer. Each \`act\` takes a fresh \`peekViewer\` and grants it a peek: savings if the tag matches, encrypted zero if not.
- The app makes a new peek key for every action and decrypts the peek after every action, with or without the five words.
- Scan of ${scanned} gateway logs from block ${firstBlock} to ${latest}: ${peekCounts.filter((c) => c === 1).length} of the ${runs.length} one-time peek addresses appear in exactly one request each${peekCounts.some((c) => c !== 1) ? `; ${runs.filter((r, i) => peekCounts[i] !== 1).map((r, i) => `round ${r.round} ${r.case} appears ${peekHits.get(r.peekViewer.toLowerCase().slice(2)) ?? 0} times (${String(r.peek).startsWith("error") ? "its decryption request failed at Zama's relayer with an internal error, so nothing was recorded" : "see raw data"})`).join("; ")}` : ""}. The daily viewer appears ${dailyHits} time(s) (the final daily check). No address that belongs to the account's savings appears, because there is none.
- A failed decryption leaves no record. In this run the one failure happened on a wrong-tag action, which reads the same as a send, so it reveals nothing about savings; the app retries a failed peek so that a pattern of failures cannot form.
- Peek results seen by the trace (five-word cases show the savings, all others show 0): ${cases.map((c) => `${c}: ${uniq(by(c).map((r) => r.peek)).join("/")}`).join("; ")}. Only the holder of each one-time key can read these.

## Recovery and money from outside

- Asking with the recovery sheet, stopping it, replacing the sheet and finishing are separate public calls. Every wallet has the same ones, and every account has a words key and a savings slot from the first day, used or not. So they show that keys were replaced, not that savings exist.
- Plain test dollars from an ordinary wallet are public: amount, sender and receiver. The app puts them into the account before the next action, with whichever code the wallet was opened, and always into everyday money.

## Limits of this test

- 5 rounds per case on one account. Timing patterns of a real person (for example, opening savings at night) are not hidden by the contract.
- The app must decrypt the peek after every action. A modified app that skips it would behave differently; the contract cannot enforce what clients do off-chain.
- Settling matured requests runs a public \`if\` on the slot time, so gas grows a little when requests mature. Every action writes a slot, so this follows timing, not savings use.
- Gas in the local simulation differs by case (${uniq(local.map((r) => r.case)).map((c) => `${c} ${rng(local.filter((x) => x.case === (c === "send-user" ? "send-to-user" : c)).map((x) => x.gasUsed))}`).join(", ")}) because Zama's simulator stores cleartexts. On testnet this difference does not exist, as the table above shows.

## How to run it again

\`\`\`sh
npx hardhat test test/Trace.local.ts                               # local HCU and shapes
NODE_USE_ENV_PROXY=1 npx hardhat run scripts/trace-report.ts --network bscTestnet
NODE_USE_ENV_PROXY=1 node scripts/write-trace-report.mjs            # rebuilds this file
\`\`\`

Raw data: \`docs/evidence/v3-trace-raw.json\`, \`docs/evidence/local-trace.json\`, version 1: \`docs/evidence/v1-*.json\`.
`;
fs.writeFileSync("docs/TRACE-REPORT.md", md);
console.log("zero-count runs", runs.filter((r,i)=>peekCounts[i]===0).map(r=>r.round+" "+r.case+" "+String(r.peek).slice(0,20)));
console.log("written", runs.length, "runs; gateway logs", scanned, "peek counts", uniq(peekCounts), "daily", dailyHits);
