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
import { bytesToHex, hexToBytes, type Hex } from "viem";
import { WORDS } from "./wordlist.ts";

export const KDF = { memorySize: 65536, iterations: 3, parallelism: 1, hashLength: 32 } as const; // 64 MiB
const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const enc = new TextEncoder();

export type DailyKeys = { phoneKey: Hex; dailyViewerKey: Hex };
export type Wrap = { v: 1; iv: Hex; ct: Hex };
export type StoredWallet = {
  v: 3; // three boxes, passwords of 5 words. Versions 1 and 2 belong to earlier test contracts and are not opened any more
  chainId: number;
  contract: `0x${string}`;
  accountId: string;
  salt: Hex; // public, also on chain
  wraps: Wrap[]; // always three, in random order
  // Until the first action the wallet exists only on this device (accountId "0"). What the chain needs to open the account
  // waits here: public addresses, a proof by the recovery key, and the tag, already encrypted. It looks the same with or
  // without secret words.
  pending?: { rec: Hex; recProof: Hex; words: Hex; tag: Hex; proof: Hex };
  gift?: true; // the first test money is still to come. The same for every new wallet
  // Asked for with the 12 words alone. These codes start to count when that request is finished on the chain.
  asked?: { readyAt: number };
};
export type Opened = { keys: DailyKeys; secret: Savings | null }; // secret only when the secret words were typed
/** What the five secret words stand for: the tag that opens savings, and the key that proves who owns the wallet. */
export type Savings = { tag: bigint; wordsKey: Hex };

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
/** Added to the message when 5 words are refused. It looks only at what was typed, so it tells nothing about the wallet. */
export function misspelt(input: string): string {
  const i = normalizeWords(input).split(" ").findIndex((w) => !WORDS_SET.has(w));
  return i < 0 ? "" : ` Word ${i + 1} is not on our word list. Check its spelling.`;
}

async function argon(secret: string, salt: Hex, label: string): Promise<Uint8Array> {
  await new Promise((r) => setTimeout(r)); // a quarter of a second of pure computing follows: let the screen draw first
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

/** Five words -> the 128-bit savings tag and the words key. Savings are read through a one-time peek key per action. */
export async function deriveSavings(words: string, salt: Hex): Promise<Savings> {
  const seed = await argon(normalizeWords(words), salt, "hesokuri/v1/savings");
  const tag = BigInt(bytesToHex(hkdf(sha256, seed, undefined, enc.encode("hesokuri/v1/savings-tag"), 16)));
  const wordsKey = toPrivateKey(seed, "hesokuri/v3/words-key");
  seed.fill(0);
  return { tag, wordsKey };
}

/** For users who skip the five words: a random tag and key that are thrown away. */
export function randomSavingsSlot(): Savings {
  return { tag: randomTag(), wordsKey: toPrivateKey(randomBytes(32), "hesokuri/v3/words-key") };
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

// ---- the three sealed boxes ----
const BOX = 113; // phone key 32, daily viewer key 32, savings tag 16, words key 32, kind 1
async function seal(code: string, salt: Hex, keys: DailyKeys, x: Savings, kind: 0 | 1): Promise<Wrap> {
  const pt = new Uint8Array(BOX);
  pt.set(hexToBytes(keys.phoneKey), 0); pt.set(hexToBytes(keys.dailyViewerKey), 32);
  pt.set(hexToBytes(`0x${x.tag.toString(16).padStart(32, "0")}`), 64); pt.set(hexToBytes(x.wordsKey), 80); pt[112] = kind;
  const key = await argon(normalizeWords(code), salt, "hesokuri/v1/daily-wrap");
  const iv = randomBytes(12);
  const ct = gcm(key, iv).encrypt(pt);
  key.fill(0); pt.fill(0);
  return { v: 1, iv: bytesToHex(iv), ct: bytesToHex(ct) };
}

/** Always three boxes. `secret` is null when the secret words were skipped: that box is random bytes. */
export async function makeBoxes(o: { pin: string; everyday: string; secret: string | null; savings: Savings; salt: Hex; keys: DailyKeys }): Promise<Wrap[]> {
  const boxes = [
    await seal(o.pin, o.salt, o.keys, randomSavingsSlot(), 0),
    await seal(o.everyday, o.salt, o.keys, randomSavingsSlot(), 0),
    o.secret === null ? { v: 1 as const, iv: bytesToHex(randomBytes(12)), ct: bytesToHex(randomBytes(BOX + 16)) } : await seal(o.secret, o.salt, o.keys, o.savings, 1),
  ];
  for (let i = boxes.length - 1; i > 0; i--) { let r = 255; while (r >= 252) r = randomBytes(1)[0]; const j = r % (i + 1); [boxes[i], boxes[j]] = [boxes[j], boxes[i]]; }
  return boxes;
}

/** The lock screen. Every code takes the same path and the same work: one key stretch, then every box is tried. */
export async function openWallet(code: string, w: Pick<StoredWallet, "salt" | "wraps">): Promise<Opened | null> {
  const key = await argon(normalizeWords(code), w.salt, "hesokuri/v1/daily-wrap");
  let found: Opened | null = null;
  for (const b of w.wraps) {
    try {
      const pt = gcm(key, hexToBytes(b.iv)).decrypt(hexToBytes(b.ct));
      found = { keys: { phoneKey: bytesToHex(pt.slice(0, 32)), dailyViewerKey: bytesToHex(pt.slice(32, 64)) },
        secret: pt[112] === 1 ? { tag: BigInt(bytesToHex(pt.slice(64, 80))), wordsKey: bytesToHex(pt.slice(80, 112)) } : null };
      pt.fill(0);
    } catch { /* this code does not open this box */ }
  }
  key.fill(0);
  return found;
}

export function isValidPin(pin: string) {
  return /^\d{6}$/.test(pin);
}

export const WRONG_CODE = "Wrong code";
