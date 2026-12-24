// The demo order flow. `env` supplies the chain: send, read, encrypt, decrypt and the buyer's address.
import { fingerprint } from "./fingerprint.mjs";

export const AMOUNT = 500_000_000n; // 500.00 with 6 decimals
export const STAKE = 10_000_000n; // smallest amount a warning counts from

export const PAYERS = {
  asha: fingerprint("Asha Verma", "XXXXXX3210"),
  ravi: fingerprint("Ravi Kumar", "XXXXXX9999"),
  neha: fingerprint("Neha Singh", "XXXXXX1111"),
};

export const SCENARIOS = {
  clean: { declared: PAYERS.asha, seen: PAYERS.asha },
  warned: { declared: PAYERS.ravi, seen: PAYERS.ravi },
  mismatch: { declared: PAYERS.asha, seen: PAYERS.neha },
};

export const money = (units) => (Number(units) / 1e6).toFixed(2);

export function createFlow(env) {
  /** Opens, accepts and funds one order, reporting progress through `onStep`. */
  async function placeOrder(seller, { declared, seen }, amount, onStep = () => {}) {
    async function step(id, work) {
      onStep(id, { state: "active" });
      try {
        const done = await work();
        onStep(id, { state: "done", ...done });
      } catch (error) {
        onStep(id, { state: "failed" });
        throw error;
      }
    }

    let orderId, fundTx, locked;
    await step("open", async () => {
      const sum = await env.encrypt(seller, "euint64", amount);
      const txHash = await env.send(seller, "openOrder", [env.buyer, sum.handle, sum.proof]);
      // Orders are created one at a time by the run queue, so the newest id is ours.
      orderId = await env.read("orderCount", []);
      return { txHash, ciphertext: sum.handle };
    });
    await step("accept", async () => {
      const key = await env.encrypt("BUYER", "euint128", declared);
      const txHash = await env.send("BUYER", "accept", [orderId, key.handle, key.proof]);
      return { txHash, ciphertext: key.handle };
    });
    await step("fund", async () => {
      const key = await env.encrypt(seller, "euint128", seen);
      fundTx = await env.send(seller, "fund", [orderId, key.handle, key.proof]);
      return { txHash: fundTx, ciphertext: key.handle };
    });
    await step("confirm", async () => {
      const order = await env.read("getOrder", [orderId]);
      locked = await env.decrypt("BUYER", order.locked);
      return { ciphertext: order.locked };
    });
    return { orderId, fundTx, locked, step };
  }

  /** Marks an order paid and has the seller report it. Used to seed the warned payer. */
  async function warn(seller, payer) {
    const { orderId } = await placeOrder(seller, { declared: payer, seen: payer }, STAKE);
    await env.send("BUYER", "markPaid", [orderId]);
    await env.send(seller, "report", [orderId]);
  }

  async function runScenario(name, onStep) {
    const { orderId, fundTx, locked, step } = await placeOrder("SELLER_C", SCENARIOS[name], AMOUNT, onStep);
    const expected = name === "clean" ? AMOUNT : 0n;
    // A wrong amount means the demo state is broken. Never present it as a result.
    if (locked !== expected) throw new Error("The locked amount was not what this scenario expects");

    if (name === "clean") {
      await step("paid", async () => ({ txHash: await env.send("BUYER", "markPaid", [orderId]) }));
      await step("release", async () => ({ txHash: await env.send("SELLER_C", "release", [orderId]) }));
    }
    return { result: { orderId: String(orderId), agreed: money(AMOUNT), locked: money(locked), fundTx }, used: locked };
  }

  return { placeOrder, warn, runScenario };
}
