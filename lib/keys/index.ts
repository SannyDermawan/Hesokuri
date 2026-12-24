// Hesokuri key handling. Runs in the browser and in Node (tests).
// Rules (PRD 6.3, 8.4):
// - The phone always keeps three sealed boxes of the same size, in random order. The PIN opens one, the everyday
//   password (5 words) opens one. The third opens with the 5 secret words, or with nothing at all when they were
//   skipped. From the outside nobody can tell a skipped box from a used one.
// - The savings tag comes from the five secret words with Argon2id. On the phone it is only inside a sealed box.
// - No code and no word is ever stored, logged or sent anywhere.
import { argon2id } from "hash-wasm";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { gcm } from "@noble/ciphers/aes.js";
import { randomBytes } from "@noble/ciphers/utils.js";
import { privateKeyToAccount } from "viem/accounts";
import { bytesToHex, hexToBytes, type Hex } from "viem";
import { WORDS } from "./wordlist.ts";

export const KDF = { memorySize: 65536, iterations: 3, parallelism: 1, hashLength: 32 } as const; // 64 MiB
const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const enc = new TextEncoder();

export type DailyKeys = { phoneKey: Hex; dailyViewerKey: Hex };
export type Wrap = { v: 1; iv: Hex; ct: Hex };
export type StoredWallet = {
  v: 1 | 2; // 1: two boxes, a free-form password (before 23 Dec 2026). 2: three boxes, passwords of 5 words.
  chainId: number;
  contract: `0x${string}`;
  accountId: string;
  salt: Hex; // public, also on chain
  wraps: Wrap[]; // v1: always two. v2: always three. The order is shuffled at creation
  // Until the first action the wallet exists only on this device (accountId "0"). What the chain needs to open the
  // account waits here: a public address and the tag, already encrypted. It looks the same with or without secret words.
  pending?: { rec: `0x${string}`; tag: Hex; proof: Hex };
};
export type Opened = { keys: DailyKeys; tag: bigint | null }; // tag only when the secret words were typed

export function randomSalt(): Hex {
  return bytesToHex(randomBytes(32));
}

/** Picks n words uniformly from the 7,776-word list (rejection sampling, no modulo bias). */
export function generateSecretWords(n = 5): string[] {
  const out: string[] = [];
  const limit = Math.floor(65536 / WORDS.length) * WORDS.length;
  while (out.length < n) {
    const buf = new Uint16Array(8);
    crypto.getRandomValues(buf);
    for (const x of buf) if (x < limit && out.length < n) out.push(WORDS[x % WORDS.length]);
  }
  return out;
}

/** Two sets for one wallet. They share no word. There is no other rule about them, on purpose: any pattern
 *  (first letters, lengths, themes) would let a robber who read this file tell which set was typed. */
export function generateTwoSets(): { everyday: string[]; secret: string[] } {
  for (;;) {
    const w = generateSecretWords(10);
    if (new Set(w).size === 10) return { everyday: w.slice(0, 5), secret: w.slice(5) };
  }
}

export function normalizeWords(input: string): string {
  return input.trim().toLowerCase().split(/\s+/).join(" ");
}

export function looksLikeFiveWords(input: string): boolean {
  const parts = normalizeWords(input).split(" ");
  return parts.length === 5 && parts.every((w) => WORDS_SET.has(w));
}
const WORDS_SET = new Set(WORDS);

async function argon(secret: string, salt: Hex, label: string): Promise<Uint8Array> {
  const hex = await argon2id({
    password: secret,
    salt: concat(hexToBytes(salt), enc.encode(label)),
    ...KDF,
    outputType: "hex",
  });
  return hexToBytes(("0x" + hex) as Hex);
}

function concat(a: Uint8Array, b: Uint8Array) {
  const o = new Uint8Array(a.length + b.length);
  o.set(a);
  o.set(b, a.length);
  return o;
}

/** A valid secp256k1 private key from key material (re-hash in the negligible case of an invalid scalar). */
function toPrivateKey(material: Uint8Array, info: string): Hex {
  for (let i = 0; i < 16; i++) {
    const k = hkdf(sha256, material, undefined, enc.encode(`${info}/${i}`), 32);
    const n = BigInt(bytesToHex(k));
    if (n > 0n && n < SECP256K1_N) return bytesToHex(k);
  }
  throw new Error("key derivation failed");
}

/** Five words -> the 128-bit savings tag. Savings are read through a one-time peek key per action. */
export async function deriveSavings(words: string, salt: Hex): Promise<{ tag: bigint }> {
  const seed = await argon(normalizeWords(words), salt, "hesokuri/v1/savings");
  const tag = BigInt(bytesToHex(hkdf(sha256, seed, undefined, enc.encode("hesokuri/v1/savings-tag"), 16)));
  seed.fill(0);
  return { tag };
}

/** For users who skip the five words: a random tag that is thrown away. */
export function randomSavingsSlot(): { tag: bigint } {
  return { tag: BigInt(bytesToHex(randomBytes(16))) };
}

/** A fresh one-time key that may read the peek of a single action. */
export function newPeekKey(): Hex {
  return toPrivateKey(randomBytes(32), "hesokuri/v1/peek");
}

export function randomTag(): bigint {
  return BigInt(bytesToHex(randomBytes(16)));
}

export function newDailyKeys(): DailyKeys {
  return { phoneKey: toPrivateKey(randomBytes(32), "hesokuri/v1/phone"), dailyViewerKey: toPrivateKey(randomBytes(32), "hesokuri/v1/daily-viewer") };
}

export function newRecoveryKey(): Hex {
  return toPrivateKey(randomBytes(32), "hesokuri/v1/recovery");
}

/** Wraps the daily keys under one secret (PIN or password). */
export async function wrapDaily(secret: string, salt: Hex, keys: DailyKeys): Promise<Wrap> {
  const key = await argon(secret, salt, "hesokuri/v1/daily-wrap");
  const iv = randomBytes(12);
  const pt = enc.encode(JSON.stringify(keys));
  const ct = gcm(key, iv).encrypt(pt);
  key.fill(0);
  return { v: 1, iv: bytesToHex(iv), ct: bytesToHex(ct) };
}

/** Tries a secret against both wraps. Returns the daily keys or null. Same work either way. */
export async function unwrapDaily(secret: string, salt: Hex, wraps: Wrap[]): Promise<DailyKeys | null> {
  if (!secret) return null;
  const key = await argon(secret, salt, "hesokuri/v1/daily-wrap");
  let found: DailyKeys | null = null;
  for (const w of wraps) {
    try {
      const pt = gcm(key, hexToBytes(w.iv)).decrypt(hexToBytes(w.ct));
      if (!found) found = JSON.parse(new TextDecoder().decode(pt));
    } catch {
      /* wrong secret for this wrap */
    }
  }
  key.fill(0);
  return found;
}

export async function makeWraps(pin: string, password: string, salt: Hex, keys: DailyKeys): Promise<[Wrap, Wrap]> {
  const a = await wrapDaily(pin, salt, keys);
  const b = await wrapDaily(password, salt, keys);
  return randomBytes(1)[0] & 1 ? [a, b] : [b, a];
}

// ---- version 2: three sealed boxes ----
const BOX = 81; // phone key 32, daily viewer key 32, savings tag 16, kind 1
async function seal(code: string, salt: Hex, keys: DailyKeys, tag: bigint, kind: 0 | 1): Promise<Wrap> {
  const pt = new Uint8Array(BOX);
  pt.set(hexToBytes(keys.phoneKey), 0); pt.set(hexToBytes(keys.dailyViewerKey), 32);
  pt.set(hexToBytes(`0x${tag.toString(16).padStart(32, "0")}`), 64); pt[80] = kind;
  const key = await argon(normalizeWords(code), salt, "hesokuri/v1/daily-wrap");
  const iv = randomBytes(12);
  const ct = gcm(key, iv).encrypt(pt);
  key.fill(0); pt.fill(0);
  return { v: 1, iv: bytesToHex(iv), ct: bytesToHex(ct) };
}

/** Always three boxes. `secret` is null when the secret words were skipped: that box is random bytes. */
export async function makeBoxes(o: { pin: string; everyday: string; secret: string | null; tag: bigint; salt: Hex; keys: DailyKeys }): Promise<Wrap[]> {
  const boxes = [
    await seal(o.pin, o.salt, o.keys, randomTag(), 0),
    await seal(o.everyday, o.salt, o.keys, randomTag(), 0),
    o.secret === null ? { v: 1 as const, iv: bytesToHex(randomBytes(12)), ct: bytesToHex(randomBytes(BOX + 16)) } : await seal(o.secret, o.salt, o.keys, o.tag, 1),
  ];
  for (let i = boxes.length - 1; i > 0; i--) { let r = 255; while (r >= 252) r = randomBytes(1)[0]; const j = r % (i + 1); [boxes[i], boxes[j]] = [boxes[j], boxes[i]]; }
  return boxes;
}

/** The lock screen. Every code takes the same path and the same work: one key stretch, then every box is tried. */
export async function openWallet(code: string, w: StoredWallet): Promise<Opened | null> {
  if (w.v !== 2) { const keys = await unwrapDaily(code, w.salt, w.wraps); return keys && { keys, tag: null }; }
  const key = await argon(normalizeWords(code), w.salt, "hesokuri/v1/daily-wrap");
  let found: Opened | null = null;
  for (const b of w.wraps) {
    try {
      const pt = gcm(key, hexToBytes(b.iv)).decrypt(hexToBytes(b.ct));
      found = { keys: { phoneKey: bytesToHex(pt.slice(0, 32)), dailyViewerKey: bytesToHex(pt.slice(32, 64)) }, tag: pt[80] === 1 ? BigInt(bytesToHex(pt.slice(64, 80))) : null };
      pt.fill(0);
    } catch { /* this code does not open this box */ }
  }
  key.fill(0);
  return found;
}

export function isValidPin(pin: string) {
  return /^\d{6}$/.test(pin);
}
export function isValidPassword(pw: string) {
  return pw.length >= 8 && !/^\d{6}$/.test(pw) && !looksLikeFiveWords(pw);
}

export const WRONG_CODE = "Wrong code";
