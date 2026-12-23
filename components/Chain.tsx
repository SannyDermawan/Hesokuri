"use client";
import { useEffect, useState } from "react";
import { createPublicClient, http } from "viem";
import { bscTestnet } from "viem/chains";
// Only the public address and id of the demo account; the codes stay on the server.
const demo = { contract: "0x442cC1dee0453428e73A84ee794Bda3E2DEeb7b1", accountId: "1" };
import { BSC_RPC, hesokuriAbi, addrUrl } from "../lib/zama/chain";

export default function Chain() {
  const [h, setH] = useState<string>("");
  const [scramble, setScramble] = useState("8f3a91c07e");
  useEffect(() => {
    const pc = createPublicClient({ chain: bscTestnet, transport: http(BSC_RPC) });
    pc.readContract({ address: demo.contract as `0x${string}`, abi: hesokuriAbi, functionName: "savingsOf", args: [BigInt(demo.accountId)] })
      .then((x) => setH(x as string)).catch(() => {});
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setScramble(Array.from({ length: 10 }, () => "0123456789abcdef"[(Math.random() * 16) | 0]).join("")), 420);
    return () => clearInterval(t);
  }, []);
  return (
    <section id="chain" className="w">
      <h2>He checks the blockchain. Nothing.</h2>
      <div className="two">
        <div className="ch"><h3>Normal wallet</h3><strong>$250,300</strong><p>Anyone can read it.</p></div>
        <div className="ch">
          <div className="row"><h3>Hesokuri</h3></div>
          <strong className="enc">{h ? h.slice(2, 12) : scramble}</strong>
          <p>Encrypted with Zama. Only the right key can read it.</p>
          <p className="lnk">Leo&apos;s savings, stored on BNB testnet: <a className="mono" href={addrUrl(demo.contract)} target="_blank" rel="noreferrer">{h ? `${h.slice(0, 18)}…` : "loading"}</a></p>
        </div>
      </div>
    </section>
  );
}
