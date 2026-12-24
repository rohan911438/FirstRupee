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

export function createApp({ health, scenarios, run, afterRun = async () => {}, origin = "*", dailyLimit = 100, maxQueued = 5 }) {
  const runs = new Map();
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
      try {
        const { result, used } = await run(scenario, (id, patch) => Object.assign(entry.steps.find((s) => s.id === id), patch));
        entry.result = result;
        entry.status = "done";
        if (used > 0n) await afterRun().catch((error) => console.error("replenish failed:", error.shortMessage ?? error.message));
      } catch (error) {
        console.error("run failed:", error.shortMessage ?? error.message);
        entry.status = "error";
        entry.error = "The run did not finish, so this payer was not checked.";
      } finally {
        waiting--;
      }
    });
    return entry;
  }

  function reply(response, status, body) {
    response.writeHead(status, {
      "content-type": "application/json",
      "cache-control": "no-store",
      "access-control-allow-origin": origin,
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "x-content-type-options": "nosniff",
    });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  }

  return createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    if (request.method === "OPTIONS") return reply(response, 204);
    if (request.method === "GET" && pathname === "/api/health") return reply(response, 200, health());

    if (request.method === "GET" && pathname.startsWith("/api/runs/")) {
      const entry = runs.get(pathname.slice("/api/runs/".length));
      return entry ? reply(response, 200, entry) : reply(response, 404, { error: "Unknown run" });
    }

    if (request.method === "POST" && pathname === "/api/runs") {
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
      if (waiting >= maxQueued || today >= dailyLimit) return reply(response, 429, { error: "The demo is busy. Try again later." });
      today++;
      return reply(response, 202, { runId: start(scenario).runId });
    }

    return reply(response, 404, { error: "Not found" });
  });
}
