// Recovery sheet tests (Node). Run: node --test test/recovery.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import { newRecoveryPhrase, readSheet, recoveryKeyOf } from "../lib/keys/recovery.ts";
import { newRecoveryKey } from "../lib/keys/index.ts";

const JUNK = "test test test test test test test test test test test junk";
const read = (s: string) => readSheet(s) as any;

test("known BIP-39 phrases give the known Ethereum keys", () => {
  assert.equal(read(JUNK).key, "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
  const about = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
  assert.equal(privateKeyToAccount(read(about).key).address, "0x9858EfFD232B4033E47d90003D41EC34EcaEda94");
});

test("a new phrase has 12 words and reads back to the same key, however it is typed", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const p = newRecoveryPhrase(); assert.equal(p.length, 12); seen.add(p.join(" "));
    const key = recoveryKeyOf(p); assert.match(key, /^0x[0-9a-f]{64}$/);
    for (const s of [p.join(" "), `  ${p.join("   ").toUpperCase()}\n`, p.map((w, n) => `${n + 1}. ${w}`).join("\n"), p.map((w, n) => `${n + 1}${w}`).join(", ")]) assert.equal(read(s).key, key);
  }
  assert.equal(seen.size, 40);
});

test("mistakes are told apart", () => {
  assert.deepEqual(read("one two three"), { error: { why: "count", n: 3 } });
  assert.deepEqual(read(""), { error: { why: "count", n: 0 } });
  assert.deepEqual(read(JUNK.replace("junk", "jnuk")), { error: { why: "word", at: 12, word: "jnuk" } });
  assert.deepEqual(read(JUNK.replace("junk", "test")), { error: { why: "checksum" } });
  assert.deepEqual(read("0x1234"), { error: { why: "key" } });
});

test("the 0x key of an older sheet still works", () => {
  const k = newRecoveryKey();
  assert.equal(read(` ${k.slice(0, 30)}\n${k.slice(30)} `).key, k);
  assert.equal(read(k.toUpperCase().replace("0X", "0x")).key, k);
});

test("the activity list opens only with its own key, and its size does not tell how much is in it", async () => {
  const { sealLog, openLog, EMPTY_LOG } = await import("../lib/keys/log.ts");
  const a = `0x${"11".repeat(32)}` as const, b = `0x${"22".repeat(32)}` as const;
  const one = { items: [{ k: "send" as const, v: "5000000", t: 1, to: "0xabc" }], counted: "7" };
  const sealed = sealLog(one, a);
  assert.deepEqual(openLog(sealed, a), one); assert.deepEqual(openLog(sealed, b), EMPTY_LOG); assert.deepEqual(openLog(null, a), EMPTY_LOG);
  assert.equal(sealed.length, sealLog(EMPTY_LOG, a).length); assert(!sealed.includes("abc") || !sealed.includes("send"));
});
