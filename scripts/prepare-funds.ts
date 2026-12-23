// Mints Zama's public USDCMock to the deployer and wraps it into cUSDCMock. Testnet only.
import { connect, CUSDC, USDC, erc20Abi, cTokenAbi } from "./testnet-lib.ts";
const amount = BigInt(process.env.WRAP_USD ?? "600000") * 1_000_000n;
const { pc, deployer } = await connect();
const me = deployer.account.address;
const send = async (address: `0x${string}`, abi: any, functionName: string, args: any[]) => {
  const hash = await deployer.writeContract({ address, abi, functionName, args });
  const r = await pc.waitForTransactionReceipt({ hash });
  console.log(functionName, r.status, hash);
};
await send(USDC, erc20Abi, "mint", [me, amount]);
await send(USDC, erc20Abi, "approve", [CUSDC, amount]);
await send(CUSDC, cTokenAbi, "wrap", [me, amount]);
