import { createPublicClient, defineChain, http, parseAbi } from "viem";
import { bscTestnet } from "viem/chains";
import { ADDRESSES, escrowAbi, guardAbi } from "./contracts";

export const RPC_URL = "https://bsc-testnet-rpc.publicnode.com";
export const EXPLORER = "https://testnet.bscscan.com";

export const chain = defineChain({ ...bscTestnet, rpcUrls: { default: { http: [RPC_URL] } } });

export const publicClient = createPublicClient({ chain, transport: http(RPC_URL), pollingInterval: 1500 });

export const escrow = { address: ADDRESSES.escrow, abi: escrowAbi } as const;
export const guard = { address: ADDRESSES.guard, abi: guardAbi } as const;

export const tokenAbi = parseAbi([
  "function setOperator(address operator, uint48 until)",
  "function isOperator(address holder, address spender) view returns (bool)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
  "function wrap(address to, uint256 amount)",
]);
export const underlyingAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);
export const token = { address: ADDRESSES.token, abi: tokenAbi } as const;
export const underlying = { address: ADDRESSES.underlying, abi: underlyingAbi } as const;

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER}/address/${address}`;
