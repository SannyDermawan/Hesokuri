# Hesokuri

**A crypto wallet that hides your savings when someone forces you to open it.**

![Robbers see $300. Your savings stay hidden.](docs/hero.jpg)

Your PIN and your password both open the same small everyday balance. Five secret words open your savings, which can only move after 72 hours. Both balances are encrypted on BNB Chain with Zama's FHE, so a robber who checks the blockchain sees nothing either.

> Testnet prototype for the BNB Privacy Hackathon (Zama track: Confidential Onchain Finance). Not audited. Do not store real money.

- **Live demo:** https://hesokuri-liart.vercel.app (no wallet, no account: tap PIN, Password, 5 secret words)
- **Wallet app:** https://hesokuri-liart.vercel.app/app (BNB testnet, test money)
- **Contracts:** [Hesokuri, 72 hours](https://testnet.bscscan.com/address/0xdE37F5D952Af2ea20C527bBeBeed781839a0f535) · [HesokuriDemo, 2 minutes](https://testnet.bscscan.com/address/0x442cC1dee0453428e73A84ee794Bda3E2DEeb7b1)

## The problem

In July 2026, a man in Bali reported being held for about 30 hours and beaten until he gave up the password to his crypto account ([BaliNews](https://balinewsid.com/russian-national-alleges-kidnapping-assault-and-forced-crypto-account-access-in-bali/), [Hey Bali](https://heybali.info/news/russian-national-says-he-was-kidnapped-in-bali-and-forced-to-hand-over-crypto-credentials/)).

It is not the only report. We found four cases in Bali since December 2024 in which the attackers reportedly wanted crypto, for example a man taken to a villa and forced to send about $214,000, police say ([Jakarta Globe](https://jakartaglobe.id/news/russian-gang-allegedly-abducts-ukrainian-steals-crypto-assets-in-bali)), and a man who reported being kidnapped and made to send about $4,600 ([The Jakarta Post](https://www.thejakartapost.com/indonesia/2025/10/24/popular-russian-influencer-says-he-was-kidnapped-robbed-by-compatriots-in-bali)). Worldwide, [CertiK](https://www.certik.com/blog/intel3d-wrench-h1-2026) verified **52 physical attacks on crypto holders in the first half of 2026**, with about **$124.1 million at stake**, up from $10.5 million a year earlier. These are reports by victims and police, not court findings.

An ordinary wallet has one door. Once it is open, everything is visible, in the app and on the blockchain, where anyone can check the balance of an address.

The Japanese have a word for money you keep in secret: *hesokuri*. We built a wallet that works like that. "Leo", used below, is an example character, not one of the victims.

## How Hesokuri answers it

| What happened | Hesokuri's answer | The limit |
|---|---|---|
| The victim is forced to open the phone and give the password | PIN and password open the same $300 | A robber who knows the victim is rich can keep pushing |
| The victim is forced to send money right away | Only the everyday balance can be sent at once | The everyday balance can still be lost |
| The victim is held for hours, up to 30 | Savings move only 72 hours after a request | Held longer than that, the savings can be lost |
| The phone is taken | The recovery sheet cuts off the old phone and cancels requests | The sheet must not be kept at home |

## Try it in 60 seconds

1. Open https://hesokuri-liart.vercel.app. You are the robber.
2. Tap **PIN**, then **Password**. Both show $300, read live from BNB testnet.
3. Tap **5 secret words**. The safe opens: $250,000.
4. Scroll: rob both wallets, drag the 72 hours, check the blockchain.

## How it works

| You type | It opens | Used |
|---|---|---|
| 6-digit PIN | Everyday money | Every day |
| Password | The same everyday money | Instead of the PIN |
| 5 secret words | Savings | Rarely |

- **One action for everything.** Sending, asking to move savings, cancelling and Refresh all call `act(accountId, to, peekViewer, encAmount, encMove, encTag, encCancel, proof)`. Unused fields are encrypted zeros. Every call writes one request slot and settles up to two that have waited long enough.
- **72 hours, in code.** `Hesokuri` waits `72 hours`, `HesokuriDemo` waits `2 minutes`; both share `HesokuriCore` and only a pure `_delay()` differs. No owner, admin, pause, upgrade or setter (a test checks the ABI).
- **Secret branches.** Wrong tag, not enough money, cancelled request: all handled with `FHE.select`. Nothing reverts with a message that depends on a balance; the action just moves zero.
- **Reading savings without leaving a trail.** Zama's gateway records every decryption request publicly with the requesting address. So there is no fixed savings viewer: each action grants a fresh one-time `peekViewer` a "peek", the savings if the five-word tag matches and an encrypted zero otherwise, and the app decrypts the peek after every action. See the [trace report](docs/TRACE-REPORT.md).
- **Keys on the phone.** Two locked copies of the same everyday keys (Argon2id, AES-GCM), one under the PIN and one under the password. The five words are never stored; the app turns them into the savings tag with Argon2id and forgets them.

## What is encrypted, and who can open it

| Data | Public? | Who can open it |
|---|---|---|
| Everyday balance | No | The daily viewer key, opened by PIN or password |
| Savings balance | No | Only through a peek, which shows it only to the holder of the five words |
| Amount sent | No | The recipient and the sender |
| Requests to move savings, and cancels | No | Nobody in the everyday view |
| Sender and recipient addresses | **Yes** | Everyone |
| Time of each transaction | **Yes** | Everyone |
| Amount when plain USDC is wrapped into the private token | **Yes** | Everyone |
| That keys were replaced with the recovery sheet (not why) | **Yes** | Everyone |

## Why FHE has to be there

Without encryption, a robber only needs the wallet address to see every dollar, and moving savings would be a visible transaction of its own. Zama's FHE lets the contract compare and move encrypted amounts (`FHE.le`, `FHE.select`, `FHE.eq` on a 128-bit tag, encrypted epochs for cancels, per-balance access) without revealing them. Remove it, and the savings are public again.

## Proof

| What | Where |
|---|---|
| Contracts on BNB testnet | `Hesokuri` [0xdE37…f535](https://testnet.bscscan.com/address/0xdE37F5D952Af2ea20C527bBeBeed781839a0f535), `HesokuriDemo` [0x442c…b7b1](https://testnet.bscscan.com/address/0x442cC1dee0453428e73A84ee794Bda3E2DEeb7b1), token [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |
| Every action on testnet, with links | [docs/TRACE-REPORT.md](docs/TRACE-REPORT.md) |
| Trace comparison and the gateway check | [docs/TRACE-REPORT.md](docs/TRACE-REPORT.md) |
| Test results, as they came | [docs/TEST-REPORT.md](docs/TEST-REPORT.md) |
| Research notes | [docs/RESEARCH.md](docs/RESEARCH.md) |

One run of the real wallet app on `HesokuriDemo` (2-minute wait), driven by Playwright on 2026-12-23 ([docs/evidence/wallet-e2e-run1.json](docs/evidence/wallet-e2e-run1.json)):

| Action | Transaction |
|---|---|
| Add money to savings | [0x80b39727…](https://testnet.bscscan.com/tx/0x80b39727c6e407874e67ff28e446485d5f4a7408588c62515b8a0e648e60d6b0) |
| Send | [0xad6c7b5e…](https://testnet.bscscan.com/tx/0xad6c7b5e368147ccc20e3c0c9f79641b933322eebed063026a7eae28a52ed5cc) |
| Open savings (looks like Refresh) | [0xa9bbef7b…](https://testnet.bscscan.com/tx/0xa9bbef7b38f1644a6ab2d87d709d1fc03bc72217a3e972da745bdd88b04ad350) |
| Ask to move from savings | [0xd7f8e2ef…](https://testnet.bscscan.com/tx/0xd7f8e2ef88b36427d64d40ed03aa7f5c4905b78f3d7b90a62bff9fe8540b318a) |
| Refresh: the move settles after the wait | [0x4fc56da8…](https://testnet.bscscan.com/tx/0x4fc56da89b3adb01c67ea17e3b6250e073228ffd466acc87e2820dd3133f1423) |
| Cancel all requests | [0x10049782…](https://testnet.bscscan.com/tx/0x10049782853eec8d1a2d6aaf24bee0f8ea1976f030044f7bd2d2fed187ba6842) |
| Recovery sheet: new phone, requests cancelled | [0xa659843a…](https://testnet.bscscan.com/tx/0xa659843ad9556eadcc4ae05e12e8d1c1c7c97d12b67ad17f0993452ca795cc06) |

## Limits

Hesokuri protects money, not people. It cannot stop violence.

| Limit | Status | What you can do |
|---|---|---|
| A robber who knows you are rich can keep pushing | The app cannot solve this | Keep an everyday balance that fits your life, for example about $2,000 |
| You cannot prove your money is all gone | The app cannot solve this | Same as above |
| The everyday balance can be lost | By design | Keep only what you can lose there |
| You wait 72 hours too | By design: a fast way out for you is one for him too | Keep emergency money outside savings; ask three days ahead |
| Five words handed over and held more than 72 hours | The app cannot solve this | None |
| Phone and every code taken | Reduced by the recovery sheet | Use the sheet before 72 hours pass |
| The recovery sheet is found | The risk remains | Keep it in a bank box or with family |
| You forget the five words | Reduced by the recovery sheet | Keep the sheet safe |
| The first deposit amount is public | Reduced by private transfers after it | Deposit in steps |
| "Cancel all" cannot stop a request whose 72 hours have already passed: it settles first | By design of this version | Cancel, or use the sheet, before 72 hours pass |
| Each action settles at most two ready requests, so after many actions a move can wait longer than 72 hours | Known, this version | Press Refresh again |
| The app must decrypt a peek after every action | A modified app could behave differently | Use the official app |
| It depends on Zama's network and the stablecoin issuer | Acknowledged | Do not keep everything in one place |
| Not audited | Testnet only | Do not use real money |

## Run it from zero

Requirements: Node.js 22.23 or later.

```sh
git clone https://github.com/SannyDermawan/Hesokuri.git
cd Hesokuri
npm ci
npx hardhat test                 # contract rules in Zama's local simulator
node --test --experimental-strip-types test/keys.test.ts
npm run build && npm start       # site and wallet on http://localhost:3000
```

Testnet scripts (need a testnet-only key in `.env.local` as `DEPLOYER_PRIVATE_KEY`, never committed):

```sh
npx hardhat run scripts/deploy.ts --network bscTestnet
NODE_USE_ENV_PROXY=1 npx hardhat run scripts/seed-demo.ts --network bscTestnet
NODE_USE_ENV_PROXY=1 npx hardhat run scripts/trace-report.ts --network bscTestnet
NODE_USE_ENV_PROXY=1 node scripts/write-trace-report.mjs
```

`NODE_USE_ENV_PROXY=1` is only needed behind an HTTPS proxy.

## Mainnet plan

1. Independent audit of `HesokuriCore` and the app's key handling.
2. A small private pilot on testnet with people whose identity is public (founders, speakers, traders).
3. Mainnet once Zama's protocol is live on BNB Chain, with a confidential stablecoin.
4. Offer the module to existing wallets: Hesokuri is useful from the first user, and hiding gets stronger as more wallets have a savings slot.

## License and credits

Code: MIT ([LICENSE](LICENSE)). Built with [Zama FHEVM](https://docs.zama.org/protocol) (`@fhevm/solidity`, `@fhevm/sdk`, BSD-3-Clause-Clear), Hardhat, viem, Next.js, React, Three.js, hash-wasm (Argon2id), @noble/hashes and @noble/ciphers. Font: [Mulish](https://fonts.google.com/specimen/Mulish), SIL Open Font License 1.1. Word list: [EFF Large Wordlist](https://www.eff.org/dice), CC BY 3.0 US. Scenes modelled and rendered in Blender (Cycles, OpenImageDenoise).

## Sources

All opened on 23 December 2026.

- CertiK, *Intel3D: wrench attacks, H1 2026*, published 23 July 2026: https://www.certik.com/blog/intel3d-wrench-h1-2026
- BaliNews, 9 July 2026: https://balinewsid.com/russian-national-alleges-kidnapping-assault-and-forced-crypto-account-access-in-bali/
- Hey Bali, July 2026: https://heybali.info/news/russian-national-says-he-was-kidnapped-in-bali-and-forced-to-hand-over-crypto-credentials/
- Jakarta Globe (December 2024 case): https://jakartaglobe.id/news/russian-gang-allegedly-abducts-ukrainian-steals-crypto-assets-in-bali
- The Bali Times (December 2024 case): https://www.thebalitimes.com/headlines/bali-police-hunt-foreigner-in-rp-3-4b-crypto-robbery/
- The Jakarta Post, 23 October 2025: https://www.thejakartapost.com/indonesia/2025/10/24/popular-russian-influencer-says-he-was-kidnapped-robbed-by-compatriots-in-bali
- Jakarta Globe (July 2025 case): https://jakartaglobe.id/news/two-russians-immigration-officers-arrested-in-bali-kidnapping-and-extortion-case
