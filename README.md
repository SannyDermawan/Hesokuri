# Hesokuri

**A crypto wallet that hides your savings when someone forces you to open it.**

Your PIN and your everyday password both open the same small balance. Five secret words, typed in the same password box, open your savings, which can only move 72 hours after you ask. ([Why not two PINs?](#why-not-two-pins)) Both balances are encrypted on BNB Chain with Zama's FHE, so a robber who looks up your address sees no balance either. *Hesokuri* is the Japanese word for money you save in secret.

**What that looks like:** Leo, our example user, has $250,300 in test money. A robber makes Leo open the wallet, first with the PIN, then with a password. Both show **$300**. The other **$250,000** never appears.

**Live demo:** https://hesokuri-liart.vercel.app (no wallet, no account) · **Wallet app:** [/app](https://hesokuri-liart.vercel.app/app) · **Trace report:** [docs/TRACE-REPORT.md](docs/TRACE-REPORT.md) · **Contract:** [Hesokuri on BscScan](https://testnet.bscscan.com/address/0x2c25fB9C8Ae1F13c51EE977D0838fB0fB4ceB94b)

![The live demo after tapping PIN: the robber says "Only $300?" and the phone shows a balance of $300](docs/readme/hero.jpg)

Built for the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), Zama track: Confidential Onchain Finance. It is a testnet prototype and has not been audited. Do not store real money.

## What works today

| | |
|---|---|
| Contracts on BNB testnet | 2: the real one waits **72 hours**, the demo one waits 2 minutes |
| Can the chain tell a savings action from a normal one? | We compared **30 real transactions** of 6 kinds: same input size, same 40 logs in the same order, gas within 60 units |
| Paying, saving and recovery on testnet | Run on 24 December 2026: a thief with the 12 words is stopped, and a savings move finishes after the demo's 2-minute wait. We ran the app's code in Node, not in a browser. See [the transactions](#how-bnb-chain-is-used) |
| Tests | 43 contract, trace, key and recovery tests pass. Browser tests are in `e2e/` |
| Owner, admin, pause or upgrade in the contract | None. A test checks for it |

## 4 clicks for judges

1. [Be the robber](https://hesokuri-liart.vercel.app). Tap **PIN**, then **Everyday password**. Both show $300, read from BNB testnet. Now tap **5 secret words**.
2. Scroll down and press **Rob both wallets** to see the same robbery on a normal wallet and on Hesokuri.
3. Open [a Refresh](https://testnet.bscscan.com/tx/0x7ad593b903ee384d7c67e858696bb7674e22b172440fa5c148113e8d8ad3c17f) and [a request to move savings](https://testnet.bscscan.com/tx/0xc6a76bfb0b17d939bb39f561acf2228d8db946ce68bc4c99142534edad232d2f) side by side. Same function, same 40 logs, same gas, and no amount in either.
4. [The trace report](docs/TRACE-REPORT.md) has all 40 transactions, and the leak we found in our own first version.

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
| Your phone is taken | 12 words on paper and your five secret words cut it off ([the whole story](#what-if-the-phone-or-the-paper-is-stolen)) | You can lose the everyday money before you do that |

These are reports by victims and police, not court findings ([sources](#sources-opened-23-december-2026)).

## How it works

| You type | It opens | When you use it |
|---|---|---|
| 6-digit PIN | Your everyday balance | Every day |
| Everyday password (5 words) | The same balance | When someone says "now the password" |
| 5 secret words | Savings | Rarely, and alone |

The app picks both sets of words. Anything else gets "Wrong code". Everyday money can go into savings at once. Coming back takes 72 hours.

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

## Why each part is there

Every part answers one attack or one mistake.

| What could go wrong | What Hesokuri does about it |
|---|---|
| A robber looks for a second wallet | **One address for both balances.** A vault with its own address would show that there is a vault |
| He searches the phone's storage | **Three sealed boxes of equal size**, whether you use savings or not |
| He watches the blockchain | **One kind of action.** Sending, moving savings, cancelling and Refresh all call `act`, with every amount encrypted |
| He reads your history | **The activity list shows only everyday payments.** It says that it is not complete, and never mentions savings |
| He makes you move the savings | **A 72-hour wait**, fixed in the code. Nobody can shorten it, us included |
| He sees how much you added | **The amount is hidden, on testnet only.** Every wallet makes the same $1,000,000 of test dollars in public and puts in an encrypted part |
| You put the phone down unlocked | **It locks itself** after 5 minutes |
| He keeps your phone | **The phone has its own random key.** It is not made from your 12 recovery words, so those words can cut the phone off |
| Your money for fees is on the lost phone | **The recovery fee is set aside** at your first action, at an address that only the 12 words control |
| He looks for the 12 words on the phone | **They are shown once and never stored.** They exist only on your paper |
| You learn the rules too late | **Three short questions** before a new wallet opens: a stolen phone, lost words, a robber at the door |

## What if the phone or the paper is stolen?

Leo has $300 for every day and $250,000 in savings. The 12 recovery words are on paper at Leo's parents' house. The five secret words are only in Leo's head.

| What happens | What Leo does | How it ends |
|---|---|---|
| **The phone is stolen** | Types the 12 words and the five secret words on a new phone | The old phone is cut off at once and every key is new, the 12 words too. Everyday money already sent is gone. The savings are safe |
| **The phone is stolen and Leo forgot the five words** | Types the 12 words alone on a new phone | From that moment nothing can leave the wallet, even if the thief knows the PIN. After 7 days Leo is back in with new codes |
| **The paper is stolen** | Opens the wallet on day 3, sees the warning and stops the thief with the five secret words | The thief could freeze the wallet, but not take anything. The paper alone cannot try again. Leo's 12 new words count from day 10, and then the paper is worthless |
| **The paper is stolen and Leo does not open the wallet for 7 days** | Nothing | **The thief gets the wallet.** This risk remains |

**Why two secrets?** At first the 12 words were enough. A thief with the paper could lock Leo out, Leo could lock the thief out, and it never ended. Now the paper alone can only ask, and Leo has a week to say no.

**Why 7 days?** A shorter wait helps an owner who forgot the words, but also a thief whose victim is away. No way back at all would mean that a lost phone and forgotten words lose everything.

Keep the paper and the five words apart. Whoever has both can take the wallet.

## What stays encrypted, and who can decrypt it

| Data | Public? | Who can open it |
|---|---|---|
| Everyday balance | No | The everyday key, opened by the PIN or either password |
| Savings balance | No | Whoever types the five secret words on your phone |
| Amount sent | No | The sender and the recipient |
| Moves into and out of savings, and cancels | No | Nobody. They look like any other action |
| Sender and recipient addresses | **Yes** | Everyone |
| Time of each transaction | **Yes** | Everyone |
| Amount you add | No | Nobody. A one-time address puts it in, and its key is thrown away |
| That money was added, and when | **Yes** | Everyone. Every wallet shows the same $1,000,000 of test dollars being made |
| That a recovery was asked for, stopped or finished | **Yes** | Everyone. It says nothing about savings |
| Amount sent to you from an ordinary wallet | **Yes** | Everyone. From another Hesokuri wallet it is hidden |

## How Zama FHE is used

Without encryption, a robber needs only your address to see every dollar.

| Need | FHE feature | Code |
|---|---|---|
| Two hidden balances | `euint64` for everyday money and for savings | [`HesokuriCore.sol`](contracts/HesokuriCore.sol), `Account` |
| Check the five secret words on chain | An encrypted 128-bit tag, compared with `FHE.eq` | `act`, before step 1 |
| Never reveal "not enough money" | `FHE.le` and `FHE.select`. The action sends zero instead of failing | `act`, step 3 and `_send` |
| Save in secret | Every action carries an encrypted amount for savings, and it is usually zero | `act`, step 4 |
| Cancel in secret | An encrypted counter (`euint32`). Requests with an old number move nothing | `act`, step 1 and `_settle` |
| Choose everyday or savings in secret when you add money | An encrypted yes or no (`ebool`) | `deposit` |
| Read savings without leaving a trail | A new one-time key for every action | `act`, step 6 |

**The leak we found.** Zama's gateway publishes every decryption request with the address that asked. Our first version had one fixed address for reading savings, so anyone could see when savings were opened. Now every action creates a new one-time key and reads one value with it: the savings if the secret words were right, zero if not. Opening savings leaves the same kind of record as anything else. See the [trace report](docs/TRACE-REPORT.md#opening-savings-the-gateway-check).

## How BNB Chain is used

Everything runs on BNB Smart Chain testnet (chain 97).

| Contract | What it is |
|---|---|
| [`Hesokuri`](https://testnet.bscscan.com/address/0x2c25fB9C8Ae1F13c51EE977D0838fB0fB4ceB94b) | The real rule: savings wait 72 hours |
| [`HesokuriDemo`](https://testnet.bscscan.com/address/0xDCab49b87138AdFba404890632F18715C99db5B5) | The same code with a 2-minute wait, so you can watch a move finish |
| [`cUSDCMock`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama's confidential test dollar (ERC-7984) |

Two runs on `HesokuriDemo` on 24 December 2026, where both waits are 2 minutes. All 29 transactions of the first run are in [docs/evidence/recovery-v3.json](docs/evidence/recovery-v3.json):

| Step | Transaction |
|---|---|
| A sends $10 to B. It lands in B's balance at once | [0x4bd8e8e3…](https://testnet.bscscan.com/tx/0x4bd8e8e3db9c64149cfd27e00d517ae0525d227e31d399bc52e3ef6ebb40a69d) |
| A opens savings and puts $25 in | [0x28f1941e…](https://testnet.bscscan.com/tx/0x28f1941e87bfd415bb341bbfa9bc392ed51d0b680f7f23940b8db48e0ddb2151), [0x4f7b0296…](https://testnet.bscscan.com/tx/0x4f7b029682f5ed2a16cfaf9a688eba5acb7bcf1c66d9868889d7efbe609cb89a) |
| A thief with only the 12 words asks for A's wallet | [0x89fe66c5…](https://testnet.bscscan.com/tx/0x89fe66c5607c174d4c3dda09de9698e9908fff0e368a55b741c01f50d0e5c067) |
| A stops the thief with the five secret words and gets new paper | [0x29bf00a2…](https://testnet.bscscan.com/tx/0x29bf00a2196c2825117eeaec3bf2c5886706263e60f1c3163def075f1539a4b2) |
| A later replaces every key at once, with the paper and the five words | [0xf2ada92f…](https://testnet.bscscan.com/tx/0xf2ada92f9e7a250c746a52e570f45df883dc2bf60cce71e0e54c4c715e644252) |
| B lost the phone and the words, and asks with the paper alone | [0x7cb1aec0…](https://testnet.bscscan.com/tx/0x7cb1aec07eaf79923a0a532fab0bae9a29a1f8116448d875775c6553c12c2dd6) |
| After the wait, B is back in on a new phone | [0xfb82be2e…](https://testnet.bscscan.com/tx/0xfb82be2e22cd3e2c08f121467052d03b3422bfdbd23e451a7465793320fca501) |
| A asks to move $5 out of savings | [0xdb83aff3…](https://testnet.bscscan.com/tx/0xdb83aff348c948257fe31807b87dab3050ac69a95423e6a714fc5313ac9c4ca4) |
| A Refresh after the wait finishes the move | [0xb1d916af…](https://testnet.bscscan.com/tx/0xb1d916af36238c0bf3152f857c1a9889e41a5c28324e85b7fc6ac8721c0b423a) |

The last two rows are from a second run that day, also with the app's code in Node. The full 72-hour wait has only run in local tests. A Refresh that finishes requests has more logs. That happens to everyone, because every action leaves a request, usually for zero.

**How receiving works.** Money from another Hesokuri account lands in your balance at once, and the amount stays hidden. Test dollars from an ordinary wallet, such as MetaMask, show in your balance too, but everyone can see that amount. Your next action puts them to use.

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
- If a thief has your recovery paper and you do not open the wallet for 7 days, the thief gets the wallet. The warning shows as soon as you open the app, but there is no notification while it is closed.
- Whoever has the paper and your five secret words can take the wallet at once.

**What we chose**
- You can lose the everyday balance. Keep only what you can afford to lose there.
- The secret words open savings straight from the lock screen, without the PIN.
- If you mix up the two sets, the savings show. The app cannot warn you, because a warning would be a sign. The savings still wait 72 hours, and you can cancel.
- If you skip the five secret words when you make the wallet, you cannot stop someone who has your paper.
- A thief with the paper can freeze your money once, until you stop it with your phone and the five words.
- New paper counts after 7 days. Until then the old paper still works together with the five words, so that a robber with your phone cannot shut you out.
- You wait 72 hours too. A fast way out for you is a fast way out for a robber.

**What this version does not do yet**
- Each action settles at most four ready requests, so after many actions a move can take longer than 72 hours. Press Refresh again.
- If someone copies the phone's storage, they can try to guess the 6-digit PIN offline. That is why it guards only the everyday balance.
- The amount you add is hidden on testnet, because every wallet makes the same $1,000,000 of free test dollars in public and puts in an encrypted part. Real dollars cannot be made this way. On mainnet, the amount that someone turns private would show, so it needs steps of equal size or money that is already private.
- The Activity list on the phone holds only everyday payments. Money that came from savings is not in it, so a careful reader could see that the numbers do not add up.
- The times of your transactions are public. Opening savings looks like a Refresh, but a long record of openings could show a pattern.
- It depends on Zama's network, on the stablecoin issuer, and on using the official app: a modified one could leave a different trail.
- Money from an ordinary wallet waits at your phone's address until your next action. If the phone is lost before that, the recovery paper cannot bring that part back.
- A new phone means a new address, so tell the people who pay you.
- A new wallet is only on the device until its first action. The recovery paper works from then on.
- It has not been audited.

## Path to mainnet

1. Try this version in more browsers and on real phones, and run a savings move with the full 72-hour wait on testnet.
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
