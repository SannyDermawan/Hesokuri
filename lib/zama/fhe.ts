// Zama's library. Apart from client.ts, because the worker needs it too and must not start a worker of its own.
import { createPublicClient, http, type Hex } from "viem";
import { bscTestnet, sepolia } from "viem/chains";
import { BSC_RPC, SEPOLIA_RPC } from "./chain";

export type Sealed = { encryptedValues: Hex[]; inputProof: Hex };
export const pc = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC), pollingInterval: 1000 });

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

export async function encryptHere(contract: `0x${string}`, user: `0x${string}`, values: { type: string; value: bigint | boolean }[]) {
  const c = await fhevm();
  return c.encryptValues({ values, contractAddress: contract, userAddress: user }) as Promise<Sealed>;
}
