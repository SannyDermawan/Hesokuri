// Run: node --test --experimental-strip-types test/usd.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseUsd } from "../lib/usd.ts";

test("a comma before the cents is a decimal comma, because many phone keyboards have no point", () => {
  for (const [typed, v] of [["1,5", 1_500_000n], ["0,5", 500_000n], ["12,34", 12_340_000n], ["0,125", 125_000n]] as const) assert.equal(parseUsd(typed), v, typed);
});
test("commas between thousands, and the point, still work", () => {
  for (const [typed, v] of [["300", 300_000_000n], ["1.5", 1_500_000n], ["1,500", 1_500_000_000n], ["$1,234.5", 1_234_500_000n], ["1,000,000", 1_000_000_000_000n]] as const) assert.equal(parseUsd(typed), v, typed);
});
test("anything else is refused, not guessed", () => {
  for (const typed of ["", ",", "1,5,2", "1,23.4", "1.500,5", "1.1234567", "-1", "1e3"]) assert.equal(parseUsd(typed), null, typed);
});
