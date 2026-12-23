# Test report

Generated 2026-12-23T11:55Z with `sh scripts/test-report.sh`. Output is copied as it came, failures included.

| Suite | Exit code |
|---|---|
| Contract rules (Hardhat + Zama simulator) | 0 |
| Trace, local simulation | 0 |
| Keys: PIN, two passwords, recovery sheet (Node) | 0 |
| Browser: site and word leak checks at 1440, 1024, 768, 390 px (Playwright) | not run |

## Contract rules

```
No contracts to compile
Running node:test tests

  Hesokuri: money rules
    ✔ dailyViewer reads daily; savings land only in savings (3071ms)
    ✔ nobody can decrypt the savings handle directly: not dailyViewer, phoneKey or a stranger (350ms)
    ✔ a peek shows savings only with the right tag, and only to its own one-time viewer (513ms)
    ✔ a move waits exactly the delay, settles once, and never twice (588ms)
    ✔ a wrong tag creates a zero slot without any error (347ms)
    ✔ a cancel voids every older pending move (689ms)
    ✔ a cancel with a wrong tag does nothing (434ms)
    ✔ a move larger than savings moves nothing (384ms)
    ✔ sending more than daily sends zero and does not revert (496ms)
    ✔ only the phone key can act; only the recovery key can recover (291ms)
    ✔ an encrypted input made for another sender is rejected (273ms)
    ✔ recover cuts off the old phone, rotates viewers and tag, and cancels pending moves (857ms)
    ✔ random actions never let account totals exceed the tokens the contract holds (2160ms)

  Hesokuri: fixed rules
    ✔ the real contract waits exactly 72 hours and the demo exactly 2 minutes (384ms)
    ✔ has no admin, owner, pause, upgrade or setter in its ABI (187ms)


15 passing (15 nodejs)
```

## Trace, local simulation

```
No contracts to compile
Running node:test tests

  Trace (local simulation)
    ✔ all act cases run the same FHE operations (2666ms)


1 passing (1 nodejs)
```

## Keys

```
TAP version 13
# Subtest: the word list has 7,776 unique words
ok 1 - the word list has 7,776 unique words
  ---
  duration_ms: 1.314118
  type: 'test'
  ...
# Subtest: five words are picked from the list
ok 2 - five words are picked from the list
  ---
  duration_ms: 1.385581
  type: 'test'
  ...
# Subtest: PIN and password open the same daily keys; anything else opens nothing
ok 3 - PIN and password open the same daily keys; anything else opens nothing
  ---
  duration_ms: 1299.880143
  type: 'test'
  ...
# Subtest: the five words make the same tag every time, with any spacing or case
ok 4 - the five words make the same tag every time, with any spacing or case
  ---
  duration_ms: 739.494416
  type: 'test'
  ...
# Subtest: the stored wallet never contains the words, PIN or password
ok 5 - the stored wallet never contains the words, PIN or password
  ---
  duration_ms: 483.489774
  type: 'test'
  ...
# Subtest: code rules
ok 6 - code rules
  ---
  duration_ms: 0.533248
  type: 'test'
  ...
# Subtest: PIN and everyday words open the same thing; only the secret words also give the savings tag
ok 7 - PIN and everyday words open the same thing; only the secret words also give the savings tag
  ---
  duration_ms: 2597.400778
  type: 'test'
  ...
# Subtest: a wallet that skipped the secret words is stored in the same shape
ok 8 - a wallet that skipped the secret words is stored in the same shape
  ---
  duration_ms: 1351.513149
  type: 'test'
  ...
# Subtest: the two sets never share a word
ok 9 - the two sets never share a word
  ---
  duration_ms: 19.857993
  type: 'test'
  ...
# Subtest: a wallet from before (version 1) still opens with its old codes
ok 10 - a wallet from before (version 1) still opens with its old codes
  ---
  duration_ms: 1021.399753
  type: 'test'
  ...
# Subtest: known BIP-39 phrases give the known Ethereum keys
ok 11 - known BIP-39 phrases give the known Ethereum keys
  ---
  duration_ms: 142.487672
  type: 'test'
  ...
# Subtest: a new phrase has 12 words and reads back to the same key, however it is typed
ok 12 - a new phrase has 12 words and reads back to the same key, however it is typed
  ---
  duration_ms: 2496.424229
  type: 'test'
  ...
# Subtest: mistakes are told apart
ok 13 - mistakes are told apart
  ---
  duration_ms: 2.751122
  type: 'test'
  ...
# Subtest: the 0x key of an older sheet still works
ok 14 - the 0x key of an older sheet still works
  ---
  duration_ms: 2.068205
  type: 'test'
  ...
1..14
# tests 14
# suites 0
# pass 14
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 7896.207845
```

## Browser checks

```
Not run for this version. The specs are in e2e/. Run them with: npm run e2e
```

## Wallet on BNB testnet (Playwright, real transactions, before the lock screen and the recovery sheet changed)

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
