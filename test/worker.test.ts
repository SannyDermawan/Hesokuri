// Encrypting keeps a processor busy for many seconds. On the page's own thread that freezes the screen, so it has to go to a worker.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const jobs: { id: number; args: unknown[] }[] = []; let made = 0, current: any;
class FakeWorker { onmessage: any; onerror: any; constructor(public url: URL) { made++; current = this; } postMessage(m: any) { jobs.push(m); } terminate() {} }
(globalThis as any).Worker = FakeWorker;
const { encrypt } = await import("../lib/zama/client.js");
const C = "0xDCab49b87138AdFba404890632F18715C99db5B5", U = "0x99D72De586c0a342254F37Aca46477e2441b3E9c", V = [{ type: "euint64", value: 5n }];
const soon = () => new Promise((r) => setTimeout(r, 5));
beforeEach(() => { jobs.length = 0; });

test("encrypting runs in one worker, and every answer finds its own question", async () => {
  const a = encrypt(C, U, V), b = encrypt(C, U, V); await soon();
  assert.equal(made, 1); assert.equal(jobs.length, 2); assert.deepEqual(jobs[0].args, [C, U, V]);
  current.onmessage({ data: { id: jobs[1].id, ok: "second" } }); current.onmessage({ data: { id: jobs[0].id, ok: "first" } });
  assert.deepEqual(await Promise.all([a, b]), ["first", "second"]);
});
test("a failure in the worker reaches whoever asked, and the next one still works", async () => {
  const a = encrypt(C, U, V); await soon(); current.onmessage({ data: { id: jobs[0].id, error: "relayer down" } }); await assert.rejects(a, /relayer down/);
  const b = encrypt(C, U, V); await soon(); current.onmessage({ data: { id: jobs[1].id, ok: 1 } }); assert.equal(await b, 1);
});
test("a worker that cannot start leaves nobody waiting: the page does it itself", async () => {
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch; const a = encrypt(C, U, V); await soon(); current.onerror(); await assert.rejects(a, (e: Error) => !/worker/i.test(e.message)); // it was tried here
  const seen = jobs.length; encrypt(C, U, V).catch(() => {}); assert.equal(jobs.length, seen + 1); // the next one gets a new worker
});
test("closing the three boxes of a wallet lets the screen move in between", async () => {
  const { makeBoxes, newDailyKeys, randomSalt, randomSavingsSlot } = await import("../lib/keys/index.js"), start = performance.now(); let last = start, longest = 0;
  const beat = () => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; }, timer = setInterval(beat, 1);
  await makeBoxes({ pin: "135790", everyday: "a b c d e", secret: "f g h i j", savings: randomSavingsSlot(), salt: randomSalt(), keys: newDailyKeys() }); beat(); clearInterval(timer);
  assert.ok(longest < (last - start) * 0.6, `stood still for ${Math.round(longest)} of ${Math.round(last - start)} ms`); // one box of three, not all of them
});
