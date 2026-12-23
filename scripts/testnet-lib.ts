// Shared helpers for BNB testnet scripts. Never prints private keys.
import { network } from "hardhat";
import { createFhevmClient, initFhevmRuntime, setFhevmRuntimeConfig } from "@fhevm/sdk/viem";
import { bscTestnet as fhevmBscTestnet, sepolia as fhevmSepolia } from "@fhevm/sdk/chains";
import { createPublicClient } from "viem";
import { createWalletClient, http, parseAbi, type Address, type Hex } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { localSigner } from "../lib/zama/localSigner.ts";
import { bscTestnet, sepolia } from "viem/chains";
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";

export const CUSDC: Address = "0xbD875FBC6048461f703691793049Da082CeF9e78";
export const USDC: Address = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
export const RPC = "https://bsc-testnet-dataseed.bnbchain.org";
// Zama keeps the KMS key registry on Ethereum Sepolia; the SDK verifies the FHE public key against it.
export const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
export const DEPLOY_FILE = "deployments/bscTestnet.json";

export const erc20Abi = parseAbi([
  "function mint(address,uint256)",
  "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
]);
export const cTokenAbi = parseAbi([
  "function wrap(address to, uint256 amount)",
  "function setOperator(address operator, uint48 until)",
  "function isOperator(address holder, address spender) view returns (bool)",
  "function confidentialBalanceOf(address) view returns (bytes32)",
]);

export function readEnvLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  if (!existsSync(".env.local")) return out;
  for (const l of readFileSync(".env.local", "utf8").split("\n")) {
    const i = l.indexOf("=");
    if (i > 0 && !l.startsWith("#")) out[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  return out;
}

/** Returns a key from .env.local, creating and saving it there if missing. Never prints it. */
export function ensureKey(name: string): Hex {
  const env = readEnvLocal();
  if (env[name]) return env[name] as Hex;
  const k = generatePrivateKey();
  appendFileSync(".env.local", `${name}=${k}\n`, { mode: 0o600 });
  return k;
}

export function loadDeploy(): any {
  return existsSync(DEPLOY_FILE) ? JSON.parse(readFileSync(DEPLOY_FILE, "utf8")) : {};
}
export function saveDeploy(d: any) {
  mkdirSync("deployments", { recursive: true });
  writeFileSync(DEPLOY_FILE, JSON.stringify(d, null, 2) + "\n");
}

export function walletFor(pk: Hex) {
  return createWalletClient({ account: privateKeyToAccount(pk), chain: bscTestnet, transport: http(RPC) });
}

export async function connect() {
  const conn = await network.create({ network: "bscTestnet" });
  const { viem, fhevm } = conn as any;
  const pc = await viem.getPublicClient();
  const [deployer] = await viem.getWalletClients();
  // The Hardhat plugin only serves development networks, so talk to Zama's testnet relayer directly.
  setFhevmRuntimeConfig({ singleThread: true });
  await initFhevmRuntime();
  const client = createFhevmClient({ publicClient: createPublicClient({ chain: bscTestnet, transport: http(RPC) }) as any, chain: fhevmBscTestnet,
    options: { keyVerification: { chain: fhevmSepolia, client: createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) } } } as any);
  return { conn, viem, fhevm: { client, raw: fhevm }, pc, deployer };
}

/** User-decrypts handles as the holder of `pk`. */
export async function userDecrypt(fhevm: any, pk: Hex, contractAddress: Address, handles: Hex[]) {
  const client = fhevm.client;
  const signer = localSigner(pk, RPC);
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

export function rand128(): bigint {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return BigInt("0x" + [...b].map((x) => x.toString(16).padStart(2, "0")).join(""));
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
