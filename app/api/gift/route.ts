// Gives a new wallet its first test money (BNB testnet only, no value): test BNB when it is new, and test dollars once its account
// is open. Anyone can call this and the stock is small, so lib/gift.ts says who gets what. How much went out in the last 24 hours
// is read from the chain, from how many transactions the paying wallet had a day ago. What cannot be checked is not sent.
import { createPublicClient, createWalletClient, http, isAddress, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import sealed from "../../../deployments/gift.json";
import { FILL_GAS, GIFT, dollarKey, next } from "../../../lib/gift";
import { BSC_RPC, CUSDC, hesokuriAbi, tokenAbi } from "../../../lib/zama/chain";

export const runtime = "nodejs";
export const maxDuration = 60;

const DAY = 192_000n; // blocks of 0.45 seconds
const pc = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC), pollingInterval: 300 });
const past = createPublicClient({ chain: bscTestnet, transport: http("https://bsc-testnet-rpc.publicnode.com") }); // keeps older blocks
// shortcut: counted per server instance, so a visitor can get a few more; move to a store if PER_DAY is used up by one person
const visits = new Map<string, Map<string, number>>();
let line: Promise<unknown> = Promise.resolve(); // one at a time, so two gifts never take the same nonce

async function give(to: Hex, C: keyof typeof sealed, visitor: string): Promise<"sent" | "done" | "used" | "limit" | "empty"> {
  const read = { address: C as Hex, abi: hesokuriAbi } as const, key = process.env.GIFT_KEY as Hex;
  const id = await pc.readContract({ ...read, functionName: "accountOfPhoneKey", args: [to] });
  const account = privateKeyToAccount(id ? dollarKey(key) : key), address = account.address;
  const mine = new Map([...(visits.get(visitor) ?? [])].filter(([a, t]) => a !== to && Date.now() - t < 86_400_000)); // other wallets of this visitor
  const [balance, used, code, stock, nonce, before, gasPrice] = await Promise.all([
    pc.getBalance({ address: to }), pc.getTransactionCount({ address: to }), pc.getCode({ address: to }), pc.getBalance({ address }),
    pc.getTransactionCount({ address, blockTag: "pending" }), past.getBlockNumber().then((head) => past.getTransactionCount({ address, blockNumber: head - DAY })), pc.getGasPrice(),
  ]);
  // A new account has the same encrypted zero on both sides. After any deposit they differ.
  const [daily, savings] = id ? await Promise.all((["dailyOf", "savingsOf"] as const).map((functionName) => pc.readContract({ ...read, functionName, args: [id] }))) : [], filled = daily !== savings;
  const what = next({ balance, used, code: !!code, opened: id > 0n, filled, stock, gasPrice, today: nonce - before, visitor: mine.size });
  if (what !== "bnb" && what !== "usd") return what;
  visits.set(visitor, mine.set(to, Date.now()));
  const wc = createWalletClient({ account, chain: bscTestnet, transport: http(BSC_RPC) }), { handles: h, proof } = sealed[C] as { handles: Hex[]; proof: Hex };
  // The dollars are the same two encrypted amounts for everyone, made once by scripts/prepare-gift.ts. They are no secret.
  // A contract added to gift.json later may not take the dollars yet: allow it first, once, with the next nonce.
  const allow = what === "usd" && !(await pc.readContract({ address: CUSDC, abi: tokenAbi, functionName: "isOperator", args: [address, C as Hex] }));
  const first = allow ? [await wc.writeContract({ address: CUSDC, abi: tokenAbi, functionName: "setOperator", args: [C as Hex, 2 ** 40], gas: 100_000n, gasPrice, nonce })] : [], n = nonce + first.length;
  const put = (i: number) => wc.writeContract({ ...read, functionName: "deposit", args: [id, h[2 * i], h[2 * i + 1], proof], gas: FILL_GAS, gasPrice, nonce: n + i });
  const hashes = what === "bnb" ? [await wc.sendTransaction({ to, value: GIFT, gas: 21_000n, gasPrice, nonce })] : [...first, await put(0), await put(1)];
  for (const hash of hashes) if ((await pc.waitForTransactionReceipt({ hash, timeout: 30_000 })).status !== "success") throw new Error("reverted");
  return "sent";
}

export async function POST(req: Request) {
  const { to, contract } = ((await req.json().catch(() => null)) ?? {}) as { to?: unknown; contract?: unknown };
  if (typeof to !== "string" || !isAddress(to) || typeof contract !== "string" || !Object.hasOwn(sealed, contract)) return Response.json({ error: "bad request" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "", visitor = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip; // one IPv6 home has endless addresses
  const run = line.then(() => give(to.toLowerCase() as Hex, contract as keyof typeof sealed, visitor)); line = run.catch(() => {});
  try { const r = await run; return Response.json({ result: r }, { status: r === "sent" || r === "done" ? 200 : 429 }); }
  catch (e: any) { console.error("gift failed:", String(e?.shortMessage ?? e?.name).slice(0, 200)); return Response.json({ error: "unavailable" }, { status: 503 }); }
}
