// The page only reads balances. Zama's encryption library is about 5 MB of WASM, so only the worker that encrypts may load it.
import assert from "node:assert/strict";
import { test } from "node:test";

test("the page's own Zama client can read and open numbers but carries no encryption", async () => {
  const { fhevm } = await import("../lib/zama/fhe.js"), c = await fhevm();
  for (const f of ["decryptValues", "generateTransportKeyPair", "signLegacyDecryptionPermit", "decryptPublicValuesWithSignatures"]) assert.equal(typeof c[f], "function", f);
  assert.equal(c.encryptValues, undefined);
});
