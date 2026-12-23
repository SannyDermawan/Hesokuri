import { createPublicClient, http } from "/home/user/Hesokuri/node_modules/viem/_esm/index.js";
import { privateKeyToAccount } from "/home/user/Hesokuri/node_modules/viem/_esm/accounts/index.js";
import fs from "fs";
const env = Object.fromEntries(fs.readFileSync("/home/user/Hesokuri/.env.local","utf8").split("\n").filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>[l.slice(0,l.indexOf("=")),l.slice(l.indexOf("=")+1)]));
const sv = privateKeyToAccount(env.TRACE_SAVINGS_VIEWER_KEY).address.toLowerCase().slice(2);
const dv = privateKeyToAccount(env.TRACE_DAILY_VIEWER_KEY).address.toLowerCase().slice(2);
const gw = createPublicClient({ transport: http("https://rpc.testnet.zama.org") });
const latest = await gw.getBlockNumber();
const DEC = "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478";
let found = { sv: [], dv: [] }, n = 0, topics = {};
for (let from = latest - 6000n; from <= latest; from += 1000n) {
  const logs = await gw.getLogs({ address: DEC, fromBlock: from, toBlock: from + 999n > latest ? latest : from + 999n });
  for (const l of logs) { n++; topics[l.topics[0]] = (topics[l.topics[0]]||0)+1; const blob = (l.data + l.topics.join("")).toLowerCase();
    if (blob.includes(sv)) found.sv.push({ tx: l.transactionHash, block: Number(l.blockNumber), topic0: l.topics[0] });
    if (blob.includes(dv)) found.dv.push({ tx: l.transactionHash, block: Number(l.blockNumber), topic0: l.topics[0] }); }
}
const blk = await gw.getBlock({ blockNumber: latest });
console.log(JSON.stringify({ latest: Number(latest), latestTime: new Date(Number(blk.timestamp)*1000).toISOString(), scannedLogs: n, topics, savingsViewerHits: found.sv, dailyViewerHits: found.dv }, null, 1));
