"use client";
// Reads the demo balances (PIN, everyday password, 5 secret words) from BNB testnet via /api/demo.
// If the network is slower than 6 s, the recorded result is shown with its date and label.
import { useCallback, useEffect, useRef, useState } from "react";
import recorded from "../deployments/demo-recorded.json";

export type Code = "pin" | "password" | "words";
export type Reading = { usd: number; handle?: string; contract?: string; readAt: string; txUrl?: string; live: boolean; pending?: boolean; error?: string };

export function useDemo() {
  const [r, setR] = useState<Partial<Record<Code, Reading>>>({});
  const inflight = useRef<Partial<Record<Code, Promise<void>>>>({});

  const read = useCallback((code: Code) => {
    if (inflight.current[code]) return inflight.current[code];
    setR((s) => (s[code]?.live ? s : { ...s, [code]: { ...(s[code] ?? { usd: NaN, readAt: "" }), pending: true, live: false } }));
    let settled = false;
    const fallback = setTimeout(() => {
      if (settled) return;
      const rec = (recorded as any)[code];
      if (rec) setR((s) => (s[code]?.live ? s : { ...s, [code]: { ...rec, live: false, pending: true } }));
    }, 6000);
    const p = fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) })
      .then(async (res) => {
        const j = await res.json();
        if (!res.ok) throw new Error(j.error ?? "error");
        settled = true;
        setR((s) => ({ ...s, [code]: { ...j, live: true, pending: false } }));
      })
      .catch(() => {
        settled = true;
        const rec = (recorded as any)[code];
        setR((s) => ({ ...s, [code]: rec ? { ...rec, live: false, pending: false } : { usd: NaN, readAt: "", live: false, error: "unavailable" } }));
      })
      .finally(() => { clearTimeout(fallback); delete inflight.current[code]; });
    inflight.current[code] = p;
    return p;
  }, []);

  useEffect(() => {
    // Warm all three once, one after the other, so autoplay shows read values.
    let stop = false;
    (async () => { for (const c of ["pin", "password", "words"] as Code[]) { if (stop) return; await read(c); } })();
    return () => { stop = true; };
  }, [read]);

  return { readings: r, read };
}

export const fmtUsd = (n: number) => (Number.isFinite(n) ? "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "…");
export const short = (h?: string) => (h ? `${h.slice(0, 10)}…${h.slice(-6)}` : "");
