// A note for the balance behind the 5 secret words: what it was last time, and which sends from it still wait. With it that
// wallet opens as fast as the everyday one, without a transaction that only it would need.
// Every wallet has this note, used or not, always of the same size. If the 5 secret words were skipped or never typed on this
// phone, it holds random points, which look the same.
// Someone who has the PIN could copy the phone twice and compare. So the note is encrypted in a way that lets every opening
// mix it again without the 5 secret words ("universal re-encryption", ElGamal on secp256k1): all of it changes every time,
// and only the 5 secret words can tell a mixed note from a new one.
// Around it sits one more layer, sealed with the key that every code opens, so a locked phone shows nothing at all.
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { normalizeZ } from "@noble/curves/abstract/curve.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { gcm } from "@noble/ciphers/aes.js";
import { randomBytes } from "@noble/ciphers/utils.js";
import { bytesToHex, hexToBytes, type Hex } from "viem";

export type Wait = { v: string; slot: string; at: number }; // at: seconds, when the time is up
/** `old`: requests up to this number were made where this phone did not see them. */
export type Note = { bal: string; waits: Wait[]; old: string };
type P = InstanceType<typeof secp256k1.Point>;
const Point = secp256k1.Point, G = Point.BASE, N = Point.Fn.ORDER;
const DATA = 28, BLOCKS = 12, PAIRS = BLOCKS + 1, SIZE = PAIRS * 66, MAX = 19; // the first pair is the key to mix with
const keyOf = (k: Hex, name: string) => hkdf(sha256, hexToBytes(k), undefined, new TextEncoder().encode(`hesokuri/v3/${name}`), 32);
const big = (b: Uint8Array) => BigInt(bytesToHex(b));
const rnd = () => (big(randomBytes(48)) % (N - 1n)) + 1n;
const secretOf = (wordsKey: Hex) => (big(hkdf(sha256, hexToBytes(wordsKey), undefined, new TextEncoder().encode("hesokuri/v3/note-in"), 48)) % (N - 1n)) + 1n;
const put = (p: P[]) => { const out = new Uint8Array(SIZE); normalizeZ(Point, p).forEach((x, i) => out.set(x.toBytes(true), i * 33)); return out; };
const take = (b: Uint8Array) => Array.from({ length: PAIRS * 2 }, (_, i) => Point.fromBytes(b.slice(i * 33, i * 33 + 33)));

function pack(n: Note): Uint8Array {
  const b = new Uint8Array(BLOCKS * DATA), d = new DataView(b.buffer), w = n.waits.slice(-MAX);
  d.setBigUint64(8, BigInt(n.bal)); d.setUint32(16, Number(n.old)); d.setUint8(20, w.length);
  w.forEach((x, i) => { d.setBigUint64(21 + i * 16, BigInt(x.v)); d.setUint32(29 + i * 16, Number(x.slot)); d.setUint32(33 + i * 16, x.at); });
  b.set(sha256(b.slice(8)).slice(0, 8)); return b;
}
function unpack(b: Uint8Array): Note | null {
  if (bytesToHex(sha256(b.slice(8)).slice(0, 8)) !== bytesToHex(b.slice(0, 8))) return null;
  const d = new DataView(b.buffer, b.byteOffset);
  return { bal: String(d.getBigUint64(8)), old: String(d.getUint32(16)), waits: Array.from({ length: d.getUint8(20) }, (_, i) => ({ v: String(d.getBigUint64(21 + i * 16)), slot: String(d.getUint32(29 + i * 16)), at: d.getUint32(33 + i * 16) })) };
}
/** 28 bytes as a point: the first x that lies on the curve. */
function pointOf(data: Uint8Array): P {
  const c = new Uint8Array(33); c[0] = 2; c.set(data, 2);
  for (let i = 0; i < 65536; i++) { c[31] = i >> 8; c[32] = i & 255; try { return Point.fromBytes(c); } catch { /* next */ } }
  throw new Error("no point");
}

/** The inside for these words, or random points of the same size. */
export function noteInside(note: Note | null, wordsKey: Hex | null): Uint8Array {
  if (!note || !wordsKey) return put(Array.from({ length: PAIRS * 2 }, () => G.multiply(rnd())));
  const Y = G.multiply(secretOf(wordsKey)), b = pack(note), u = rnd(), out = [Y.multiply(u), G.multiply(u)];
  for (let i = 0; i < BLOCKS; i++) { const r = rnd(); out.push(pointOf(b.slice(i * DATA, (i + 1) * DATA)).add(Y.multiply(r)), G.multiply(r)); }
  return put(out);
}
/** Other content for the same words, without the words: the first pair is their key. Over random points it stays unreadable. */
export function refillNote(inside: Uint8Array, note: Note): Uint8Array {
  const [y, g] = take(inside), b = pack(note), s = rnd(), out = [y.multiply(s), g.multiply(s)];
  for (let i = 0; i < BLOCKS; i++) { const r = rnd(); out.push(pointOf(b.slice(i * DATA, (i + 1) * DATA)).add(y.multiply(r)), g.multiply(r)); }
  return put(out);
}
/** The same content in a new form. Needs no key. */
export function mixNote(inside: Uint8Array): Uint8Array {
  const p = take(inside), [y, g] = p, s = rnd(), out = [y.multiply(s), g.multiply(s)];
  for (let i = 2; i < p.length; i += 2) { const r = rnd(); out.push(p[i].add(y.multiply(r)), p[i + 1].add(g.multiply(r))); }
  return put(out);
}
export function readNote(inside: Uint8Array, wordsKey: Hex): Note | null {
  try {
    const p = take(inside), x = secretOf(wordsKey), b = new Uint8Array(BLOCKS * DATA);
    if (!p[0].equals(p[1].multiply(x))) return null; // made with other words, or random
    for (let i = 0; i < BLOCKS; i++) b.set(p[2 + i * 2].subtract(p[3 + i * 2].multiply(x)).toBytes(true).slice(2, 2 + DATA), i * DATA);
    return unpack(b);
  } catch { return null; }
}
export function sealNote(inside: Uint8Array, viewerKey: Hex): string {
  const iv = randomBytes(12);
  return JSON.stringify({ v: 1, iv: bytesToHex(iv), ct: bytesToHex(gcm(keyOf(viewerKey, "note-out"), iv).encrypt(inside)) });
}
/** What every code can get: the inside, still encrypted. Null if there is no note yet, or it belongs to another wallet. */
export function openOutside(sealed: string | null, viewerKey: Hex): Uint8Array | null {
  try { const b = JSON.parse(sealed!), x = gcm(keyOf(viewerKey, "note-out"), hexToBytes(b.iv)).decrypt(hexToBytes(b.ct)); return x.length === SIZE ? x : null; } catch { return null; }
}
/** Sends whose turn has come leave the balance in order, by the contract's own rule: one that is not covered moves nothing. */
export function settle(note: Note, head: bigint): Note {
  let bal = BigInt(note.bal); const waits: Wait[] = [];
  for (const w of note.waits) { if (BigInt(w.slot) >= head) waits.push(w); else if (BigInt(w.v) <= bal) bal -= BigInt(w.v); }
  return { bal: String(bal), waits, old: BigInt(note.old) > head ? note.old : "0" };
}
