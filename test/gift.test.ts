// The endpoint that gives new wallets their first test BNB, against a pretend chain. No network.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { decodeFunctionData, encodeFunctionResult, parseTransaction } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { POST } from "../app/api/gift/route.js";
import { GIFT, PER_DAY, PER_VISITOR, dollarKey } from "../lib/gift.js";
import { hesokuriAbi } from "../lib/zama/chain.js";
import sealed from "../deployments/gift.json" with { type: "json" };

const C = Object.keys(sealed)[0], KEY = generatePrivateKey(), STOCK = privateKeyToAccount(KEY).address.toLowerCase(), USD = privateKeyToAccount(dollarKey(KEY)).address.toLowerCase();
const fresh = () => privateKeyToAccount(generatePrivateKey()).address;
let bal: Record<string, bigint>, count: Record<string, number>, code: Record<string, string>, before: number, sent: { to: string; value: bigint; chainId?: number; call?: any }[], accounts: Record<string, { id: bigint; filled: boolean }>, pastDown: boolean, ip = 0;
beforeEach(() => { process.env.GIFT_KEY = KEY; bal = { [STOCK]: 10n ** 18n, [USD]: 10n ** 17n }; count = { [STOCK]: 5, [USD]: 5 }; code = {}; before = 5; sent = []; accounts = {}; pastDown = false; });
const hex = (v: bigint | number) => `0x${v.toString(16)}`;
globalThis.fetch = (async (url: any, init: any) => {
  const one = (q: any) => { const a = String(q.params?.[0]).toLowerCase(), old = String(url).includes("publicnode");
    if (old && pastDown) throw new Error("down");
    const f: Record<string, () => unknown> = {
      eth_blockNumber: () => hex(1_000_000), eth_chainId: () => hex(97), eth_gasPrice: () => hex(10n ** 8n), eth_getBalance: () => hex(bal[a] ?? 0n), eth_getCode: () => code[a] ?? "0x",
      eth_getTransactionCount: () => hex(old ? before : count[a] ?? 0),
      eth_sendRawTransaction: () => { const t = parseTransaction(q.params[0]), value = t.value ?? 0n, call = t.data ? decodeFunctionData({ abi: hesokuriAbi, data: t.data }) : undefined; const from = t.data ? USD : STOCK; assert.equal(t.nonce, count[from]); count[from]++; sent.push({ to: t.to!, value, chainId: t.chainId, call });
        if (call) Object.values(accounts).find((x) => x.id === call.args![0])!.filled = true; else bal[t.to!.toLowerCase()] = value; bal[from] -= value; return `0x${"ab".repeat(32)}`; },
      eth_call: () => { const { functionName, args } = decodeFunctionData({ abi: hesokuriAbi, data: q.params[0].data }) as any, h = (n: string) => `0x${n.repeat(64)}`; const x = Object.values(accounts).find((y) => y.id === args[0]);
        return encodeFunctionResult({ abi: hesokuriAbi, functionName, result: (functionName === "accountOfPhoneKey" ? accounts[args[0].toLowerCase()]?.id ?? 0n : h(functionName === "savingsOf" && x!.filled ? "2" : "1")) as any }); },
      eth_getTransactionReceipt: () => ({ status: "0x1", transactionHash: q.params[0], blockNumber: hex(1_000_000), blockHash: q.params[0], logs: [], gasUsed: "0x5208", cumulativeGasUsed: "0x5208", effectiveGasPrice: "0x1", from: STOCK, to: STOCK, transactionIndex: "0x0", type: "0x0", contractAddress: null, logsBloom: "0x" }),
    }; return { jsonrpc: "2.0", id: q.id, result: f[q.method]() }; };
  const q = JSON.parse(init.body); return Response.json(Array.isArray(q) ? q.map(one) : one(q));
}) as typeof fetch;
const ask = (to: unknown, from = `10.0.0.${ip++}`, contract: unknown = C) => POST(new Request("https://x.test/api/gift", { method: "POST", body: JSON.stringify({ to, contract }), headers: { "x-forwarded-for": from } }));

test("a new address gets the gift once, on testnet", async () => {
  const to = fresh(), r = await ask(to); assert.equal(r.status, 200); assert.deepEqual(sent.map((x) => [x.to.toLowerCase(), x.value, x.chainId]), [[to.toLowerCase(), GIFT, 97]]);
  assert.equal((await ask(to)).status, 429); assert.equal(sent.length, 1);
});
test("test dollars come once the account is open, the same two encrypted amounts for everyone, and only once", async () => {
  const to = fresh(); await ask(to); accounts[to.toLowerCase()] = { id: 7n, filled: false }; sent = [];
  assert.equal((await ask(to)).status, 200); assert.equal(sent.length, 2); const h = (sealed as any)[C].handles;
  assert.deepEqual(sent.map((x) => [x.to.toLowerCase(), x.value, x.call.functionName, x.call.args.slice(0, 3)]), [[C.toLowerCase(), 0n, "deposit", [7n, h[0], h[1]]], [C.toLowerCase(), 0n, "deposit", [7n, h[2], h[3]]]]);
  const again = await ask(to); assert.equal(again.status, 200); assert.equal((await again.json()).result, "done"); assert.equal(sent.length, 2);
});
test("an address that was used, or a contract, gets nothing", async () => {
  const a = fresh(), b = fresh(), c = fresh(); bal[a.toLowerCase()] = 1n; count[b.toLowerCase()] = 1; code[c.toLowerCase()] = "0x60";
  for (const x of [a, b, c]) assert.equal((await ask(x)).status, 429); assert.equal(sent.length, 0);
});
test("nonsense is refused", async () => {
  for (const x of [undefined, null, 5, "0x12", [fresh()], { a: 1 }, `${fresh()}00`]) assert.equal((await ask(x)).status, 400);
  for (const c of [null, fresh(), "toString", 5]) assert.equal((await ask(fresh(), "10.1.1.1", c)).status, 400);
  assert.equal((await POST(new Request("https://x.test/api/gift", { method: "POST", body: "no json" }))).status, 400); assert.equal(sent.length, 0);
});
test("one visitor gets a few, also from many addresses of one IPv6 home", async () => {
  for (const from of [() => "10.9.9.9", () => `2001:db8:1:2:${(ip++).toString(16)}::1`]) { sent = []; for (let i = 0; i < PER_VISITOR + 2; i++) await ask(fresh(), from()); assert.equal(sent.length, PER_VISITOR); }
});
test("the whole world gets PER_DAY wallets in 24 hours, also when all ask at once", async () => {
  await Promise.all(Array.from({ length: PER_DAY + 10 }, () => ask(fresh()))); assert.equal(sent.length, PER_DAY); sent = [];
  const open = Array.from({ length: PER_DAY + 3 }, (_, i) => { const x = fresh(); accounts[x.toLowerCase()] = { id: BigInt(i + 1), filled: false }; return x; }); // accounts somebody opened with their own test BNB
  await Promise.all(open.map((x) => ask(x))); assert.equal(sent.length, PER_DAY * 2);
  before = count[STOCK]; assert.equal((await ask(fresh())).status, 200); // a day later
});
test("an empty stock, a missing key or a day that cannot be counted gives nothing, and the answer holds no key", async () => {
  bal[STOCK] = GIFT; assert.equal((await ask(fresh())).status, 429); bal[STOCK] = 10n ** 18n;
  const say = console.error, said: string[] = []; console.error = (...a) => said.push(a.join(" "));
  pastDown = true; const r = await ask(fresh()); assert.equal(r.status, 503); delete process.env.GIFT_KEY; pastDown = false; const m = await ask(fresh()); assert.equal(m.status, 503); console.error = say;
  assert.equal(sent.length, 0); assert(!(said.join() + await r.text() + await m.text()).includes(KEY.slice(2)));
});
