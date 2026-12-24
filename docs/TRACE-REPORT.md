# Trace report: can anyone tell which action was taken?

Generated on 2026-12-24 by `scripts/trace-report.ts` (BNB testnet runs) and `scripts/write-trace-report.mjs` (this file).
Contract under test: `Hesokuri` (72 hours) at [0x2c25fB9C8Ae1F13c51EE977D0838fB0fB4ceB94b](https://testnet.bscscan.com/address/0x2c25fB9C8Ae1F13c51EE977D0838fB0fB4ceB94b), token cUSDCMock.

## Result

| Question | Answer |
|---|---|
| Do the actions that name your own address look different on BNB testnet? They are: refresh, send to yourself, move to everyday, put into savings, cancel, wrong tag | **No.** Same calldata length, same number and shape of logs, same call order. Gas varies by a few units in a way that does not follow the action (see below) |
| Does a send look different? | **Yes, because the recipient is public.** The chain shows if the recipient has an account here (paid inside the contract) or not (the token pays the address). It does not show the amount, and it says nothing about savings |
| Does opening savings leave a public record that points to savings? | **Version 1: yes. Fixed since version 2.** Zama's gateway records every user decryption request publicly with the requester address. Since version 2 the contract shows savings through a fresh one-time address per action, and the app decrypts that "peek" after every action, so every action leaves the same kind of record |
| HCU of one act | **1650128 HCU**, depth **974000**, identical for every action on your own address. A send to an address without an account costs 2178160 (local simulation; HCU depends only on the FHE operations, which are the same on testnet) |
| Is the claim "the chain does not show who uses savings" allowed? | **Yes, with the limits below** |

## BNB testnet: 40 actions, 8 cases, 5 rounds

Same account, same starting state for every case: no request had matured (the 72-hour contract), every action writes a new slot, and the case order rotated each round.

| Case | n | calldata bytes | logs | gas used | log shape variants | HCU (local) |
|---|---|---|---|---|---|---|
| send | 5 | 708 | 49–50 | 1363312–1420645 | 2 | 2178160 |
| send-user | 5 | 708 | 40 | 1127123–1129171 | 1 | 1650128 |
| send-self | 5 | 708 | 40 | 1161799–1161823 | 1 | 1650128 |
| move | 5 | 708 | 40 | 1161799–1161823 | 1 | 1650128 |
| save | 5 | 708 | 40 | 1161799–1161823 | 1 | 1650128 |
| cancel | 5 | 708 | 40 | 1161775–1161823 | 1 | 1650128 |
| refresh | 5 | 708 | 40 | 1161799–1161811 | 1 | 1650128 |
| wrong-tag | 5 | 708 | 40 | 1161763–1161811 | 1 | 1650128 |

- **Gas** across the 30 actions on the own address: 1161763–1161823. Within one case the spread is as large as between cases; the differences come from calldata bytes (zero bytes cost less, and handles and proofs are random) and do not follow the action. "send" goes to an address without an account and calls the token, so it costs more; "send-user" goes to another account and stays inside the contract. Both are visible anyway because the recipient address is public. All actions together: 1127123–1420645.
- **Logs**: every action on the own address emits the same events in the same order from the same contracts (Hesokuri, Zama ACL and executor). Distinct shapes ignoring data length: 1.
- **What stays public**: the caller (phone key), the recipient (`to`), the one-time peek address, and the time. A send to someone else shows the recipient; move, save, cancel and refresh all send an encrypted zero to the caller.

All transactions:

| Round | Case | Tx | Gas | Logs |
|---|---|---|---|---|
| 0 | send | [0x4ac5f930…](https://testnet.bscscan.com/tx/0x4ac5f930a3690bb6baaa526dff20a813f67ef5d31d9e9e1cc68f05a779bdf0ef) | 1420645 | 50 |
| 0 | send-user | [0x0a05baef…](https://testnet.bscscan.com/tx/0x0a05baef77e6725e7f22ec48e76bc0e471d9bd60b15e37bed3b47d5e8d799472) | 1127123 | 40 |
| 0 | send-self | [0x4e189638…](https://testnet.bscscan.com/tx/0x4e18963840d196bd4cb61d67b44e69edf6e0fe0564bae18e08a74d7520767a47) | 1161811 | 40 |
| 0 | move | [0xc6a76bfb…](https://testnet.bscscan.com/tx/0xc6a76bfb0b17d939bb39f561acf2228d8db946ce68bc4c99142534edad232d2f) | 1161811 | 40 |
| 0 | save | [0x86e75746…](https://testnet.bscscan.com/tx/0x86e75746daed9e951a5ba0199afe18f27255366adb7c4685baea99bc19da2e94) | 1161799 | 40 |
| 0 | cancel | [0xbc875d95…](https://testnet.bscscan.com/tx/0xbc875d959a59726e94ab8bd05ef91ef9713591322b003c5a87c8fbb3f2a5b444) | 1161811 | 40 |
| 0 | refresh | [0x7ad593b9…](https://testnet.bscscan.com/tx/0x7ad593b903ee384d7c67e858696bb7674e22b172440fa5c148113e8d8ad3c17f) | 1161811 | 40 |
| 0 | wrong-tag | [0xfe32f549…](https://testnet.bscscan.com/tx/0xfe32f5490a79eefb78b89d231a22d78f7b26df6687d435f01b73de959fbf94b2) | 1161763 | 40 |
| 1 | send-user | [0xc8bfbb37…](https://testnet.bscscan.com/tx/0xc8bfbb373bb496ad4f6cf3e4fc66b4b440eca8115cf72625a23f0a667f30595b) | 1129159 | 40 |
| 1 | send-self | [0x7b21757e…](https://testnet.bscscan.com/tx/0x7b21757e6abc6922870cb1fd6289ba3374a2d5d19812bf3315b06268496f9651) | 1161823 | 40 |
| 1 | move | [0x955ffafd…](https://testnet.bscscan.com/tx/0x955ffafd255fa64f30d8b24c85a1bd6e7392e462fbc39e1f3cdaa217c687d9d8) | 1161799 | 40 |
| 1 | save | [0xb4372705…](https://testnet.bscscan.com/tx/0xb43727054ddcdbdf53c15b9b45d11d76e596a921b0e44ef4c6e7a37810f57f80) | 1161823 | 40 |
| 1 | cancel | [0x74681a80…](https://testnet.bscscan.com/tx/0x74681a807714fddcfac16664bb6e916f32c327f6631c87076e19c5b68bde82d1) | 1161799 | 40 |
| 1 | refresh | [0xc18faea1…](https://testnet.bscscan.com/tx/0xc18faea165cbf178d95b7deb6d8867891d00e583146e4d49464fc8267d89bae5) | 1161799 | 40 |
| 1 | wrong-tag | [0x88f65863…](https://testnet.bscscan.com/tx/0x88f658638c515f6627d4db33208e470a84d7875dacac01632a27f9d829143833) | 1161763 | 40 |
| 1 | send | [0x6376b7a5…](https://testnet.bscscan.com/tx/0x6376b7a5df114a3f3a8892c1351084268ab99fe068d78de265ad8b76f3d86fe1) | 1363336 | 49 |
| 2 | send-self | [0x21a08a73…](https://testnet.bscscan.com/tx/0x21a08a73b3b6b0484b5cd2219d8393e5215265546c2833c927754cec2aa827f8) | 1161799 | 40 |
| 2 | move | [0x333d6f82…](https://testnet.bscscan.com/tx/0x333d6f8297615838b4e4b017b6647cb7ae790ebc51e0d115e478a95f5125f27d) | 1161823 | 40 |
| 2 | save | [0x5c30f7c6…](https://testnet.bscscan.com/tx/0x5c30f7c6da0a8ae7b33f430c15bcf9bae2ea88b9592b44fd1dc9469024cfcff3) | 1161811 | 40 |
| 2 | cancel | [0xcaa040e2…](https://testnet.bscscan.com/tx/0xcaa040e27f88fe34fbfe8622add7a4110b8053b95b1ea66a3598a36bfba5a2a4) | 1161775 | 40 |
| 2 | refresh | [0x847358d5…](https://testnet.bscscan.com/tx/0x847358d56ae631890ea31f5b7f991cc22b9a45e07ce5c6d7bad616bbd0784e2e) | 1161799 | 40 |
| 2 | wrong-tag | [0x54a15d02…](https://testnet.bscscan.com/tx/0x54a15d02b0fae8f3369e4e09c0423cbc13d80666fdd1886666eabe5dd945d4aa) | 1161811 | 40 |
| 2 | send | [0xcc294c8d…](https://testnet.bscscan.com/tx/0xcc294c8dc5d7ed056f18e052f2124bb846d22f4c931d687e1dfdfaa62f8745fa) | 1363312 | 49 |
| 2 | send-user | [0x31fe0919…](https://testnet.bscscan.com/tx/0x31fe0919f2b977619b742cd47dbd2a4bb53776424f04fdf5f6d0e84254946c9b) | 1129171 | 40 |
| 3 | move | [0x16a649d8…](https://testnet.bscscan.com/tx/0x16a649d897df0469e08b97f0b002b50051bcb2e0f54b74f300d07bb89d6037ac) | 1161823 | 40 |
| 3 | save | [0x8ea2d384…](https://testnet.bscscan.com/tx/0x8ea2d38495bb849ff59b74f64e61a81a84fb763d3ee4c86f2857db49bca0de48) | 1161823 | 40 |
| 3 | cancel | [0x472f6dbe…](https://testnet.bscscan.com/tx/0x472f6dbe1e425537fe33b47cdcc1d246c57fed4ef2970bd4b1ff9fedc88c7aeb) | 1161787 | 40 |
| 3 | refresh | [0x10114597…](https://testnet.bscscan.com/tx/0x10114597555ab913e3823512ea995c9badaeff7fc726d9c92a59ea340ed63ed9) | 1161811 | 40 |
| 3 | wrong-tag | [0x12f27210…](https://testnet.bscscan.com/tx/0x12f2721080f124aeebbbfc3deee8b8bdbeb1871a57f9983f82888f5778ad50a6) | 1161771 | 40 |
| 3 | send | [0x4ccb9748…](https://testnet.bscscan.com/tx/0x4ccb9748e0911da33ee697e9b3622777c07c531bda897b70ecbe21ca21cf12bf) | 1363312 | 49 |
| 3 | send-user | [0x7a56b1eb…](https://testnet.bscscan.com/tx/0x7a56b1eb25eba70ce58beba16d926d42a26f98cd7780880bdc2915ebd6290590) | 1129159 | 40 |
| 3 | send-self | [0x72dbe08c…](https://testnet.bscscan.com/tx/0x72dbe08cd5f36977c88661ac5689e8110606f120a2075b9ca973263ada30a2a5) | 1161823 | 40 |
| 4 | save | [0xe9820cf8…](https://testnet.bscscan.com/tx/0xe9820cf899898d9dac084118b28a69eaae668b298cebcac1735a3ee4efade40c) | 1161811 | 40 |
| 4 | cancel | [0x7f8f4ace…](https://testnet.bscscan.com/tx/0x7f8f4ace92fa05cb54d6e7f5d5cb7f9f24376ab421ab99d525bfb9cd90665e88) | 1161823 | 40 |
| 4 | refresh | [0x8d489309…](https://testnet.bscscan.com/tx/0x8d4893098186c3bfc1766a566978e3ce36b682fa9df1cd2e6aa1e048f0b86273) | 1161811 | 40 |
| 4 | wrong-tag | [0x4fc664de…](https://testnet.bscscan.com/tx/0x4fc664de9530d5d50260f0aae1e35be5ebddda8d4f8aaabb4efcaa13e655e152) | 1161811 | 40 |
| 4 | send | [0xeb934e4b…](https://testnet.bscscan.com/tx/0xeb934e4bdea60ad67c7a771333d860a61e78d6bf3cf90eefcf45ab87a47f201b) | 1363360 | 49 |
| 4 | send-user | [0x28578409…](https://testnet.bscscan.com/tx/0x285784095a426292be38df3d024a2f7b63b02f752a8ebd7240a2e1d744e3dab8) | 1129171 | 40 |
| 4 | send-self | [0xc344018d…](https://testnet.bscscan.com/tx/0xc344018d71b3abc6bab8746bf6637c16a05e2c2a6770c3ce93bd1c21234d755d) | 1161799 | 40 |
| 4 | move | [0x0bb0cf3c…](https://testnet.bscscan.com/tx/0x0bb0cf3cb648a7b9f3caf4f8770a2c05a9c79ffb3724456a0af3f89b434562df) | 1161811 | 40 |

## Opening savings: the gateway check

Version 1 had a fixed `savingsViewer` per account. After we opened the trace account's savings, a scan of the gateway's Decryption contract (4956 logs) found our savings viewer address in a public event (tx `0x2994b9b8fefc4b0a813822b2d96c730de3eed92a8395a61ca32d0300040b4782` on chain 10901). Anyone who knows an account's savings viewer (it was public in `getAccount`) could see when savings were opened.

Since version 2, and in version 3 (this deployment):
- No fixed savings viewer. Each `act` takes a fresh `peekViewer` and grants it a peek: savings if the tag matches, encrypted zero if not.
- The app makes a new peek key for every action and decrypts the peek after every action, with or without the five words.
- Scan of 3212 gateway logs from block 40636682 to 40640746: 40 of the 40 one-time peek addresses appear in exactly one request each. The daily viewer appears 1 time(s) (the final daily check). No address that belongs to the account's savings appears, because there is none.
- A failed decryption leaves no record. In this run the one failure happened on a wrong-tag action, which reads the same as a send, so it reveals nothing about savings; the app retries a failed peek so that a pattern of failures cannot form.
- Peek results seen by the trace (five-word cases show the savings, all others show 0): send: 0; send-user: 0; send-self: 0; move: 10000000000/10001000000/10002000000/10003000000/10005000000; save: 10001000000/10002000000/10003000000/10004000000/10005000000; cancel: 10001000000/10002000000/10003000000/10004000000/10005000000; refresh: 0; wrong-tag: 0. Only the holder of each one-time key can read these.

## Recovery and money from outside

- Asking with the recovery sheet, stopping it, replacing the sheet and finishing are separate public calls. Every wallet has the same ones, and every account has a words key and a savings slot from the first day, used or not. So they show that keys were replaced, not that savings exist.
- Plain test dollars from an ordinary wallet are public: amount, sender and receiver. The app puts them into the account before the next action, with whichever code the wallet was opened, and always into everyday money.

## Limits of this test

- 5 rounds per case on one account. Timing patterns of a real person (for example, opening savings at night) are not hidden by the contract.
- The app must decrypt the peek after every action. A modified app that skips it would behave differently; the contract cannot enforce what clients do off-chain.
- Settling matured requests runs a public `if` on the slot time, so gas grows a little when requests mature. Every action writes a slot, so this follows timing, not savings use.
- Gas in the local simulation differs by case (send 2590122–2610046, send-to-user 2128748–2150660, send-self 2207276–2227212, move 2267003–2286903, save 2267015–2286903, cancel 2286855–2286879, refresh 2187340–2187364, wrong-tag 2207276–2207312) because Zama's simulator stores cleartexts. On testnet this difference does not exist, as the table above shows.

## How to run it again

```sh
npx hardhat test test/Trace.local.ts                               # local HCU and shapes
NODE_USE_ENV_PROXY=1 npx hardhat run scripts/trace-report.ts --network bscTestnet
NODE_USE_ENV_PROXY=1 node scripts/write-trace-report.mjs            # rebuilds this file
```

Raw data: `docs/evidence/v3-trace-raw.json`, `docs/evidence/local-trace.json`, version 1: `docs/evidence/v1-*.json`.
