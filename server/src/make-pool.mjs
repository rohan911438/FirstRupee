// Fills server/pool.json. Run on a normal computer after each deployment:
//   node --env-file=../contracts/.env src/make-pool.mjs 15
// Each batch is two proofs and covers several demo runs.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { deployment, encryptMany, missingKeys } from "./chain.mjs";
import { AMOUNT, PAYERS } from "./flow.mjs";
import { POOL_FILE } from "./pool.mjs";

if (!deployment) throw new Error("Deploy first: no deployment file");
if (missingKeys().length) throw new Error(`Missing keys: ${missingKeys().join(", ")}`);

const repeat = (count, type, value) => Array.from({ length: count }, () => ({ type, value }));
// Each proof holds at most 2048 bits.
const PLAN = {
  SELLER_C: [...repeat(8, "euint64", AMOUNT), ...repeat(4, "euint128", PAYERS.asha), ...repeat(4, "euint128", PAYERS.ravi), ...repeat(4, "euint128", PAYERS.neha)],
  BUYER: [...repeat(8, "euint128", PAYERS.asha), ...repeat(5, "euint128", PAYERS.ravi), ...repeat(3, "euint128", PAYERS.neha)],
};

const saved = existsSync(POOL_FILE) ? JSON.parse(readFileSync(POOL_FILE, "utf8")) : null;
const pool = saved?.escrow === deployment.escrow ? saved : { escrow: deployment.escrow, batches: [] };

for (let batch = 1; batch <= Number(process.argv[2] || 15); batch++) {
  for (const [role, values] of Object.entries(PLAN)) {
    const { handles, proof } = await encryptMany(role, values);
    pool.batches.push({ proof, inputs: values.map((v, i) => [role, v.type, String(v.value), handles[i]]) });
  }
  writeFileSync(POOL_FILE, JSON.stringify(pool) + "\n");
  console.log("batch", batch, "saved");
}
process.exit(0);
