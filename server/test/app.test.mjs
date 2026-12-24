import assert from "node:assert/strict";
import { connect } from "node:net";
import { after, test } from "node:test";
import { createApp } from "../src/app.mjs";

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
    run: () => (++calls === 1 ? new Promise(() => {}) : Promise.resolve({ result: {} })),
  });
  const first = await (await post(base, '{"scenario":"clean"}')).json();
  const second = await (await post(base, '{"scenario":"clean"}')).json();
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal((await (await fetch(`${base}/api/runs/${first.runId}`)).json()).status, "error");
  assert.equal((await (await fetch(`${base}/api/runs/${second.runId}`)).json()).status, "done");
});

test("caps runs per day", async () => {
  const base = await serve({ cooldownMs: 0, dailyLimit: 1, run: async () => ({ result: {} }) });
  assert.equal((await post(base, '{"scenario":"clean"}')).status, 202);
  assert.equal((await post(base, '{"scenario":"clean"}')).status, 429);
});
