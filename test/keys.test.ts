// Key handling tests (Node). Run: node --test --experimental-strip-types test/keys.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateSecretWords, deriveSavings, makeWraps, unwrapDaily, newDailyKeys, randomSalt, looksLikeFiveWords,
  isValidPin, isValidPassword, normalizeWords, generateTwoSets, makeBoxes, openWallet, type StoredWallet,
} from "../lib/keys/index.ts";
import { WORDS } from "../lib/keys/wordlist.ts";

test("the word list has 7,776 unique words", () => {
  assert.equal(WORDS.length, 7776);
  assert.equal(new Set(WORDS).size, 7776);
});

test("five words are picked from the list", () => {
  const w = generateSecretWords(5);
  assert.equal(w.length, 5);
  assert.ok(looksLikeFiveWords(w.join(" ")));
});

test("PIN and password open the same daily keys; anything else opens nothing", async () => {
  const salt = randomSalt();
  const keys = newDailyKeys();
  const wraps = await makeWraps("482916", "harbor-lights-at-dusk", salt, keys);
  assert.equal(wraps.length, 2);
  assert.deepEqual(await unwrapDaily("482916", salt, wraps), keys);
  assert.deepEqual(await unwrapDaily("harbor-lights-at-dusk", salt, wraps), keys);
  assert.equal(await unwrapDaily("482917", salt, wraps), null);
  assert.equal(await unwrapDaily("", salt, wraps), null);
});

test("the five words make the same tag every time, with any spacing or case", async () => {
  const salt = randomSalt();
  const w = generateSecretWords(5).join(" ");
  const a = await deriveSavings(w, salt);
  const b = await deriveSavings("  " + w.toUpperCase().split(" ").join("   ") + " ", salt);
  assert.equal(a.tag, b.tag);
  assert.ok(a.tag > 0n && a.tag < 2n ** 128n);
  const other = await deriveSavings(generateSecretWords(5).join(" "), salt);
  assert.notEqual(a.tag, other.tag);
});

test("the stored wallet never contains the words, PIN or password", async () => {
  const salt = randomSalt();
  const words = generateSecretWords(5).join(" ");
  const wraps = await makeWraps("135790", "correct-horse-battery", salt, newDailyKeys());
  const blob = JSON.stringify({ v: 1, salt, wraps });
  for (const secret of [...words.split(" "), "135790", "correct-horse-battery"]) assert.ok(!blob.includes(secret), secret);
});

test("code rules", () => {
  assert.ok(isValidPin("123456"));
  assert.ok(!isValidPin("12345"));
  assert.ok(isValidPassword("harbor-lights"));
  assert.ok(!isValidPassword("123456"));
  assert.equal(normalizeWords(" A  b C d e "), "a b c d e");
});

const wallet = (salt: `0x${string}`, wraps: any): StoredWallet => ({ v: 2, chainId: 97, contract: "0x0000000000000000000000000000000000000001", accountId: "1", salt, wraps });

test("PIN and everyday words open the same thing; only the secret words also give the savings tag", async () => {
  const salt = randomSalt(), keys = newDailyKeys(), two = generateTwoSets();
  const everyday = two.everyday.join(" "), secret = two.secret.join(" "), { tag } = await deriveSavings(secret, salt);
  const w = wallet(salt, await makeBoxes({ pin: "135790", everyday, secret, tag, salt, keys }));
  assert.deepEqual(await openWallet("135790", w), { keys, tag: null });
  assert.deepEqual(await openWallet(`  ${everyday.toUpperCase()} `, w), { keys, tag: null });
  assert.deepEqual(await openWallet(secret, w), { keys, tag });
  for (const wrong of ["135791", generateSecretWords(5).join(" "), two.secret.slice(0, 4).join(" "), "x"]) assert.equal(await openWallet(wrong, w), null);
  for (const x of [...two.everyday, ...two.secret, "135790", tag.toString(16)]) assert.ok(!JSON.stringify(w).includes(x), x);
});

test("a wallet that skipped the secret words is stored in the same shape", async () => {
  const salt = randomSalt(), keys = newDailyKeys(), two = generateTwoSets();
  const base = { pin: "135790", everyday: two.everyday.join(" "), tag: 5n, salt, keys };
  const shape = (b: any[]) => b.map((x) => [Object.keys(x).join(), x.v, x.iv.length, x.ct.length].join("/"));
  const used = await makeBoxes({ ...base, secret: two.secret.join(" ") }), skipped = await makeBoxes({ ...base, secret: null });
  assert.equal(used.length, 3);
  assert.equal(new Set([...shape(used), ...shape(skipped)]).size, 1);
  assert.equal(await openWallet(two.secret.join(" "), wallet(salt, skipped)), null);
});

test("the two sets never share a word", () => {
  for (let i = 0; i < 2000; i++) { const t = generateTwoSets(); assert.equal(new Set([...t.everyday, ...t.secret]).size, 10); }
});

test("a wallet from before (version 1) still opens with its old codes", async () => {
  const salt = randomSalt(), keys = newDailyKeys();
  const w = { ...wallet(salt, await makeWraps("482916", "Harbor  Lights at dusk", salt, keys)), v: 1 as const };
  assert.deepEqual(await openWallet("482916", w), { keys, tag: null });
  assert.deepEqual(await openWallet("Harbor  Lights at dusk", w), { keys, tag: null });
});
