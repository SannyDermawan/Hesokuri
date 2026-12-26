"use client";
// Browser side: encryption and user decryption through Zama's testnet relayer, and
// transactions signed by the phone key. Nothing here logs keys, codes or balances.
import { createPublicClient, createWalletClient, encodeFunctionData, http, keccak256, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { localSigner } from "./localSigner";
import { bscTestnet, sepolia } from "viem/chains";
import { BSC_RPC, SEPOLIA_RPC } from "./chain";

export const pc = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC), pollingInterval: 1000 });
export const walletFor = (pk: Hex) => createWalletClient({ account: privateKeyToAccount(pk), chain: bscTestnet, transport: http(BSC_RPC) });

let clientP: Promise<any> | null = null;
export function fhevm() {
  if (!clientP) {
    clientP = (async () => {
      const sdk = await import("@fhevm/sdk/viem");
      const chains = await import("@fhevm/sdk/chains");
      try { sdk.setFhevmRuntimeConfig({ singleThread: true, wasmAssetLoadMode: "embedded-base64" } as any); } catch { /* set before */ }
      await sdk.initFhevmRuntime();
      return sdk.createFhevmClient({
        publicClient: pc as any,
        chain: chains.bscTestnet,
        options: { keyVerification: { chain: chains.sepolia, client: createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) } },
      } as any);
    })();
    clientP.catch(() => { clientP = null; });
  }
  return clientP;
}

export async function encrypt(contract: `0x${string}`, user: `0x${string}`, values: { type: string; value: bigint | boolean }[]) {
  const c = await fhevm();
  return c.encryptValues({ values, contractAddress: contract, userAddress: user }) as Promise<{ encryptedValues: Hex[]; inputProof: Hex }>;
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
