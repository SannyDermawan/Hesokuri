// Run: node --test --experimental-strip-types test/chain.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeFunctionData } from "viem";
import { hesokuriAbi, readWord } from "../lib/zama/chain.ts";

const C = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const asked = async (fn: "dailyOf" | "savingsOf", id: bigint, answer: unknown) => {
  let sent: any; const old = globalThis.fetch;
  globalThis.fetch = (async (_u: string, o: any) => { sent = JSON.parse(o.body); return { json: async () => answer }; }) as any;
  try { return { got: await readWord(C, fn, id), sent }; } finally { globalThis.fetch = old; }
};

test("the home page asks the chain the same question that viem would", async () => {
  const word = "0x" + "ab".repeat(32);
  for (const fn of ["dailyOf", "savingsOf"] as const) for (const id of [1n, 255n, 2n ** 70n]) {
    const { got, sent } = await asked(fn, id, { result: word });
    assert.equal(sent.method, "eth_call");
    assert.deepEqual(sent.params, [{ to: C, data: encodeFunctionData({ abi: hesokuriAbi, functionName: fn, args: [id] }) }, "latest"]);
    assert.equal(got, word);
  }
});
test("an error or a strange answer is refused, so the recorded codes stay on screen", async () => {
  for (const answer of [{ error: { message: "x" } }, { result: "0x" }, { result: "0x1234" }, {}]) await assert.rejects(() => asked("dailyOf", 1n, answer));
});
