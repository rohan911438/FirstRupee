// Deploys WarningGuard and FirstRupeeEscrow to BSC testnet, then prepares three sellers.
// Safe to rerun: it keeps an existing deployment and skips finished steps when gas runs short.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { formatEther, parseAbi, parseEther } from "viem";
import { TOKEN, UNDERLYING, artifact, publicClient, send, tokenAbi, underlyingAbi, wallet } from "./testnet-common.mjs";

const deployer = wallet("DEPLOYER");
const sellers = ["SELLER_A", "SELLER_B", "SELLER_C"].map(wallet);
// SELLER_C and the buyer pay for every demo run; top them up further before judging.
const gasEach = parseEther("0.001");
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
  const guard = await deploy("WarningGuard");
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
console.log("contracts ready");

// Sellers and the buyer need their own gas for the demo orders.
const people = [...sellers, wallet("BUYER")];
const missing = [];
for (const person of people) if ((await balanceOf(person)) < gasEach / 2n) missing.push(person);
if (missing.length) {
  const need = gasEach * BigInt(missing.length) + parseEther("0.0005");
  if ((await balanceOf(deployer)) < need) {
    console.log(`Add at least ${formatEther(need)} tBNB to the deployer, then rerun to finish the seller setup.`);
    process.exit(0);
  }
  for (const person of missing) {
    const hash = await deployer.sendTransaction({ to: person.account.address, value: gasEach });
    await publicClient.waitForTransactionReceipt({ hash });
  }
}

const erc20 = parseAbi(["function allowance(address owner, address spender) view returns (uint256)"]);
const operator = parseAbi(["function isOperator(address holder, address spender) view returns (bool)"]);
const supply = 2_000_000_000n; // 2,000 mock USDC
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
