// Once: gives the dollar wallet of /api/gift test dollars to hand out and test BNB for its fees, and encrypts the two amounts every new wallet gets.
// usage: GIFT_KEY=0x… npx tsx scripts/prepare-gift.ts   -> writes deployments/gift.json
import { writeFileSync } from "node:fs";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";
import deploy from "../deployments/bscTestnet.json" with { type: "json" };
import { DAILY, SAVINGS, dollarKey } from "../lib/gift.js";
import { CUSDC, USDC, tokenAbi } from "../lib/zama/chain.js";
import { encrypt, gasPrice, pc, walletFor } from "../lib/zama/client.js";

const key = dollarKey(process.env.GIFT_KEY as Hex), me = privateKeyToAccount(key).address, wc = walletFor(key), AMOUNT = 1_000_000_000_000n; // $1,000,000, the most one mint gives: 188 wallets. Run it again for more
const contracts = [deploy.Hesokuri.address, deploy.HesokuriDemo.address] as Hex[], call = async (o: any) => { const r = await pc.waitForTransactionReceipt({ hash: await wc.writeContract({ abi: tokenAbi, gasPrice: await gasPrice(), ...o }) }); if (r.status !== "success") throw new Error(o.functionName); console.log(o.functionName, r.transactionHash); };
const out: Record<string, { handles: Hex[]; proof: Hex }> = {};
for (const C of contracts) { const e = await encrypt(C, me, [{ type: "euint64", value: DAILY }, { type: "ebool", value: false }, { type: "euint64", value: SAVINGS }, { type: "ebool", value: true }]); out[C] = { handles: e.encryptedValues, proof: e.inputProof }; }
writeFileSync("deployments/gift.json", JSON.stringify(out, null, 1) + "\n");
await pc.waitForTransactionReceipt({ hash: await walletFor(process.env.GIFT_KEY as Hex).sendTransaction({ to: me, value: 30_000_000_000_000_000n, gasPrice: await gasPrice() }) }); // 0.03: about 100 wallets
console.log("dollar wallet", me);
await call({ address: USDC, functionName: "mint", args: [me, AMOUNT] });
await call({ address: USDC, functionName: "approve", args: [CUSDC, AMOUNT] });
await call({ address: CUSDC, functionName: "wrap", args: [me, AMOUNT] });
for (const C of contracts) await call({ address: CUSDC, functionName: "setOperator", args: [C, 2 ** 40] });
process.exit(0);
