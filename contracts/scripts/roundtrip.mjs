// Runs one clean and one warned order on BSC testnet and checks the decrypted amounts.
import { readFileSync } from "node:fs";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bytesToHex, randomBytes } from "viem";
import { RPC, artifact, publicClient, send, wallet } from "./testnet-common.mjs";

const deployment = JSON.parse(readFileSync(new URL("../../server/deployments/bscTestnet.json", import.meta.url), "utf8"));
const escrow = { address: deployment.escrow, abi: artifact("FirstRupeeEscrow").abi };
const buyer = wallet("BUYER");
const [a, b, c] = ["SELLER_A", "SELLER_B", "SELLER_C"].map(wallet);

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

const AMOUNT = 500_000_000n;
const STAKE = 10_000_000n;
// Fresh random fingerprints so reruns are not affected by earlier warnings.
const honest = BigInt(bytesToHex(randomBytes(16)));
const mule = BigInt(bytesToHex(randomBytes(16)));

const clean = await order(c, honest, AMOUNT);
expect("clean", clean.locked, AMOUNT);
await step(c, "release", [clean.id]);

for (const seller of [a, b]) {
  const bad = await order(seller, mule, STAKE);
  await step(buyer, "markPaid", [bad.id]);
  await step(seller, "report", [bad.id]);
}
const warned = await order(c, mule, AMOUNT);
expect("warned", warned.locked, 0n);

// The verdict must not be readable from gas. The first order of a run can differ for storage reasons.
const gap = clean.gas > warned.gas ? clean.gas - warned.gas : warned.gas - clean.gas;
console.log("fund gas: clean", String(clean.gas), "warned", String(warned.gas), "gap", String(gap));
if (gap > 5_000n) console.log("WARNING: check whether this gas gap follows the verdict before claiming the two look alike");

for (const t of timings) console.log(t.functionName.padEnd(10), `${t.ms}ms`, `gas ${t.gas}`, t.hash);
console.log("compare on https://testnet.bscscan.com", { clean: clean.hash, warned: warned.hash });
for (const sdk of sdks.values()) sdk.terminate();
