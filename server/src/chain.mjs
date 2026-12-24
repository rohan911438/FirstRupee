// BSC testnet access for the demo wallets. Keys come from the environment and are never logged.
import { existsSync, readFileSync } from "node:fs";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { createPublicClient, createWalletClient, defineChain, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const rpc = process.env.RPC_URL || "https://bsc-testnet-rpc.publicnode.com";

export const chain = defineChain({
  id: 97,
  name: "BSC Testnet",
  nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
  rpcUrls: { default: { http: [rpc] } },
});
export const network = "bscTestnet";
export const explorer = "https://testnet.bscscan.com";
const publicClient = createPublicClient({ chain, transport: http(rpc), pollingInterval: 1500 });

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const file = "../deployments/bscTestnet.json";
export const deployment = existsSync(new URL(file, import.meta.url)) ? read(file) : null;
const escrowAbi = read("../abi/FirstRupeeEscrow.json");
const tokenAbi = parseAbi(["function wrap(address to, uint256 amount)"]);
const underlyingAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

export const ROLES = ["SELLER_A", "SELLER_B", "SELLER_C", "BUYER"];
export const missingKeys = () => ROLES.filter((role) => !/^0x[0-9a-fA-F]{64}$/.test(process.env[`${role}_KEY`] ?? ""));

const people = new Map();
function person(role) {
  if (!people.has(role)) {
    const client = createWalletClient({ account: privateKeyToAccount(process.env[`${role}_KEY`]), chain, transport: http(rpc) });
    const fhe = { ...bscTestnet, network: rpc };
    const sdk = new ZamaSDK(createConfig({ chains: [fhe], publicClient, walletClient: client, relayers: { [fhe.id]: node() } }));
    people.set(role, { client, sdk, address: client.account.address });
  }
  return people.get(role);
}

async function write(role, request) {
  const hash = await person(role).client.writeContract(request);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
  if (receipt.status !== "success") throw new Error(`${request.functionName} reverted`);
  // The escrow's StateChanged event carries the order id as its first indexed field.
  const log = receipt.logs.find((entry) => entry.address.toLowerCase() === request.address.toLowerCase() && entry.topics[1]);
  return { hash, blockNumber: receipt.blockNumber, orderId: log ? BigInt(log.topics[1]) : undefined };
}

/** The `env` the order flow runs against. */
export function testnetEnv(signal) {
  const escrow = { address: deployment.escrow, abi: escrowAbi };
  return {
    buyer: person("BUYER").address,
    send: (role, functionName, args) => {
      // After a timeout, send nothing more. The refund of a failed run is the one exception.
      if (functionName !== "concede") signal?.throwIfAborted();
      return write(role, { ...escrow, functionName, args });
    },
    read: (functionName, args) => publicClient.readContract({ ...escrow, functionName, args }),
    async encrypt(role, type, value) {
      const who = person(role);
      const out = await who.sdk.encrypt({
        values: [{ type, value }],
        contractAddress: deployment.escrow,
        userAddress: who.address,
      });
      return { handle: out.encryptedValues[0], proof: out.inputProof };
    },
    async decrypt(role, handle) {
      const clear = await person(role).sdk.decryption.decryptValues([
        { encryptedValue: handle, contractAddress: deployment.escrow },
      ]);
      return clear[handle];
    },
  };
}

export const addressOf = (role) => privateKeyToAccount(process.env[`${role}_KEY`]).address;
export const gasBalance = (role) => publicClient.getBalance({ address: addressOf(role) });

/** Gives a seller mock USDC again after a clean run. */
export async function fundSeller(role, amount) {
  const { address } = person(role);
  const { underlying, token } = deployment;
  await write(role, { address: underlying, abi: underlyingAbi, functionName: "mint", args: [address, amount] });
  await write(role, { address: underlying, abi: underlyingAbi, functionName: "approve", args: [token, amount] });
  await write(role, { address: token, abi: tokenAbi, functionName: "wrap", args: [address, amount] });
}
