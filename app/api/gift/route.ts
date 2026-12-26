// Sends a new wallet its first test BNB (BNB testnet only, no value). Anyone can call this and the stock is small, so only an
// unused address gets it, a few per visitor, and never more than PER_DAY in any 24 hours. That number is read from the chain,
// from how many transactions the stock wallet had a day ago. When anything cannot be checked, nothing is sent.
import { createPublicClient, createWalletClient, http, isAddress, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { GIFT, refuse } from "../../../lib/gift";
import { BSC_RPC } from "../../../lib/zama/chain";

export const runtime = "nodejs";
export const maxDuration = 60;

const DAY = 192_000n; // blocks of 0.45 seconds
const pc = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC), pollingInterval: 500 });
const past = createPublicClient({ chain: bscTestnet, transport: http("https://bsc-testnet-rpc.publicnode.com") }); // keeps older blocks
// shortcut: counted per server instance, so a visitor can get a few more; move to a store if PER_DAY is used up by one person
const visits = new Map<string, number[]>();
let line: Promise<unknown> = Promise.resolve(); // one at a time, so two gifts never take the same nonce

async function give(to: Hex, visitor: string): Promise<{ hash: Hex } | { error: string }> {
  const account = privateKeyToAccount(process.env.GIFT_KEY as Hex), address = account.address;
  const mine = (visits.get(visitor) ?? []).filter((t) => Date.now() - t < 86_400_000), head = await past.getBlockNumber();
  const [balance, used, code, stock, now, before, gasPrice] = await Promise.all([
    pc.getBalance({ address: to }), pc.getTransactionCount({ address: to }), pc.getCode({ address: to }), pc.getBalance({ address }),
    pc.getTransactionCount({ address, blockTag: "pending" }), past.getTransactionCount({ address, blockNumber: head - DAY }), pc.getGasPrice(),
  ]);
  const error = refuse({ balance, used, code: !!code, stock, today: now - before, visitor: mine.length });
  if (error) return { error };
  visits.set(visitor, [...mine, Date.now()]);
  const hash = await createWalletClient({ account, chain: bscTestnet, transport: http(BSC_RPC) }).sendTransaction({ to, value: GIFT, gas: 21_000n, gasPrice, nonce: now });
  await pc.waitForTransactionReceipt({ hash, timeout: 30_000 });
  return { hash };
}

export async function POST(req: Request) {
  const { to } = ((await req.json().catch(() => null)) ?? {}) as { to?: unknown };
  if (typeof to !== "string" || !isAddress(to)) return Response.json({ error: "bad address" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "", visitor = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip; // one IPv6 home has endless addresses
  const run = line.then(() => give(to as Hex, visitor)); line = run.catch(() => {});
  try { const r = await run; return Response.json(r, { status: "hash" in r ? 200 : 429 }); }
  catch (e: any) { console.error("gift failed:", String(e?.shortMessage ?? e?.name).slice(0, 200)); return Response.json({ error: "unavailable" }, { status: 503 }); }
}
