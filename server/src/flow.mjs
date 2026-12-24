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

async function tracked(onStep, id, work) {
  onStep(id, { state: "active" });
  try {
    const done = await work();
    onStep(id, { state: "done", ...done });
  } catch (error) {
    onStep(id, { state: "failed" });
    throw error;
  }
}

export function createFlow(env) {
  /** Opens, accepts and funds one order, reporting progress through `onStep`. */
  async function placeOrder(seller, { declared, seen }, amount, onStep = () => {}) {
    const step = (id, work) => tracked(onStep, id, work);

    let orderId, openBlock, fundTx, locked;
    await step("open", async () => {
      const sum = await env.encrypt(seller, "euint64", amount);
      const sent = await env.send(seller, "openOrder", [env.buyer, sum.handle, sum.proof]);
      // The id comes from our own receipt, never from a later "latest" read.
      orderId = sent.orderId;
      openBlock = sent.blockNumber;
      return { txHash: sent.hash, ciphertext: sum.handle };
    });
    await step("accept", async () => {
      const key = await env.encrypt("BUYER", "euint128", declared);
      const { hash: txHash } = await env.send("BUYER", "accept", [orderId, key.handle, key.proof]);
      return { txHash, ciphertext: key.handle };
    });
    await step("fund", async () => {
      const key = await env.encrypt(seller, "euint128", seen);
      fundTx = (await env.send(seller, "fund", [orderId, key.handle, key.proof])).hash;
      return { txHash: fundTx, ciphertext: key.handle };
    });
    try {
      await step("confirm", async () => {
        const order = await funded(orderId);
        locked = await env.decrypt("BUYER", order.locked);
        return { ciphertext: order.locked };
      });
    } catch (error) {
      await giveBack(orderId);
      throw error;
    }
    return { orderId, openBlock, fundTx, locked, step };
  }

  /** A lagging RPC node can return an empty order, which would decrypt to a false zero. Wait for the real one. */
  async function funded(orderId) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const order = await env.read("getOrder", [orderId]);
      if (Number(order.state) >= 3 && BigInt(order.locked) !== 0n) return order;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw new Error("The funded order could not be read");
  }

  /** Returns locked tokens to the seller after a failed run. Harmless if the order is already settled. */
  async function giveBack(orderId) {
    await env.send("BUYER", "concede", [orderId]).catch(() => {});
  }

  /** Marks an order paid and has the seller report it. Used to seed the warned payer. */
  async function warn(seller, payer) {
    const { orderId, locked } = await placeOrder(seller, { declared: payer, seen: payer }, STAKE);
    // A zero lock would record an empty warning and still succeed, so refuse it.
    if (locked !== STAKE) throw new Error("No stake was locked, so no warning was recorded");
    await env.send("BUYER", "markPaid", [orderId]);
    await env.send(seller, "report", [orderId]);
  }

  /** Seller enters who sent the full payment. The contract releases to the same payer, and holds otherwise. */
  async function check(orderId, payer) {
    const key = await env.encrypt("BOT_SELLER", "euint128", payer);
    return { txHash: (await env.send("BOT_SELLER", "release", [orderId, key.handle, key.proof])).hash, ciphertext: key.handle };
  }

  async function runScenario(name, onStep) {
    const { orderId, fundTx, locked, step } = await placeOrder("BOT_SELLER", SCENARIOS[name], AMOUNT, onStep);
    try {
      const expected = name === "clean" ? AMOUNT : 0n;
      // A wrong amount means the demo state is broken. Never present it as a result.
      if (locked !== expected) throw new Error("The locked amount was not what this scenario expects");

      if (name === "clean") {
        await step("paid", async () => ({ txHash: (await env.send("BUYER", "markPaid", [orderId])).hash }));
        await step("release", () => check(orderId, SCENARIOS[name].seen));
      }
    } catch (error) {
      await giveBack(orderId);
      throw error;
    }
    return { result: { orderId: String(orderId), agreed: money(AMOUNT), locked: money(locked), fundTx } };
  }

  // The same order, one button at a time, for the interactive seller and buyer views.

  /** Seller opens, buyer commits the account they will pay from. */
  async function begin(payer, onStep) {
    let orderId;
    await tracked(onStep, "open", async () => {
      const sum = await env.encrypt("BOT_SELLER", "euint64", AMOUNT);
      const sent = await env.send("BOT_SELLER", "openOrder", [env.buyer, sum.handle, sum.proof]);
      orderId = sent.orderId;
      return { txHash: sent.hash, ciphertext: sum.handle };
    });
    await tracked(onStep, "accept", async () => {
      const key = await env.encrypt("BUYER", "euint128", payer);
      const { hash } = await env.send("BUYER", "accept", [orderId, key.handle, key.proof]);
      return { txHash: hash, ciphertext: key.handle };
    });
    return { orderId };
  }

  /** Seller enters what the bank shows. The buyer then decrypts what was locked. */
  async function fund(orderId, payer, onStep) {
    let fundTx, locked;
    await tracked(onStep, "fund", async () => {
      const key = await env.encrypt("BOT_SELLER", "euint128", payer);
      fundTx = (await env.send("BOT_SELLER", "fund", [orderId, key.handle, key.proof])).hash;
      return { txHash: fundTx, ciphertext: key.handle };
    });
    try {
      await tracked(onStep, "confirm", async () => {
        const order = await funded(orderId);
        locked = await env.decrypt("BUYER", order.locked);
        if (locked !== AMOUNT && locked !== 0n) throw new Error("Unexpected locked amount");
        return { ciphertext: order.locked };
      });
    } catch (error) {
      await giveBack(orderId);
      throw error;
    }
    return { locked, fundTx };
  }

  const act = (role, fn, id) => async (orderId, onStep) =>
    tracked(onStep, id, async () => ({ txHash: (await env.send(role, fn, [orderId])).hash }));

  return {
    placeOrder,
    warn,
    runScenario,
    begin,
    fund,
    paid: act("BUYER", "markPaid", "paid"),
    release: (orderId, payer, onStep) => tracked(onStep, "release", () => check(orderId, payer)),
    report: act("BOT_SELLER", "report", "report"),
    giveBack,
  };
}
