// Runs the backend's real order flow against the local FHE mock.
import { expect } from "chai";
import { network } from "hardhat";
import { fingerprint } from "../scripts/fingerprint.js";
// @ts-ignore plain JavaScript module
import { AMOUNT, PAYERS, createFlow } from "../../server/src/flow.mjs";

const { ethers, fhevm, networkHelpers } = await network.connect();

/** Decryption permits use the real clock. A slow start leaves the last block behind it, so mine one at the current time. */
async function syncClock() {
  const now = Math.floor(Date.now() / 1000);
  if ((await networkHelpers.time.latest()) < now) await networkHelpers.time.increaseTo(now);
}

/** Deploys fresh contracts and returns the env the backend runs against. */
async function setup() {
  const [admin, sellerA, sellerB, sellerC, buyer, arbiter] = await ethers.getSigners();
  const people: Record<string, any> = { WARNER_A: sellerA, WARNER_B: sellerB, BOT_SELLER: sellerC, BUYER: buyer };
  const guard = await ethers.deployContract("WarningGuard", [true]);
  const token = await ethers.deployContract("MockConfidentialToken");
  const escrow: any = await ethers.deployContract("FirstRupeeEscrow", [token.target, guard.target, arbiter.address]);
  const address = await escrow.getAddress();
  await (await (guard as any).setEscrow(address)).wait();
  for (const seller of [sellerA, sellerB, sellerC]) {
    await (await (guard as any).addReporter(seller.address)).wait();
    await (await (token as any).mint(seller.address, 5_000_000_000n)).wait();
    await (await (token as any).connect(seller).setOperator(address, 2n ** 47n)).wait();
  }

  return {
    confirmAll: async (role: string) => {
      const who = people[role].address;
      for (const e of await (guard as any).entriesOf(who)) if (!e.confirmed) await (await (guard as any).confirm(who, e.id)).wait();
    },
    buyer: buyer.address,
    send: async (role: string, fn: string, args: unknown[]) => {
      const receipt = await (await escrow.connect(people[role])[fn](...args)).wait();
      const log = receipt.logs.find((l: any) => l.address === address && l.topics[1]);
      return { hash: receipt.hash, blockNumber: receipt.blockNumber, orderId: log ? BigInt(log.topics[1]) : undefined };
    },
    read: (fn: string, args: unknown[]) => escrow[fn](...args),
    encrypt: async (role: string, type: string, value: bigint) => {
      const who = { value, contractAddress: address, userAddress: people[role].address };
      if (type === "euint64") {
        const out = await fhevm.helpers.encryptUint64(who);
        return { handle: out.externalEuint64, proof: out.inputProof };
      }
      const out = await fhevm.helpers.encryptUint128(who);
      return { handle: out.externalEuint128, proof: out.inputProof };
    },
    decrypt: async (role: string, handle: any) => {
      await syncClock();
      return fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: address, userAddress: people[role].address });
    },
  };
}

describe("Backend demo flow", function () {
  it("runs the interactive steps one at a time", async function () {
    const flow = createFlow(await setup());
    const steps: string[] = [];
    const onStep = (id: string, patch: { state: string }) => patch.state === "done" && steps.push(id);
    const { orderId } = await flow.begin(PAYERS.asha, onStep);
    expect((await flow.fund(orderId, PAYERS.asha, onStep)).locked).to.equal(AMOUNT);
    await flow.paid(orderId, onStep);
    await flow.report(orderId, onStep);
    await flow.release(orderId, PAYERS.asha, onStep);
    expect(steps).to.deep.equal(["open", "accept", "fund", "confirm", "paid", "report", "release"]);
  });

  it("gives the right locked amount for all three scenarios", async function () {
    const env = await setup();
    const flow = createFlow(env);

    expect(PAYERS.ravi).to.equal(fingerprint("Ravi Kumar", "XXXXXX9999"));
    await flow.warn("WARNER_A", PAYERS.ravi);
    await flow.warn("WARNER_B", PAYERS.ravi);
    for (const seller of ["WARNER_A", "WARNER_B"]) await env.confirmAll(seller);
    for (const [scenario, locked] of [["clean", "500.00"], ["warned", "0.00"], ["mismatch", "0.00"]]) {
      const steps: string[] = [];
      const { result } = await flow.runScenario(scenario, (id: string, patch: any) => patch.state === "done" && steps.push(id));
      expect(result.locked, scenario).to.equal(locked);
      expect(steps.length, scenario).to.equal(scenario === "clean" ? 6 : 4);
    }
  });
});
