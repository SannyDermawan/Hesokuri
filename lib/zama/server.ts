// Server-side helpers (Node): user decryption through Zama's testnet relayer.
import "server-only";
import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { localSigner } from "./localSigner";
import { bscTestnet, sepolia } from "viem/chains";
import { createFhevmClient, initFhevmRuntime, setFhevmRuntimeConfig } from "@fhevm/sdk/viem";
import { bscTestnet as fBsc, sepolia as fSep } from "@fhevm/sdk/chains";
import { BSC_RPC, SEPOLIA_RPC } from "./chain";

let clientP: Promise<any> | null = null;
export const publicClient = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC) });

export function fhevmClient() {
  if (!clientP) {
    clientP = (async () => {
      try { setFhevmRuntimeConfig({ singleThread: true, wasmAssetLoadMode: "embedded-base64" } as any); } catch { /* already set */ }
      await initFhevmRuntime();
      return createFhevmClient({
        publicClient: publicClient as any,
        chain: fBsc,
        options: { keyVerification: { chain: fSep, client: createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) } },
      } as any);
    })();
    clientP.catch(() => { clientP = null; });
  }
  return clientP;
}

export async function userDecrypt(pk: Hex, contractAddress: `0x${string}`, handles: Hex[]): Promise<bigint[]> {
  const client = await fhevmClient();
  const signer = localSigner(pk, BSC_RPC);
  const transportKeyPair = await client.generateTransportKeyPair();
  const signedPermit = await client.signLegacyDecryptionPermit({
    contractAddresses: [contractAddress],
    startTimestamp: Math.floor(Date.now() / 1000) - 60,
    durationSeconds: 86400,
    signerAddress: signer.account.address,
    signer,
    transportKeyPair,
  });
  const values = await client.decryptValues({ encryptedValues: handles, contractAddress, transportKeyPair, signedPermit });
  return values.map((v: any) => BigInt(v.value));
}
