// Transactions and signatures made by the visitor's own wallet.
import type { Abi, Address, ContractFunctionName, EIP1193Provider, Hex } from "viem";
import { chain, publicClient } from "../chain/client";
import { authMessage, savedAuth, saveAuth, type Auth } from "./server";
import type { Report } from "./task";
import { walletClientFor } from "./wallet";

export interface Signer {
  provider: EIP1193Provider;
  account: Address;
}

interface Call<A extends Abi> {
  address: Address;
  abi: A;
  functionName: ContractFunctionName<A, "nonpayable">;
  args?: readonly unknown[];
}

export async function send<const A extends Abi>(signer: Signer, call: Call<A>, report: Report) {
  const client = walletClientFor(signer.provider, signer.account);
  if ((await client.getChainId()) !== chain.id) throw new Error("Switch your wallet to BSC testnet first.");
  const request = { ...call, account: signer.account } as Parameters<typeof publicClient.estimateContractGas>[0];
  // A revert shows up here, before the wallet asks for anything. A lagging RPC node may need a second try.
  let gas: bigint;
  try {
    gas = await publicClient.estimateContractGas(request);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    gas = await publicClient.estimateContractGas(request);
  }
  report("wallet");
  const hash = await client.writeContract({ ...request, gas: (gas * 12n) / 10n, chain } as Parameters<typeof client.writeContract>[0]);
  report("sent", hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (receipt.status !== "success") throw new Error("The transaction reverted on chain. Nothing changed. Retry.");
  return { hash: receipt.transactionHash as Hex, receipt };
}

/** One signature proves the wallet to the demo server for under an hour. It sends no transaction. */
export async function ensureAuth({ provider, account }: Signer, report: Report): Promise<Auth> {
  const saved = savedAuth(account);
  if (saved) return saved;
  report("sign");
  const expires = Math.floor(Date.now() / 1000) + 3500;
  const signature = await walletClientFor(provider, account).signMessage({ message: authMessage(account, expires) });
  const auth = { address: account, expires, signature };
  saveAuth(auth);
  return auth;
}
