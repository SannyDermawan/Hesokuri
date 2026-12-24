// Lost and stolen keys: every combination of phone key (P), paper (R) and five secret words (W), played by both sides.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { USD, TAG, randomTag, setup } from "./helpers.ts";
const H = 3600n, D = 24n * H, NEW = 0x9999n;
async function wallet(savings = 10_000n) {
  const t = await setup(); const id = await t.createAccount(TAG);
  await t.deposit(id, 300n * USD, false); if (savings) await t.deposit(id, savings * USD, true);
  return { t, id };
}

describe("Recovery: who wins", () => {
  it("stolen phone: paper and words replace every key at once, and the old paper is worthless", async () => {
    const { t, id } = await wallet();
    await t.act(id, { move: 4_000n * USD, tag: TAG }); // a request the robber forced
    await t.recover(id, { sign: t.words, tag: NEW });
    await assert.rejects(() => t.act(id, { tag: TAG }), /NotPhoneKey/);
    await assert.rejects(() => t.recover(id, { newPhone: t.stranger }), /NotRecoveryKey/, "a copy of the old paper");
    await assert.rejects(() => t.recover(id, { newPhone: t.stranger, sign: t.words }), /NotRecoveryKey/, "even with the old words");
    await t.networkHelpers.time.increase(80n * H);
    await t.act(id, { tag: randomTag(), from: t.phone2 });
    assert.equal(await t.daily(id, t.newDailyViewer), 300n * USD);
    assert.equal(await t.savings(id), 10_000n * USD);
    await t.recover(id, { from: t.newSavingsViewer, newPhone: t.phone, newRec: t.recovery, sign: t.words2 }); // the new paper and new words work
  });

  it("leaked paper: the finder gets nothing for 7 days, the owner stops it, and the paper dies for good", async () => {
    const { t, id } = await wallet(); const thief = { from: t.recovery, newPhone: t.stranger, newRec: t.recipient };
    await t.recover(id, thief);
    await assert.rejects(() => t.act(id, { tag: TAG, from: t.stranger }), /NotPhoneKey/, "the finder has no phone key yet");
    await assert.rejects(() => t.act(id, { tag: TAG }), /RecoveryPending/, "everyday money is held too");
    await t.networkHelpers.time.increase(7n * D - 100n); await assert.rejects(() => t.finish(id), /TooEarly/);
    await t.replacePaper(id, t.newSavingsViewer, t.words);
    await t.act(id, { to: t.recipient.account.address, amount: 10n * USD, tag: randomTag() }); // the owner works again at once
    await assert.rejects(() => t.finish(id), /NothingAsked/);
    await assert.rejects(() => t.recover(id, thief), /AlreadyAsked/, "no second try during the wait");
    await t.networkHelpers.time.increase(7n * D);
    await assert.rejects(() => t.recover(id, thief), /NotRecoveryKey/, "and none after it");
    assert.equal((await t.heso.read.getAccount([BigInt(id)]))[1].toLowerCase(), t.newSavingsViewer.account.address.toLowerCase());
    assert.equal(await t.daily(id), 290n * USD); assert.equal(await t.savings(id), 10_000n * USD);
    await t.recover(id, { from: t.newSavingsViewer, newRec: t.recovery, newPhone: t.phone2 }); // the new paper can ask
  });

  it("a robber with the phone, the PIN and the paper, but not the words, loses to the owner", async () => {
    const { t, id } = await wallet();
    await t.recover(id, { newPhone: t.stranger, newRec: t.recipient });
    await assert.rejects(() => t.replacePaper(id, t.recipient, t.stranger), /BadSignature/, "the phone alone cannot stop or replace anything");
    await t.recover(id, { sign: t.words, tag: NEW });
    await assert.rejects(() => t.finish(id), /NothingAsked/);
    assert.equal((await t.heso.read.getAccount([BigInt(id)]))[0].toLowerCase(), t.phone2.account.address.toLowerCase());
  });

  it("a robber with the phone who was told the words cannot shut the owner out for 7 days", async () => {
    const { t, id } = await wallet();
    await t.replacePaper(id, t.recipient, t.words);
    await t.networkHelpers.time.increase(6n * D);
    await t.replacePaper(id, t.stranger, t.words); // trying again only starts the time again
    await t.recover(id, { sign: t.words, tag: NEW });
    await t.networkHelpers.time.increase(8n * D);
    await assert.rejects(() => t.recover(id, { from: t.recipient, newPhone: t.phone, newRec: t.recovery }), /NotRecoveryKey/);
    await assert.rejects(() => t.recover(id, { from: t.stranger, newPhone: t.phone, newRec: t.recovery }), /NotRecoveryKey/);
    await t.act(id, { tag: randomTag(), from: t.phone2 });
    
  });

  it("forgotten words: the paper alone gets the account back after 7 days, with new words", async () => {
    const { t, id } = await wallet();
    await t.recover(id, { tag: NEW });
    await assert.rejects(() => t.act(id, { to: t.stranger.account.address, amount: 300n * USD, tag: randomTag() }), /RecoveryPending/, "the stolen phone stops at once");
    await t.networkHelpers.time.increase(7n * D);
    await t.finish(id); // anyone may press it
    assert.equal(await t.daily(id, t.newDailyViewer), 300n * USD);
    assert.equal(await t.peek(id, NEW, t.savingsViewer, t.phone2), 10_000n * USD, "the new words open savings");
    assert.equal(await t.peek(id, TAG, t.savingsViewer, t.phone2), 0n);
  });

  it("forgotten words with the phone still in hand: the phone keeps working during the wait", async () => {
    const { t, id } = await wallet();
    await t.recover(id, { newPhone: t.phone, tag: NEW });
    await t.act(id, { to: t.recipient.account.address, amount: 5n * USD, tag: randomTag() });
    await t.networkHelpers.time.increase(7n * D); await t.finish(id);
    assert.equal(await t.peek(id, NEW), 10_000n * USD);
    assert.equal(await t.heso.read.accountOfPhoneKey([t.phone.account.address]), 1n);
  });

  it("a stranger's request in the name of the owner's own phone can be told apart, and stopped", async () => {
    const { t, id } = await wallet();
    await t.recover(id, { newPhone: t.phone, newRec: t.recipient }); // the finder of the paper hopes that nothing looks odd
    const r = await t.heso.read.recoveryOf([1n]);
    assert.equal(r[2].toLowerCase(), t.phone.account.address.toLowerCase()); assert.equal(BigInt(r[6]), 2n); // not the salt that the phone made
    await t.replacePaper(id, t.newSavingsViewer, t.words);
    assert.equal(BigInt((await t.heso.read.recoveryOf([1n]))[6]), 0n); await assert.rejects(() => t.finish(id), /NothingAsked/);
  });

  it("a request that is ready but not finished can still be stopped by the owner", async () => {
    const { t, id } = await wallet();
    await t.recover(id, { newPhone: t.stranger, newRec: t.recipient });
    await t.networkHelpers.time.increase(9n * D);
    await t.replacePaper(id, t.newSavingsViewer, t.words);
    await assert.rejects(() => t.finish(id), /NothingAsked/);
    await t.act(id, { tag: randomTag() });
  });
});

describe("Recovery: freezing", () => {
  it("a finder can hold the owner's money only until the owner stops them once, then never again", async () => {
    const { t, id } = await wallet(); const thief = { from: t.recovery, newPhone: t.stranger, newRec: t.recipient };
    await t.recover(id, thief); await assert.rejects(() => t.act(id, { tag: randomTag() }), /RecoveryPending/);
    await t.replacePaper(id, t.newSavingsViewer, t.words);
    for (let day = 0; day < 8; day++) { await assert.rejects(() => t.recover(id, thief)); await t.act(id, { tag: randomTag() }); await t.networkHelpers.time.increase(D); }
  });
  it("moves that a robber asked for do not settle while the account is held, and are cancelled when it is given back", async () => {
    const { t, id } = await wallet(); await t.act(id, { move: 4_000n * USD, tag: TAG }); await t.recover(id, { tag: NEW });
    await t.networkHelpers.time.increase(7n * D); await assert.rejects(() => t.act(id, { tag: randomTag() }), /RecoveryPending/); await t.finish(id);
    await t.act(id, { tag: randomTag(), from: t.phone2 }); assert.equal(await t.savings(id), 10_000n * USD); assert.equal(await t.daily(id, t.newDailyViewer), 300n * USD);
  });
});

describe("Recovery: signatures and keys", () => {
  it("rejects changed keys, a reused signature, a wrong signer and a paper that proves nothing", async () => {
    const { t, id } = await wallet(0n);
    await assert.rejects(() => t.recover(id, { sign: t.words, tamper: (k: any) => ({ ...k, dailyViewer: t.stranger.account.address }) }), /BadSignature/);
    await assert.rejects(() => t.recover(id, { sign: t.words2 }), /BadSignature/);
    await assert.rejects(() => t.recover(id, { sign: t.words, proofBy: t.stranger }), /BadSignature/);
    const sig = await t.signPaper(id, t.recipient.account.address, t.words), proof = await t.recoveryProof(t.recipient, t.phone.account.address), c = await t.asUser(t.phone);
    await c.write.replacePaper([BigInt(id), t.recipient.account.address, proof, sig]);
    await t.replacePaper(id, t.newSavingsViewer, t.words);
    await assert.rejects(() => c.write.replacePaper([BigInt(id), t.recipient.account.address, proof, sig]), /BadSignature/, "used once");
    const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n, good = await t.signPaper(id, t.recipient.account.address, t.words);
    const high = `0x${good.slice(2, 66)}${(N - BigInt("0x" + good.slice(66, 130))).toString(16).padStart(64, "0")}${good.slice(130) === "1b" ? "1c" : "1b"}` as const;
    await assert.rejects(() => c.write.replacePaper([BigInt(id), t.recipient.account.address, proof, high]), /BadSignature/, "the mirrored form of a signature");
  });

  it("nobody can name another person's paper for their own account", async () => {
    const { t } = await wallet(0n); const { encryptedValues, inputProof } = await t.enc(t.stranger.account.address, [{ type: "euint128", value: 1n }]); const c = await t.asUser(t.stranger);
    const go = (rec: string, proof: any) => c.write.createAccount([rec, t.words.address, t.stranger.account.address, `0x${"00".repeat(32)}`, proof, encryptedValues[0], inputProof]);
    await assert.rejects(async () => go(t.newSavingsViewer.account.address, await t.recoveryProof(t.stranger, t.stranger.account.address)), /BadSignature/);
    await assert.rejects(async () => go(t.newSavingsViewer.account.address, await t.recoveryProof(t.newSavingsViewer, t.phone.account.address)), /BadSignature/, "a proof made for another phone");
    await assert.rejects(async () => go(t.recovery.account.address, await t.recoveryProof(t.recovery, t.stranger.account.address)), /KeyInUse/);
  });

  it("a phone key that already has an account cannot be taken over", async () => {
    const { t, id } = await wallet(0n); await t.createAccount(5n, t.phone2, t.newDailyViewer, t.recipient);
    await assert.rejects(() => t.recover(id, { newPhone: t.phone2, sign: t.words }), /KeyInUse/);
    await assert.rejects(() => t.recover(id, { newPhone: t.stranger, newRec: t.recipient, sign: t.words }), /KeyInUse/);
  });
});

describe("Paying each other and saving", () => {
  it("a send to another account lands in their everyday balance at once, and only there", async () => {
    const { t, id } = await wallet(); const b = await t.createAccount(5n, t.phone2, t.newDailyViewer, t.newSavingsViewer, t.words2.address);
    await t.act(id, { to: t.phone2.account.address, amount: 40n * USD, tag: randomTag() });
    assert.equal(await t.daily(b, t.newDailyViewer), 40n * USD); assert.equal(await t.savings(b), 0n); assert.equal(await t.daily(id), 260n * USD);
    assert.equal(await t.decryptAs(await t.heso.read.receivedOf([BigInt(b)]), t.newDailyViewer), 40n * USD);
    await assert.rejects(async () => t.decryptAs(await t.heso.read.receivedOf([BigInt(b)]), t.dailyViewer), "the sender cannot read it");
    await t.act(id, { to: t.phone2.account.address, amount: 999n * USD, tag: randomTag() });
    assert.equal(await t.daily(b, t.newDailyViewer), 40n * USD, "too much sends zero");
    await t.act(b, { to: t.phone.account.address, amount: 15n * USD, tag: randomTag(), from: t.phone2 });
    assert.equal(await t.daily(id), 275n * USD);
  });

  it("everyday money goes into savings only with the words, only if there is enough, and comes back only after the wait", async () => {
    const { t, id } = await wallet(0n);
    await t.act(id, { save: 100n * USD, tag: randomTag() }); assert.equal(await t.savings(id), 0n, "wrong words do nothing");
    await t.act(id, { save: 301n * USD, tag: TAG }); assert.equal(await t.savings(id), 0n, "more than there is does nothing");
    await t.act(id, { save: 100n * USD, tag: TAG }); assert.equal(await t.savings(id), 100n * USD); assert.equal(await t.daily(id), 200n * USD);
    await t.act(id, { move: 100n * USD, tag: TAG }); await t.act(id, { tag: randomTag() }); assert.equal(await t.daily(id), 200n * USD);
    await t.networkHelpers.time.increase(73n * H); await t.act(id, { tag: randomTag() }); assert.equal(await t.daily(id), 300n * USD);
  });

  it("a cancel also stops a request whose time is already up", async () => {
    const { t, id } = await wallet();
    await t.act(id, { move: 5_000n * USD, tag: TAG }); await t.networkHelpers.time.increase(80n * H);
    await t.act(id, { cancel: true, tag: TAG });
    assert.equal(await t.savings(id), 10_000n * USD); assert.equal(await t.daily(id), 300n * USD);
  });
});
