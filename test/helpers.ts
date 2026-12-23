import { network } from "hardhat";
import { toHex, type Address } from "viem";

export const DAY = 24n * 3600n;
export const USD = 1_000_000n; // 6 decimals

export async function setup(contractName: "Hesokuri" | "HesokuriDemo" = "Hesokuri") {
  const connection = await network.create();
  const { fhevm, viem, networkHelpers } = connection as any;
  const wallets = await viem.getWalletClients();
  const [phone, recovery, dailyViewer, savingsViewer, stranger, recipient, phone2, newDailyViewer, newSavingsViewer] = wallets;
  const token = await viem.deployContract("ConfidentialTokenMock");
  const heso = await viem.deployContract(contractName, [token.address]);
  const publicClient = await viem.getPublicClient();

  const enc = async (user: Address, values: { type: string; value: bigint | boolean }[]) =>
    fhevm.client.encryptValues({ values, contractAddress: heso.address, userAddress: user });

  const asUser = (w: any) => viem.getContractAt(contractName, heso.address, { client: { wallet: w } });

  async function createAccount(tag: bigint, from = phone, dv = dailyViewer) {
    const { encryptedValues, inputProof } = await enc(from.account.address, [{ type: "euint128", value: tag }]);
    const c = await asUser(from);
    const hash = await c.write.createAccount([recovery.account.address, dv.account.address, toHex(1n, { size: 32 }), encryptedValues[0], inputProof]);
    await publicClient.waitForTransactionReceipt({ hash });
    return Number(await heso.read.accountCount());
  }

  async function deposit(accountId: number, amount: bigint, toSavings: boolean, from = phone) {
    await token.write.mint([from.account.address, amount], { account: from.account });
    const t = await viem.getContractAt("ConfidentialTokenMock", token.address, { client: { wallet: from } });
    await t.write.setOperator([heso.address, 2n ** 47n]);
    const { encryptedValues, inputProof } = await enc(from.account.address, [
      { type: "euint64", value: amount },
      { type: "ebool", value: toSavings },
    ]);
    const c = await asUser(from);
    const hash = await c.write.deposit([BigInt(accountId), encryptedValues[0], encryptedValues[1], inputProof]);
    return publicClient.waitForTransactionReceipt({ hash });
  }

  async function act(
    accountId: number,
    o: { to?: Address; amount?: bigint; move?: bigint; tag: bigint; cancel?: boolean; from?: any; peek?: Address },
  ) {
    const from = o.from ?? phone;
    const { encryptedValues, inputProof } = await enc(from.account.address, [
      { type: "euint64", value: o.amount ?? 0n },
      { type: "euint64", value: o.move ?? 0n },
      { type: "euint128", value: o.tag },
      { type: "ebool", value: o.cancel ?? false },
    ]);
    const c = await asUser(from);
    const hash = await c.write.act([
      BigInt(accountId),
      o.to ?? from.account.address,
      o.peek ?? stranger.account.address,
      encryptedValues[0],
      encryptedValues[1],
      encryptedValues[2],
      encryptedValues[3],
      inputProof,
    ]);
    return publicClient.waitForTransactionReceipt({ hash });
  }

  async function daily(accountId: number, viewer = dailyViewer) {
    const h = await heso.read.dailyOf([BigInt(accountId)]);
    return fhevm.helpers.decryptUint64({ euint64: h, contractAddress: heso.address, userAddress: viewer.account.address });
  }
  /** Ground truth for tests only: reads the cleartext of the savings handle, bypassing the ACL. */
  async function savings(accountId: number) {
    const h = await heso.read.savingsOf([BigInt(accountId)]);
    return fhevm.cleartextDb.readUint64({ euint64: h });
  }
  /** The app's way to read savings: an action whose peek goes to a one-time viewer. */
  async function peek(accountId: number, tag: bigint, viewer = savingsViewer, from = phone) {
    await act(accountId, { tag, from, peek: viewer.account.address });
    const h = await heso.read.lastPeekOf([BigInt(accountId)]);
    return fhevm.helpers.decryptUint64({ euint64: h, contractAddress: heso.address, userAddress: viewer.account.address });
  }
  async function decryptAs(handle: `0x${string}`, viewer: any) {
    return fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: heso.address, userAddress: viewer.account.address });
  }
  async function tokenBalance(addr: Address, as = addr) {
    const h = await token.read.confidentialBalanceOf([addr]);
    return fhevm.helpers.decryptUint64({ euint64: h, contractAddress: token.address, userAddress: as });
  }
  async function readClear(handle: `0x${string}`) {
    return fhevm.cleartextDb.readUint64({ euint64: handle });
  }

  return {
    connection, fhevm, viem, networkHelpers, publicClient, token, heso, wallets,
    phone, recovery, dailyViewer, savingsViewer, stranger, recipient, phone2, newDailyViewer, newSavingsViewer,
    enc, asUser, createAccount, deposit, act, daily, savings, peek, decryptAs, tokenBalance, readClear,
  };
}

export const TAG = 0x1234_5678_9abc_def0_1122_3344_5566_7788n;
export const randomTag = () => BigInt("0x" + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""));
