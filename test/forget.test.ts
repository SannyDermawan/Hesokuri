// Removing a wallet from a device has to leave nothing of it behind, and nothing else may go with it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { forget } from "../lib/forget.js";

test("every key of the wallet goes, the rest of the site's storage stays", () => {
  const all: Record<string, string> = Object.fromEntries(["wallet.v1", "next.v1", "activity.v1", "note.v1", "out.v1", "autolock"].map((k) => ["hesokuri." + k, "x"])); all.other = "y";
  forget(Object.defineProperty(all, "removeItem", { value: (k: string) => { delete all[k]; } }) as unknown as Storage);
  assert.deepEqual(Object.keys(all), ["other"]);
});
