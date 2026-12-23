# How it was built

**23 December 2026, first hours.**

- *One function for everything.* Sending, asking to move savings, cancelling and the Refresh button all call `act` with the same four encrypted fields. Unused fields are encrypted zeros and every call writes one request slot. Branching on secrets uses `FHE.select` only, so a wrong tag or a send larger than the balance never fails with a revealing error: it sends or moves zero.
- *The test that changed the design.* The first version gave each account a fixed "savings viewer" address. On BNB testnet the five actions were indistinguishable, but when we opened the savings, Zama's gateway (a public rollup) recorded the decryption request together with that address. Anyone watching could have seen when an account's savings were opened. We replaced the fixed viewer with a one-time "peek" address per action: the contract grants it the savings when the five-word tag matches and an encrypted zero otherwise, and the app decrypts the peek after every action. Now every action leaves the same kind of record.
- *Waiting time as code.* `Hesokuri` and `HesokuriDemo` share one core; only a pure `_delay()` differs (72 hours, 2 minutes). There is no owner, pause, upgrade or setter, and a test checks the ABI for them.
- *Tools that were not where we expected.* The Solidity compiler download host was blocked, so we compile with the official solc 0.8.27 build from npm. The Hardhat plugin does not serve public networks yet, so testnet scripts create a Zama SDK client directly; it verifies the FHE public key against Zama's registry on Ethereum Sepolia.
- *Visuals.* The Ubuntu Blender package has no denoiser, so the final renders use the official `bpy` 5.3 Python build.
