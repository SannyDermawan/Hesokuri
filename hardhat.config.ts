import { fileURLToPath } from "node:url";
import fhevmPlugin from "@fhevm/hardhat-plugin-v3";
import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";
import { readFileSync, existsSync } from "node:fs";

// Read the testnet key from .env.local without printing it. Never commit .env.local.
function envLocal(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  if (!existsSync(".env.local")) return undefined;
  const line = readFileSync(".env.local", "utf8").split("\n").find((l) => l.startsWith(name + "="));
  return line?.slice(name.length + 1).trim();
}
const pk = envLocal("DEPLOYER_PRIVATE_KEY");

export default defineConfig({
  plugins: [hardhatToolboxViem, fhevmPlugin],
  solidity: {
    version: "0.8.27",
    path: fileURLToPath(new URL("./node_modules/solc/soljson.js", import.meta.url)),
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun", viaIR: true },
  },
  networks: {
    localhost: { type: "http", url: "http://127.0.0.1:8545", chainType: "l1", chainId: 31337 },
    bscTestnet: {
      type: "http",
      chainType: "l1",
      url: envLocal("BSC_TESTNET_RPC") ?? "https://bsc-testnet-dataseed.bnbchain.org",
      chainId: 97,
      accounts: pk ? [pk] : [],
    },
  },
});
