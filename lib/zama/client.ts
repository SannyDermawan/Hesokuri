"use client";
// Browser side: encryption and user decryption through Zama's testnet relayer, and
// transactions signed by the phone key. Nothing here logs keys, codes or balances.
import { createWalletClient, encodeFunctionData, http, keccak256, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { localSigner } from "./localSigner";
import { bscTestnet } from "viem/chains";
import { BSC_RPC } from "./chain";
import { encryptHere, fhevm, pc, type Sealed } from "./fhe";

export { fhevm, pc };

export const walletFor = (pk: Hex) => createWalletClient({ account: privateKeyToAccount(pk), chain: bscTestnet, transport: http(BSC_RPC) });

let worker: Worker | null = null, n = 0;
const jobs = new Map<number, { args: Parameters<typeof encryptHere>; ok: (r: Sealed) => void; no: (e: unknown) => void }>();
/** The proof that goes with the encrypted values takes many seconds of pure computing. On the page's own thread the screen would
 *  stand still for that long, so a worker does it. A browser that cannot start the worker does it here. */
export function encrypt(...args: Parameters<typeof encryptHere>): Promise<Sealed> {
  if (typeof Worker === "undefined") return encryptHere(...args);
  if (!worker) {
    worker = new Worker(new URL("./encrypt.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); if (data.error) j?.no(new Error(data.error)); else j?.ok(data.ok); };
    worker.onerror = () => { worker?.terminate(); worker = null; const left = [...jobs.values()]; jobs.clear(); for (const j of left) encryptHere(...j.args).then(j.ok, j.no); };
  }
  return new Promise((ok, no) => { jobs.set(++n, { args, ok, no }); worker!.postMessage({ id: n, args }); });
}
export async function decrypt(pk: Hex, contract: `0x${string}`, handles: Hex[]): Promise<bigint[]> {
  const c = await fhevm();
  const signer = localSigner(pk, BSC_RPC);
  const transportKeyPair = await c.generateTransportKeyPair();
  const signedPermit = await c.signLegacyDecryptionPermit({
    contractAddresses: [contract], startTimestamp: Math.floor(Date.now() / 1000) - 60, durationSeconds: 86400,
    signerAddress: signer.account.address, signer, transportKeyPair,
  });
  const vals = await c.decryptValues({ encryptedValues: handles, contractAddress: contract, transportKeyPair, signedPermit });
  return vals.map((v: any) => BigInt(v.value));
}

/** Opens a number that a contract has made public, with the proof that the contract asks for. */
export async function decryptPublic(handle: Hex): Promise<{ value: bigint; proof: Hex }> {
  const c = await fhevm();
  const r = await c.decryptPublicValuesWithSignatures({ encryptedValues: [handle] });
  return { value: BigInt(r.clearValues[0].value), proof: r.checkSignaturesArgs.decryptionProof };
}

/** Signs a call without sending it, so that it can be kept first. Sending the same one twice does nothing the second time. */
export async function signCall(pk: Hex, o: { address: Hex; abi: any; functionName: string; args: any[]; gas: bigint; gasPrice: bigint }): Promise<{ raw: Hex; hash: Hex }> {
  const account = privateKeyToAccount(pk), nonce = await pc.getTransactionCount({ address: account.address });
  const raw = await account.signTransaction({ type: "legacy", chainId: bscTestnet.id, nonce, to: o.address, data: encodeFunctionData(o as any), gas: o.gas, gasPrice: o.gasPrice });
  return { raw, hash: keccak256(raw) };
}
export async function sendRaw(raw: Hex) { try { await pc.sendRawTransaction({ serializedTransaction: raw }); } catch (e: any) { if (!/known|nonce|already/i.test(String(e?.details ?? e?.message))) throw e; } }

export async function gasPrice(): Promise<bigint> {
  const g = await pc.getGasPrice();
  const min = 100_000_000n;
  return (g > min ? g : min) * 12n / 10n;
}

export const ZERO_HANDLE = "0x0000000000000000000000000000000000000000000000000000000000000000";
