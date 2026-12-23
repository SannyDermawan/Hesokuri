import { connect, loadDeploy } from "./testnet-lib.ts";
const { fhevm, deployer } = await connect();
const d = loadDeploy();
const t0 = Date.now();
const r = await fhevm.client.encryptValues({ values: [{ type: "euint64", value: 5n }, { type: "euint128", value: 7n }], contractAddress: d.Hesokuri.address, userAddress: deployer.account.address });
console.log("encrypted", r.encryptedValues.length, "proof bytes", (r.inputProof.length - 2) / 2, "ms", Date.now() - t0);
