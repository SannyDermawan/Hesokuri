# Hesokuri

**A crypto wallet that hides your savings when someone forces you to open it.**

Your PIN and your everyday password both open the same small balance. Five secret words, typed in the same password box, open your savings, which can only move 72 hours after you ask. ([Why not two PINs?](#why-not-two-pins)) Both balances are encrypted on BNB Chain with Zama's FHE, so a robber who looks up your address sees no balance either. *Hesokuri* is the Japanese word for money you save in secret.

**What that looks like:** Leo, our example user, has $250,300 in test money. A robber makes Leo open the wallet, first with the PIN, then with a password. Both show **$300**. The other **$250,000** never appears.

**Live demo:** https://hesokuri-liart.vercel.app (no wallet, no account) · **Wallet app:** [/app](https://hesokuri-liart.vercel.app/app) · **Trace report:** [docs/TRACE-REPORT.md](docs/TRACE-REPORT.md) · **Contract:** [Hesokuri on BscScan](https://testnet.bscscan.com/address/0xdE37F5D952Af2ea20C527bBeBeed781839a0f535)

![The live demo after tapping PIN: the robber says "Only $300?" and the phone shows a balance of $300](docs/readme/hero.jpg)

Built for the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), Zama track: Confidential Onchain Finance. It is a testnet prototype and has not been audited. Do not store real money.

## What works today

| | |
|---|---|
| Contracts on BNB testnet | 2: the real one waits **72 hours**, the demo one waits 2 minutes |
| Can the chain tell a savings action from a normal one? | We compared **30 real transactions** of 6 kinds: same input size, same 44 logs in the same order |
| The whole wallet, used on testnet from start to finish | 12 transactions: add money, send, open savings, move, cancel, recover. Run before the lock screen and the recovery sheet changed |
| Two wallets paying each other with the current app | On testnet, 24 December 2026: A sends $40, B sees it with no test BNB at all, B sends $15 back. See [the transactions](#how-bnb-chain-is-used) |
| Tests | 31 contract, key and recovery tests pass. Browser tests are in `e2e/` |
| Owner, admin, pause or upgrade in the contract | None. A test checks for it |

## 4 clicks for judges

1. [Be the robber](https://hesokuri-liart.vercel.app). Tap **PIN**, then **Everyday password**. Both show $300, read from BNB testnet. Now tap **5 secret words**.
2. Scroll down and press **Rob both wallets** to see the same robbery on a normal wallet and on Hesokuri.
3. Open [a payment](https://testnet.bscscan.com/tx/0xeab58e312258e86732bbb428b29b69b963643ad4047ad804004a3811c45dce53) and [a request to move savings](https://testnet.bscscan.com/tx/0x2f88d6b8f91072fdf8f05f78daa5bb9e03c3752017762c1b31b00f31ea6d2495) side by side. Same function, same 44 logs, and no amount in either.
4. [The trace report](docs/TRACE-REPORT.md) has all 30 transactions, and the leak we found in our own first version.

The demo runs on a public account with test money, and its codes are in this repo on purpose. If the testnet is down, the page shows a saved result and labels it "Recorded result".

## The problem

In July 2026, a man in Bali reported being held for about 30 hours and beaten until he gave up the password to his crypto account ([BaliNews](https://balinewsid.com/russian-national-alleges-kidnapping-assault-and-forced-crypto-account-access-in-bali/), [Hey Bali](https://heybali.info/news/russian-national-says-he-was-kidnapped-in-bali-and-forced-to-hand-over-crypto-credentials/)). We found four cases like this in Bali since December 2024.

Worldwide, [CertiK](https://www.certik.com/blog/intel3d-wrench-h1-2026) verified **52 physical attacks on crypto holders in the first half of 2026**, with about **$124.1 million at stake**, up from $10.5 million a year earlier.

An ordinary wallet has one door. Once it is open, everything is visible, in the app and on the blockchain.

| What happens | What Hesokuri does | What can still go wrong |
|---|---|---|
| You are forced to unlock your phone | The PIN and the everyday password open the same $300, and the screen never mentions savings | A robber who knows the app can ask for a second password |
| You are forced to send money now | Only the everyday balance can be sent at once | You can lose the everyday balance |
| You are held for hours | Savings move only 72 hours after a request | Held for longer than that, you can lose the savings |
| Your phone is taken | Your recovery sheet, 12 words on paper, cuts off the old phone and cancels every request | The sheet must not be kept at home |

These are reports by victims and police, not court findings ([sources](#sources-opened-23-december-2026)).

## How it works

| You type | It opens | When you use it |
|---|---|---|
| 6-digit PIN | Your everyday balance | Every day |
| Everyday password (5 words) | The same balance | When someone says "now the password" |
| 5 secret words | Savings | Rarely, and alone |

The app picks both sets of words. Anything else gets "Wrong code".

1. **Every wallet looks the same**, with or without savings. The phone keeps three sealed boxes of equal size, and the contract gives everyone a savings slot.
2. **Every action is the same call.** Sending, asking to move savings, cancelling and Refresh all use one function, `act`. Fields that an action does not need still go out encrypted, holding a zero or a random value.
3. **Savings wait 72 hours.** The time is fixed in the code and nobody can change it, us included.
4. **The recovery sheet is the way out.** Its 12 words, the standard kind (BIP-39), work only on the recovery screen. The lock screen never asks for them. The sheet moves the account to a new phone and cancels every pending request.

| The secret words open savings | Same robbery, two wallets | The wallet app |
|---|---|---|
| ![The demo after typing the five secret words: a safe under the water holds $250,000](docs/readme/savings.jpg) | ![After the robbery, the normal wallet lost $250,300 and Hesokuri lost $300](docs/readme/same-robbery.jpg) | ![The lock screen of the wallet app: a 6-digit PIN, and a Use password button](docs/readme/wallet.jpg) |

```mermaid
flowchart LR
  U[PIN or password<br/>5 words, two sets] --> A[Wallet app<br/>keys stay in the browser]
  A -- "encrypted amounts, tag, flags" --> C[Hesokuri contract<br/>BNB testnet]
  C -- "encrypted transfer" --> T[cUSDC test token<br/>ERC-7984]
  C -- "compare, add, select" --> Z[Zama FHE]
  Z -- "only the right key can read" --> A
```

## Why not two PINs?

One PIN for the small balance and one for the vault would be easier to remember. It fails when the robber keeps the phone. The locked codes sit in the browser's storage, so he can copy them and guess on his own computer, where no app can limit his tries.

| | Two PINs | PIN and words |
|---|---|---|
| Codes to try for the vault | 1,000,000 | About 28 billion billion (7,776^5) |
| Time to try them all, our estimate* | About 9 hours | Billions of years |
| What he learns | Whether a vault exists, and its code | The PIN and the small balance |

Ledger can link a [second PIN to hidden accounts](https://www.ledger.com/academy/passphrase-an-advanced-security-feature), but its device [resets after three wrong tries](https://www.ledger.com/academy/topics/security/ledger-pin-code-what-you-need-to-know). A browser cannot do that.

**Why an everyday password too?** Every wallet shows **Use password**, so a robber will ask for it. You need a harmless answer.

**The cost:** you have more words to remember, and a robber who knows the app can still ask for the other code. Two PINs would not stop that either.

<sub>* We measured about 0.26 seconds per guess on one core (Argon2id, 64 MiB, 3 passes) and assumed 8 cores. Faster hardware needs less time.</sub>

## What stays encrypted, and who can decrypt it

| Data | Public? | Who can open it |
|---|---|---|
| Everyday balance | No | The everyday key, opened by the PIN or either password |
| Savings balance | No | Whoever types the five secret words on your phone |
| Amount sent | No | The sender and the recipient |
| Requests to move savings, and cancels | No | Nobody. They look like any other action |
| Sender and recipient addresses | **Yes** | Everyone |
| Time of each transaction | **Yes** | Everyone |
| Amount you add | No | Nobody. A one-time address puts it in, and its key is thrown away |
| That money was added, and when | **Yes** | Everyone. Every wallet shows the same $1,000,000 of test dollars being made |
| That the recovery sheet was used (not why) | **Yes** | Everyone |

## How Zama FHE is used

Without encryption, a robber needs only your address to see every dollar.

| Need | FHE feature | Code |
|---|---|---|
| Two hidden balances | `euint64` for everyday money and for savings | [`HesokuriCore.sol`](contracts/HesokuriCore.sol), `Account` |
| Check the five secret words on chain | An encrypted 128-bit tag, compared with `FHE.eq` | `act`, step 3 |
| Never reveal "not enough money" | `FHE.le` and `FHE.select`. The action sends zero instead of failing | `act`, step 2 |
| Cancel in secret | An encrypted counter (`euint32`). Requests with an old number move nothing | `act`, step 3 and `_settle` |
| Choose everyday or savings in secret when you add money | An encrypted yes or no (`ebool`) | `deposit` |
| Read savings without leaving a trail | A new one-time key for every action | `act`, step 5 |

**The leak we found.** Zama's gateway publishes every decryption request with the address that asked. Our first version had one fixed address for reading savings, so anyone could see when savings were opened. Now every action creates a new one-time key and reads one value with it: the savings if the secret words were right, zero if not. Opening savings leaves the same kind of record as anything else. See the [trace report](docs/TRACE-REPORT.md#opening-savings-the-gateway-check).

## How BNB Chain is used

Everything runs on BNB Smart Chain testnet (chain 97).

| Contract | What it is |
|---|---|
| [`Hesokuri`](https://testnet.bscscan.com/address/0xdE37F5D952Af2ea20C527bBeBeed781839a0f535) | The real rule: savings wait 72 hours |
| [`HesokuriDemo`](https://testnet.bscscan.com/address/0x442cC1dee0453428e73A84ee794Bda3E2DEeb7b1) | The same code with a 2-minute wait, so you can watch a move finish |
| [`cUSDCMock`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama's confidential test dollar (ERC-7984) |

One run of the wallet app on `HesokuriDemo`, on 23 December 2026:

| Step | Transaction |
|---|---|
| Add money to savings | [0x80b39727…](https://testnet.bscscan.com/tx/0x80b39727c6e407874e67ff28e446485d5f4a7408588c62515b8a0e648e60d6b0) |
| Send | [0xad6c7b5e…](https://testnet.bscscan.com/tx/0xad6c7b5e368147ccc20e3c0c9f79641b933322eebed063026a7eae28a52ed5cc) |
| Open savings | [0xa9bbef7b…](https://testnet.bscscan.com/tx/0xa9bbef7b38f1644a6ab2d87d709d1fc03bc72217a3e972da745bdd88b04ad350) |
| Ask to move from savings | [0xd7f8e2ef…](https://testnet.bscscan.com/tx/0xd7f8e2ef88b36427d64d40ed03aa7f5c4905b78f3d7b90a62bff9fe8540b318a) |
| Refresh after the wait: the money moves | [0x4fc56da8…](https://testnet.bscscan.com/tx/0x4fc56da89b3adb01c67ea17e3b6250e073228ffd466acc87e2820dd3133f1423) |
| Cancel all requests | [0x10049782…](https://testnet.bscscan.com/tx/0x10049782853eec8d1a2d6aaf24bee0f8ea1976f030044f7bd2d2fed187ba6842) |
| Recovery sheet: new phone, requests cancelled | [0xa659843a…](https://testnet.bscscan.com/tx/0xa659843ad9556eadcc4ae05e12e8d1c1c7c97d12b67ad17f0993452ca795cc06) |

Two separate wallets paying each other, on 24 December 2026 (all transactions are in [docs/evidence/two-wallets.json](docs/evidence/two-wallets.json)):

| Step | Transaction |
|---|---|
| A sends $40 to B. B sees $40 with no test BNB and no transaction | [0x11f74f6e…](https://testnet.bscscan.com/tx/0x11f74f6e844d427b28606b18f83b9f465ba70fa44c8deaa11c1fcb065d1d81ac) |
| B's next action puts the $40 into the account | [0x801735e3…](https://testnet.bscscan.com/tx/0x801735e3c04911c23aaf4854816ea2b8c4cac6fc164e78b8e9e89118f0578209) |
| B sends $15 back to A | [0x7b05e306…](https://testnet.bscscan.com/tx/0x7b05e3068e02a4a8b36978e7057206f61587266ae4b37c7e98f57e87bed94edb) |

**How receiving works.** A send pays the other wallet's address in private dollars. The other wallet reads them there with its own key and shows them in the balance at once, which costs nothing. Its next action, which has a fee anyway, first puts them into the account.

## Judging criteria: where to look

| Zama track criterion | Where to look |
|---|---|
| Use case | [The problem](#the-problem), and **Rob both wallets** in the [live demo](https://hesokuri-liart.vercel.app) |
| Confidentiality design | [What stays encrypted](#what-stays-encrypted-and-who-can-decrypt-it) and the [trace report](docs/TRACE-REPORT.md) |
| Functionality | [The testnet run](#how-bnb-chain-is-used), or make your own wallet at [/app](https://hesokuri-liart.vercel.app/app) (look around for free; sending and adding money need a little free test BNB) |
| User experience | One PIN for daily use. The [demo](https://hesokuri-liart.vercel.app) needs no wallet |
| Mainnet readiness | [Run it locally](#run-it-locally), [Limits](#limits) and [Path to mainnet](#path-to-mainnet) |

## Run it locally

Requirements: Node.js 22.23 or later. No keys needed.

```sh
git clone https://github.com/SannyDermawan/Hesokuri.git
cd Hesokuri
npm ci
npm test                        # contract, trace and key tests, in Zama's local simulator
npm run build && npm start      # site and wallet on http://localhost:3000
```

The last saved test run is in [docs/TEST-REPORT.md](docs/TEST-REPORT.md).

<details>
<summary>Deploy your own copy and repeat the trace test</summary>

These need a testnet-only key in `.env.local` as `DEPLOYER_PRIVATE_KEY`. Never commit it.

```sh
npx hardhat run scripts/deploy.ts --network bscTestnet
npx hardhat run scripts/seed-demo.ts --network bscTestnet
npx hardhat run scripts/trace-report.ts --network bscTestnet
node scripts/write-trace-report.mjs
```

First remove the two addresses in `deployments/bscTestnet.json`, or `deploy.ts` skips them. Behind an HTTPS proxy, add `NODE_USE_ENV_PROXY=1` before each command.

</details>

## Limits

Hesokuri protects money, not people. It cannot stop violence.

**What no app can solve**
- A robber who knows you are rich, or knows this app, can keep pushing or ask for a second password. The app gives no sign of one, but you cannot prove there is none. Keep an everyday balance that fits your life, for example about $2,000.
- If someone gets your five secret words and holds you for more than 72 hours, you can lose the savings.
- Whoever finds the 12 words of your recovery sheet can set new codes, cut off your phone, spend the everyday balance at once and take the savings after 72 hours. During the wait you can cancel with your own copy, but so can they. Keep it in a bank box or with family.

**What we chose**
- You can lose the everyday balance. Keep only what you can afford to lose there.
- The secret words open savings straight from the lock screen, without the PIN.
- If you mix up the two sets, the savings show. The app cannot warn you, because a warning would be a sign. The savings still wait 72 hours, and you can cancel.
- If you forget the secret words, only the recovery sheet can set new ones.
- You wait 72 hours too. A fast way out for you is a fast way out for a robber.

**What this version does not do yet**
- "Cancel all" cannot stop a request whose 72 hours have already passed. It settles first.
- Each action settles at most two ready requests, so after many actions a move can take longer than 72 hours. Press Refresh again.
- If someone copies the phone's storage, they can try to guess the 6-digit PIN offline. That is why it guards only the everyday balance.
- The amount you add is hidden on testnet, because every wallet makes the same $1,000,000 of free test dollars in public and puts in an encrypted part. Real dollars cannot be made this way. On mainnet, the amount that someone turns private would show, so it needs steps of equal size or money that is already private.
- The Activity list on the phone holds only everyday payments. Money that came from savings is not in it, so a careful reader could see that the numbers do not add up.
- The times of your transactions are public. Opening savings looks like a Refresh, but a long record of openings could show a pattern.
- It depends on Zama's network, on the stablecoin issuer, and on using the official app: a modified one could leave a different trail.
- Money you received waits at your phone's address until your next action. If the phone is lost before that, the recovery sheet cannot bring that part back. Press Refresh after you receive a larger amount.
- The recovery sheet gives you a new address, so tell the people who pay you.
- A new wallet is only on the device until its first action. The recovery sheet works from then on.
- It has not been audited.

## Path to mainnet

1. Fix the first two points under "What this version does not do yet", then deploy again and repeat the trace test.
2. Get an independent audit of `HesokuriCore` and of how the app handles keys.
3. Run a private pilot on testnet with about 10 people whose wealth is public: founders, speakers, traders.
4. Move to BNB Chain mainnet. Zama's [core contracts are already there](https://docs.zama.org/protocol/addresses/mainnet/core). A confidential stablecoin is not: Zama's [token list](https://docs.zama.org/protocol/addresses/mainnet/apps) had none there on 23 December 2026.
5. Build the integration kit and offer it to existing wallets.

## Business model: a savings slot for every wallet

Competing with wallets that people already use is hard, so we want to sell to them instead. Our app is the working proof. Next, a wallet adds our contract and lock screen, and its users get a hidden savings slot without changing apps. The more ordinary wallets have one, the less it says about its owner.

- **Users** pay only network fees. A premium tier, or a fee based on savings, would reveal who has money.
- **Wallet teams** pay for integration, updates and support. The code stays open (MIT). Prices will follow our talks with them.

This is a plan. The kit is not built yet, and no wallet has agreed.

## Tech stack and layout

Solidity, Zama FHEVM, Hardhat 3, viem, Next.js 16, React 19, Three.js, Playwright.

```
contracts/     HesokuriCore (all the logic), Hesokuri (72 hours), HesokuriDemo (2 minutes)
lib/keys/      PIN and the two sets of five words (Argon2id, AES-GCM), recovery words (BIP-39)
lib/zama/      encryption and decryption through Zama's relayer
app/           the site, the wallet (app/app) and the demo API
test/, e2e/    contract, key and browser tests
scripts/       deploy, demo account, trace test
docs/          trace report, test report, research, design
```

## Sources (opened 23 December 2026)

- CertiK, *Intel3D: wrench attacks, H1 2026*, 23 July 2026: https://www.certik.com/blog/intel3d-wrench-h1-2026
- July 2026: [BaliNews](https://balinewsid.com/russian-national-alleges-kidnapping-assault-and-forced-crypto-account-access-in-bali/) and [Hey Bali](https://heybali.info/news/russian-national-says-he-was-kidnapped-in-bali-and-forced-to-hand-over-crypto-credentials/).
- October 2025: [The Jakarta Post](https://www.thejakartapost.com/indonesia/2025/10/24/popular-russian-influencer-says-he-was-kidnapped-robbed-by-compatriots-in-bali). A man reported being kidnapped and made to send about $4,600.
- July 2025: [Jakarta Globe](https://jakartaglobe.id/news/two-russians-immigration-officers-arrested-in-bali-kidnapping-and-extortion-case). A man was reportedly kidnapped and told to pay in crypto. Police arrested four suspects.
- December 2024: [Jakarta Globe](https://jakartaglobe.id/news/russian-gang-allegedly-abducts-ukrainian-steals-crypto-assets-in-bali) and [The Bali Times](https://www.thebalitimes.com/headlines/bali-police-hunt-foreigner-in-rp-3-4b-crypto-robbery/). A man was taken to a villa and forced to send about $214,000, police say.

Leo is an example character, not one of these victims.

## License and credits

Code: MIT ([LICENSE](LICENSE)). Built with [Zama FHEVM](https://docs.zama.org/protocol) (BSD-3-Clause-Clear), hash-wasm, @noble/hashes and @noble/ciphers. Font: [Mulish](https://fonts.google.com/specimen/Mulish), SIL Open Font License 1.1. Word list: [EFF Large Wordlist](https://www.eff.org/dice), CC BY 3.0 US. Scenes modelled and rendered in Blender.
