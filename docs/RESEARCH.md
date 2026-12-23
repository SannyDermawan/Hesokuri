# Research notes

Checked on 23 December 2026. Everything here was opened and read on that day unless it says otherwise.

## Hackathon rules (BNB Privacy Hackathon, Zama track)

| Item | What the page says |
|---|---|
| Track | Zama: Confidential Onchain Finance |
| Deadline | 15 January 2027, 23:59 UTC |
| Prize | 10,000 cUSDT, up to five winners (proposed 3,500 / 2,500 / 2,000 / 1,000 / 1,000, Zama may adjust) |
| Required | Working BNB testnet deployment, live web demo, contract and frontend code, documentation, 3-minute video, X thread or article |
| All submissions | Four links: code, app website, X post, video |
| Criteria | Use case, confidentiality design, functionality, user experience, mainnet readiness (no weights) |
| Judges | Not listed |
| Results | 22 January 2027 |

Source: https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon

## Zama on BNB testnet (chain 97)

From https://docs.zama.org/protocol/addresses/testnet/core.md and the `@fhevm/solidity` 0.14.9 `ZamaBscConfig`:

| Contract | Address |
|---|---|
| ACL | 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36 |
| FHEVMExecutor | 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08 |
| KMSVerifier | 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB |
| InputVerifier | 0xDd378841F0125656b97818d9d371e1027Df4c424 |
| Relayer | https://relayer.testnet.zama.org |
| Gateway (Arbitrum rollup, chain 10901) | RPC https://rpc.testnet.zama.org, Decryption 0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478 |

Apps (https://docs.zama.org/protocol/addresses/testnet/apps.md): cUSDCMock `0xbD875FBC6048461f703691793049Da082CeF9e78` (6 decimals, `wrap(to, amount)`, rate 1), underlying USDCMock `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` (public `mint(address,uint256)` on testnet). Checked on chain: both have code, the token is a proxy.

## Tooling versions used

| Package | Version | Note |
|---|---|---|
| hardhat | 3.25.0 | |
| @fhevm/hardhat-plugin-v3 | 0.14.2 | The docs ask for `^0.14`; the npm `latest` tag still points to 0.13 |
| @fhevm/solidity | 0.14.9 | |
| @fhevm/sdk | 0.14.10 | Encryption on BNB testnet needs `keyVerification` against Zama's KMS registry on Ethereum Sepolia |
| solc | 0.8.27 | Loaded from the npm `solc` package (wasm) |

## Things the docs say, and what we saw

- **ACL.** `FHE.allowThis` lets the contract reuse a handle; `FHE.allow(handle, account)` lets an account decrypt it. A handle that the contract itself is not allowed on cannot be user-decrypted, even by an allowed account (our first peek test failed exactly like that).
- **User decryption.** The KMS checks the user's EIP-712 permit and the ACL. **The Gateway is a public rollup, and every user decryption request is a public event that contains the requesting address.** We found this by scanning the Decryption contract's logs after our own requests (see `docs/TRACE-REPORT.md`). This changed our design.
- **HCU.** Limits are per transaction (global) and per dependency chain (depth). One `act` measures 1,655,160 HCU with depth 732,000 in the local simulation, the same for every case.
- **Branching.** Only `FHE.select`; no `if` or `require` on encrypted values.
- **Encrypted inputs** are bound to the contract and the sender. A proof made for another sender reverts (tested).

## OpenZeppelin confidential contracts

`@openzeppelin/confidential-contracts` 0.5.3 pins `@fhevm/solidity` 0.11.1, which does not match the 0.14 line required by the current Zama docs. We used a small ERC-7984 interface of our own (`confidentialTransfer`, `confidentialTransferFrom`, `confidentialBalanceOf`, `isOperator`) and Zama's deployed cUSDCMock, which follows ERC-7984 (`setOperator`, `wrap`).

## News and data (PRD section 4)

| Claim | Source | Checked |
|---|---|---|
| 52 verified physical attacks in H1 2026 (39 in H1 2025), about $124.1M at stake ($10.5M in H1 2025). Includes ransom demands and frozen funds, "not exclusively confirmed stolen funds". 33 in France. Home invasions 1 → 20. Published 23 July 2026 | https://www.certik.com/blog/intel3d-wrench-h1-2026 | Yes |
| July 2026, Pecatu (Bali): a man reported being intercepted on 2 July, held about 30 hours, beaten until he gave his crypto account password; a phone was taken and another taken from his villa. No suspects announced, loss not confirmed | https://balinewsid.com/russian-national-alleges-kidnapping-assault-and-forced-crypto-account-access-in-bali/ (9 July 2026) | Yes |
| December 2024, South Kuta (Bali): ambushed, taken to a villa, forced to give access to a Binance account; $214,429 (about Rp 3.5 billion) per police | https://jakartaglobe.id/news/russian-gang-allegedly-abducts-ukrainian-steals-crypto-assets-in-bali | Yes (year not on the page; other sources give December 2024) |
| October 2025, Sanur (Bali): a man reported being kidnapped and made to transfer about $4,600; three more people later demanded $1 million | https://www.thejakartapost.com/indonesia/2025/10/24/popular-russian-influencer-says-he-was-kidnapped-robbed-by-compatriots-in-bali (23 October 2025) | Yes. The fraud complaints against him mentioned in the PRD are not in this article |

All of these are reports by victims or police, not court findings. We write "reported".

## Name

GitHub search for "hesokuri": a 2013 git backup daemon, a 2024 Japanese savings app (0gawa/Hesokuri), two unrelated repos. No crypto wallet or token named Hesokuri found. Domain, app stores and trademarks were not checked (no browser in this session).

## PRD section 19

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Whole design in simulator and testnet | **Answered** | 15 local tests; deployed and traced on BNB testnet (`docs/TEST-REPORT.md`, `docs/TRACE-REPORT.md`) |
| 2 | Does opening a balance leave a public record? | **Answered: yes** | Gateway Decryption events contain the requester address. Fixed with one-time peek viewers (TRACE-REPORT) |
| 3 | HCU and gas of one act on BNB testnet | **Answered** | HCU 1,655,160 / depth 732,000 (local, op-based); gas on testnet in TRACE-REPORT |
| 4 | Can recover revoke old view access? | **Answered** | New handles after recover; old viewers rejected (test) |
| 5 | Name "Hesokuri" | **Partly** | GitHub only; domain, app stores, trademark not checked |
| 6 | Remaining gallery entries | **Not done** | GitHub searches only, see internal notes |
| 7 | Judges, Zama and BNB announcements on X | **Cannot** | No X access in this session |
| 8 | Latest Zama packages and registry addresses | **Answered** | Table above |
| 9 | Recording of the 22 December Zama session | **Not found** | Not searched beyond the hackathon page |
| 10 | Latest news on the Bali cases | **Partly** | Re-read 3 main sources; re-check the day before submitting |
