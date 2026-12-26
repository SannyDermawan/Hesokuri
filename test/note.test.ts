import assert from "node:assert/strict";
import { test } from "node:test";
import { openOuts, sealOuts } from "../lib/keys/out.js";
import { mixNote, noteInside, openOutside, readNote, refillNote, sealNote, settle, type Note } from "../lib/keys/note.js";

const W = `0x${"11".repeat(32)}` as const, X = `0x${"22".repeat(32)}` as const, D = `0x${"33".repeat(32)}` as const;
const n: Note = { bal: "250000000000", old: "4", waits: Array.from({ length: 19 }, (_, i) => ({ v: String(i * 1_000_000), slot: String(i + 5), at: 1_800_000_000 + i })) };

test("the note opens only with its own words, also after others mixed it", () => {
  let a = noteInside(n, W); assert.deepEqual(readNote(a, W), n); assert.equal(readNote(a, X), null);
  for (let i = 0; i < 3; i++) a = mixNote(a);
  assert.deepEqual(readNote(a, W), n); assert.equal(readNote(a, X), null);
});
test("a note that was used, one that was not and one without words look alike", () => {
  const a = noteInside(n, W), b = mixNote(a), none = noteInside(null, null), c = mixNote(none);
  assert.equal(readNote(none, W), null);
  for (const x of [a, b, none, c]) { assert.equal(x.length, a.length); for (let i = 0; i < x.length; i += 33) assert(x[i] === 2 || x[i] === 3); }
  const parts = (x: Uint8Array) => Array.from({ length: x.length / 33 }, (_, i) => Buffer.from(x.slice(i * 33, i * 33 + 33)).toString("hex"));
  assert.equal(new Set([a, b, none, c].flatMap(parts)).size, parts(a).length * 4); // no part stays the same
  assert.equal(sealNote(a, D).length, sealNote(c, D).length); assert.deepEqual(openOutside(sealNote(a, D), D), a); assert.equal(openOutside(sealNote(a, D), X), null);
});
test("a note can be filled without the words, only its own words read it, and one without words looks the same", () => {
  const a = refillNote(mixNote(noteInside({ bal: "0", waits: [], old: "0" }, W)), n), none = refillNote(noteInside(null, null), n);
  assert.deepEqual(readNote(a, W), n); assert.deepEqual(readNote(mixNote(a), W), n); assert.equal(readNote(a, X), null); assert.equal(readNote(none, W), null); assert.equal(a.length, none.length);
});
test("sends leave the note in order, and one that is not covered moves nothing", () => {
  const w = (v: string, slot: string) => ({ v, slot, at: 0 });
  assert.deepEqual(settle({ bal: "10", old: "2", waits: [w("6", "3"), w("5", "4"), w("4", "5"), w("1", "6")] }, 6n), { bal: "0", old: "0", waits: [w("1", "6")] });
});
test("an unfinished send opens again only with its own key, and the one-time key is not readable", () => {
  const o = [{ key: X, to: W, v: "50000000", t: 1, left: true }], s = sealOuts(o, D);
  assert.deepEqual(openOuts(s, D), o); assert.deepEqual(openOuts(s, X), []); assert.deepEqual(openOuts(null, D), []); assert(!s.includes(X.slice(2)));
});
