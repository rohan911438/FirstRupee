// Shared BSC testnet setup. Keys come from contracts/.env and are never printed.
import { existsSync, readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";

process.loadEnvFile(new URL("../.env", import.meta.url));

export const RPC = process.env.BSC_TESTNET_RPC || "https://bsc-testnet-rpc.publicnode.com";
export const TOKEN = "0xbD875FBC6048461f703691793049Da082CeF9e78"; // Zama cUSDCMock
export const UNDERLYING = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC"; // USDCMock
export const chain = defineChain({
  id: 97,
  name: "BSC Testnet",
  nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
export const publicClient = createPublicClient({ chain, transport: http(RPC) });

export function wallet(role) {
  const key = process.env[`${role}_KEY`];
  if (!key) throw new Error(`${role}_KEY missing; run node scripts/make-wallets.mjs`);
  return createWalletClient({ account: privateKeyToAccount(key), chain, transport: http(RPC) });
}

export const tokenAbi = parseAbi([
  "function setOperator(address operator, uint48 until)",
  "function wrap(address to, uint256 amount)",
]);
export const underlyingAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

export function artifact(name) {
  const path = new URL(`../artifacts/contracts/${name}.sol/${name}.json`, import.meta.url);
  if (!existsSync(path)) throw new Error("Run npm run build first");
  return JSON.parse(readFileSync(path, "utf8"));
}

/** Sends a contract write and fails loudly if it reverts. */
export async function send(client, request) {
  const hash = await client.writeContract(request);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${request.functionName} reverted: ${hash}`);
  return { hash, receipt };
}
