import { createApp } from "./app.mjs";
import { chain, deployment, explorer, fundSeller, gasBalance, missingKeys, network, testnetEnv } from "./chain.mjs";
import { AMOUNT, SCENARIOS, createFlow } from "./flow.mjs";

// Enough gas for one more run. Refreshed in the background so /api/health stays fast.
const MIN_GAS = 500_000_000_000_000n; // 0.0005 tBNB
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

const port = Number(process.env.PORT || 8787);
createApp({
  health,
  scenarios: Object.keys(SCENARIOS),
  run: (scenario, onStep, signal) => createFlow(testnetEnv(signal)).runScenario(scenario, onStep),
  // Only a clean run moves tokens to the buyer for good.
  afterRun: async (scenario) => {
    if (scenario === "clean") await fundSeller("SELLER_C", AMOUNT);
    await checkGas();
  },
  origin: process.env.WEB_ORIGIN || "*",
  dailyLimit: Number(process.env.DAILY_LIMIT || 100),
}).listen(port, () => console.log(`listening on ${port}`, health().ready ? "ready" : health().reason));
