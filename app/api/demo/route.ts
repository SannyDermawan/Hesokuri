// Demo unlock for the hero. Runs the real key path on the public demo account "Leo"
// (the same openWallet the lock screen uses, with the PIN, the everyday password or the 5 secret words) and reads the balance
// from BNB testnet through Zama's relayer. Test money only; the demo codes are public.
import { NextResponse } from "next/server";
import demo from "../../../deployments/demo.json";
import { openWallet, WRONG_CODE, type StoredWallet } from "../../../lib/keys";
import { hesokuriAbi, txUrl } from "../../../lib/zama/chain";
import { publicClient, userDecrypt } from "../../../lib/zama/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type Result = { code: string; usd: number; handle: string; contract: string; readAt: string; txUrl: string; live: true };
const cache = new Map<string, Result>();

export async function POST(req: Request) {
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };
  if (code !== "pin" && code !== "password" && code !== "words") return NextResponse.json({ error: "bad code" }, { status: 400 });
  const hit = cache.get(code);
  if (hit && Date.now() - Date.parse(hit.readAt) < 30_000) return NextResponse.json(hit);
  try {
    const C = demo.contract as `0x${string}`;
    const id = BigInt(demo.accountId);
    const open = await openWallet(code === "pin" ? demo.pin : code === "password" ? demo.password : demo.words, demo as unknown as StoredWallet);
    // Only the secret words also give the savings tag.
    if (!open || (code === "words") !== (open.secret !== null)) return NextResponse.json({ error: WRONG_CODE }, { status: 401 });
    let key = open.keys.dailyViewerKey;
    let handle: `0x${string}`;
    if (code === "words") {
      // The demo's savings action left a peek on chain for a one-time key (public for the demo). Read that peek live.
      key = (demo as any).peekKey;
      handle = (demo as any).peekHandle;
    } else {
      handle = await publicClient.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] });
    }
    const [v] = await userDecrypt(key, C, [handle]);
    const out: Result = { code, usd: Number(v) / 1e6, handle, contract: C, readAt: new Date().toISOString(), txUrl: txUrl((demo.txs as any).refresh ?? (demo.txs as any).deposit), live: true };
    cache.set(code, out);
    return NextResponse.json(out);
  } catch (e) {
    console.error("demo read failed:", (e as Error)?.message?.slice(0, 300));
    return NextResponse.json({ error: "testnet unavailable" }, { status: 503 });
  }
}
