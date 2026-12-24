// What the recovery key (12 words) and the words key (5 secret words) sign. Must match HesokuriCore.sol.
import { encodeAbiParameters, keccak256, parseAbiParameters, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const CHAIN = 97n;
export type NewKeys = { phoneKey: Hex; dailyViewer: Hex; salt: Hex; recoveryKey: Hex; wordsKey: Hex };
const sign = (key: Hex, raw: Hex) => privateKeyToAccount(key).signMessage({ message: { raw } });

/** Shows that a new recovery key exists and belongs with this phone key, so nobody can name somebody else's. */
export const proveRecovery = (key: Hex, contract: Hex, phone: Hex) =>
  sign(key, keccak256(encodeAbiParameters(parseAbiParameters("string, uint256, address, address, address"), ["Hesokuri: this is my recovery key", CHAIN, contract, privateKeyToAccount(key).address, phone])));

export const signKeys = (words: Hex, contract: Hex, id: bigint, nonce: bigint, k: NewKeys, encTag: Hex) =>
  sign(words, keccak256(encodeAbiParameters(parseAbiParameters("string, uint256, address, uint256, uint64, bytes32, bytes32"), ["Hesokuri: replace every key", CHAIN, contract, id, nonce,
    keccak256(encodeAbiParameters(parseAbiParameters("address, address, bytes32, address, address"), [k.phoneKey, k.dailyViewer, k.salt, k.recoveryKey, k.wordsKey])), encTag])));

export const signPaper = (words: Hex, contract: Hex, id: bigint, nonce: bigint, newRecovery: Hex) =>
  sign(words, keccak256(encodeAbiParameters(parseAbiParameters("string, uint256, address, uint256, uint64, address"), ["Hesokuri: replace the paper", CHAIN, contract, id, nonce, newRecovery])));
