// The endpoint that gives new wallets their first test BNB, against a pretend chain. No network.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { parseTransaction } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { POST } from "../app/api/gift/route.js";
import { GIFT, PER_DAY, PER_VISITOR } from "../lib/gift.js";

const KEY = generatePrivateKey(), STOCK = privateKeyToAccount(KEY).address.toLowerCase();
const fresh = () => privateKeyToAccount(generatePrivateKey()).address;
let bal: Record<string, bigint>, count: Record<string, number>, code: Record<string, string>, before: number, sent: { to: string; value: bigint; chainId?: number }[], pastDown: boolean, ip = 0;
beforeEach(() => { process.env.GIFT_KEY = KEY; bal = { [STOCK]: 10n ** 17n }; count = { [STOCK]: 5 }; code = {}; before = 5; sent = []; pastDown = false; });
const hex = (v: bigint | number) => `0x${v.toString(16)}`;
globalThis.fetch = (async (url: any, init: any) => {
  const one = (q: any) => { const a = String(q.params?.[0]).toLowerCase(), old = String(url).includes("publicnode");
    if (old && pastDown) throw new Error("down");
    const f: Record<string, () => unknown> = {
      eth_blockNumber: () => hex(1_000_000), eth_chainId: () => hex(97), eth_gasPrice: () => hex(10n ** 8n), eth_getBalance: () => hex(bal[a] ?? 0n), eth_getCode: () => code[a] ?? "0x",
      eth_getTransactionCount: () => hex(old ? before : count[a] ?? 0),
      eth_sendRawTransaction: () => { const t = parseTransaction(q.params[0]); assert.equal(t.nonce, count[STOCK]); count[STOCK]++; sent.push({ to: t.to!, value: t.value!, chainId: t.chainId }); bal[t.to!.toLowerCase()] = t.value!; bal[STOCK] -= t.value!; return `0x${"ab".repeat(32)}`; },
      eth_getTransactionReceipt: () => ({ status: "0x1", transactionHash: q.params[0], blockNumber: hex(1_000_000), blockHash: q.params[0], logs: [], gasUsed: "0x5208", cumulativeGasUsed: "0x5208", effectiveGasPrice: "0x1", from: STOCK, to: STOCK, transactionIndex: "0x0", type: "0x0", contractAddress: null, logsBloom: "0x" }),
    }; return { jsonrpc: "2.0", id: q.id, result: f[q.method]() }; };
  const q = JSON.parse(init.body); return Response.json(Array.isArray(q) ? q.map(one) : one(q));
}) as typeof fetch;
const ask = (to: unknown, from = `10.0.0.${ip++}`) => POST(new Request("https://x.test/api/gift", { method: "POST", body: JSON.stringify({ to }), headers: { "x-forwarded-for": from } }));

test("a new address gets the gift once, on testnet", async () => {
  const to = fresh(), r = await ask(to); assert.equal(r.status, 200); assert.deepEqual(sent.map((x) => [x.to.toLowerCase(), x.value, x.chainId]), [[to.toLowerCase(), GIFT, 97]]);
  assert.equal((await ask(to)).status, 429); assert.equal(sent.length, 1);
});
test("an address that was used, or a contract, gets nothing", async () => {
  const a = fresh(), b = fresh(), c = fresh(); bal[a.toLowerCase()] = 1n; count[b.toLowerCase()] = 1; code[c.toLowerCase()] = "0x60";
  for (const x of [a, b, c]) assert.equal((await ask(x)).status, 429); assert.equal(sent.length, 0);
});
test("nonsense is refused", async () => {
  for (const x of [undefined, null, 5, "0x12", [fresh()], { a: 1 }, `${fresh()}00`]) assert.equal((await ask(x)).status, 400);
  assert.equal((await POST(new Request("https://x.test/api/gift", { method: "POST", body: "no json" }))).status, 400); assert.equal(sent.length, 0);
});
test("one visitor gets a few, also from many addresses of one IPv6 home", async () => {
  for (const from of [() => "10.9.9.9", () => `2001:db8:1:2:${(ip++).toString(16)}::1`]) { sent = []; for (let i = 0; i < PER_VISITOR + 2; i++) await ask(fresh(), from()); assert.equal(sent.length, PER_VISITOR); }
});
test("the whole world gets PER_DAY in 24 hours, also when all ask at once", async () => {
  await Promise.all(Array.from({ length: PER_DAY + 10 }, () => ask(fresh()))); assert.equal(sent.length, PER_DAY);
  before = count[STOCK]; assert.equal((await ask(fresh())).status, 200); // a day later
});
test("an empty stock, a missing key or a day that cannot be counted gives nothing, and the answer holds no key", async () => {
  bal[STOCK] = GIFT; assert.equal((await ask(fresh())).status, 429); bal[STOCK] = 10n ** 17n;
  const say = console.error, said: string[] = []; console.error = (...a) => said.push(a.join(" "));
  pastDown = true; const r = await ask(fresh()); assert.equal(r.status, 503); delete process.env.GIFT_KEY; pastDown = false; const m = await ask(fresh()); assert.equal(m.status, 503); console.error = say;
  assert.equal(sent.length, 0); assert(!(said.join() + await r.text() + await m.text()).includes(KEY.slice(2)));
});
