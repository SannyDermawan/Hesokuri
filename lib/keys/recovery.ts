// The recovery sheet: a standard 12-word BIP-39 phrase (128 random bits plus a checksum) and the key at the usual
// Ethereum path m/44'/60'/0'/0/0. The phrase is shown once, printed or written down, and never stored.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, type Hex } from "viem";
import { english, generateMnemonic, mnemonicToAccount } from "viem/accounts";

const INDEX = new Map(english.map((w, i) => [w, i]));

export function newRecoveryPhrase(): string[] {
  return generateMnemonic(english, 128).split(" ");
}

export function recoveryKeyOf(phrase: string[]): Hex {
  return bytesToHex(mnemonicToAccount(phrase.join(" ")).getHdKey().privateKey!);
}

function checksumOk(words: string[]): boolean {
  const bits = words.map((w) => INDEX.get(w)!.toString(2).padStart(11, "0")).join("");
  const entropy = Uint8Array.from({ length: 16 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  return sha256(entropy)[0] >> 4 === parseInt(bits.slice(128), 2);
}

export type SheetError = { why: "count"; n: number } | { why: "word"; at: number; word: string } | { why: "checksum" } | { why: "key" };

/** Reads what a person typed or pasted: 12 words with any capitals, spaces, commas, line breaks or numbers in
 *  front, or the single 0x key that sheets carried before 23 Dec 2026. */
export function readSheet(input: string): { key: Hex } | { error: SheetError } {
  const flat = input.replace(/\s+/g, "");
  if (/^0x/i.test(flat)) return /^0x[0-9a-f]{64}$/i.test(flat) ? { key: flat.toLowerCase() as Hex } : { error: { why: "key" } };
  const words = input.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.length !== 12) return { error: { why: "count", n: words.length } };
  const at = words.findIndex((w) => !INDEX.has(w));
  if (at >= 0) return { error: { why: "word", at: at + 1, word: words[at] } };
  if (!checksumOk(words)) return { error: { why: "checksum" } };
  return { key: recoveryKeyOf(words) };
}
