// The list on the Activity screen. It lives only on this device, sealed with a key that the PIN and both passwords open.
// Rule: only everyday Send, Receive and Add money are ever written. Whoever forces the wallet open can read this list,
// so nothing about savings may go in, not even as a count.
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { gcm } from "@noble/ciphers/aes.js";
import { randomBytes } from "@noble/ciphers/utils.js";
import { bytesToHex, hexToBytes, type Hex } from "viem";

export type Entry = { k: "send" | "in" | "add"; v: string; t: number; to?: string }; // v: millionths of a dollar
/** `counted`: dollars from outside Hesokuri that are already in the list and still wait at the address. */
/** `total`: the running total of `receivedOf` on the chain that is already in the list. */
export type Log = { items: Entry[]; counted: string; total: string };
export const EMPTY_LOG: Log = { items: [], counted: "0", total: "0" };
const MAX = 200, BLOCK = 4096;
const keyOf = (viewerKey: Hex) => hkdf(sha256, hexToBytes(viewerKey), undefined, new TextEncoder().encode("hesokuri/v1/activity"), 32);

export function sealLog(log: Log, viewerKey: Hex): string {
  const text = new TextEncoder().encode(JSON.stringify({ ...log, items: log.items.slice(0, MAX) }));
  const pt = new Uint8Array(Math.ceil((text.length + 1) / BLOCK) * BLOCK).fill(32); pt.set(text); // padded with spaces
  const iv = randomBytes(12);
  return JSON.stringify({ v: 1, iv: bytesToHex(iv), ct: bytesToHex(gcm(keyOf(viewerKey), iv).encrypt(pt)) });
}
export function openLog(sealed: string | null, viewerKey: Hex): Log {
  try { const b = JSON.parse(sealed!); return JSON.parse(new TextDecoder().decode(gcm(keyOf(viewerKey), hexToBytes(b.iv)).decrypt(hexToBytes(b.ct)))); }
  catch { return EMPTY_LOG; } // none yet, or made by another wallet
}
