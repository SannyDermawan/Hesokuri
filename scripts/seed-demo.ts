// Sets up the demo account "Leo" on HesokuriDemo (2-minute wait). TEST MONEY ONLY.
// Leo's demo PIN, everyday password and 5 secret words are public on purpose: they only open test money.
// Steps: keys -> account -> deposit $250,300 to savings -> ask to move $300 -> wait 2 min -> refresh.
// Result: daily $300 (PIN and everyday password), savings $250,000 (secret words), one finished move.
// The demo's five-word action leaves a "peek" of the savings for a one-time key. That key is
// public in demo.json (test money only) so the site can decrypt the peek live without a relayer.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { privateKeyToAccount } from "viem/accounts";
import { parseEther } from "viem";
import { connect, loadDeploy, ensureKey, walletFor, userDecrypt, sleep, rand128 } from "./testnet-lib.ts";
import { deposit, act, safeGasPrice } from "./testnet-account.ts";
import { proveRecovery } from "../lib/keys/sign.ts";
import { generateTwoSets, deriveSavings, makeBoxes, randomSalt, newPeekKey } from "../lib/keys/index.ts";

const FILE = "deployments/demo.json";
const base = await connect();
const d = loadDeploy();
const t = { ...base, d };
const C = d.HesokuriDemo.address;
let demo: any = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : null;
if (demo?.stub || demo?.contract !== C) demo = null; // a new contract gets a new demo account

const phoneKey = ensureKey("LEO_PHONE_KEY");
const dailyViewerKey = ensureKey("LEO_DAILY_VIEWER_KEY");
const recoveryKey = ensureKey("LEO_RECOVERY_KEY");
const phone = walletFor(phoneKey);

if (!demo) {
  const salt = randomSalt();
  const two = generateTwoSets();
  const words = two.secret.join(" "), password = two.everyday.join(" ");
  const pin = "482916";
  const savings = await deriveSavings(words, salt);
  const wraps = await makeBoxes({ pin, everyday: password, secret: words, savings, salt, keys: { phoneKey, dailyViewerKey } });
  demo = {
    v: 3,
    label: "DEMO ACCOUNT. Test money on BNB testnet only. These codes are public on purpose.",
    chainId: 97, contract: C, salt, pin, password, words, wraps,
    phoneKeyAddress: phone.account.address,
    dailyViewer: privateKeyToAccount(dailyViewerKey).address,
    recovery: privateKeyToAccount(recoveryKey).address,
    txs: {},
  };
  writeFileSync(FILE, JSON.stringify(demo, null, 2) + "\n");
}
const save = () => writeFileSync(FILE, JSON.stringify(demo, null, 2) + "\n");

// gas for Leo's phone key
const bal = await base.pc.getBalance({ address: phone.account.address });
if (bal < parseEther("0.004")) {
  const h = await base.deployer.sendTransaction({ to: phone.account.address, value: parseEther("0.006"), gasPrice: await safeGasPrice(base.pc) });
  await base.pc.waitForTransactionReceipt({ hash: h });
  demo.txs.fundPhone = h; save();
}

const c = await base.viem.getContractAt("HesokuriDemo", C, { client: { wallet: phone } });
let id = await c.read.accountOfPhoneKey([phone.account.address]);
if (id === 0n) {
  const sav = await deriveSavings(demo.words, demo.salt);
  const { encryptedValues, inputProof } = await base.fhevm.client.encryptValues({ values: [{ type: "euint128", value: sav.tag }], contractAddress: C, userAddress: phone.account.address });
  const h = await c.write.createAccount([demo.recovery, privateKeyToAccount(sav.wordsKey).address, demo.dailyViewer, demo.salt, await proveRecovery(recoveryKey, C, phone.account.address), encryptedValues[0], inputProof], { gasPrice: await safeGasPrice(base.pc) });
  await base.pc.waitForTransactionReceipt({ hash: h });
  demo.txs.createAccount = h;
  id = await c.read.accountOfPhoneKey([phone.account.address]);
}
demo.accountId = String(id); save();

if (!demo.txs.deposit) {
  demo.txs.deposit = await deposit(t, "HesokuriDemo", base.deployer, id, 250_300n * 1_000_000n, true); save();
}
const sav = await deriveSavings(demo.words, demo.salt);
if (!demo.txs.move) {
  const r = await act(t, "HesokuriDemo", phone, id, { to: phone.account.address, move: 300n * 1_000_000n, tag: sav.tag });
  demo.txs.move = r.hash; demo.moveSlot = 0; save();
  console.log("move requested", r.hash);
}
const ch = await base.viem.getContractAt("HesokuriDemo", C);
if (!demo.txs.refresh) {
  console.log("waiting 125 s for the demo wait to pass");
  await sleep(125_000);
  // The five-word holder's refresh: settles the finished move and leaves a savings peek.
  const peekKey = newPeekKey();
  const r = await act(t, "HesokuriDemo", phone, id, { to: phone.account.address, tag: sav.tag, peekKey });
  demo.txs.refresh = r.hash;
  demo.peekKey = peekKey; // DEMO ONLY: public on purpose, reads test money
  demo.peekHandle = await ch.read.lastPeekOf([id]);
  save();
}
const dailyH = await ch.read.dailyOf([id]);
const daily = (await userDecrypt(base.fhevm, dailyViewerKey, C, [dailyH]))[0];
const savings = (await userDecrypt(base.fhevm, demo.peekKey, C, [demo.peekHandle]))[0];
demo.check = { at: new Date().toISOString(), daily: String(daily), savings: String(savings), dailyHandle: dailyH, savingsPeekHandle: demo.peekHandle, savingsHandle: await ch.read.savingsOf([id]) };
save();
console.log("Leo daily", daily, "savings", savings);
