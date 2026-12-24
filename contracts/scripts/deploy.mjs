// Deploys WarningGuard and FirstRupeeEscrow to BSC testnet and prepares three sellers.
import { mkdirSync, writeFileSync } from "node:fs";
import { formatEther, parseEther } from "viem";
import { TOKEN, UNDERLYING, artifact, publicClient, send, tokenAbi, underlyingAbi, wallet } from "./testnet-common.mjs";

const deployer = wallet("DEPLOYER");
const sellers = ["SELLER_A", "SELLER_B", "SELLER_C"].map(wallet);
const people = [...sellers, wallet("BUYER")];
const gasEach = parseEther("0.001");

const balance = await publicClient.getBalance({ address: deployer.account.address });
console.log("deployer", deployer.account.address, formatEther(balance), "tBNB");
if (balance < parseEther("0.006")) throw new Error("Deployer needs at least 0.006 tBNB");

for (const person of people) {
  if ((await publicClient.getBalance({ address: person.account.address })) >= gasEach / 2n) continue;
  const hash = await deployer.sendTransaction({ to: person.account.address, value: gasEach });
  await publicClient.waitForTransactionReceipt({ hash });
}

async function deploy(name, args = []) {
  const { abi, bytecode } = artifact(name);
  const hash = await deployer.deployContract({ abi, bytecode, args });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${name} deployment failed: ${hash}`);
  console.log(name, receipt.contractAddress);
  return { address: receipt.contractAddress, abi };
}

const guard = await deploy("WarningGuard");
const escrow = await deploy("FirstRupeeEscrow", [TOKEN, guard.address, wallet("ARBITER").account.address]);
await send(deployer, { ...guard, functionName: "setEscrow", args: [escrow.address] });

const supply = 2_000_000_000n; // 2,000 mock USDC
const until = Math.floor(Date.now() / 1000) + 60 * 24 * 60 * 60;
for (const seller of sellers) {
  const me = seller.account.address;
  await send(deployer, { ...guard, functionName: "addReporter", args: [me] });
  await send(seller, { address: UNDERLYING, abi: underlyingAbi, functionName: "mint", args: [me, supply] });
  await send(seller, { address: UNDERLYING, abi: underlyingAbi, functionName: "approve", args: [TOKEN, supply] });
  await send(seller, { address: TOKEN, abi: tokenAbi, functionName: "wrap", args: [me, supply] });
  await send(seller, { address: TOKEN, abi: tokenAbi, functionName: "setOperator", args: [escrow.address, until] });
  console.log("seller ready", me);
}

mkdirSync(new URL("../../server/deployments/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../../server/deployments/bscTestnet.json", import.meta.url),
  JSON.stringify({ chainId: 97, token: TOKEN, underlying: UNDERLYING, guard: guard.address, escrow: escrow.address }, null, 2) + "\n",
);
