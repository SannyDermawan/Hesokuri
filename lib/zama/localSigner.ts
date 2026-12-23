// A viem wallet client whose typed-data signatures are made locally by a private key.
// The Zama SDK asks the wallet for eth_signTypedData_v4 with the address; public RPCs
// do not sign, so we answer that one method locally and pass the rest through.
import { createWalletClient, custom, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

export function localSigner(pk: Hex, rpc: string) {
  const account = privateKeyToAccount(pk);
  const base = http(rpc)({ chain: bscTestnet });
  const transport = custom({
    async request({ method, params }: { method: string; params?: any }) {
      if (method === "eth_signTypedData_v4") {
        const [addr, data] = params as [string, string];
        if (addr.toLowerCase() !== account.address.toLowerCase()) throw new Error("wrong signer");
        const td = typeof data === "string" ? JSON.parse(data) : data;
        const { EIP712Domain, ...types } = td.types;
        return account.signTypedData({ domain: td.domain, types, primaryType: td.primaryType, message: td.message });
      }
      if (method === "eth_accounts" || method === "eth_requestAccounts") return [account.address];
      return base.request({ method, params } as any);
    },
  });
  return createWalletClient({ account, chain: bscTestnet, transport });
}
