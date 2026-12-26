// What a new wallet gets, so that nobody has to look for a faucet first. Test money only.
import { concat, keccak256, toHex, type Hex } from "viem";

export const GIFT = 6_000_000_000_000_000n; // 0.006 test BNB: opens the account and leaves room to try everything many times
export const DAILY = 300_000_000n, SAVINGS = 5_000_000_000n; // $300 and $5,000, for every wallet, also without the 5 secret words
export const PER_DAY = 15, PER_VISITOR = 3; // wallets in any 24 hours
export const FILL_GAS = 1_700_000n; // of each of the two deposits
/** The test dollars come from a wallet of their own, so that the number of its transactions, and of the other's, is a clear count. */
export const dollarKey = (key: Hex): Hex => keccak256(concat([key, toHex("dollars")]));

/** `stock` and `today` (transactions in the last 24 hours) are those of the wallet that would pay. */
type Facts = { balance: bigint; used: number; code: boolean; opened: boolean; filled: boolean; stock: bigint; gasPrice: bigint; today: number; visitor: number };
/** What an address may still get. Anyone can ask, so the stock is guarded here: first test BNB for an address that nothing ever
 *  happened to, then, once its account is open, test dollars for savings that nothing was ever put in. */
export function next(f: Facts): "bnb" | "usd" | "done" | "used" | "limit" | "empty" {
  if (f.opened ? f.filled : f.balance > 0n || f.used > 0 || f.code) return f.opened ? "done" : "used";
  if (f.visitor >= PER_VISITOR || f.today >= PER_DAY * (f.opened ? 2 : 1)) return "limit";
  if (f.stock < (f.opened ? 2n * FILL_GAS : 21_000n) * f.gasPrice + (f.opened ? 0n : GIFT)) return "empty";
  return f.opened ? "usd" : "bnb";
}
