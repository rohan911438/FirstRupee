// Run once after deployment: gives the demo's warned payer two warnings from two sellers.
import { deployment, missingKeys, testnetEnv } from "./chain.mjs";
import { PAYERS, createFlow } from "./flow.mjs";

if (!deployment) throw new Error("Deploy first: no deployment file");
if (missingKeys().length) throw new Error(`Missing keys: ${missingKeys().join(", ")}`);
const flow = createFlow(testnetEnv());
for (const seller of ["SELLER_A", "SELLER_B"]) {
  await flow.warn(seller, PAYERS.ravi);
  console.log(seller, "warned about the demo payer");
}
process.exit(0);
