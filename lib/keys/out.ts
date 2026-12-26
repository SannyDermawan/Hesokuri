// Sends to an ordinary wallet that are not finished yet. Such a send goes through a one-time address, and the key of that
// address is needed until the dollars have arrived. So it stays here, sealed with the key that every code opens, and the
// wallet goes on by itself if the app was closed in between. Nothing is kept once a send has finished.
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { gcm } from "@noble/ciphers/aes.js";
import { randomBytes } from "@noble/ciphers/utils.js";
import { bytesToHex, hexToBytes, type Hex } from "viem";

/** `left`: the money has left the balance. `raw`: the signed request to turn it into ordinary dollars, kept before it is sent. */
export type Out = { key: Hex; to: Hex; v: string; t: number; left?: boolean; raw?: Hex; hash?: Hex; id?: Hex };
const keyOf = (viewerKey: Hex) => hkdf(sha256, hexToBytes(viewerKey), undefined, new TextEncoder().encode("hesokuri/v3/out"), 32);

export function sealOuts(outs: Out[], viewerKey: Hex): string {
  const iv = randomBytes(12);
  return JSON.stringify({ v: 1, iv: bytesToHex(iv), ct: bytesToHex(gcm(keyOf(viewerKey), iv).encrypt(new TextEncoder().encode(JSON.stringify(outs)))) });
}
export function openOuts(sealed: string | null, viewerKey: Hex): Out[] {
  try { const b = JSON.parse(sealed!); return JSON.parse(new TextDecoder().decode(gcm(keyOf(viewerKey), hexToBytes(b.iv)).decrypt(hexToBytes(b.ct)))); } catch { return []; }
}
