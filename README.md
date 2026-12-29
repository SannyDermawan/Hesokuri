# Hesokuri

**Robbers see only your everyday money. Your savings stay hidden, even on-chain.**

Hesokuri is a crypto wallet for the moment someone forces you to open it. It is a web app that runs in your phone's browser. Your 6-digit PIN and your 5 everyday words open the same small balance. Your 5 secret words look just like the everyday ones and go in the same box, but they open your savings. Nothing shows that there is more:

- **On the screen.** The everyday wallet and the savings wallet have the same screens, buttons and Settings ([picture](#how-it-works)). Only the balance differs. You can even skip the 5 secret words, and the phone looks the same either way.
- **On the blockchain.** Both balances are encrypted on BNB Chain with Zama's FHE, every wallet has a savings slot, and saving, moving and cancelling look like any other action. A robber who looks up your address sees no balance and no sign of savings.

**What that looks like:** Leo, an example user, has $250,300 in test money. A robber makes Leo open the wallet, first with the PIN, then with 5 words. Both show **$300**, read from BNB testnet in the demo. The other **$250,000** never appears.

**If the robber gets more than that:** savings can only move 72 hours after you ask. Once you are safe, you cancel with your 5 secret words and either your phone or your backup paper. A stolen phone is cut off at once, and a thief with only your backup paper has to wait 7 days, and you can stop the request. ([Why not two PINs?](#why-not-two-pins)) It is built against a robbery that lasts hours and against anyone who reads the blockchain, not against someone who holds you for more than 72 hours and has your 5 secret words. *Hesokuri* is the Japanese word for money you save in secret.

**Demo video (2:55):** https://youtu.be/aY2FYINFHvY · **Live demo:** https://hesokuri-liart.vercel.app (no wallet, no account) · **Wallet app:** [/app](https://hesokuri-liart.vercel.app/app) · **Trace report:** [docs/TRACE-REPORT.md](docs/TRACE-REPORT.md) · **Plain-text summary:** [llms.txt](https://hesokuri-liart.vercel.app/llms.txt) · **Contract:** [Hesokuri on BscScan](https://testnet.bscscan.com/address/0x2c25fB9C8Ae1F13c51EE977D0838fB0fB4ceB94b)

![The live demo after tapping PIN: the robber says "Only $300?" and the phone shows a balance of $300](docs/readme/hero.jpg)

Built for the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), Zama track: Confidential Onchain Finance. It is a testnet prototype and has not been audited. Do not store real money.

## What works today

| | |
|---|---|
| Can the chain tell a savings action from a normal one? | No. I ran **40 real transactions** in 8 cases. The **30** that stay inside your own wallet (6 kinds, savings moves and cancels included) have the same input size, the same 40 logs in the same order, and gas within 60 units of each other. The other 10 are sends to another person, which differ only because the recipient is public |
| Do both wallets look the same? | I compared the page code of 8 screens: home, Send, Review, Receive, Add money, Activity, Settings and the lock screen. Only the amounts and the address I typed differ. A [testnet run](docs/evidence/same-wallet.json) on 25 December 2026 sends, cancels and moves money in both. [What can still differ](#limits) |
| Contracts on BNB testnet | 2: the real one waits **72 hours**, the demo one waits 30 seconds |
| Paying, saving and recovery on testnet | Run on 24 December 2026: a thief with the 12 backup words is stopped, and a savings move finishes after the wait of the earlier demo contract (2 minutes). See [the proof](#proof-a-thief-with-the-recovery-paper-is-stopped) |
| Tests | 72 contract, trace, key, recovery and gift tests pass. Browser tests are in `e2e/` |
| Owner, admin, pause or upgrade in the contract | None. A test checks for it |

## 4 clicks for judges

1. [Be the robber](https://hesokuri-liart.vercel.app). Tap **PIN**, then **5 everyday words**. Both show $300, read from BNB testnet. Now tap **5 secret words**.
2. Scroll down and press **Rob both wallets** to see the same robbery on a normal wallet and on Hesokuri.
3. Open [a Refresh](https://testnet.bscscan.com/tx/0x7ad593b903ee384d7c67e858696bb7674e22b172440fa5c148113e8d8ad3c17f) and [a request to move savings](https://testnet.bscscan.com/tx/0xc6a76bfb0b17d939bb39f561acf2228d8db946ce68bc4c99142534edad232d2f) side by side. Same function, same 40 logs, same gas, and no amount in either.
4. [The trace report](docs/TRACE-REPORT.md) has all 40 transactions, and the leak I found in my own first version.

The demo runs on a public account with test money, and its codes are in this repo on purpose. If the testnet is down, the page shows a saved result and labels it "Recorded result".

## Judging criteria: where to look

| Zama track criterion | Where to look |
|---|---|
| Use case | [The problem](#the-problem), and **Rob both wallets** in the [live demo](https://hesokuri-liart.vercel.app) |
| Confidentiality design | [How Zama FHE is used](#how-zama-fhe-is-used), [what is private and what is public](#what-is-private-and-what-is-public) and the [trace report](docs/TRACE-REPORT.md) |
| Functionality | [The proof on testnet](#proof-a-thief-with-the-recovery-paper-is-stopped), or make your own wallet at [/app](https://hesokuri-liart.vercel.app/app) (it fills itself with test BNB, $300 and $5,000 in savings, so you can try everything at once) |
| User experience | One PIN for daily use ([screens](#how-it-works)). The [demo](https://hesokuri-liart.vercel.app) needs no wallet |
| Mainnet readiness | [Run it locally](#run-it-locally), [Limits](#limits) and [Path to mainnet](#path-to-mainnet) |

## Proof: a thief with the recovery paper is stopped

Every step is a transaction on BNB testnet that you can open. A and B are two test wallets on the earlier demo contract ([`0xDCab…B5B5`](https://testnet.bscscan.com/address/0xDCab49b87138AdFba404890632F18715C99db5B5)), on 24 December 2026. There, both waits were 2 minutes. The demo contract now waits 30 seconds.

| Step | Transaction |
|---|---|
| A sends $10 to B. It lands in B's balance at once | [0x4bd8e8e3…](https://testnet.bscscan.com/tx/0x4bd8e8e3db9c64149cfd27e00d517ae0525d227e31d399bc52e3ef6ebb40a69d) |
| A opens savings and puts $25 in | [0x28f1941e…](https://testnet.bscscan.com/tx/0x28f1941e87bfd415bb341bbfa9bc392ed51d0b680f7f23940b8db48e0ddb2151), [0x4f7b0296…](https://testnet.bscscan.com/tx/0x4f7b029682f5ed2a16cfaf9a688eba5acb7bcf1c66d9868889d7efbe609cb89a) |
| A thief with only the 12 backup words asks for A's wallet | [0x89fe66c5…](https://testnet.bscscan.com/tx/0x89fe66c5607c174d4c3dda09de9698e9908fff0e368a55b741c01f50d0e5c067) |
| A stops the thief with the 5 secret words and gets new paper | [0x29bf00a2…](https://testnet.bscscan.com/tx/0x29bf00a2196c2825117eeaec3bf2c5886706263e60f1c3163def075f1539a4b2) |
| A later replaces every key at once, with the paper and the 5 secret words | [0xf2ada92f…](https://testnet.bscscan.com/tx/0xf2ada92f9e7a250c746a52e570f45df883dc2bf60cce71e0e54c4c715e644252) |
| B lost the phone and the words, and asks with the paper alone | [0x7cb1aec0…](https://testnet.bscscan.com/tx/0x7cb1aec07eaf79923a0a532fab0bae9a29a1f8116448d875775c6553c12c2dd6) |
| After the wait, B is back in on a new phone | [0xfb82be2e…](https://testnet.bscscan.com/tx/0xfb82be2e22cd3e2c08f121467052d03b3422bfdbd23e451a7465793320fca501) |
| A asks to move $5 out of savings | [0xdb83aff3…](https://testnet.bscscan.com/tx/0xdb83aff348c948257fe31807b87dab3050ac69a95423e6a714fc5313ac9c4ca4) |
| A Refresh after the wait finishes the move | [0xb1d916af…](https://testnet.bscscan.com/tx/0xb1d916af36238c0bf3152f857c1a9889e41a5c28324e85b7fc6ac8721c0b423a) |

I ran the app's code in Node, not in a browser. The last two rows are from a second run that day. The full 72-hour wait also ran on the main contract: a new wallet [asked to move $5 out of savings](https://testnet.bscscan.com/tx/0x3f67e62ebefedf6397ab469d59fc5936a2eec54cabe673bd81f4adc4c0f227e6) on 26 December 2026 at 11:02 UTC, and [a Refresh finished the move](https://testnet.bscscan.com/tx/0x5b7cc017ea17f966dae2966e68f398ec4c1f822582f1785e4edbe0b0aea8f3ae) on 29 December at 11:33 UTC. Savings went from $5,000 to $4,995 and everyday money from $300 to $305 ([both runs](docs/evidence/savings-72h.json)). A Refresh that finishes requests has more logs. That happens to everyone, because every action leaves a request, usually for zero.

All 29 transactions of the first run are in [docs/evidence/recovery-v3.json](docs/evidence/recovery-v3.json).

## The problem

In July 2026, a man in Bali reported being held for about 30 hours and beaten until he gave up the password to his crypto account ([BaliNews](https://balinewsid.com/russian-national-alleges-kidnapping-assault-and-forced-crypto-account-access-in-bali/), [Hey Bali](https://heybali.info/news/russian-national-says-he-was-kidnapped-in-bali-and-forced-to-hand-over-crypto-credentials/)). I found four cases like this in Bali since December 2024. These are reports by victims and police, not court findings ([sources](#sources-opened-23-december-2026)).

Worldwide, [CertiK](https://www.certik.com/blog/intel3d-wrench-h1-2026) verified **52 physical attacks on crypto holders in the first half of 2026**, with about **$124.1 million at stake**, up from $10.5 million a year earlier.

**Who it is for:** people whose crypto wealth is known or easy to guess, such as founders, speakers and traders.

**Leo has 10 ordinary crypto wallets. One holds almost all his money.**

1. **The robber checks them all.** He opens all 10 and finds the big one. Hesokuri opens with a small balance and shows no sign of more.
2. **Leo hides the big wallet.** He writes its 12 words on paper and removes it from his phone. But if the robber finds that paper, he can take all the money right away. In Hesokuri, even with Leo's phone and his 5 secret words, the robber has to wait 72 hours. Leo can cancel before then.
3. **The robber knows Leo is rich.** He sees only small balances, so he says: "You have more. Give me the words." With an ordinary wallet, Leo gives them and loses everything. With Hesokuri, Leo can answer: "This is all I have. I never set up secret words." Some users really do skip them, so the robber cannot tell if Leo is lying.
4. **The robber looked Leo up on the blockchain.** With an ordinary wallet, anyone can see how much Leo has. With Hesokuri, the balance is hidden. The robber can only see money that Leo moves in from his old wallet, not how much he has now. If that money is in savings, the 72 hours protect it too.

## How it works

| You type | It opens | When you use it |
|---|---|---|
| 6-digit PIN | Your everyday balance | Every day |
| 5 everyday words | The same balance | When someone says "now the 5 words" |
| 5 secret words | Savings | Rarely, and alone |

The app picks both sets of words. Anything else gets "Wrong code". Everyday money can go into savings at once. Savings can be sent only to your own address, where they arrive as everyday money after 72 hours.

The same robbery, on a normal wallet and on Hesokuri:

![After the robbery, the normal wallet lost $250,300 and Hesokuri lost $300](docs/readme/same-robbery.jpg)

The wallet app on a phone, with example amounts. The PIN opens the second screen and the 5 secret words open the third:

![Four screens of the wallet app: the PIN lock screen, the home screen with $300, the same home screen with $250,000, and the warning that someone used the 12 backup words](docs/readme/wallet.jpg)

```mermaid
flowchart LR
  U[PIN or 5 words<br/>two sets of words] --> A[Wallet app<br/>keys stay in the browser]
  A -- "encrypted amounts, tag, flags" --> C[Hesokuri contract<br/>BNB testnet]
  C -- "encrypted transfer" --> T[cUSDC test token<br/>ERC-7984]
  C -- "compare, add, select" --> Z[Zama FHE]
  Z -- "only the right key can read" --> A
```

## How Zama FHE is used

| Need | FHE feature | Code |
|---|---|---|
| Two hidden balances | `euint64` for everyday money and for savings | [`HesokuriCore.sol`](contracts/HesokuriCore.sol), `Account` |
| Check the 5 secret words on chain | An encrypted 128-bit tag, compared with `FHE.eq` | `act`, before step 1 |
| Never reveal "not enough money" | `FHE.le` and `FHE.select`. The action sends zero instead of failing | `act`, step 3 and `_send` |
| Save in secret | Every action carries an encrypted amount for savings, and it is usually zero | `act`, step 4 |
| Cancel in secret | An encrypted counter (`euint32`). Requests with an old number move nothing | `act`, step 1 and `_settle` |
| Choose everyday or savings in secret when you add money | An encrypted yes or no (`ebool`) | `deposit` |
| Read savings without leaving a trail | A new one-time key for every action | `act`, step 6 |

**The leak I found.** Zama's gateway publishes every decryption request with the address that asked. My first version had one fixed address for reading savings, so anyone could see when savings were opened. Now every action creates a new one-time key and reads one value with it: the savings if the secret words were right, zero if not. Reading savings leaves the same kind of record as anything else. See the [trace report](docs/TRACE-REPORT.md#opening-savings-the-gateway-check).

**Who can read a balance.** Only an address that the contract grants access to can ask for a balance, and the answer is encrypted again for that address's key. The decryption itself is done by Zama's threshold key network, so Hesokuri trusts Zama's network the way every app built on it does. The secret words never leave the phone; the contract only compares an encrypted tag made from them.

## What is private, and what is public

| Private | Who can read it |
|---|---|
| Everyday balance | The everyday key, opened by the PIN or either set of 5 words |
| Savings balance | Whoever types the 5 secret words on your phone |
| Amount sent to another Hesokuri wallet | The sender and the recipient |
| Moves into and out of savings, and cancels | Nobody. They look like any other action |
| Amount you add | Nobody. A one-time address puts it in, and its key is thrown away |

| Public | What everyone sees |
|---|---|
| Addresses and times | Who sent to whom, and when |
| Money to or from an ordinary wallet, such as MetaMask | The amount too. The rest of the balance stays hidden |
| Adding money | That you did it, and when. Every wallet shows the same $1,000,000 of test dollars being made |
| Recovery | That it was asked for, stopped or finished. It says nothing about savings |

## How BNB Chain is used

Everything runs on BNB Smart Chain testnet (chain 97).

| Contract | What it is |
|---|---|
| [`Hesokuri`](https://testnet.bscscan.com/address/0x2c25fB9C8Ae1F13c51EE977D0838fB0fB4ceB94b) | The real rule: savings wait 72 hours |
| [`HesokuriDemo`](https://testnet.bscscan.com/address/0x9D3280E3dCC3AaB5FF6EC637BAdA50308b9D6471) | The same code with a 30-second wait, so you can try every feature in a few minutes. On 29 December 2026 a new wallet there got its test money from the site, and $100 moved out of savings 30 seconds after it was sent ([transactions](docs/evidence/demo-30s.json)). The proof runs above used the [earlier one](https://testnet.bscscan.com/address/0xDCab49b87138AdFba404890632F18715C99db5B5), which waited 2 minutes |
| [`cUSDCMock`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Zama's confidential test dollar (ERC-7984) |

**How money moves in and out.** On testnet, a new wallet gets its first test BNB from us ([`/api/gift`](app/api/gift/route.ts), 20 wallets a day), opens its account by itself, and gets $300 to spend and $5,000 in savings, while you write down your backup words. Every wallet gets the same, also one that skipped the 5 secret words, so it tells nobody who has savings ([all transactions](docs/evidence/first-money.json)). Until the account is open it counts as an ordinary wallet. Between Hesokuri accounts, money lands in the other balance at once. Test dollars from an ordinary wallet show in your balance too, and your next action puts them to use. To an ordinary wallet, you press Send as usual. The app sees what kind of address it is, turns the private dollars back into ordinary ones, and they arrive ready to use. On testnet that took 41 seconds and about 2.3 million gas, against 1.4 million for a private send ([all transactions](docs/evidence/send-ordinary.json)).

## Why not two PINs?

One PIN for the small balance and one for the vault would be easier to remember. It fails when the robber keeps the phone. The locked codes sit in the browser's storage, so he can copy them and guess on his own computer, where no app can limit his tries.

| | Two PINs | PIN and words |
|---|---|---|
| Codes to try for the vault | 1,000,000 | About 28 billion billion (7,776^5) |
| Time to try them all, my estimate* | About 9 hours | Billions of years |
| What he learns | Whether a vault exists, and its code | The PIN and the small balance |

A hardware wallet can safely put hidden accounts behind a second PIN, because the device itself wipes after a few wrong tries. A browser cannot do that.

**Why 5 everyday words too?** Every wallet shows **Use 5 words**, so a robber will ask for them. You need a harmless answer.

**The cost:** you have more words to remember.

<sub>* I measured about 0.26 seconds per guess on one core (Argon2id, 64 MiB, 3 passes) and assumed 8 cores. Faster hardware needs less time.</sub>

## What if the phone or the paper is stolen?

Leo has $300 for every day and $250,000 in savings. The 12 backup words (also called a seed phrase) are on paper at Leo's parents' house. The 5 secret words are only in Leo's head.

![The phone is stolen: 12 backup words and 5 secret words make new keys at once. The paper is stolen: Leo stops the thief on day 3 of 7](docs/readme/stolen.jpg)

| What happens | What Leo does | How it ends |
|---|---|---|
| **The phone is stolen** | Types the 12 backup words and the 5 secret words on a new phone | The old phone is cut off at once and every key is new, the 12 backup words too. Everyday money already sent is gone. The savings are safe |
| **The phone is stolen and Leo forgot the 5 secret words** | Types the 12 backup words alone on a new phone | From that moment nothing can leave the wallet, even if the thief knows the PIN. After 7 days Leo is back in with new codes |
| **The paper is stolen** | Opens the wallet on day 3, sees the warning and stops the thief with the 5 secret words | The thief could freeze the wallet, but not take anything. The paper alone cannot try again. Leo's 12 new backup words count from day 10, and then the paper is worthless |
| **The paper is stolen and Leo does not open the wallet for 7 days** | Nothing | **The thief gets the wallet.** This risk remains |

**Why two secrets?** At first the 12 backup words were enough. A thief with the paper could lock Leo out, Leo could lock the thief out, and it never ended. Now the paper alone can only ask, and Leo has a week to say no.

**Why 7 days?** A shorter wait helps an owner who forgot the words, but also a thief whose victim is away. No way back at all would mean that a lost phone and forgotten words lose everything.

Keep the paper and the 5 secret words apart. Whoever has both can take the wallet.

## Why each part is there

Every part answers one attack or one mistake. All of these are built and tested.

| What could go wrong | What Hesokuri does about it |
|---|---|
| A robber looks for a second wallet | **One address for both balances.** A vault with its own address would show that there is a vault |
| He searches the phone's storage | **Three sealed boxes and a sealed note, always the same size**, whether you use savings or not. Every opening rewrites the whole note |
| He watches the blockchain | **One kind of action.** Sending, moving savings, cancelling and Refresh all call `act`, with every amount encrypted |
| He reads your history | **The activity list shows only everyday payments.** It says that it is not complete, and never mentions savings |
| He makes you move the savings | **A 72-hour wait**, fixed in the code. Nobody can shorten it, not even me |
| He sees how much you added | **The amount is hidden**, for now [only with test money](#limits) |
| You put the phone down unlocked | **It locks itself** after 5 minutes |
| He keeps your phone | **The phone has its own random key.** It is not made from your 12 backup words, so those words can cut the phone off |
| Your money for fees is on the lost phone | **The recovery fee is set aside** when your account opens, at an address that only the 12 backup words control |
| Someone puts the 12 backup words into MetaMask | **Your balance does not appear there.** If it did, whoever finds the paper could see and take everything at once, and the 72 hours and the 5 secret words would protect nothing |
| He looks for the 12 backup words on the phone | **They are shown once and never stored.** They exist only on your paper |
| You learn the rules too late | **Three short questions** before a new wallet opens: a stolen phone, lost words, a robber at the door |

## Limits

Hesokuri protects money, not people. It cannot stop violence. Each limit below is in one of three groups: true for any wallet, a trade-off I chose on purpose, or work not built yet. [Every limit I know about](https://hesokuri-liart.vercel.app/limits) is on the site.

**True for any wallet (no app can solve these)**
- **He can keep asking.** A robber who knows you are rich, or knows this app, can ask for a second set of 5 words. He cannot check your answer, but you cannot prove it either. Two PINs would not stop that.
- **More than 72 hours.** If someone gets your 5 secret words and holds you for longer, you can lose the savings.
- **Seven days without looking.** If a thief has your paper and you do not open the wallet for 7 days, the thief gets it. There is no notification while the app is closed.
- **Paper and words together.** Whoever has both can take the wallet at once.

**Chosen on purpose (a trade-off, not a bug)**
- **The everyday balance can be lost.** Keep only what you can afford to lose there, for example about $2,000.
- **You wait 72 hours too.** A fast way out for you is a fast way out for a robber.
- **A savings move shows its wait.** Opening either wallet shows nothing different. But savings can be sent only to your own address, and after such a send the app shows the time left, so a robber who forces a savings move sees the wait. That is the 72-hour rule doing its job.
- **Mixing up the two sets shows the savings.** The app cannot warn you, because a warning would be a sign. The savings still wait 72 hours, and you can cancel.
- **Without the 5 secret words, you cannot stop a thief** who has your paper. That is the price of skipping them.
- **New paper counts after 7 days.** Until then the old paper still works together with the 5 secret words, so that a robber with your phone cannot shut you out.

**Not built yet (planned)**
- **It has not been audited**, and it runs only on testnet.
- **The PIN can be guessed** by someone who copies the phone's storage. That is why it opens only the everyday balance.
- **Hidden deposits work only with test money.** Those are free to make. On mainnet, the amount would show when dollars are locked in and when they come out ([the plan](#path-to-mainnet)).
- **Patterns can show.** Transaction times are public, and money that came from savings is missing from the Activity list.
- **A move can take longer than 72 hours** after many actions, because each action finishes at most four requests. Press Refresh again.
- **Money from an ordinary wallet waits at your phone's address** until your next action. If the phone is lost before that, the paper cannot bring it back. The same goes for the few seconds in the middle of a send to an ordinary wallet. If only the app closes, it finishes the send the next time you open it.
- **It depends on others:** Zama's network, the stablecoin issuer, and the official app.

## Path to mainnet

1. Try this version in more browsers and on real phones.
2. Get an independent audit of `HesokuriCore` and of how the app handles keys.
3. Run a private pilot on testnet with about 10 people whose wealth is public: founders, speakers, traders.
4. Move to BNB Chain mainnet. Zama's [core contracts are already there](https://docs.zama.org/protocol/addresses/mainnet/core), but no private dollar: Zama's [list](https://docs.zama.org/protocol/addresses/mainnet/apps) has private USDT and USDC only on Ethereum (checked 26 December 2026). I plan to add one the way Zama does it there, with a wrapper that follows the ERC-7984 standard. You lock 100 USDT in a contract and get 100 private dollars, and you can swap them back at any time. It needs no money from me, because the locked USDT backs every private dollar.
5. Build the integration kit and offer it to existing wallets.

## Business model: a savings slot for every wallet

Competing with wallets that people already use is hard, so I want to sell to them instead. My app is the working proof. Next, a wallet adds my contract and lock screen, and its users get a hidden savings slot without changing apps. The more ordinary wallets have one, the less it says about its owner.

- **Users** pay only network fees. A premium tier, or a fee based on savings, would reveal who has money.
- **Wallet teams** pay for integration, updates and support. The code stays open (MIT). Prices will follow my talks with them.

This is a plan. The kit is not built yet, and no wallet has agreed.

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

## Tech stack and layout

Solidity, Zama FHEVM, Hardhat 3, viem, Next.js 16, React 19, Three.js, Playwright.

```
contracts/     HesokuriCore (all the logic), Hesokuri (72 hours), HesokuriDemo (30 seconds)
lib/keys/      PIN and the two sets of 5 words (Argon2id, AES-GCM), backup words (BIP-39)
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

Code: MIT ([LICENSE](LICENSE)). Built with [Zama FHEVM](https://docs.zama.org/protocol) (BSD-3-Clause-Clear), hash-wasm, @noble/hashes, @noble/ciphers and @noble/curves. Font: [Mulish](https://fonts.google.com/specimen/Mulish), SIL Open Font License 1.1. Word list: [EFF Large Wordlist](https://www.eff.org/dice), CC BY 3.0 US. Scenes modelled and rendered in Blender.
