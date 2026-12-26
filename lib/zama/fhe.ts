// Zama's library. Apart from client.ts, because the worker needs it too and must not start a worker of its own.
import { createPublicClient, http, type Hex } from "viem";
import { bscTestnet, sepolia } from "viem/chains";
import { BSC_RPC, SEPOLIA_RPC } from "./chain";

export type Sealed = { encryptedValues: Hex[]; inputProof: Hex };
export const pc = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC), pollingInterval: 300 });

// Two clients, so that each side loads only its own WASM: the page decrypts (tkms, 0.6 MB), the worker encrypts (tfhe, 5 MB).
const made: { dec?: Promise<any>; enc?: Promise<any> } = {};
function client(kind: "dec" | "enc") {
  if (!made[kind]) {
    const p = made[kind] = (async () => {
      const sdk = await import("@fhevm/sdk/viem");
      const chains = await import("@fhevm/sdk/chains");
      try { sdk.setFhevmRuntimeConfig({ singleThread: true, wasmAssetLoadMode: "embedded-base64" } as any); } catch { /* set before */ }
      await (kind === "dec" ? sdk.initFhevmDecryptRuntime() : sdk.initFhevmEncryptRuntime());
      return (kind === "dec" ? sdk.createFhevmDecryptClient : sdk.createFhevmEncryptClient)({
        publicClient: pc as any,
        chain: chains.bscTestnet,
        options: { keyVerification: { chain: chains.sepolia, client: createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) } },
      } as any);
    })();
    p.catch(() => { delete made[kind]; });
  }
  return made[kind]!;
}
/** the page's client: reads and opens numbers */
export const fhevm = () => client("dec");

export async function encryptHere(contract: `0x${string}`, user: `0x${string}`, values: { type: string; value: bigint | boolean }[]) {
  const c = await client("enc");
  return c.encryptValues({ values, contractAddress: contract, userAddress: user }) as Promise<Sealed>;
}
