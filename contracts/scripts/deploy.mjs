// Deploys WarningGuard and FirstRupeeEscrow to BSC testnet, then prepares three sellers.
// Safe to rerun: it keeps an existing deployment and skips finished steps when gas runs short.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { formatEther, parseAbi, parseEther } from "viem";
import { TOKEN, UNDERLYING, artifact, publicClient, send, tokenAbi, underlyingAbi, wallet } from "./testnet-common.mjs";

const deployer = wallet("DEPLOYER");
const sellers = ["WARNER_A", "WARNER_B", "BOT_SELLER"].map(wallet);
const file = new URL("../../server/deployments/bscTestnet.json", import.meta.url);
const balanceOf = (who) => publicClient.getBalance({ address: who.account.address });

console.log("deployer", deployer.account.address, formatEther(await balanceOf(deployer)), "tBNB");

async function deploy(name, args = []) {
  const { abi, bytecode } = artifact(name);
  const hash = await deployer.deployContract({ abi, bytecode, args });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${name} deployment failed: ${hash}`);
  console.log(name, receipt.contractAddress, "gas", receipt.gasUsed.toString());
  return receipt.contractAddress;
}

let deployment = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
if (!deployment) {
  // Open selling: this is the public testnet demo. A real deployment would pass false.
  const guard = await deploy("WarningGuard", [true]);
  const escrow = await deploy("FirstRupeeEscrow", [TOKEN, guard, wallet("ARBITER").account.address]);
  deployment = { chainId: 97, token: TOKEN, underlying: UNDERLYING, guard, escrow };
  mkdirSync(new URL("./", file), { recursive: true });
  writeFileSync(file, JSON.stringify(deployment, null, 2) + "\n");
}

const guard = {
  address: deployment.guard,
  abi: artifact("WarningGuard").abi,
};
const readGuard = (functionName, args = []) => publicClient.readContract({ ...guard, functionName, args });
if (/^0x0{40}$/.test(await readGuard("escrow"))) {
  await send(deployer, { ...guard, functionName: "setEscrow", args: [deployment.escrow] });
}
for (const seller of sellers) {
  if (await readGuard("isReporter", [seller.account.address])) continue;
  await send(deployer, { ...guard, functionName: "addReporter", args: [seller.account.address] });
}
// The bot seller serves every visitor, so the per-seller daily check limit would stop the demo.
if ((await readGuard("checkLimit", [sellers[2].account.address])) === 0n) {
  await send(deployer, { ...guard, functionName: "setCheckLimit", args: [sellers[2].account.address, 1000n] });
}
console.log("contracts ready");

// Wrapping computes an encrypted balance. If Zama's test network is stalled, that balance can stay unreadable for good,
// so check that new values decrypt first, then rerun without this flag.
if (process.argv.includes("--contracts-only")) process.exit(0);

// BOT_SELLER and the buyer pay for every demo run, so they get far more than the two warning sellers.
const targets = ["0.003", "0.003", "0.03", "0.03"].map((value) => parseEther(value));
const people = [...sellers, wallet("BUYER")];
for (const [i, person] of people.entries()) {
  const have = await balanceOf(person);
  if (have >= targets[i] / 2n) continue;
  if ((await balanceOf(deployer)) < targets[i] - have + parseEther("0.0001")) {
    console.log("Add more tBNB to the deployer, then rerun to finish the seller setup.");
    process.exit(0);
  }
  const hash = await deployer.sendTransaction({ to: person.account.address, value: targets[i] - have });
  await publicClient.waitForTransactionReceipt({ hash });
}

const erc20 = parseAbi(["function allowance(address owner, address spender) view returns (uint256)"]);
const operator = parseAbi(["function isOperator(address holder, address spender) view returns (bool)"]);
// 1,000,000 mock USDC, so abandoned or repeated demo orders can never leave the demo seller short.
const supply = 1_000_000_000_000n;
const until = Math.floor(Date.now() / 1000) + 60 * 24 * 60 * 60;
for (const seller of sellers) {
  const me = seller.account.address;
  const ready = await publicClient.readContract({ address: TOKEN, abi: operator, functionName: "isOperator", args: [me, deployment.escrow] });
  if (ready) continue;
  await send(seller, { address: UNDERLYING, abi: underlyingAbi, functionName: "mint", args: [me, supply] });
  const allowed = await publicClient.readContract({ address: UNDERLYING, abi: erc20, functionName: "allowance", args: [me, TOKEN] });
  if (allowed < supply) await send(seller, { address: UNDERLYING, abi: underlyingAbi, functionName: "approve", args: [TOKEN, supply] });
  await send(seller, { address: TOKEN, abi: tokenAbi, functionName: "wrap", args: [me, supply] });
  await send(seller, { address: TOKEN, abi: tokenAbi, functionName: "setOperator", args: [deployment.escrow, until] });
  console.log("seller ready", me);
}
console.log("setup complete");
