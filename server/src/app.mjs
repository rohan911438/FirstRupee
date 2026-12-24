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
};

export function createApp({
  health,
  scenarios,
  run,
  afterRun = async () => {},
  origin = "*",
  dailyLimit = 100,
  maxQueued = 5,
  cooldownMs = 20_000,
  runTimeoutMs = 180_000,
}) {
  const runs = new Map();
  const lastRun = new Map();
  const perDay = Number.isFinite(dailyLimit) && dailyLimit >= 0 ? dailyLimit : 100;
  const allowedOrigin = origin === "*" ? "*" : origin.replace(/\/+$/, "");
  let queue = Promise.resolve();
  let waiting = 0;
  let day = "";
  let today = 0;

  function start(scenario) {
    const ids = scenario === "clean" ? ["open", "accept", "fund", "confirm", "paid", "release"] : ["open", "accept", "fund", "confirm"];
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
      try {
        const work = run(scenario, (id, patch) => Object.assign(entry.steps.find((s) => s.id === id), patch), controller.signal);
        const { result } = await Promise.race([work, expired]);
        entry.result = result;
        entry.status = "done";
      } catch (error) {
        console.error("run failed:", error.shortMessage ?? error.message);
        entry.status = "error";
        entry.error = "The run did not finish, so this payer was not checked.";
        for (const step of entry.steps) if (step.state === "active") step.state = "failed";
      } finally {
        clearTimeout(timer);
      }
      // Runs after success and failure alike, so the demo seller never drains.
      await afterRun(scenario).catch((error) => console.error("replenish failed:", error.shortMessage ?? error.message));
      waiting--;
    });
    return entry;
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

    if (request.method === "POST" && pathname === "/api/runs") {
      // Forces a CORS preflight, so other websites cannot make their visitors start runs.
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        return reply(response, 415, { error: "Send JSON" });
      }
      const from = request.headers.origin;
      if (allowedOrigin !== "*" && from && from !== allowedOrigin) return reply(response, 403, { error: "Origin not allowed" });
      let text = "";
      for await (const part of request) {
        text += part;
        if (text.length > 1000) return reply(response, 413, { error: "Request too large" });
      }
      let scenario;
      try {
        scenario = JSON.parse(text).scenario;
      } catch {
        return reply(response, 400, { error: "Body must be JSON" });
      }
      if (!scenarios.includes(scenario)) return reply(response, 400, { error: "Unknown scenario" });
      const state = health();
      if (!state.ready) return reply(response, 503, { error: state.reason });

      const now = new Date().toISOString().slice(0, 10);
      if (now !== day) [day, today] = [now, 0];
      // Each run spends test gas, so cap the queue and the day.
      // The last forwarded address is the one the host's proxy added.
      const client = request.headers["x-forwarded-for"]?.split(",").at(-1).trim() || request.socket.remoteAddress;
      const tooSoon = Date.now() - (lastRun.get(client) ?? 0) < cooldownMs;
      if (tooSoon || waiting >= maxQueued || today >= perDay) {
        return reply(response, 429, { error: "The demo is busy. Try again in a moment." });
      }
      if (lastRun.size > 1000) lastRun.clear();
      lastRun.set(client, Date.now());
      today++;
      return reply(response, 202, { runId: start(scenario).runId });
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
