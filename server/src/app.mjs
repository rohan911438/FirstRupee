// HTTP layer. Holds no readable list and returns no keys.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";

const LABELS = {
  open: ["seller", "Open order with a hidden amount"],
  accept: ["buyer", "Commit the paying account, encrypted"],
  fund: ["seller", "Enter what the bank shows, encrypted"],
  confirm: ["contract", "Buyer decrypts what was locked"],
  paid: ["buyer", "Mark the order paid"],
  release: ["seller", "Release to the buyer"],
  report: ["seller", "Warn other sellers about this payer"],
};

// What each interactive action needs, and the steps it runs.
const ACTIONS = {
  fund: { steps: ["fund", "confirm"], allowed: (order) => order.stage === "accepted" },
  paid: { steps: ["paid"], allowed: (order) => order.stage === "funded" && order.locked !== "0.00" },
  release: { steps: ["release"], allowed: (order) => order.stage === "paid" },
  report: { steps: ["report"], allowed: (order) => order.stage === "paid" && !order.reported },
};

/** Synthetic payer: a name and the last four digits, nothing longer. */
const isPayer = (payer) =>
  typeof payer?.name === "string" &&
  /^[A-Za-z][A-Za-z .]{1,39}$/.test(payer.name) &&
  typeof payer.digits === "string" &&
  /^\d{4}$/.test(payer.digits);

export function createApp({
  health,
  scenarios,
  run,
  afterRun = async () => {},
  origin = "*",
  dailyLimit = 100,
  maxQueued = 5,
  cooldownMs = 8_000,
  runTimeoutMs = 180_000,
  actions,
  orderTtlMs = 15 * 60_000,
  perClientDaily = 15,
  settleMs = 60_000,
}) {
  // Clients with a job queued or running, and new orders per client today.
  const active = new Set();
  const used = new Map();
  // Interactive orders. The random id is the only way to act on one.
  const orders = new Map();
  const runs = new Map();
  const lastRun = new Map();
  const perDay = Number.isFinite(dailyLimit) && dailyLimit >= 0 ? dailyLimit : 100;
  const allowedOrigin = origin === "*" ? "*" : origin.replace(/\/+$/, "");
  let queue = Promise.resolve();
  let waiting = 0;
  let day = "";
  let today = 0;

  function enqueue(client, scenario, ids, work, after, onFail = () => {}) {
    active.add(client);
    const entry = {
      runId: randomUUID(),
      scenario,
      status: "queued",
      steps: ids.map((id) => ({ id, actor: LABELS[id][0], label: LABELS[id][1], state: "pending" })),
    };
    runs.set(entry.runId, entry);
    if (runs.size > 200) runs.delete(runs.keys().next().value);

    waiting++;
    // One run at a time: the demo wallets share nonces.
    queue = queue.then(async () => {
      entry.status = "running";
      // A hung relayer or RPC must not block the queue. The signal also stops further transactions.
      const controller = new AbortController();
      let timer;
      const expired = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort(new Error("run timed out"));
          reject(controller.signal.reason);
        }, runTimeoutMs);
      });
      let pending;
      try {
        // Late updates from a timed-out run must not change what was reported.
        const onStep = (id, patch) => controller.signal.aborted || Object.assign(entry.steps.find((s) => s.id === id), patch);
        pending = work(onStep, controller.signal);
        const { result } = await Promise.race([pending, expired]);
        entry.result = result;
        entry.status = "done";
      } catch (error) {
        console.error("run failed:", error.shortMessage ?? error.message);
        entry.status = "error";
        entry.error = "The run did not finish, so this payer was not checked.";
        for (const step of entry.steps) if (step.state === "active") step.state = "failed";
        onFail();
        // Let an abandoned run finish before the next one uses the same wallets.
        if (controller.signal.aborted) {
          await Promise.race([pending.catch(() => {}), new Promise((resolve) => setTimeout(resolve, settleMs).unref())]);
        }
      } finally {
        clearTimeout(timer);
        active.delete(client);
      }
      // Runs after success and failure alike, so the demo seller never drains.
      await after(entry).catch((error) => console.error("replenish failed:", error.shortMessage ?? error.message));
      waiting--;
    });
    return entry;
  }

  const start = (client, scenario) => {
    const ids = scenario === "clean" ? ["open", "accept", "fund", "confirm", "paid", "release"] : ["open", "accept", "fund", "confirm"];
    return enqueue(client, scenario, ids, (onStep, signal) => run(scenario, onStep, signal), () => afterRun(scenario));
  };

  /** Runs one interactive action. A failed action ends the order. */
  function perform(client, order, ids, work, fatal = true) {
    order.busy = true;
    return enqueue(
      client,
      "custom",
      ids,
      work,
      async () => {
        order.busy = false;
        await afterRun("custom");
      },
      () => {
        if (fatal) order.stage = "failed";
      },
    );
  }

  // Abandoned orders return their tokens to the demo seller.
  function expire(id) {
    const order = orders.get(id);
    if (!order) return;
    if (order.busy) return void setTimeout(() => expire(id), orderTtlMs).unref();
    orders.delete(id);
    // Also covers a fund that was mined after we stopped waiting. A needless call is refused before sending.
    if (order.chainId && order.locked !== "0.00" && order.stage !== "released") {
      queue = queue.then(() => actions.giveBack(order.chainId).catch(() => {}));
    }
  }

  function createOrder(client, payer) {
    const id = randomUUID();
    const order = { stage: "new", busy: false };
    orders.set(id, order);
    setTimeout(() => expire(id), orderTtlMs).unref();
    const entry = perform(client, order, ["open", "accept"], async (onStep, signal) => {
      order.chainId = (await actions.begin(payer, onStep, signal)).orderId;
      signal.throwIfAborted();
      order.stage = "accepted";
      return { result: { orderId: String(order.chainId), agreed: actions.agreed } };
    });
    return { orderId: id, runId: entry.runId };
  }

  function actOn(client, order, action, payer) {
    // One warning attempt per order, whatever happens to it.
    if (action === "report") order.reported = true;
    const entry = perform(client, order, ACTIONS[action].steps, async (onStep, signal) => {
      if (action === "fund") {
        const { locked, fundTx } = await actions.fund(order.chainId, payer, onStep, signal);
        signal.throwIfAborted();
        order.locked = locked;
        order.stage = "funded";
        return { result: { orderId: String(order.chainId), agreed: actions.agreed, locked, fundTx } };
      }
      await actions[action](order.chainId, onStep, signal);
      signal.throwIfAborted();
      if (action !== "report") order.stage = action === "paid" ? "paid" : "released";
      return { result: { orderId: String(order.chainId), agreed: actions.agreed, locked: order.locked } };
      // A warning is optional: the seller holds at most 10, and a refused one must not end the order.
    }, action !== "report");
    return { runId: entry.runId };
  }

  async function body(request, response) {
    // Forces a CORS preflight, so other websites cannot make their visitors start runs.
    if (!request.headers["content-type"]?.startsWith("application/json")) {
      return void reply(response, 415, { error: "Send JSON" });
    }
    const from = request.headers.origin;
    if (allowedOrigin !== "*" && from && from !== allowedOrigin) return void reply(response, 403, { error: "Origin not allowed" });
    let text = "";
    for await (const part of request) {
      text += part;
      if (text.length > 1000) return void reply(response, 413, { error: "Request too large" });
    }
    try {
      return JSON.parse(text) ?? {};
    } catch {
      return void reply(response, 400, { error: "Body must be JSON" });
    }
  }

  // Render sits behind Cloudflare, which sets cf-connecting-ip itself. Otherwise use what the last proxy added.
  const clientOf = (request) =>
    request.headers["cf-connecting-ip"] || request.headers["x-forwarded-for"]?.split(",").at(-1).trim() || request.socket.remoteAddress;

  /** Counts a new order against the per-client and daily limits. */
  function admit(client) {
    const now = new Date().toISOString().slice(0, 10);
    if (now !== day) {
      [day, today] = [now, 0];
      used.clear();
    }
    // Each run spends test gas, so cap the queue, each visitor and the day.
    const tooSoon = Date.now() - (lastRun.get(client) ?? 0) < cooldownMs;
    if (tooSoon || waiting >= maxQueued || today >= perDay || (used.get(client) ?? 0) >= perClientDaily) return false;
    used.set(client, (used.get(client) ?? 0) + 1);
    if (lastRun.size > 1000) lastRun.clear();
    lastRun.set(client, Date.now());
    today++;
    return true;
  }

  function reply(response, status, body) {
    response.writeHead(status, {
      "content-type": "application/json",
      "cache-control": "no-store",
      "access-control-allow-origin": allowedOrigin,
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "x-content-type-options": "nosniff",
    });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  }

  async function handle(request, response) {
    const pathname = request.url.split("?")[0];
    if (request.method === "OPTIONS") return reply(response, 204);
    if (request.method === "GET" && pathname === "/api/health") return reply(response, 200, health());

    if (request.method === "GET" && pathname.startsWith("/api/runs/")) {
      const entry = runs.get(pathname.slice("/api/runs/".length));
      return entry ? reply(response, 200, entry) : reply(response, 404, { error: "Unknown run" });
    }

    const action = /^\/api\/orders(?:\/([0-9a-f-]{36})\/(fund|paid|release|report))?$/.exec(pathname);
    if (request.method === "POST" && (pathname === "/api/runs" || (action && actions))) {
      const input = await body(request, response);
      if (input === undefined) return;
      if (!action && !scenarios.includes(input.scenario)) return reply(response, 400, { error: "Unknown scenario" });
      const [, id, name] = action ?? [];
      if (action && (!id || name === "fund") && !isPayer(input.payer)) {
        return reply(response, 400, { error: "Enter a made-up name (letters) and four digits" });
      }
      // The buyer commits an account; the seller enters what the bank showed.
      if (action && (!id || name === "fund") && actions.accepts && !actions.accepts(id ? "SELLER_C" : "BUYER", input.payer)) {
        return reply(response, 400, {
          error: "This hosted demo only has Asha Verma 3210, Ravi Kumar 9999 and Neha Singh 1111 encrypted. Use one of them.",
        });
      }
      const state = health();
      if (!state.ready) return reply(response, 503, { error: state.reason });

      const client = clientOf(request);
      // One job per visitor at a time, so nobody can fill the queue.
      if (active.has(client)) return reply(response, 429, { error: "Your previous step is still running." });
      if (id) {
        const order = orders.get(id);
        if (!order) return reply(response, 404, { error: "This order has expired. Start a new one." });
        if (order.busy || !ACTIONS[name].allowed(order)) return reply(response, 409, { error: "That step is not available now" });
        if (waiting >= maxQueued) return reply(response, 429, { error: "The demo is busy. Try again in a moment." });
        return reply(response, 202, actOn(client, order, name, input.payer));
      }
      if (!admit(client)) return reply(response, 429, { error: "The demo is busy. Try again in a moment." });
      return reply(response, 202, action ? createOrder(client, input.payer) : { runId: start(client, input.scenario).runId });
    }

    return reply(response, 404, { error: "Not found" });
  }

  return createServer((request, response) => {
    // Aborted uploads and odd URLs must never take the process down.
    handle(request, response).catch((error) => {
      console.error("request failed:", error.message);
      if (!response.headersSent && !response.destroyed) reply(response, 400, { error: "Bad request" });
    });
  });
}
