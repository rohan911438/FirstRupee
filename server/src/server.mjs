import { parseEther } from "viem";
import { createApp } from "./app.mjs";
import { chain, deployment, explorer, fundSeller, gasBalance, missingKeys, network, testnetEnv } from "./chain.mjs";
import { AMOUNT, SCENARIOS, createFlow, money } from "./flow.mjs";
import { fingerprint } from "./fingerprint.mjs";

// Enough gas for one more run. Refreshed in the background so /api/health stays fast.
// A clean run costs the seller about 0.0002 tBNB at 0.1 gwei.
const MIN_GAS = parseEther(process.env.MIN_GAS_TBNB || "0.0003");
let lowGas = false;
async function checkGas() {
  if (!deployment || missingKeys().length) return;
  try {
    const balances = await Promise.all(["SELLER_C", "BUYER"].map(gasBalance));
    lowGas = balances.some((balance) => balance < MIN_GAS);
  } catch (error) {
    console.error("gas check failed:", error.shortMessage ?? error.message);
  }
}
await checkGas();
setInterval(checkGas, 60_000).unref();

function health() {
  const base = { chainId: chain.id, network, explorer, escrow: deployment?.escrow, guard: deployment?.guard };
  if (!deployment) return { ...base, ready: false, reason: "Contracts are not deployed on testnet yet" };
  if (missingKeys().length) return { ...base, ready: false, reason: "Demo wallets are not configured" };
  if (lowGas) return { ...base, ready: false, reason: "The demo wallets are out of test gas" };
  return { ...base, ready: true };
}

// Refilling costs three transactions, so take ten orders at once, starting with the first clean run.
let cleanRuns = 0;
async function refill() {
  if (cleanRuns % 10 === 0) await fundSeller("SELLER_C", AMOUNT * 10n);
  cleanRuns++;
}

// Interactive views. The typed synthetic payer is hashed at once and never stored or logged.
const flow = (signal) => createFlow(testnetEnv(signal));
const key = (payer) => fingerprint(payer.name, payer.digits);
const actions = {
  agreed: money(AMOUNT),
  begin: (payer, onStep, signal) => flow(signal).begin(key(payer), onStep),
  async fund(orderId, payer, onStep, signal) {
    const { locked, fundTx } = await flow(signal).fund(orderId, key(payer), onStep);
    return { locked: money(locked), fundTx };
  },
  paid: (orderId, onStep, signal) => flow(signal).paid(orderId, onStep),
  release: (orderId, onStep, signal) => flow(signal).release(orderId, onStep),
  report: (orderId, onStep, signal) => flow(signal).report(orderId, onStep),
  giveBack: (orderId) => flow().giveBack(orderId),
};

const port = Number(process.env.PORT || 8787);
createApp({
  actions,
  health,
  scenarios: Object.keys(SCENARIOS),
  run: (scenario, onStep, signal) => createFlow(testnetEnv(signal)).runScenario(scenario, onStep),
  // Only a clean run moves tokens to the buyer for good.
  afterRun: async (scenario) => {
    if (scenario === "clean") await refill();
    await checkGas();
  },
  origin: process.env.WEB_ORIGIN || "*",
  dailyLimit: Number(process.env.DAILY_LIMIT || 100),
}).listen(port, () => console.log(`listening on ${port}`, health().ready ? "ready" : health().reason));
