// Deploys Hesokuri (72 h, 7 days for recovery by the paper alone) and HesokuriDemo (2 min for both) to BNB testnet against Zama's cUSDCMock.
import { connect, loadDeploy, saveDeploy, CUSDC } from "./testnet-lib.ts";

const { viem, pc, deployer } = await connect();
const d = loadDeploy();
d.chainId = 97;
d.token = CUSDC;
d.deployer = deployer.account.address;
for (const name of ["Hesokuri", "HesokuriDemo"] as const) {
  if (d[name]?.address) { console.log(name, "already at", d[name].address); continue; }
  const { contract, deploymentTransaction } = await viem.sendDeploymentTransaction(name, [CUSDC]);
  const r = await pc.waitForTransactionReceipt({ hash: deploymentTransaction.hash });
  d[name] = { address: contract.address, tx: deploymentTransaction.hash, block: Number(r.blockNumber), gasUsed: Number(r.gasUsed) };
  saveDeploy(d);
  console.log(name, contract.address, "gas", r.gasUsed);
}
console.log("delay Hesokuri", await (await viem.getContractAt("Hesokuri", d.Hesokuri.address)).read.delay());
console.log("delay Demo", await (await viem.getContractAt("HesokuriDemo", d.HesokuriDemo.address)).read.delay());
for (const name of ["Hesokuri", "HesokuriDemo"] as const) console.log("claim delay", name, await (await viem.getContractAt(name, d[name].address) as any).read.claimDelay());
