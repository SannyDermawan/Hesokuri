// Public, non-secret chain facts shared by the site, the app and the scripts.
export const BSC_RPC = "https://bsc-testnet-dataseed.bnbchain.org";
export const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
export const EXPLORER = "https://testnet.bscscan.com";
export const CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78" as const; // Zama cUSDCMock (BNB testnet)
export const USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC" as const; // underlying USDCMock
export const txUrl = (h: string) => `${EXPLORER}/tx/${h}`;
export const addrUrl = (a: string) => `${EXPLORER}/address/${a}`;

// keccak of "dailyOf(uint256)" and "savingsOf(uint256)"; test/chain.test.ts checks them against viem
const SEL = { dailyOf: "0x36245ea2", savingsOf: "0xb8b297b3" };
/** One view call that returns a bytes32, done with fetch so that the home page loads no chain library. */
export async function readWord(contract: string, fn: keyof typeof SEL, id: bigint): Promise<string> {
  const r = await fetch(BSC_RPC, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: contract, data: SEL[fn] + id.toString(16).padStart(64, "0") }, "latest"] }) });
  const { result } = await r.json();
  if (!/^0x[0-9a-fA-F]{64}$/.test(result)) throw new Error("no answer from the chain");
  return result;
}

export const hesokuriAbi = [
  { type: "function", name: "dailyOf", stateMutability: "view", inputs: [{ name: "accountId", type: "uint256" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "savingsOf", stateMutability: "view", inputs: [{ name: "accountId", type: "uint256" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "accountOfPhoneKey", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "delay", stateMutability: "pure", inputs: [], outputs: [{ type: "uint64" }] },
  { type: "function", name: "lastPeekOf", stateMutability: "view", inputs: [{ name: "accountId", type: "uint256" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "getAccount", stateMutability: "view", inputs: [{ name: "accountId", type: "uint256" }], outputs: [
    { name: "phoneKey", type: "address" }, { name: "recoveryKey", type: "address" }, { name: "dailyViewer", type: "address" },
    { name: "salt", type: "bytes32" }, { name: "head", type: "uint64" }, { name: "tail", type: "uint64" } ] },
  { type: "function", name: "claimDelay", stateMutability: "pure", inputs: [], outputs: [{ type: "uint64" }] },
  { type: "function", name: "accountOfRecoveryKey", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "receivedOf", stateMutability: "view", inputs: [{ name: "accountId", type: "uint256" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "recoveryOf", stateMutability: "view", inputs: [{ name: "accountId", type: "uint256" }], outputs: [
    { name: "wordsKey", type: "address" }, { name: "nonce", type: "uint64" }, { name: "claimPhoneKey", type: "address" },
    { name: "claimReadyAt", type: "uint64" }, { name: "nextRecoveryKey", type: "address" }, { name: "nextRecoveryAt", type: "uint64" }, { name: "claimSalt", type: "bytes32" } ] },
  { type: "function", name: "createAccount", stateMutability: "nonpayable", inputs: [
    { name: "recoveryKey", type: "address" }, { name: "wordsKey", type: "address" }, { name: "dailyViewer", type: "address" },
    { name: "salt", type: "bytes32" }, { name: "recoveryProof", type: "bytes" }, { name: "encTag", type: "bytes32" }, { name: "inputProof", type: "bytes" } ], outputs: [{ type: "uint256" }] },
  { type: "function", name: "deposit", stateMutability: "nonpayable", inputs: [
    { name: "accountId", type: "uint256" }, { name: "encAmount", type: "bytes32" }, { name: "encToSavings", type: "bytes32" }, { name: "inputProof", type: "bytes" } ], outputs: [] },
  { type: "function", name: "act", stateMutability: "nonpayable", inputs: [
    { name: "accountId", type: "uint256" }, { name: "to", type: "address" }, { name: "peekViewer", type: "address" }, { name: "encAmount", type: "bytes32" }, { name: "encMove", type: "bytes32" }, { name: "encSave", type: "bytes32" },
    { name: "encTag", type: "bytes32" }, { name: "encCancel", type: "bytes32" }, { name: "inputProof", type: "bytes" } ], outputs: [] },
  { type: "function", name: "recover", stateMutability: "nonpayable", inputs: [
    { name: "accountId", type: "uint256" }, { name: "k", type: "tuple", components: [
      { name: "phoneKey", type: "address" }, { name: "dailyViewer", type: "address" }, { name: "salt", type: "bytes32" },
      { name: "recoveryKey", type: "address" }, { name: "wordsKey", type: "address" }, { name: "recoveryProof", type: "bytes" } ] },
    { name: "encNewTag", type: "bytes32" }, { name: "inputProof", type: "bytes" }, { name: "wordsSignature", type: "bytes" } ], outputs: [] },
  { type: "function", name: "finishRecovery", stateMutability: "nonpayable", inputs: [{ name: "accountId", type: "uint256" }], outputs: [] },
  { type: "function", name: "replacePaper", stateMutability: "nonpayable", inputs: [
    { name: "accountId", type: "uint256" }, { name: "newRecoveryKey", type: "address" }, { name: "recoveryProof", type: "bytes" }, { name: "wordsSignature", type: "bytes" } ], outputs: [] },
] as const;

export const tokenAbi = [
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "wrap", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "unwrap", stateMutability: "nonpayable", inputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "amount", type: "bytes32" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "finalizeUnwrap", stateMutability: "nonpayable", inputs: [{ name: "id", type: "bytes32" }, { name: "clear", type: "uint64" }, { name: "proof", type: "bytes" }], outputs: [] },
  { type: "function", name: "unwrapRequester", stateMutability: "view", inputs: [{ type: "bytes32" }], outputs: [{ type: "address" }] },
  { type: "event", name: "UnwrapRequested", inputs: [{ name: "receiver", type: "address", indexed: true }, { name: "unwrapRequestId", type: "bytes32", indexed: true }, { name: "amount", type: "bytes32", indexed: false }] },
  { type: "function", name: "setOperator", stateMutability: "nonpayable", inputs: [{ name: "operator", type: "address" }, { name: "until", type: "uint48" }], outputs: [] },
  { type: "function", name: "isOperator", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "confidentialBalanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "bytes32" }] },
] as const;
