"use client";
// Test page on a trial branch only: the real wallet screens on BNB testnet without the lock screen. Never on main.
import "../app/wallet.css";
import { useState } from "react";
import { privateKeyToAccount } from "viem/accounts";
import { HomeForTest as Home } from "../app/Wallet";
import deploy from "../../deployments/bscTestnet.json";
import { deriveSavings, newDailyKeys, randomSalt, randomSavingsSlot } from "../../lib/keys";
import { noteInside, sealNote } from "../../lib/keys/note";
import { newRecoveryPhrase, recoveryKeyOf } from "../../lib/keys/recovery";
import { proveRecovery } from "../../lib/keys/sign";
const LS = ["hesokuri.activity.v1", "hesokuri.note.v1", "hesokuri.out.v1"], C = (deploy as any).HesokuriDemo.address;
const big = (_: string, v: any) => (typeof v === "bigint" ? { $b: String(v) } : v), unbig = (_: string, v: any) => (v?.$b ? BigInt(v.$b) : v);
async function get(name: string) {
  const old = localStorage.getItem("uji." + name); if (old) return JSON.parse(old, unbig);
  const { encrypt } = await import("../../lib/zama/client"), keys = newDailyKeys(), salt = randomSalt(), skip = name === "B", slot = skip ? randomSavingsSlot() : await deriveSavings("test words of wallet a", salt), rk = recoveryKeyOf(newRecoveryPhrase()), me = privateKeyToAccount(keys.phoneKey).address;
  const { encryptedValues, inputProof } = await encrypt(C, me, [{ type: "euint128", value: slot.tag }]);
  const wallet = { v: 3, chainId: 97, contract: C, accountId: "0", salt, wraps: [], pending: { rec: privateKeyToAccount(rk).address, recProof: await proveRecovery(rk, C, me), words: privateKeyToAccount(slot.wordsKey).address, tag: encryptedValues[0], proof: inputProof } };
  const x = { wallet, keys, slot: skip ? null : slot, ls: { [LS[1]]: sealNote(noteInside({ bal: "0", waits: [], old: "0" }, skip ? null : slot.wordsKey), keys.dailyViewerKey) } };
  localStorage.setItem("uji." + name, JSON.stringify(x, big)); return x;
}
export default function Page() {
  const [on, setOn] = useState<any>(null);
  const show = async (name: string, secret: boolean) => {
    if (on) { const y = JSON.parse(localStorage.getItem("uji." + on.name)!, unbig); y.ls = Object.fromEntries(LS.flatMap((k) => (localStorage.getItem(k) ? [[k, localStorage.getItem(k)]] : []))); localStorage.setItem("uji." + on.name, JSON.stringify(y, big)); }
    setOn(null); const x = await get(name); LS.forEach((k) => (x.ls[k] ? localStorage.setItem(k, x.ls[k]) : localStorage.removeItem(k)));
    setOn({ name, s: { wallet: x.wallet, keys: x.keys, secret: secret ? x.slot : null }, id: Math.random() });
  };
  const keep = (w: any) => { const y = JSON.parse(localStorage.getItem("uji." + on.name)!, unbig); y.wallet = w; localStorage.setItem("uji." + on.name, JSON.stringify(y, big)); setOn((o: any) => ({ ...o, s: { ...o.s, wallet: w } })); };
  return <><div style={{ background: "#333", color: "#fff", fontSize: 12 }}>{[["A everyday", "A", false], ["A savings", "A", true], ["B skipped", "B", false]].map(([t, n, s]) => <button key={t as string} style={{ padding: 4, marginRight: 8 }} onClick={() => show(n as string, s as boolean)}>{t}</button>)}</div>
    <div className="wl">{on ? <Home key={on.id} s={on.s} keep={keep} lock={() => setOn(null)} sleep={() => {}} swap={() => {}} recover={() => {}} /> : null}</div></>;
}
