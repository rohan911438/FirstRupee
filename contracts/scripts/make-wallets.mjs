// Creates test-only wallets in contracts/.env. Never prints a private key and never overwrites one.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Wallet } from "ethers";

const path = new URL("../.env", import.meta.url);
const roles = ["DEPLOYER", "WARNER_A", "WARNER_B", "BOT_SELLER", "BUYER", "ARBITER", "FAUCET"];
let env = existsSync(path) ? readFileSync(path, "utf8") : "# TESTNET ONLY. Never commit or share.\n";
if (!env.endsWith("\n")) env += "\n";
for (const role of roles) {
  const found = env.match(new RegExp(`^${role}_KEY=(0x[0-9a-fA-F]{64})$`, "m"));
  const wallet = found ? new Wallet(found[1]) : Wallet.createRandom();
  if (!found) env += `${role}_KEY=${wallet.privateKey}\n`;
  console.log(role.padEnd(9), wallet.address);
}
writeFileSync(path, env, { mode: 0o600 });
