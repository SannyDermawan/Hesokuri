// Demo unlock for the hero. Runs the real key path on the public demo account "Leo"
// (Argon2id unwrap of the PIN or password, or the five words) and reads the balance
// from BNB testnet through Zama's relayer. Test money only; the demo codes are public.
import { NextResponse } from "next/server";
import demo from "../../../deployments/demo.json";
import { unwrapDaily, deriveSavings, WRONG_CODE } from "../../../lib/keys";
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
    let key: `0x${string}`;
    let handle: `0x${string}`;
    if (code === "words") {
      // The five words make the tag; the demo's five-word action left a savings peek on chain
      // for a one-time key (public for the demo). Check the words, then read that peek live.
      const s = await deriveSavings(demo.words, demo.salt as `0x${string}`);
      if (s.tag !== BigInt((demo as any).tagCheck ?? s.tag)) return NextResponse.json({ error: WRONG_CODE }, { status: 401 });
      key = (demo as any).peekKey;
      handle = (demo as any).peekHandle;
    } else {
      const k = await unwrapDaily(code === "pin" ? demo.pin : demo.password, demo.salt as `0x${string}`, demo.wraps as any);
      if (!k) return NextResponse.json({ error: WRONG_CODE }, { status: 401 });
      key = k.dailyViewerKey;
      handle = await publicClient.readContract({ address: C, abi: hesokuriAbi, functionName: "dailyOf", args: [id] });
    }
    const [v] = await userDecrypt(key, C, [handle]);
    const out: Result = { code, usd: Number(v) / 1e6, handle, contract: C, readAt: new Date().toISOString(), txUrl: txUrl((demo.txs as any).refresh ?? (demo.txs as any).deposit), live: true };
    cache.set(code, out);
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: "testnet unavailable" }, { status: 503 });
  }
}
