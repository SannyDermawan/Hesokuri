import { network } from "hardhat";
import { toHex, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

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

  // The words key only signs. The recovery key also sends, so it is one of the funded wallets.
  const words = privateKeyToAccount(generatePrivateKey());
  /** Signs the hash that a view function of the contract returns after its prefix, as a wallet does with raw bytes. */
  const recoveryProof = async (rec: any, phoneAddr: Address): Promise<Hex> => {
    const { keccak256, encodeAbiParameters, parseAbiParameters } = await import("viem");
    const raw = keccak256(encodeAbiParameters(parseAbiParameters("string, uint256, address, address, address"), ["Hesokuri: this is my recovery key", BigInt(await publicClient.getChainId()), heso.address, rec.address ?? rec.account.address, phoneAddr]));
    return rec.signMessage({ message: { raw } });
  };

  async function createAccount(tag: bigint, from = phone, dv = dailyViewer, rec: any = recovery, w: Address = words.address) {
    const { encryptedValues, inputProof } = await enc(from.account.address, [{ type: "euint128", value: tag }]);
    const c = await asUser(from);
    const hash = await c.write.createAccount([rec.account.address, w, dv.account.address, toHex(1n, { size: 32 }), await recoveryProof(rec, from.account.address), encryptedValues[0], inputProof]);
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
    o: { to?: Address; amount?: bigint; move?: bigint; save?: bigint; tag: bigint; cancel?: boolean; from?: any; peek?: Address },
  ) {
    const from = o.from ?? phone;
    const { encryptedValues, inputProof } = await enc(from.account.address, [
      { type: "euint64", value: o.amount ?? 0n },
      { type: "euint64", value: o.move ?? 0n },
      { type: "euint64", value: o.save ?? 0n },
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
      encryptedValues[4],
      inputProof,
    ]);
    return publicClient.waitForTransactionReceipt({ hash });
  }

  /** New keys for `recover`. `sign` signs as the words key, or is left out for a request by the paper alone. */
  async function recover(id: number, o: { from?: any; newPhone?: any; newViewer?: any; newRec?: any; newWords?: Address; tag?: bigint; sign?: any; proofBy?: any; tamper?: (k: any) => any }) {
    const from = o.from ?? recovery, np = o.newPhone ?? phone2, nr = o.newRec ?? newSavingsViewer;
    const { encryptedValues, inputProof } = await enc(from.account.address, [{ type: "euint128", value: o.tag ?? 0x9999n }]);
    let k: any = { phoneKey: np.account.address, dailyViewer: (o.newViewer ?? newDailyViewer).account.address, salt: toHex(2n, { size: 32 }), recoveryKey: nr.account.address, wordsKey: o.newWords ?? words2.address, recoveryProof: await recoveryProof(o.proofBy ?? nr, np.account.address) };
    const sig = o.sign ? await signKeys(id, k, encryptedValues[0], o.sign) : "0x";
    if (o.tamper) k = o.tamper(k);
    const hash = await (await asUser(from)).write.recover([BigInt(id), k, encryptedValues[0], inputProof, sig]);
    return publicClient.waitForTransactionReceipt({ hash });
  }
  const words2 = privateKeyToAccount(generatePrivateKey());
  async function signKeys(id: number, k: any, tagHandle: Hex, signer: any): Promise<Hex> {
    const { keccak256, encodeAbiParameters, parseAbiParameters } = await import("viem");
    const nonce = (await heso.read.recoveryOf([BigInt(id)]))[1];
    const inner = keccak256(encodeAbiParameters(parseAbiParameters("address, address, bytes32, address, address"), [k.phoneKey, k.dailyViewer, k.salt, k.recoveryKey, k.wordsKey]));
    const raw = keccak256(encodeAbiParameters(parseAbiParameters("string, uint256, address, uint256, uint64, bytes32, bytes32"), ["Hesokuri: replace every key", BigInt(await publicClient.getChainId()), heso.address, BigInt(id), nonce, inner, tagHandle]));
    return signer.signMessage({ message: { raw } });
  }
  async function signPaper(id: number, newRec: Address, signer: any): Promise<Hex> {
    const { keccak256, encodeAbiParameters, parseAbiParameters } = await import("viem");
    const nonce = (await heso.read.recoveryOf([BigInt(id)]))[1];
    return signer.signMessage({ message: { raw: keccak256(encodeAbiParameters(parseAbiParameters("string, uint256, address, uint256, uint64, address"), ["Hesokuri: replace the paper", BigInt(await publicClient.getChainId()), heso.address, BigInt(id), nonce, newRec])) } });
  }
  async function replacePaper(id: number, newRec: any, signer: any, from = phone) {
    const hash = await (await asUser(from)).write.replacePaper([BigInt(id), newRec.account.address, await recoveryProof(newRec, from.account.address), await signPaper(id, newRec.account.address, signer)]);
    return publicClient.waitForTransactionReceipt({ hash });
  }
  const finish = async (id: number, from = stranger) => publicClient.waitForTransactionReceipt({ hash: await (await asUser(from)).write.finishRecovery([BigInt(id)]) });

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
    enc, asUser, words, words2, recoveryProof, recover, replacePaper, signPaper, finish, createAccount, deposit, act, daily, savings, peek, decryptAs, tokenBalance, readClear,
  };
}

export const TAG = 0x1234_5678_9abc_def0_1122_3344_5566_7788n;
export const randomTag = () => BigInt("0x" + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""));
