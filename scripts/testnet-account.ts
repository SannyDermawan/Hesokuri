// Creates (or reuses) an account on a Hesokuri contract and deposits into it.
import { toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { proveRecovery } from "../lib/keys/sign.ts";
import { CUSDC, cTokenAbi, ensureKey } from "./testnet-lib.ts";

export async function ensureAccount(t: any, contractName: "Hesokuri" | "HesokuriDemo", prefix: string, phone: any, tag: bigint, salt: Hex, words: Address) {
  const { viem, fhevm, pc, d } = t;
  const address: Address = d[contractName].address;
  const c = await viem.getContractAt(contractName, address, { client: { wallet: phone } });
  const existing = await c.read.accountOfPhoneKey([phone.account.address]);
  const keys = {
    recovery: ensureKey(`${prefix}_RECOVERY_KEY`),
    dailyViewer: ensureKey(`${prefix}_DAILY_VIEWER_KEY`),
  };
  if (existing > 0n) return { id: existing, keys, c, address };
  const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
    values: [{ type: "euint128", value: tag }], contractAddress: address, userAddress: phone.account.address,
  });
  const hash = await c.write.createAccount([
    privateKeyToAccount(keys.recovery).address, words, privateKeyToAccount(keys.dailyViewer).address, salt,
    await proveRecovery(keys.recovery, address, phone.account.address), encryptedValues[0], inputProof,
  ], { gasPrice: await safeGasPrice(pc) });
  const r = await pc.waitForTransactionReceipt({ hash });
  console.log(`createAccount ${contractName}`, r.status, hash);
  return { id: await c.read.accountOfPhoneKey([phone.account.address]), keys, c, address, createTx: hash };
}

export async function deposit(t: any, contractName: "Hesokuri" | "HesokuriDemo", from: any, id: bigint, amount: bigint, toSavings: boolean) {
  const { viem, fhevm, pc, d } = t;
  const address: Address = d[contractName].address;
  const isOp = await pc.readContract({ address: CUSDC, abi: cTokenAbi, functionName: "isOperator", args: [from.account.address, address] });
  if (!isOp) {
    const h = await from.writeContract({ address: CUSDC, abi: cTokenAbi, functionName: "setOperator", args: [address, 2n ** 47n], gasPrice: await safeGasPrice(pc) });
    await pc.waitForTransactionReceipt({ hash: h });
  }
  const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
    values: [{ type: "euint64", value: amount }, { type: "ebool", value: toSavings }], contractAddress: address, userAddress: from.account.address,
  });
  const c = await viem.getContractAt(contractName, address, { client: { wallet: from } });
  const hash = await c.write.deposit([id, encryptedValues[0], encryptedValues[1], inputProof], { gas: 3_000_000n, gasPrice: await safeGasPrice(pc) });
  const r = await pc.waitForTransactionReceipt({ hash });
  console.log(`deposit ${amount} toSavings=${toSavings}`, r.status, hash);
  return hash;
}

export async function act(t: any, contractName: "Hesokuri" | "HesokuriDemo", from: any, id: bigint, o: { to: Address; amount?: bigint; move?: bigint; save?: bigint; tag: bigint; cancel?: boolean; peekKey?: Hex }) {
  const { viem, fhevm, pc, d } = t;
  const address: Address = d[contractName].address;
  const t0 = Date.now();
  const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
    values: [
      { type: "euint64", value: o.amount ?? 0n }, { type: "euint64", value: o.move ?? 0n }, { type: "euint64", value: o.save ?? 0n },
      { type: "euint128", value: o.tag }, { type: "ebool", value: o.cancel ?? false },
    ],
    contractAddress: address, userAddress: from.account.address,
  });
  const encMs = Date.now() - t0;
  const c = await viem.getContractAt(contractName, address, { client: { wallet: from } });
  const peekKey = o.peekKey ?? generatePrivateKey();
  const hash = await c.write.act([id, o.to, privateKeyToAccount(peekKey).address, encryptedValues[0], encryptedValues[1], encryptedValues[2], encryptedValues[3], encryptedValues[4], inputProof], { gas: 3_000_000n, gasPrice: await safeGasPrice(pc) });
  const r = await pc.waitForTransactionReceipt({ hash });
  return { hash, receipt: r, encMs, proofLen: (inputProof.length - 2) / 2, peekKey };
}
export async function safeGasPrice(pc: any): Promise<bigint> {
  const g: bigint = await pc.getGasPrice();
  const min = 100_000_000n; // BSC testnet minimum tip seen on 23 Dec 2026: 0.1 gwei
  return (g > min ? g : min) * 12n / 10n;
}
export { toHex };
