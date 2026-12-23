# Trace report: can anyone tell which action was taken?

Generated on 2026-12-23 by `scripts/trace-report.ts` (BNB testnet runs) and `scripts/write-trace-report.mjs` (this file).
Contract under test: `Hesokuri` (72 hours) at [0xdE37F5D952Af2ea20C527bBeBeed781839a0f535](https://testnet.bscscan.com/address/0xdE37F5D952Af2ea20C527bBeBeed781839a0f535), token cUSDCMock.

## Result

| Question | Answer |
|---|---|
| Do send, move, cancel, refresh and wrong tag look different on BNB testnet? | **No difference caused by the action.** Same calldata length, same number and shape of logs, same call order. Gas varies by a few units in a way that does not follow the action (see below) |
| Does opening savings leave a public record that points to savings? | **Version 1: yes. Fixed in version 2.** Zama's gateway records every user decryption request publicly with the requester address. Version 2 reads savings through a fresh one-time address per action, and the app decrypts that "peek" after every action, so every action leaves the same kind of record |
| HCU of one act | **1655160 HCU**, depth **732000**, identical for every case (local simulation; HCU depends only on the FHE operations, which are the same on testnet) |
| Is the claim "the chain does not show who uses savings" allowed? | **Yes, with the limits below** |

## BNB testnet: 30 actions, 6 cases, 5 rounds

Same account, same starting state for every case: no request had matured (the 72-hour contract), every action writes a new slot, and the case order rotated each round.

| Case | n | calldata bytes | logs | gas used | log shape variants | HCU (local) |
|---|---|---|---|---|---|---|
| send | 5 | 644 | 44 | 1240130–1272148 | 1 | 1655160 |
| send-self | 5 | 644 | 44 | 1240190–1240214 | 1 | 1655160 |
| move | 5 | 644 | 44 | 1240190–1240226 | 1 | 1655160 |
| cancel | 5 | 644 | 44 | 1240190–1240226 | 1 | 1655160 |
| refresh | 5 | 644 | 44 | 1240190–1240226 | 1 | 1655160 |
| wrong-tag | 5 | 644 | 44 | 1240178–1240226 | 1 | 1655160 |

- **Gas** across all 30 actions: 1240130–1272148. Within one case the spread is as large as between cases; the differences come from calldata bytes (zero bytes cost less, and handles and proofs are random) and do not follow the action. "send" to another address can differ once, the first time that address receives the token, because the token writes a new balance slot; that is visible anyway because the recipient address is public.
- **Logs**: every case emits the same events in the same order from the same contracts (Hesokuri, cUSDCMock, Zama ACL and executor). Distinct shapes ignoring data length: 1.
- **What stays public**: the caller (phone key), the recipient (`to`), the one-time peek address, and the time. A send to someone else shows the recipient; move, cancel and refresh all send an encrypted zero to the caller.

All transactions:

| Round | Case | Tx | Gas | Logs |
|---|---|---|---|---|
| 0 | send | [0x83a011fb…](https://testnet.bscscan.com/tx/0x83a011fb69541a8e02f7fd878bfaa47b96ab0de162e57c21ad136f46506734b4) | 1272148 | 44 |
| 0 | send-self | [0x29d85389…](https://testnet.bscscan.com/tx/0x29d8538991840be609c3b11d65f8e4f5c016db393ba03506772e85f15a616b0c) | 1240202 | 44 |
| 0 | move | [0x90c885e8…](https://testnet.bscscan.com/tx/0x90c885e81a75a50cbff0321dad080bedfe7f82e96eb8d2e4f9947bba44c5c019) | 1240202 | 44 |
| 0 | cancel | [0xad5b545b…](https://testnet.bscscan.com/tx/0xad5b545b7da3225b4dd5fc0ce7c50d8a4ef1271d7f60437c5a9a241383fc5c21) | 1240226 | 44 |
| 0 | refresh | [0x5b37c5c7…](https://testnet.bscscan.com/tx/0x5b37c5c7ab869473adf0617c7265209bbbca904a67ef8e4a1620325f5b268e7e) | 1240226 | 44 |
| 0 | wrong-tag | [0xdbfacda4…](https://testnet.bscscan.com/tx/0xdbfacda4954910257c02979a9e87681cd7d926ca66b9db7c5e3d866624fc5a93) | 1240178 | 44 |
| 1 | send-self | [0x43fb7056…](https://testnet.bscscan.com/tx/0x43fb70560e82a7e1e38106eadc597b5ed01a7396698db8e1e13108b30370c735) | 1240214 | 44 |
| 1 | move | [0x2f88d6b8…](https://testnet.bscscan.com/tx/0x2f88d6b8f91072fdf8f05f78daa5bb9e03c3752017762c1b31b00f31ea6d2495) | 1240190 | 44 |
| 1 | cancel | [0x2d4e382b…](https://testnet.bscscan.com/tx/0x2d4e382bc6dcafdeabda70f902fe464cdbd736d788e9f0ace656944bbd6977a8) | 1240190 | 44 |
| 1 | refresh | [0x21c10d39…](https://testnet.bscscan.com/tx/0x21c10d39ea97558e8d0139618dc94148b20374e97fb5e65d486f22044030e33e) | 1240226 | 44 |
| 1 | wrong-tag | [0xa655cadc…](https://testnet.bscscan.com/tx/0xa655cadc01df92567622589966c87709bf1282c18e5134384bf88ac7700a480f) | 1240202 | 44 |
| 1 | send | [0xeab58e31…](https://testnet.bscscan.com/tx/0xeab58e312258e86732bbb428b29b69b963643ad4047ad804004a3811c45dce53) | 1240226 | 44 |
| 2 | move | [0x015b7340…](https://testnet.bscscan.com/tx/0x015b73406fe331e9b13f3765eff66a23863a813454f281b93532aeee5f32d034) | 1240214 | 44 |
| 2 | cancel | [0x121fd1a6…](https://testnet.bscscan.com/tx/0x121fd1a6a53f5bc653c7f23462189887fdc11a466550affe83727cf6ee73ff9e) | 1240190 | 44 |
| 2 | refresh | [0x52b2cdbe…](https://testnet.bscscan.com/tx/0x52b2cdbe4da9fa70a11a0b3f94c8d667a6ed922aa3c4e9ff0d7944416caa30af) | 1240190 | 44 |
| 2 | wrong-tag | [0x42591803…](https://testnet.bscscan.com/tx/0x4259180371af9e122428c5ddb1c451997913663bf5c05c8f33982984725bbd9c) | 1240226 | 44 |
| 2 | send | [0x00e8118e…](https://testnet.bscscan.com/tx/0x00e8118e0ba204f46debbe169499c432bb61af85996bfe2ce688647a31317e29) | 1240178 | 44 |
| 2 | send-self | [0xa72a616c…](https://testnet.bscscan.com/tx/0xa72a616c0bf7ce546fcfca20e737577926976d91258e6aa8317a1d84fb6846fe) | 1240190 | 44 |
| 3 | cancel | [0x62802a2e…](https://testnet.bscscan.com/tx/0x62802a2e06d57a78d0aa552040019604faf82dee57874edcdac403c707c4de4a) | 1240202 | 44 |
| 3 | refresh | [0x2672caca…](https://testnet.bscscan.com/tx/0x2672caca286a28456339c9ecc1e197c294e94d3e5f55891b7bfd45013e72032c) | 1240190 | 44 |
| 3 | wrong-tag | [0xd8cd4ecd…](https://testnet.bscscan.com/tx/0xd8cd4ecd6a87c4268a6196885e64432b1eacca4c751812dcbf92c43ae99ccfb2) | 1240214 | 44 |
| 3 | send | [0xbe62d3a0…](https://testnet.bscscan.com/tx/0xbe62d3a0c757155e85e0b970a84595c1e1ee1721a21cf92d3bf66b20bb7ca82e) | 1240226 | 44 |
| 3 | send-self | [0x5bc0094b…](https://testnet.bscscan.com/tx/0x5bc0094bd3552766ed03b67da8c18bac6a252b9640efc76f61b2451d5768b682) | 1240202 | 44 |
| 3 | move | [0x609080f6…](https://testnet.bscscan.com/tx/0x609080f6245c04c758e70e2027f85a3bbd40bc12d1f08615be8473c7f6f70182) | 1240226 | 44 |
| 4 | refresh | [0x02baa7cd…](https://testnet.bscscan.com/tx/0x02baa7cd542ceb8488dd1ace2d16a37fe46ff5a3cfdcf64d0197f479059669b9) | 1240202 | 44 |
| 4 | wrong-tag | [0x8f96d2b5…](https://testnet.bscscan.com/tx/0x8f96d2b5057fa2b8f259d9ca21d33254508794e58f30809dc5aeb8aac25de719) | 1240226 | 44 |
| 4 | send | [0x994c78b4…](https://testnet.bscscan.com/tx/0x994c78b4d8b7e3767d35e7ee598f8e78b1097f2111b98fa7463bf5d229fb64ce) | 1240130 | 44 |
| 4 | send-self | [0xdb09cfb0…](https://testnet.bscscan.com/tx/0xdb09cfb013b103e1a3f70bf21d448a4ba700824befc071dc0b6c302696d8034f) | 1240202 | 44 |
| 4 | move | [0xa032b2ff…](https://testnet.bscscan.com/tx/0xa032b2ff00138d9f4463ac8ea308950ff831475cd2251574be4b94d679d22da8) | 1240202 | 44 |
| 4 | cancel | [0x7e9f2bda…](https://testnet.bscscan.com/tx/0x7e9f2bda83febea5b15cd8ddf80e421da42d2454bea5a421e7120afc1df03bbf) | 1240202 | 44 |

## Opening savings: the gateway check

Version 1 had a fixed `savingsViewer` per account. After we opened the trace account's savings, a scan of the gateway's Decryption contract (4956 logs) found our savings viewer address in a public event (tx `0x2994b9b8fefc4b0a813822b2d96c730de3eed92a8395a61ca32d0300040b4782` on chain 10901). Anyone who knows an account's savings viewer (it was public in `getAccount`) could see when savings were opened.

Version 2 (this deployment):
- No fixed savings viewer. Each `act` takes a fresh `peekViewer` and grants it a peek: savings if the tag matches, encrypted zero if not.
- The app makes a new peek key for every action and decrypts the peek after every action, with or without the five words.
- Scan of 6776 gateway logs from block 40463913 to 40470222: 29 of the 30 one-time peek addresses appear in exactly one request each; round 1 wrong-tag appears 0 times (its decryption request failed at Zama's relayer with an internal error, so nothing was recorded). The daily viewer appears 1 time(s) (the final daily check). No address that belongs to the account's savings appears, because there is none.
- A failed decryption leaves no record. In this run the one failure happened on a wrong-tag action, which reads the same as a send, so it reveals nothing about savings; the app retries a failed peek so that a pattern of failures cannot form.
- Peek results seen by the trace (five-word cases show the savings, all others show 0): send: 0; send-self: 0; move: 10000000000; cancel: 10000000000; refresh: 0; wrong-tag: 0/error: User decryption: Relayer API error [internal_server_error]: Transaction simulati. Only the holder of each one-time key can read these.

## Limits of this test

- 5 rounds per case on one account. Timing patterns of a real person (for example, opening savings at night) are not hidden by the contract.
- The app must decrypt the peek after every action. A modified app that skips it would behave differently; the contract cannot enforce what clients do off-chain.
- Settling matured requests runs a public `if` on the slot time, so gas grows a little when requests mature. Every action writes a slot, so this follows timing, not savings use.
- Gas in the local simulation differs by case (send 2246997–2266933, send-self 2246997–2266921, move 2268912–2288824, cancel 2288776–2288800, refresh 2207161–2207185, wrong-tag 2227109–2227133) because Zama's simulator stores cleartexts. On testnet this difference does not exist, as the table above shows.

## How to run it again

```sh
npx hardhat test test/Trace.local.ts                               # local HCU and shapes
NODE_USE_ENV_PROXY=1 npx hardhat run scripts/trace-report.ts --network bscTestnet
NODE_USE_ENV_PROXY=1 node scripts/write-trace-report.mjs            # rebuilds this file
```

Raw data: `docs/evidence/v2-trace-raw.json`, `docs/evidence/local-trace.json`, version 1: `docs/evidence/v1-*.json`.
