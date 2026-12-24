import { createApp } from "./app.mjs";
import { chain, deployment, explorer, fundSeller, missingKeys, network, testnetEnv } from "./chain.mjs";
import { AMOUNT, SCENARIOS, createFlow } from "./flow.mjs";

function health() {
  const base = { chainId: chain.id, network, explorer, escrow: deployment?.escrow, guard: deployment?.guard };
  if (!deployment) return { ...base, ready: false, reason: "Contracts are not deployed on testnet yet" };
  if (missingKeys().length) return { ...base, ready: false, reason: "Demo wallets are not configured" };
  return { ...base, ready: true };
}

const port = Number(process.env.PORT || 8787);
createApp({
  health,
  scenarios: Object.keys(SCENARIOS),
  run: (scenario, onStep) => createFlow(testnetEnv()).runScenario(scenario, onStep),
  afterRun: () => fundSeller("SELLER_C", AMOUNT),
  origin: process.env.WEB_ORIGIN || "*",
  dailyLimit: Number(process.env.DAILY_LIMIT || 100),
}).listen(port, () => console.log(`listening on ${port}`, health().ready ? "ready" : health().reason));
