// Key handling tests (Node). Run: node --test --experimental-strip-types test/keys.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateSecretWords, deriveSavings, makeWraps, unwrapDaily, newDailyKeys, randomSalt, looksLikeFiveWords,
  isValidPin, isValidPassword, normalizeWords,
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
