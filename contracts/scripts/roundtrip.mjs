// Runs one clean and one warned order on BSC testnet and checks the decrypted amounts.
import { readFileSync } from "node:fs";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { randomBytes } from "node:crypto";
import { bytesToHex, parseAbi, parseEther } from "viem";
import { RPC, TOKEN, UNDERLYING, artifact, publicClient, send, tokenAbi, underlyingAbi, wallet } from "./testnet-common.mjs";
import { confirmWarnings } from "./confirm-warnings.mjs";

const deployment = JSON.parse(readFileSync(new URL("../../server/deployments/bscTestnet.json", import.meta.url), "utf8"));
const escrow = { address: deployment.escrow, abi: artifact("FirstRupeeEscrow").abi };
const buyer = wallet("BUYER");
const [a, b, c] = ["WARNER_A", "WARNER_B", "BOT_SELLER"].map(wallet);

const chain = { ...bscTestnet, network: RPC };
const sdkFor = (client) =>
  new ZamaSDK(createConfig({ chains: [chain], publicClient, walletClient: client, relayers: { [chain.id]: node() } }));
const sdks = new Map([a, b, c, buyer].map((client) => [client, sdkFor(client)]));

const encrypt = (client, type, value) =>
  sdks.get(client).encrypt({
    values: [{ type, value }],
    contractAddress: escrow.address,
    userAddress: client.account.address,
  });

const timings = [];
async function step(client, functionName, args) {
  const started = Date.now();
  const result = await send(client, { ...escrow, functionName, args });
  timings.push({ functionName, ms: Date.now() - started, gas: result.receipt.gasUsed, hash: result.hash });
  return result;
}

async function order(seller, key, amount) {
  const sum = await encrypt(seller, "euint64", amount);
  await step(seller, "openOrder", [buyer.account.address, sum.encryptedValues[0], sum.inputProof]);
  const id = await publicClient.readContract({ ...escrow, functionName: "orderCount" });
  const mine = await encrypt(buyer, "euint128", key);
  await step(buyer, "accept", [id, mine.encryptedValues[0], mine.inputProof]);
  const bank = await encrypt(seller, "euint128", key);
  const funded = await step(seller, "fund", [id, bank.encryptedValues[0], bank.inputProof]);
  const { locked } = await publicClient.readContract({ ...escrow, functionName: "getOrder", args: [id] });
  const clear = await sdks.get(buyer).decryption.decryptValues([{ encryptedValue: locked, contractAddress: escrow.address }]);
  return { id, hash: funded.hash, gas: funded.receipt.gasUsed, locked: clear[locked] };
}

function expect(label, actual, wanted) {
  console.log(label, "locked", String(actual), "expected", String(wanted));
  if (actual !== wanted) throw new Error(`${label}: wrong amount`);
}

/** The seller submits who sent the full payment, then the buyer decrypts what the escrow still holds. */
async function check(label, id, payer, wanted) {
  const input = await encrypt(c, "euint128", payer);
  await step(c, "release", [id, input.encryptedValues[0], input.inputProof]);
  const { held } = await publicClient.readContract({ ...escrow, functionName: "getOrder", args: [id] });
  const clear = await sdks.get(buyer).decryption.decryptValues([{ encryptedValue: held, contractAddress: escrow.address }]);
  console.log(label, "held", String(clear[held]), "expected", String(wanted));
  if (clear[held] !== wanted) throw new Error(`${label}: wrong amount held`);
}

const AMOUNT = 500_000_000n;
const STAKE = 10_000_000n;
/** Gives BOT_SELLER and the buyer just enough gas and tokens for one order, using very little test BNB. */
async function prepareSmoke() {
  const deployer = wallet("DEPLOYER");
  for (const [client, wanted] of [[c, "0.00048"], [buyer, "0.00007"]]) {
    const have = await publicClient.getBalance({ address: client.account.address });
    if (have >= parseEther(wanted)) continue;
    const hash = await deployer.sendTransaction({ to: client.account.address, value: parseEther(wanted) - have });
    await publicClient.waitForTransactionReceipt({ hash });
  }
  const operator = parseAbi(["function isOperator(address holder, address spender) view returns (bool)"]);
  const me = c.account.address;
  if (await publicClient.readContract({ address: TOKEN, abi: operator, functionName: "isOperator", args: [me, escrow.address] })) return;
  const supply = 2_000_000_000n;
  await send(c, { address: UNDERLYING, abi: underlyingAbi, functionName: "mint", args: [me, supply] });
  await send(c, { address: UNDERLYING, abi: underlyingAbi, functionName: "approve", args: [TOKEN, supply] });
  await send(c, { address: TOKEN, abi: tokenAbi, functionName: "wrap", args: [me, supply] });
  await send(c, { address: TOKEN, abi: tokenAbi, functionName: "setOperator", args: [escrow.address, Math.floor(Date.now() / 1000) + 60 * 86400] });
}

// --clean-only runs a single matched order, for when test BNB is short.
const cleanOnly = process.argv.includes("--clean-only");
if (cleanOnly) await prepareSmoke();

// Fresh random fingerprints so reruns are not affected by earlier warnings.
const honest = BigInt(bytesToHex(randomBytes(16)));
const mule = BigInt(bytesToHex(randomBytes(16)));

const clean = await order(c, honest, AMOUNT);
expect("clean", clean.locked, AMOUNT);
await check("clean release", clean.id, honest, 0n);
if (!cleanOnly) {
  const switched = await order(c, honest, AMOUNT);
  await check("switched payer", switched.id, BigInt(bytesToHex(randomBytes(16))), AMOUNT);
  await step(buyer, "concede", [switched.id]);
}
if (cleanOnly) {
  for (const t of timings) console.log(t.functionName.padEnd(10), `${t.ms}ms`, `gas ${t.gas}`, t.hash);
  for (const sdk of sdks.values()) sdk.terminate();
  process.exit(0);
}

for (const seller of [a, b]) {
  const bad = await order(seller, mule, STAKE);
  await step(buyer, "markPaid", [bad.id]);
  await step(seller, "report", [bad.id]);
}
await confirmWarnings(["WARNER_A", "WARNER_B"]);
const warned = await order(c, mule, AMOUNT);
expect("warned", warned.locked, 0n);

// The verdict must not be readable from gas. The first order of a run can differ for storage reasons.
const gap = clean.gas > warned.gas ? clean.gas - warned.gas : warned.gas - clean.gas;
console.log("fund gas: clean", String(clean.gas), "warned", String(warned.gas), "gap", String(gap));
if (gap > 5_000n) console.log("WARNING: check whether this gas gap follows the verdict before claiming the two look alike");

for (const t of timings) console.log(t.functionName.padEnd(10), `${t.ms}ms`, `gas ${t.gas}`, t.hash);
console.log("compare on https://testnet.bscscan.com", { clean: clean.hash, warned: warned.hash });
for (const sdk of sdks.values()) sdk.terminate();
process.exit(0); // the relayer client keeps the process alive otherwise
