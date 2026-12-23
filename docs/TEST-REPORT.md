# Test report

Generated 2026-12-23T09:28Z with `sh scripts/test-report.sh`. Output is copied as it came, failures included.

| Suite | Exit code |
|---|---|
| Contract rules (Hardhat + Zama simulator) | 0 |
| Trace, local simulation | 0 |
| Keys: PIN, password, five words (Node) | 0 |
| Browser: site and five-word leak checks at 1440, 1024, 768, 390 px (Playwright) | 0 |

## Contract rules

```
No contracts to compile
Running node:test tests

  Hesokuri: money rules
    ✔ dailyViewer reads daily; savings land only in savings (2595ms)
    ✔ nobody can decrypt the savings handle directly: not dailyViewer, phoneKey or a stranger (386ms)
    ✔ a peek shows savings only with the right tag, and only to its own one-time viewer (611ms)
    ✔ a move waits exactly the delay, settles once, and never twice (627ms)
    ✔ a wrong tag creates a zero slot without any error (461ms)
    ✔ a cancel voids every older pending move (672ms)
    ✔ a cancel with a wrong tag does nothing (515ms)
    ✔ a move larger than savings moves nothing (470ms)
    ✔ sending more than daily sends zero and does not revert (603ms)
    ✔ only the phone key can act; only the recovery key can recover (350ms)
    ✔ an encrypted input made for another sender is rejected (311ms)
    ✔ recover cuts off the old phone, rotates viewers and tag, and cancels pending moves (1044ms)
    ✔ random actions never let account totals exceed the tokens the contract holds (2596ms)

  Hesokuri: fixed rules
    ✔ the real contract waits exactly 72 hours and the demo exactly 2 minutes (446ms)
    ✔ has no admin, owner, pause, upgrade or setter in its ABI (229ms)


15 passing (15 nodejs)
```

## Trace, local simulation

```
No contracts to compile
Running node:test tests

  Trace (local simulation)
    ✔ all act cases run the same FHE operations (4151ms)


1 passing (1 nodejs)
```

## Keys

```
TAP version 13
# Subtest: the word list has 7,776 unique words
ok 1 - the word list has 7,776 unique words
  ---
  duration_ms: 2.082259
  type: 'test'
  ...
# Subtest: five words are picked from the list
ok 2 - five words are picked from the list
  ---
  duration_ms: 2.417846
  type: 'test'
  ...
# Subtest: PIN and password open the same daily keys; anything else opens nothing
ok 3 - PIN and password open the same daily keys; anything else opens nothing
  ---
  duration_ms: 1881.66012
  type: 'test'
  ...
# Subtest: the five words make the same tag every time, with any spacing or case
ok 4 - the five words make the same tag every time, with any spacing or case
  ---
  duration_ms: 1178.315338
  type: 'test'
  ...
# Subtest: the stored wallet never contains the words, PIN or password
ok 5 - the stored wallet never contains the words, PIN or password
  ---
  duration_ms: 716.781224
  type: 'test'
  ...
# Subtest: code rules
ok 6 - code rules
  ---
  duration_ms: 0.553017
  type: 'test'
  ...
1..6
# tests 6
# suites 0
# pass 6
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 4302.898005
```

## Browser checks

```

Running 28 tests using 2 workers

  ✓   2 [w1440] › e2e/site.spec.ts:3:1 › hero: headline, three codes, no sideways scroll (533ms)
  ✓   1 [w1440] › e2e/words-leak.spec.ts:4:1 › five words never leave the screen (959ms)
  ✓   4 [w1440] › e2e/words-leak.spec.ts:29:1 › wrong code always says the same thing (3.9s)
  ✓   3 [w1440] › e2e/site.spec.ts:11:1 › tapping the codes changes the scene and stops autoplay (4.8s)
  ✓   6 [w1024] › e2e/site.spec.ts:3:1 › hero: headline, three codes, no sideways scroll (848ms)
  ✓   7 [w1024] › e2e/site.spec.ts:11:1 › tapping the codes changes the scene and stops autoplay (9.3s)
  ✓   5 [w1440] › e2e/site.spec.ts:21:1 › rob both wallets, the 72-hour slider and cancel (17.0s)
  ✓   8 [w1024] › e2e/site.spec.ts:21:1 › rob both wallets, the 72-hour slider and cancel (10.2s)
  ✓   9 [w1440] › e2e/site.spec.ts:33:1 › privacy and limits pages (11.7s)
  ✓  11 [w1440] › e2e/site.spec.ts:40:1 › site is not indexed (521ms)
  ✓  12 [w1024] › e2e/words-leak.spec.ts:4:1 › five words never leave the screen (1.0s)
  ✓  13 [w1024] › e2e/words-leak.spec.ts:29:1 › wrong code always says the same thing (3.6s)
  ✓  14 [w768] › e2e/site.spec.ts:3:1 › hero: headline, three codes, no sideways scroll (515ms)
  ✓  10 [w1024] › e2e/site.spec.ts:33:1 › privacy and limits pages (16.1s)
  ✓  16 [w1024] › e2e/site.spec.ts:40:1 › site is not indexed (410ms)
  ✓  17 [w768] › e2e/words-leak.spec.ts:4:1 › five words never leave the screen (884ms)
  ✓  15 [w768] › e2e/site.spec.ts:11:1 › tapping the codes changes the scene and stops autoplay (5.8s)
  ✓  18 [w768] › e2e/words-leak.spec.ts:29:1 › wrong code always says the same thing (3.3s)
  ✓  20 [w390] › e2e/site.spec.ts:3:1 › hero: headline, three codes, no sideways scroll (749ms)
  ✓  21 [w390] › e2e/site.spec.ts:11:1 › tapping the codes changes the scene and stops autoplay (10.4s)
  ✓  19 [w768] › e2e/site.spec.ts:21:1 › rob both wallets, the 72-hour slider and cancel (13.2s)
  ✓  22 [w390] › e2e/site.spec.ts:21:1 › rob both wallets, the 72-hour slider and cancel (12.3s)
  ✓  23 [w768] › e2e/site.spec.ts:33:1 › privacy and limits pages (20.9s)
  ✓  25 [w768] › e2e/site.spec.ts:40:1 › site is not indexed (525ms)
  ✓  26 [w390] › e2e/words-leak.spec.ts:4:1 › five words never leave the screen (784ms)
  ✓  24 [w390] › e2e/site.spec.ts:33:1 › privacy and limits pages (11.5s)
  ✓  28 [w390] › e2e/site.spec.ts:40:1 › site is not indexed (341ms)
  ✓  27 [w390] › e2e/words-leak.spec.ts:29:1 › wrong code always says the same thing (2.7s)

  28 passed (1.5m)
```

## Wallet on BNB testnet (Playwright, real transactions)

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
