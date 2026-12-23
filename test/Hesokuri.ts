import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DAY, USD, TAG, randomTag, setup } from "./helpers.ts";

const H = 3600n;

describe("Hesokuri: money rules", () => {
  it("dailyViewer reads daily; savings land only in savings", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 300n * USD, false);
    await t.deposit(id, 250_000n * USD, true);
    assert.equal(await t.daily(id), 300n * USD);
    assert.equal(await t.savings(id), 250_000n * USD);
  });

  it("nobody can decrypt the savings handle directly: not dailyViewer, phoneKey or a stranger", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 1_000n * USD, true);
    const h = await t.heso.read.savingsOf([BigInt(id)]);
    for (const w of [t.dailyViewer, t.phone, t.stranger, t.savingsViewer, t.recovery]) {
      await assert.rejects(() => t.decryptAs(h, w), `viewer ${w.account.address} must be rejected`);
    }
    await assert.rejects(() => t.daily(id, t.savingsViewer), "a peek viewer cannot read daily");
  });

  it("a peek shows savings only with the right tag, and only to its own one-time viewer", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 300n * USD, false);
    await t.deposit(id, 250_000n * USD, true);
    assert.equal(await t.peek(id, TAG), 250_000n * USD, "five-word holder sees savings");
    assert.equal(await t.peek(id, randomTag()), 0n, "a wrong tag (PIN user) sees zero");
    await t.act(id, { tag: TAG, peek: t.newSavingsViewer.account.address });
    const h = await t.heso.read.lastPeekOf([BigInt(id)]);
    await assert.rejects(() => t.decryptAs(h, t.dailyViewer), "daily viewer cannot read the peek");
    await assert.rejects(() => t.decryptAs(h, t.phone), "phone key cannot read the peek");
    assert.equal(await t.decryptAs(h, t.newSavingsViewer), 250_000n * USD);
  });

  it("a move waits exactly the delay, settles once, and never twice", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 10_000n * USD, true);
    await t.act(id, { move: 5_000n * USD, tag: TAG });
    await t.networkHelpers.time.increase(71n * H);
    await t.act(id, { tag: randomTag() }); // refresh at hour 71
    assert.equal(await t.daily(id), 0n, "nothing moves at hour 71");
    await t.networkHelpers.time.increase(1n * H);
    await t.act(id, { tag: randomTag() }); // refresh at hour 72
    assert.equal(await t.daily(id), 5_000n * USD);
    assert.equal(await t.savings(id), 5_000n * USD);
    await t.networkHelpers.time.increase(100n * H);
    await t.act(id, { tag: randomTag() });
    await t.act(id, { tag: randomTag() });
    assert.equal(await t.daily(id), 5_000n * USD, "no second move");
  });

  it("a wrong tag creates a zero slot without any error", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 10_000n * USD, true);
    const r = await t.act(id, { move: 5_000n * USD, tag: TAG + 1n });
    assert.equal(r.status, "success");
    await t.networkHelpers.time.increase(73n * H);
    await t.act(id, { tag: randomTag() });
    assert.equal(await t.daily(id), 0n);
    assert.equal(await t.savings(id), 10_000n * USD);
  });

  it("a cancel voids every older pending move", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 10_000n * USD, true);
    await t.act(id, { move: 1_000n * USD, tag: TAG });
    await t.act(id, { move: 2_000n * USD, tag: TAG });
    await t.act(id, { cancel: true, tag: TAG });
    await t.networkHelpers.time.increase(80n * H);
    for (let i = 0; i < 3; i++) await t.act(id, { tag: randomTag() });
    assert.equal(await t.daily(id), 0n);
    assert.equal(await t.savings(id), 10_000n * USD);
  });

  it("a cancel with a wrong tag does nothing", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 10_000n * USD, true);
    await t.act(id, { move: 1_000n * USD, tag: TAG });
    await t.act(id, { cancel: true, tag: randomTag() });
    await t.networkHelpers.time.increase(73n * H);
    await t.act(id, { tag: randomTag() });
    assert.equal(await t.daily(id), 1_000n * USD);
  });

  it("a move larger than savings moves nothing", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 100n * USD, true);
    await t.act(id, { move: 500n * USD, tag: TAG });
    await t.networkHelpers.time.increase(73n * H);
    await t.act(id, { tag: randomTag() });
    assert.equal(await t.daily(id), 0n);
    assert.equal(await t.savings(id), 100n * USD);
  });

  it("sending more than daily sends zero and does not revert", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 300n * USD, false);
    await t.deposit(id, 250_000n * USD, true);
    const r = await t.act(id, { to: t.recipient.account.address, amount: 1_000n * USD, tag: randomTag() });
    assert.equal(r.status, "success");
    assert.equal(await t.daily(id), 300n * USD);
    assert.equal(await t.tokenBalance(t.recipient.account.address), 0n);
    await t.act(id, { to: t.recipient.account.address, amount: 50n * USD, tag: randomTag() });
    assert.equal(await t.daily(id), 250n * USD);
    assert.equal(await t.tokenBalance(t.recipient.account.address), 50n * USD);
  });

  it("only the phone key can act; only the recovery key can recover", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await assert.rejects(() => t.act(id, { tag: randomTag(), from: t.stranger }));
    await assert.rejects(() => t.act(id, { tag: randomTag(), from: t.recovery }));
    const { encryptedValues, inputProof } = await t.enc(t.stranger.account.address, [{ type: "euint128", value: TAG }]);
    const c = await t.asUser(t.stranger);
    await assert.rejects(() =>
      c.write.recover([BigInt(id), t.stranger.account.address, t.stranger.account.address, `0x${"00".repeat(32)}`, encryptedValues[0], inputProof]),
    );
  });

  it("an encrypted input made for another sender is rejected", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    // proof bound to the stranger, sent by the phone
    const { encryptedValues, inputProof } = await t.enc(t.stranger.account.address, [
      { type: "euint64", value: 0n },
      { type: "euint64", value: 0n },
      { type: "euint128", value: TAG },
      { type: "ebool", value: false },
    ]);
    const c = await t.asUser(t.phone);
    await assert.rejects(() =>
      c.write.act([BigInt(id), t.phone.account.address, t.stranger.account.address, encryptedValues[0], encryptedValues[1], encryptedValues[2], encryptedValues[3], inputProof]),
    );
  });

  it("recover cuts off the old phone, rotates viewers and tag, and cancels pending moves", async () => {
    const t = await setup();
    const id = await t.createAccount(TAG);
    await t.deposit(id, 300n * USD, false);
    await t.deposit(id, 10_000n * USD, true);
    await t.act(id, { move: 4_000n * USD, tag: TAG }); // robber-made request

    const NEWTAG = 0x9999n;
    const { encryptedValues, inputProof } = await t.enc(t.recovery.account.address, [{ type: "euint128", value: NEWTAG }]);
    const c = await t.asUser(t.recovery);
    const hash = await c.write.recover([
      BigInt(id), t.phone2.account.address, t.newDailyViewer.account.address,
      `0x${"22".repeat(32)}`, encryptedValues[0], inputProof,
    ]);
    await t.publicClient.waitForTransactionReceipt({ hash });

    await assert.rejects(() => t.act(id, { tag: randomTag(), from: t.phone }), "old phone is cut off");
    await assert.rejects(() => t.daily(id, t.dailyViewer), "old daily viewer has no access to the new handle");
    assert.equal(await t.daily(id, t.newDailyViewer), 300n * USD);
    assert.equal(await t.savings(id), 10_000n * USD);
    assert.equal(await t.peek(id, TAG, t.newSavingsViewer, t.phone2), 0n, "old five words no longer open savings");
    assert.equal(await t.peek(id, 0x9999n, t.newSavingsViewer, t.phone2), 10_000n * USD, "new five words do");

    await t.networkHelpers.time.increase(73n * H);
    await t.act(id, { tag: randomTag(), from: t.phone2 });
    assert.equal(await t.daily(id, t.newDailyViewer), 300n * USD, "robber's pending move was cancelled");

    await t.act(id, { move: 1_000n * USD, tag: TAG, from: t.phone2 }); // old tag no longer works
    await t.act(id, { move: 2_000n * USD, tag: NEWTAG, from: t.phone2 });
    await t.networkHelpers.time.increase(73n * H);
    // up to 2 matured requests settle per action, so two refreshes clear three requests
    await t.act(id, { tag: randomTag(), from: t.phone2 });
    await t.act(id, { tag: randomTag(), from: t.phone2 });
    assert.equal(await t.daily(id, t.newDailyViewer), 2_300n * USD);
  });

  it("random actions never let account totals exceed the tokens the contract holds", async () => {
    const t = await setup("HesokuriDemo");
    const ids = [await t.createAccount(TAG)];
    let seed = 42;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) % n);
    await t.deposit(ids[0], 1_000n * USD, false);
    await t.deposit(ids[0], 5_000n * USD, true);
    for (let i = 0; i < 25; i++) {
      const k = rnd(5);
      const v = BigInt(rnd(3000)) * USD;
      if (k === 0) await t.act(ids[0], { to: t.recipient.account.address, amount: v, tag: randomTag() });
      else if (k === 1) await t.act(ids[0], { move: v, tag: TAG });
      else if (k === 2) await t.act(ids[0], { cancel: true, tag: TAG });
      else if (k === 3) await t.deposit(ids[0], v, rnd(2) === 0);
      else await t.act(ids[0], { tag: randomTag() });
      if (rnd(3) === 0) await t.networkHelpers.time.increase(BigInt(60 + rnd(120)));
      const d = await t.daily(ids[0]);
      const s = await t.savings(ids[0]);
      const held = await t.readClear(await t.token.read.confidentialBalanceOf([t.heso.address]));
      assert.ok(d + s <= held, `step ${i}: ${d}+${s} > ${held}`);
      assert.equal(d + s, held, `step ${i}: books must balance exactly`);
    }
  });
});

describe("Hesokuri: fixed rules", () => {
  it("the real contract waits exactly 72 hours and the demo exactly 2 minutes", async () => {
    const a = await setup("Hesokuri");
    assert.equal(await a.heso.read.delay(), 72n * 3600n);
    const b = await setup("HesokuriDemo");
    assert.equal(await b.heso.read.delay(), 120n);
  });

  it("has no admin, owner, pause, upgrade or setter in its ABI", async () => {
    const t = await setup();
    const names = (t.heso.abi as any[]).filter((x) => x.type === "function").map((x) => x.name as string);
    const forbidden = /[Oo]wner|[Aa]dmin|[Pp]ause|[Uu]pgrade|^set[A-Z]|[Ww]ithdraw|[Rr]escue|[Ss]weep|[Rr]enounce|[Kk]ill|[Dd]estroy|[Mm]igrate/;
    const hits = names.filter((n) => forbidden.test(n));
    assert.deepEqual(hits, [], `forbidden functions: ${hits.join(",")}`);
    assert.deepEqual(
      names.sort(),
      ["SETTLE_PER_ACT", "accountCount", "accountOfPhoneKey", "act", "confidentialProtocolId", "createAccount", "dailyOf", "delay", "deposit", "getAccount", "lastPeekOf", "recover", "savingsOf", "slotOf", "token"].sort().filter((n) => names.includes(n)),
    );
  });
});
