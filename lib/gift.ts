// What a new wallet gets, so that nobody has to look for a faucet first. Test money only.
export const GIFT = 6_000_000_000_000_000n; // 0.006 test BNB: opens the account, puts in the dollars and leaves room to try everything many times
export const DAILY = 300_000_000n, SAVINGS = 5_000_000_000n; // $300 and $5,000, for every wallet, also without the 5 secret words
export const PER_DAY = 15, PER_VISITOR = 3; // gifts in any 24 hours

type Facts = { balance: bigint; used: number; code: boolean; stock: bigint; today: number; visitor: number };
/** Anyone can ask, so the stock is guarded here. Null means: send it. */
export function refuse(f: Facts): "used" | "limit" | "empty" | null {
  if (f.balance > 0n || f.used > 0 || f.code) return "used"; // only an address that nothing ever happened to
  if (f.visitor >= PER_VISITOR || f.today >= PER_DAY) return "limit";
  return f.stock < GIFT * 101n / 100n ? "empty" : null; // the rest is for the fee
}
