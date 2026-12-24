import assert from "node:assert/strict";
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
const post = (base, body) => fetch(`${base}/api/runs`, { method: "POST", body });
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

test("caps runs per day", async () => {
  const base = await serve({ dailyLimit: 1, run: async () => ({ result: {}, used: 0n }) });
  assert.equal((await post(base, '{"scenario":"clean"}')).status, 202);
  assert.equal((await post(base, '{"scenario":"clean"}')).status, 429);
});
