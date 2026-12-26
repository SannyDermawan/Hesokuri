// Run: node --test --experimental-strip-types test/fees.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { enough } from "../lib/fees.ts";

const m = (milli: number) => BigInt(milli * 1e6) * 10n ** 9n; // thousandths of a test BNB
test("a new wallet has enough only when its account can also open, so no screen says it arrived too early", () => {
  assert.equal(enough(m(0.6), true), false); assert.equal(enough(m(1.1), true), false); assert.equal(enough(m(1.15), true), true);
});
test("an open wallet needs only the next action", () => { assert.equal(enough(m(0.59), false), false); assert.equal(enough(m(0.6), false), true); });
