// Run: node --test --experimental-strip-types test/create.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { captionOf, practiceSays } from "../lib/create.ts";

test("after skipping the 5 secret words, no later step speaks of a second set", () => {
  for (const says of [practiceSays(true), ...[3, 4, 5, 6].map((step) => captionOf(step, true))]) assert.doesNotMatch(says, /both|two sets|which is which|secret words/i);
});
test("with the secret words, the steps still explain both sets", () => {
  assert.match(practiceSays(false), /Both are typed in the same box/); assert.equal(captionOf(3, false), "Two sets of 5 words, one box.");
});
