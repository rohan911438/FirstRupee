// Wires the HTTP layer to BSC testnet. Keys come from the environment and are never logged.
import { createPublicClient, createWalletClient, http, maxUint256, parseAbi, verifyMessage } from "viem";
import { nonceManager, privateKeyToAccount } from "viem/accounts";
import { GAS_DRIP, createApp } from "./app.mjs";
import { chain, deployment } from "./chain.mjs";

const KEYS = { faucet: "FAUCET_KEY", seller: "BOT_SELLER_KEY", buyer: "BUYER_KEY" };
const MIN_GAS = 1_200_000_000_000_000n; // 0.0012 tBNB
const TOKENS = 5_000_000_000n; // 5,000.00, ten demo orders
const SUPPLY = 1_000_000_000_000n;

const missing = Object.values(KEYS).filter((name) => !/^0x[0-9a-fA-F]{64}$/.test(process.env[name] ?? ""));
const transport = http();
const publicClient = createPublicClient({ chain, transport, pollingInterval: 1500 });
const wallets = missing.length
  ? {}
  : Object.fromEntries(
      Object.entries(KEYS).map(([name, env]) => [
        name,
        createWalletClient({ account: privateKeyToAccount(process.env[env], { nonceManager }), chain, transport }),
      ]),
    );
const address = (name) => wallets[name]?.account.address;

const escrowAbi = (await import("../abi/FirstRupeeEscrow.json", { with: { type: "json" } })).default;
const underlyingAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
]);
const tokenAbi = parseAbi(["function wrap(address to, uint256 amount)"]);

async function confirm(hash, what) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
  if (receipt.status !== "success") throw new Error(`${what} reverted`);
  return receipt;
}

async function send(name, request) {
  const hash = await wallets[name].writeContract(request);
  return { hash, receipt: await confirm(hash, request.functionName) };
}

/** Faucet transactions run one at a time. */
let queue = Promise.resolve();
const inTurn = (work) => {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
};

const drip = (to) =>
  inTurn(async () => {
    const hash = await wallets.faucet.sendTransaction({ to, value: GAS_DRIP });
    await confirm(hash, "drip");
    return hash;
  });

const giveTokens = (to) =>
  inTurn(async () => {
    const { token, underlying } = deployment;
    const mine = address("faucet");
    const usdc = { address: underlying, abi: underlyingAbi };
    if ((await publicClient.readContract({ ...usdc, functionName: "balanceOf", args: [mine] })) < TOKENS) {
      await send("faucet", { ...usdc, functionName: "mint", args: [mine, SUPPLY] });
    }
    if ((await publicClient.readContract({ ...usdc, functionName: "allowance", args: [mine, token] })) < TOKENS) {
      await send("faucet", { ...usdc, functionName: "approve", args: [token, maxUint256] });
    }
    return (await send("faucet", { address: token, abi: tokenAbi, functionName: "wrap", args: [to, TOKENS] })).hash;
  });

const escrow = { address: deployment?.escrow, abi: escrowAbi };
const getOrder = (id) => publicClient.readContract({ ...escrow, functionName: "getOrder", args: [BigInt(id)] });

async function botSend(role, functionName, args) {
  const { hash, receipt } = await send(role, { ...escrow, functionName, args });
  const log = receipt.logs.find((entry) => entry.address.toLowerCase() === escrow.address.toLowerCase() && entry.topics[1]);
  return { hash, orderId: log ? BigInt(log.topics[1]) : undefined };
}

let low = [];
async function checkGas() {
  if (missing.length) return;
  const balances = await Promise.all(Object.keys(KEYS).map((name) => publicClient.getBalance({ address: address(name) })));
  // An empty faucet only stops funding; the bot keeps working.
  low = Object.keys(KEYS).filter((name, i) => name !== "faucet" && balances[i] < MIN_GAS);
}
const refresh = () => checkGas().catch((error) => console.error("gas check failed:", error.shortMessage ?? error.message));
await refresh();
setInterval(refresh, 60_000).unref();

function health() {
  const base = {
    chainId: chain.id,
    escrow: deployment?.escrow ?? null,
    guard: deployment?.guard ?? null,
    botSeller: address("seller") ?? null,
    botBuyer: address("buyer") ?? null,
  };
  if (!deployment) return { ...base, ready: false, reason: "Contracts are not deployed yet" };
  if (missing.length) return { ...base, ready: false, reason: "The demo bot is not configured" };
  if (low.length) return { ...base, ready: false, reason: "The demo bot is out of test gas" };
  return { ...base, ready: true };
}

const server = createApp({
  health,
  verify: (who, message, signature) => verifyMessage({ address: who, message, signature }),
  bot: { seller: address("seller") ?? "", buyer: address("buyer") ?? "" },
  getOrder,
  botSend,
  balance: (who) => publicClient.getBalance({ address: who }),
  drip,
  giveTokens,
  origin: process.env.WEB_ORIGIN || "*",
});
// Longer than the host's proxy keeps connections.
server.keepAliveTimeout = 120_000;
server.headersTimeout = 125_000;
const port = Number(process.env.PORT) || 8787;
server.listen(port, () => console.log("listening on", port, health().reason ?? "ready"));
