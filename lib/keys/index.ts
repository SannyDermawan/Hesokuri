// Hesokuri key handling. Runs in the browser and in Node (tests).
// Rules (PRD 6.3, 8.4):
// - The phone keeps exactly two wrapped copies of the same daily keys: one under the PIN, one under the password.
// - The savings viewer key and the savings tag come from the five words with Argon2id. They only live in memory.
// - The five words are never stored, logged or sent anywhere.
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
  v: 1;
  chainId: number;
  contract: `0x${string}`;
  accountId: string;
  salt: Hex; // public, also on chain
  wraps: [Wrap, Wrap]; // always two; order is shuffled at creation
};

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

/** Five words -> savings viewer key and the 128-bit savings tag. */
export async function deriveSavings(words: string, salt: Hex): Promise<{ savingsViewerKey: Hex; savingsViewer: `0x${string}`; tag: bigint }> {
  const seed = await argon(normalizeWords(words), salt, "hesokuri/v1/savings");
  const savingsViewerKey = toPrivateKey(seed, "hesokuri/v1/savings-viewer");
  const tag = BigInt(bytesToHex(hkdf(sha256, seed, undefined, enc.encode("hesokuri/v1/savings-tag"), 16)));
  seed.fill(0);
  return { savingsViewerKey, savingsViewer: privateKeyToAccount(savingsViewerKey).address, tag };
}

/** For users who skip the five words: a random viewer and tag whose keys are thrown away. */
export function randomSavingsSlot(): { savingsViewer: `0x${string}`; tag: bigint } {
  const k = toPrivateKey(randomBytes(32), "hesokuri/v1/discarded");
  return { savingsViewer: privateKeyToAccount(k).address, tag: BigInt(bytesToHex(randomBytes(16))) };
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

export function isValidPin(pin: string) {
  return /^\d{6}$/.test(pin);
}
export function isValidPassword(pw: string) {
  return pw.length >= 8 && !/^\d{6}$/.test(pw) && !looksLikeFiveWords(pw);
}

export const WRONG_CODE = "Wrong code";
