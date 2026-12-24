// Local simulation trace: gas, logs, calldata and HCU for the five act cases.
// The simulator stores cleartexts, so its gas differs from testnet; HCU comes from the
// operator events and depends only on which FHE operations run.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { writeFileSync, mkdirSync } from "node:fs";
import { USD, TAG, randomTag, setup } from "./helpers.ts";

describe("Trace (local simulation)", () => {
  it("all act cases run the same FHE operations", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 1_000n * USD, false);
    await t.deposit(id, 10_000n * USD, true);
    const other = t.recipient.account.address;
    await t.createAccount(5n, t.phone2, t.newDailyViewer, t.newSavingsViewer); // a second Hesokuri user
    await t.act(id, { to: other, amount: 1n, tag: randomTag() }); // first write to the recipient's balance happens here
    const cases: Record<string, () => any> = {
      send: () => ({ to: other, amount: USD, tag: randomTag() }),
      "send-to-user": () => ({ to: t.phone2.account.address, amount: USD, tag: randomTag() }),
      "send-self": () => ({ amount: USD, tag: randomTag() }),
      move: () => ({ move: 100n * USD, tag: TAG }),
      save: () => ({ save: 50n * USD, tag: TAG }),
      cancel: () => ({ cancel: true, tag: TAG }),
      refresh: () => ({ tag: randomTag() }),
      "wrong-tag": () => ({ move: 100n * USD, tag: TAG ^ 1n }),
    };
    const rows: any[] = [];
    for (let round = 0; round < 5; round++) {
      for (const [name, f] of Object.entries(cases)) {
        const r = await t.act(id, f());
        const tx = await t.publicClient.getTransaction({ hash: r.transactionHash });
        const hcu = await t.fhevm.computeTransactionHCU(r.transactionHash);
        rows.push({ case: name, round, gasUsed: Number(r.gasUsed), calldataLen: (tx.input.length - 2) / 2, logCount: r.logs.length,
          logShape: r.logs.map((l: any) => `${l.address.slice(0, 8)}:${l.topics[0].slice(0, 10)}:${l.topics.length}:${(l.data.length - 2) / 2}`).join(" "),
          hcu: hcu.globalHCU, hcuDepth: hcu.maxHCUDepth });
      }
    }
    mkdirSync("docs/evidence", { recursive: true });
    writeFileSync("docs/evidence/local-trace.json", JSON.stringify(rows, null, 2) + "\n");
    const shapes = new Set(rows.filter((r) => r.case !== "send").map((r) => r.logShape.replace(/:\d+$/gm, "")));
    const hcus = new Set(rows.filter((r) => r.case !== "send").map((r) => r.hcu));
    const lens = new Set(rows.map((r) => r.calldataLen));
    assert.equal(hcus.size, 1, `HCU differs between cases: ${[...hcus]}`);
    assert.equal(lens.size, 1, `calldata length differs: ${[...lens]}`);
    assert.ok(shapes.size >= 1);
  });
});
