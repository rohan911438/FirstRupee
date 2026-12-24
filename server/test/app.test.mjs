import assert from "node:assert/strict";
import { connect } from "node:net";
import { after, test } from "node:test";
import { createApp } from "../src/app.mjs";
import { createPool } from "../src/pool.mjs";

const servers = [];
after(() => servers.forEach((server) => server.close()));

async function serve(options) {
  const server = createApp({ scenarios: ["clean"], health: () => ({ ready: true }), ...options });
  servers.push(server);
  await new Promise((resolve) => server.listen(0, resolve));
  return `http://127.0.0.1:${server.address().port}`;
}
const post = (base, body, type = "application/json") =>
  fetch(`${base}/api/runs`, { method: "POST", body, headers: { "content-type": type } });
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test("refuses runs when not ready", async () => {
  const base = await serve({ health: () => ({ ready: false, reason: "not deployed" }) });
  assert.equal((await post(base, '{"scenario":"clean"}')).status, 503);
});

test("rejects bad input", async () => {
  const base = await serve({});
  assert.equal((await post(base, "nope")).status, 400);
  assert.equal((await post(base, '{"scenario":"x"}')).status, 400);
  assert.equal((await post(base, "x".repeat(2000))).status, 413);
});

test("a failed run reads as not checked and hides the cause", async () => {
  const base = await serve({ run: async () => { throw new Error("secret detail"); } });
  const { runId } = await (await post(base, '{"scenario":"clean"}')).json();
  await settle();
  const run = await (await fetch(`${base}/api/runs/${runId}`)).json();
  assert.equal(run.status, "error");
  assert.match(run.error, /not checked/);
  assert.ok(!JSON.stringify(run).includes("secret detail"));
});

test("survives a malformed URL and an aborted upload", async () => {
  const base = await serve({});
  const port = Number(new URL(base).port);
  const raw = (text) =>
    new Promise((resolve) => {
      const socket = connect(port, "127.0.0.1", () => {
        socket.write(text);
        setTimeout(() => socket.destroy(), 20);
      });
      socket.on("close", resolve);
    });
  await raw("GET //[ HTTP/1.1\r\nHost: x\r\n\r\n");
  await raw("POST /api/runs HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 50\r\n\r\n{");
  await settle();
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
});

test("refuses non-JSON posts and foreign origins", async () => {
  const base = await serve({ origin: "https://demo.example/" });
  assert.equal((await post(base, '{"scenario":"clean"}', "text/plain")).status, 415);
  const foreign = await fetch(`${base}/api/runs`, {
    method: "POST",
    body: '{"scenario":"clean"}',
    headers: { "content-type": "application/json", origin: "https://other.example" },
  });
  assert.equal(foreign.status, 403);
});

test("a hung run times out and the queue moves on", async () => {
  let calls = 0;
  const base = await serve({
    cooldownMs: 0,
    runTimeoutMs: 30,
    settleMs: 20,
    run: () => (++calls === 1 ? new Promise(() => {}) : Promise.resolve({ result: {} })),
  });
  const first = await (await post(base, '{"scenario":"clean"}')).json();
  const second = await (
    await fetch(`${base}/api/runs`, { method: "POST", body: '{"scenario":"clean"}', headers: from("other") })
  ).json();
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal((await (await fetch(`${base}/api/runs/${first.runId}`)).json()).status, "error");
  assert.equal((await (await fetch(`${base}/api/runs/${second.runId}`)).json()).status, "done");
});

const from = (ip) => ({ "content-type": "application/json", "cf-connecting-ip": ip });

const fake = (over = {}) => ({
  agreed: "500.00",
  begin: async () => ({ orderId: 7n }),
  fund: async () => ({ locked: "500.00", fundTx: "0x1" }),
  paid: async () => {},
  release: async () => {},
  report: async () => {},
  giveBack: async () => {},
  ...over,
});
const send = async (base, path, body) => {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
  return { status: response.status, ...(await response.json()) };
};
const payer = { name: "Asha Verma", digits: "3210" };

test("an interactive order runs its steps only in order", async () => {
  const base = await serve({ actions: fake(), cooldownMs: 0 });
  const { orderId } = await send(base, "/api/orders", { payer });
  await settle();
  const step = (name, body = {}) => send(base, `/api/orders/${orderId}/${name}`, body);
  assert.equal((await step("release")).status, 409);
  assert.equal((await step("fund", { payer: { name: "x", digits: "12345678" } })).status, 400);
  for (const [name, body] of [["fund", { payer }], ["paid"], ["report"], ["release"]]) {
    assert.equal((await step(name, body)).status, 202, name);
    await settle();
  }
  assert.equal((await step("release")).status, 409);
});

test("a blocked order cannot be marked paid, and unknown orders are refused", async () => {
  const base = await serve({ actions: fake({ fund: async () => ({ locked: "0.00", fundTx: "0x1" }) }), cooldownMs: 0 });
  const { orderId } = await send(base, "/api/orders", { payer });
  await settle();
  await send(base, `/api/orders/${orderId}/fund`, { payer });
  await settle();
  assert.equal((await send(base, `/api/orders/${orderId}/paid`, {})).status, 409);
  const unknown = "00000000-0000-0000-0000-000000000000";
  assert.equal((await send(base, `/api/orders/${unknown}/paid`, {})).status, 404);
});

test("an abandoned funded order gives the tokens back", async () => {
  let returned;
  const base = await serve({ actions: fake({ giveBack: async (id) => (returned = id) }), cooldownMs: 0, orderTtlMs: 60 });
  const { orderId } = await send(base, "/api/orders", { payer });
  await settle();
  await send(base, `/api/orders/${orderId}/fund`, { payer });
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(returned, 7n);
});

test("a refused warning leaves the order open for release", async () => {
  const refuse = async () => {
    throw new Error("EntryLimit");
  };
  const base = await serve({ actions: fake({ report: refuse }), cooldownMs: 0 });
  const { orderId } = await send(base, "/api/orders", { payer });
  await settle();
  for (const [name, body] of [["fund", { payer }], ["paid", {}], ["report", {}]]) {
    await send(base, `/api/orders/${orderId}/${name}`, body);
    await settle();
  }
  assert.equal((await send(base, `/api/orders/${orderId}/release`, {})).status, 202);
});

test("one visitor cannot hold more than one slot, or more than their daily share", async () => {
  let finish;
  const base = await serve({ cooldownMs: 0, perClientDaily: 2, run: () => new Promise((resolve) => (finish = () => resolve({ result: {} }))) });
  const go = (ip) => fetch(`${base}/api/runs`, { method: "POST", body: '{"scenario":"clean"}', headers: from(ip) });
  assert.equal((await go("a")).status, 202);
  assert.equal((await go("a")).status, 429);
  assert.equal((await go("b")).status, 202);
  await settle();
  finish();
  await settle();
  finish();
  await settle();
  assert.equal((await go("a")).status, 202);
  await settle();
  finish();
  await settle();
  assert.equal((await go("a")).status, 429);
});

test("a timed-out step ends the order and ignores late results", async () => {
  let done;
  const slow = () => new Promise((resolve) => (done = () => resolve({ locked: "500.00", fundTx: "0x1" })));
  const base = await serve({ actions: fake({ fund: slow }), cooldownMs: 0, runTimeoutMs: 40, settleMs: 40 });
  const { orderId } = await send(base, "/api/orders", { payer });
  await settle();
  const { runId } = await send(base, `/api/orders/${orderId}/fund`, { payer });
  await new Promise((resolve) => setTimeout(resolve, 150));
  done();
  await settle();
  assert.equal((await (await fetch(`${base}/api/runs/${runId}`)).json()).status, "error");
  assert.equal((await send(base, `/api/orders/${orderId}/paid`, {})).status, 409);
});

test("refuses payers that were not encrypted ahead of time", async () => {
  const base = await serve({ actions: fake({ accepts: (role, p) => p.name === "Asha Verma" }), cooldownMs: 0 });
  assert.equal((await send(base, "/api/orders", { payer: { name: "Someone Else", digits: "1234" } })).status, 400);
  assert.equal((await send(base, "/api/orders", { payer })).status, 202);
});

test("prepared inputs are used once before any repeats", () => {
  const pool = createPool({ escrow: "0x1", batches: [{ proof: "0xp", inputs: [["BUYER", "euint128", "5", "a"], ["BUYER", "euint128", "5", "b"]] }] });
  const seen = [pool.take("BUYER", "euint128", "5"), pool.take("BUYER", "euint128", "5")].map((e) => e.handle);
  assert.deepEqual(seen.sort(), ["a", "b"]);
  assert.equal(pool.take("BUYER", "euint128", "6"), undefined);
});

test("caps runs per day", async () => {
  const base = await serve({ cooldownMs: 0, dailyLimit: 1, run: async () => ({ result: {} }) });
  assert.equal((await post(base, '{"scenario":"clean"}')).status, 202);
  assert.equal((await post(base, '{"scenario":"clean"}')).status, 429);
});
