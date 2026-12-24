// Run once after server/src/seed.mjs: the admin confirms the demo's own two warnings so they count.
import { readFileSync } from "node:fs";
import { artifact, publicClient, send, wallet } from "./testnet-common.mjs";

/** Confirms every unreviewed warning written by these sellers. */
export async function confirmWarnings(roles) {
  const { guard: address } = JSON.parse(readFileSync(new URL("../../server/deployments/bscTestnet.json", import.meta.url), "utf8"));
  const guard = { address, abi: artifact("WarningGuard").abi };
  for (const role of roles) {
    const reporter = wallet(role).account.address;
    const entries = await publicClient.readContract({ ...guard, functionName: "entriesOf", args: [reporter] });
    for (const { id, confirmed, expiresAt } of entries) {
      if (confirmed || Number(expiresAt) < Date.now() / 1000) continue;
      await send(wallet("DEPLOYER"), { ...guard, functionName: "confirm", args: [reporter, id] });
      console.log(role, "warning", String(id), "confirmed");
    }
  }
}

if (process.argv[1]?.endsWith("confirm-warnings.mjs")) await confirmWarnings(["WARNER_A", "WARNER_B"]);
