# Test report

Generated 2026-12-24T05:24Z with `sh scripts/test-report.sh`. Output is copied as it came, failures included.

| Suite | Exit code |
|---|---|
| Contract rules (Hardhat + Zama simulator) | 0 |
| Trace, local simulation | 0 |
| Keys: PIN, two passwords, recovery sheet (Node) | 0 |
| Browser: site and word leak checks at 1440, 1024, 768, 390 px (Playwright) | not run |

## Contract rules

```
(node:2412) [UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:2430) [UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time.
(Use `node --trace-warnings ...` to show where the warning was created)
No contracts to compile
Running node:test tests

  Hesokuri: money rules
    ✔ dailyViewer reads daily; savings land only in savings (3002ms)
    ✔ nobody can decrypt the savings handle directly: not dailyViewer, phoneKey or a stranger (362ms)
    ✔ a peek shows savings only with the right tag, and only to its own one-time viewer (626ms)
    ✔ a move waits exactly the delay, settles once, and never twice (683ms)
    ✔ a wrong tag creates a zero slot without any error (483ms)
    ✔ a cancel voids every older pending move (683ms)
    ✔ a cancel with a wrong tag does nothing (500ms)
    ✔ a move larger than savings moves nothing (461ms)
    ✔ sending more than daily sends zero and does not revert (602ms)
    ✔ only the phone key can act; only the recovery key can recover (385ms)
    ✔ an encrypted input made for another sender is rejected (373ms)
    ✔ recover cuts off the old phone, rotates viewers and tag, and cancels pending moves (1012ms)
    ✔ random actions never let account totals exceed the tokens the contract holds (2395ms)

  Hesokuri: fixed rules
    ✔ the real contract waits exactly 72 hours and the demo exactly 2 minutes (431ms)
    ✔ has no admin, owner, pause, upgrade or setter in its ABI (220ms)

  Recovery: who wins
    ✔ stolen phone: paper and words replace every key at once, and the old paper is worthless (633ms)
    ✔ leaked paper: the finder gets nothing for 7 days, the owner stops it, and the paper dies for good (513ms)
    ✔ a robber with the phone, the PIN and the paper, but not the words, loses to the owner (432ms)
    ✔ a robber with the phone who was told the words cannot shut the owner out for 7 days (491ms)
    ✔ forgotten words: the paper alone gets the account back after 7 days, with new words (597ms)
    ✔ forgotten words with the phone still in hand: the phone keeps working during the wait (501ms)
    ✔ a stranger's request in the name of the owner's own phone can be told apart, and stopped (459ms)
    ✔ a request that is ready but not finished can still be stopped by the owner (444ms)

  Recovery: freezing
    ✔ a finder can hold the owner's money only until the owner stops them once, then never again (960ms)
    ✔ moves that a robber asked for do not settle while the account is held, and are cancelled when it is given back (501ms)

  Recovery: signatures and keys
    ✔ rejects changed keys, a reused signature, a wrong signer and a paper that proves nothing (392ms)
    ✔ nobody can name another person's paper for their own account (300ms)
    ✔ a phone key that already has an account cannot be taken over (403ms)

  Paying each other and saving
    ✔ a send to another account lands in their everyday balance at once, and only there (587ms)
    ✔ everyday money goes into savings only with the words, only if there is enough, and comes back only after the wait (660ms)
    ✔ a cancel also stops a request whose time is already up (384ms)


31 passing (31 nodejs)
```

## Trace, local simulation

```
(node:2500) [UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:2512) [UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time.
(Use `node --trace-warnings ...` to show where the warning was created)
No contracts to compile
Running node:test tests

  Trace (local simulation)
    ✔ all act cases run the same FHE operations (3896ms)


1 passing (1 nodejs)
```

## Keys

```
(node:2530) [UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:2536) [UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: the word list has 7,776 unique words
ok 1 - the word list has 7,776 unique words
  ---
  duration_ms: 1.191538
  type: 'test'
  ...
# Subtest: five words are picked from the list
ok 2 - five words are picked from the list
  ---
  duration_ms: 1.551822
  type: 'test'
  ...
# Subtest: the five words make the same tag every time, with any spacing or case
ok 3 - the five words make the same tag every time, with any spacing or case
  ---
  duration_ms: 1113.386367
  type: 'test'
  ...
# Subtest: code rules
ok 4 - code rules
  ---
  duration_ms: 0.757415
  type: 'test'
  ...
# Subtest: PIN and everyday words open the same thing; only the secret words also give the savings tag
ok 5 - PIN and everyday words open the same thing; only the secret words also give the savings tag
  ---
  duration_ms: 3417.895656
  type: 'test'
  ...
# Subtest: a wallet that skipped the secret words is stored in the same shape
ok 6 - a wallet that skipped the secret words is stored in the same shape
  ---
  duration_ms: 1879.941041
  type: 'test'
  ...
# Subtest: the two sets never share a word
ok 7 - the two sets never share a word
  ---
  duration_ms: 31.109534
  type: 'test'
  ...
# (node:2537) [UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: known BIP-39 phrases give the known Ethereum keys
ok 8 - known BIP-39 phrases give the known Ethereum keys
  ---
  duration_ms: 185.938129
  type: 'test'
  ...
# Subtest: a new phrase has 12 words and reads back to the same key, however it is typed
ok 9 - a new phrase has 12 words and reads back to the same key, however it is typed
  ---
  duration_ms: 2844.17883
  type: 'test'
  ...
# Subtest: mistakes are told apart
ok 10 - mistakes are told apart
  ---
  duration_ms: 2.562935
  type: 'test'
  ...
# Subtest: the activity list opens only with its own key, and its size does not tell how much is in it
ok 11 - the activity list opens only with its own key, and its size does not tell how much is in it
  ---
  duration_ms: 35.454584
  type: 'test'
  ...
1..11
# tests 11
# suites 0
# pass 11
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 7002.480585
```

## Browser checks

```
Not run for this version. The specs are in e2e/. Run them with: npm run e2e
```

## Wallet on BNB testnet (Playwright, real transactions, an earlier version of the wallet and contract)

Run with `TESTNET_E2E=1 npx playwright test e2e/wallet-testnet.spec.ts --project=w1440`. Last run:

```json
{
  "at": "2026-12-23T09:15:23.947Z",
  "contract": "HesokuriDemo",
  "txs": [
    {
      "step": "deposit 500 to Everyday",
      "tx": "https://testnet.bscscan.com/tx/0xcc3240ee3d1f40683fc858fb085cbdd74389aebfb9772345325436bf324ac197"
    },
    {
      "step": "deposit 2000 to Savings",
      "tx": "https://testnet.bscscan.com/tx/0xeb0aa3598164c06d5cf91396c4b8897413d1658ea5b9cb469493b0cbf6e67cc3"
    },
    {
      "step": "send 50",
      "tx": "https://testnet.bscscan.com/tx/0xfba7ebdaf28222eb856f98b146c7e15f8eff1baaf7e035b83119c81d2a209b02"
    },
    {
      "step": "read savings",
      "tx": "https://testnet.bscscan.com/tx/0xea62f102d0db28747d1f1785278efb5fef5c0e66a94cfd458eb04346efecc6f0"
    },
    {
      "step": "ask to move 300",
      "tx": "https://testnet.bscscan.com/tx/0xa7446b4f0174af8480009573feb53764992d4c1b95827f4eb275cac6244496d5"
    },
    {
      "step": "refresh after 2 min",
      "tx": "https://testnet.bscscan.com/tx/0x18e177ff02ac91f50ec5260a087df6a152a312b8e22e490031158110f79e8ff6"
    },
    {
      "step": "second refresh",
      "tx": "https://testnet.bscscan.com/tx/0x9ecdacede19a638b5b28a6e55b8f508cb0921dab3455e6d4606c291e64497c9b"
    },
    {
      "step": "ask to move 500",
      "tx": "https://testnet.bscscan.com/tx/0xf9f4807bfba49c9b951fd35fde69b02d409a473ff88d5653c9653165dd2c5dfb"
    },
    {
      "step": "cancel all",
      "tx": "https://testnet.bscscan.com/tx/0xbf583a078985fb09825f8ee32d94d8a5390aee8b87c2c97e256d31c06471ebe3"
    },
    {
      "step": "refresh after cancel",
      "tx": "https://testnet.bscscan.com/tx/0x87a034510e27179fc12af065f903571e1ba78bb06e3d1261b51ac4ee57b231fd"
    },
    {
      "step": "refresh again",
      "tx": "https://testnet.bscscan.com/tx/0x2d839b5b38c19bc8e1c956148297c3f3d733e47be79679eb9b62b98de1dad628"
    },
    {
      "step": "recover",
      "tx": "https://testnet.bscscan.com/tx/0xd6d21ae563d41fb6a84d6eec749f1b3f544deb72cc737c49a65f9e5719051bf9"
    }
  ]
}```
