// Key handling tests (Node). Run: node --test --experimental-strip-types test/keys.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateSecretWords, deriveSavings, newDailyKeys, randomSalt, looksLikeFiveWords, misspelt, randomSavingsSlot,
  isValidPin, normalizeWords, generateTwoSets, makeBoxes, openWallet, type StoredWallet,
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

test("the five words make the same tag every time, with any spacing or case", async () => {
  const salt = randomSalt();
  const w = generateSecretWords(5).join(" ");
  const a = await deriveSavings(w, salt);
  const b = await deriveSavings("  " + w.toUpperCase().split(" ").join("   ") + " ", salt);
  assert.deepEqual(a, b);
  assert.ok(a.tag > 0n && a.tag < 2n ** 128n);
  const other = await deriveSavings(generateSecretWords(5).join(" "), salt);
  assert.notEqual(a.tag, other.tag); assert.notEqual(a.wordsKey, other.wordsKey);
  assert.notEqual((await deriveSavings(w, randomSalt())).wordsKey, a.wordsKey);
});

test("code rules", () => {
  assert.ok(isValidPin("123456"));
  assert.ok(!isValidPin("12345"));
  assert.equal(normalizeWords(" A  b C d e "), "a b c d e");
});

const wallet = (salt: `0x${string}`, wraps: any): StoredWallet => ({ v: 3, chainId: 97, contract: "0x0000000000000000000000000000000000000001", accountId: "1", salt, wraps });

test("PIN and everyday words open the same thing; only the secret words also give the savings tag", async () => {
  const salt = randomSalt(), keys = newDailyKeys(), two = generateTwoSets();
  const everyday = two.everyday.join(" "), secret = two.secret.join(" "), savings = await deriveSavings(secret, salt), { tag } = savings;
  const w = wallet(salt, await makeBoxes({ pin: "135790", everyday, secret, savings, salt, keys }));
  assert.deepEqual(await openWallet("135790", w), { keys, secret: null });
  assert.deepEqual(await openWallet(`  ${everyday.toUpperCase()} `, w), { keys, secret: null });
  assert.deepEqual(await openWallet(secret, w), { keys, secret: savings });
  for (const wrong of ["135791", generateSecretWords(5).join(" "), two.secret.slice(0, 4).join(" "), "x"]) assert.equal(await openWallet(wrong, w), null);
  for (const x of [...two.everyday, ...two.secret, "135790", tag.toString(16), savings.wordsKey.slice(2)]) assert.ok(!JSON.stringify(w).includes(x), x);
});

test("a wallet that skipped the secret words is stored in the same shape", async () => {
  const salt = randomSalt(), keys = newDailyKeys(), two = generateTwoSets();
  const base = { pin: "135790", everyday: two.everyday.join(" "), savings: randomSavingsSlot(), salt, keys };
  const shape = (b: any[]) => b.map((x) => [Object.keys(x).join(), x.v, x.iv.length, x.ct.length].join("/"));
  const used = await makeBoxes({ ...base, secret: two.secret.join(" ") }), skipped = await makeBoxes({ ...base, secret: null });
  assert.equal(used.length, 3);
  assert.equal(new Set([...shape(used), ...shape(skipped)]).size, 1);
  assert.equal(await openWallet(two.secret.join(" "), wallet(salt, skipped)), null);
});

test("the two sets never share a word", () => {
  for (let i = 0; i < 2000; i++) { const t = generateTwoSets(); assert.equal(new Set([...t.everyday, ...t.secret]).size, 10); }
});

test("a word that is not on the list is pointed out by its place, and never repeated", () => {
  assert.equal(misspelt("comma gravel pebble lunar azone"), " Word 5 is not on our word list. Check its spelling.");
  assert.equal(misspelt("Comma  gravel, pebble lunar stoic"), " Word 2 is not on our word list. Check its spelling."); // the comma after it
  assert.equal(misspelt("comma gravel pebble lunar stoic"), ""); // real words, so nothing is said about whose they are
});
