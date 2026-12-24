import assert from "node:assert/strict";
import { connect } from "node:net";
import { after, test } from "node:test";
import { authMessage, createApp } from "../src/app.mjs";

const servers = [];
after(() => servers.forEach((server) => server.close()));

const ME = "0x1111111111111111111111111111111111111111";
const STRANGER = "0x2222222222222222222222222222222222222222";
const bot = { seller: "0x3333333333333333333333333333333333333333", buyer: "0x4444444444444444444444444444444444444444" };
const HANDLE = `0x${"ab".repeat(32)}`;

/** A fake chain. A signature is valid when it names the signing address. */
async function serve(overrides = {}) {
  const sent = [];
  const orders = { 7: { seller: ME, buyer: bot.buyer, state: 1 }, 8: { seller: bot.seller, buyer: ME, state: 2 } };
  const server = createApp({
    health: () => ({ ready: true }),
    verify: async (address, message, signature) => signature === `${address}:${message}`,
    bot,
    getOrder: async (id) => orders[id] ?? { seller: STRANGER, buyer: STRANGER, state: 0 },
    botSend: async (role, fn, args) => (sent.push([role, fn, args]), { hash: "0xhash", orderId: 9n }),
    balance: async () => 0n,
    drip: async () => "0xgas",
    giveTokens: async () => "0xtoken",
    retryMs: 1,
    ...overrides,
  });
  servers.push(server);
  await new Promise((resolve) => server.listen(0, resolve));
  return { base: `http://127.0.0.1:${server.address().port}`, sent, port: server.address().port };
}

function auth(address = ME, expires = Math.floor(Date.now() / 1000) + 600) {
  return { address, expires, signature: `${address}:${authMessage(address, expires)}` };
}
const post = (base, path, body, headers = {}) =>
  fetch(`${base}${path}`, {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  });

test("needs a valid, unexpired signature", async () => {
  const { base } = await serve();
  assert.equal((await post(base, "/api/fund-me", {})).status, 401);
  assert.equal((await post(base, "/api/fund-me", { auth: { ...auth(), signature: "0x00" } })).status, 401);
  assert.equal((await post(base, "/api/fund-me", { auth: auth(ME, 100) })).status, 401);
  assert.equal((await post(base, "/api/fund-me", { auth: auth(ME, Math.floor(Date.now() / 1000) + 86_400) })).status, 401);
});

test("drips gas once, and tokens only to sellers", async () => {
  const { base } = await serve();
  const first = await (await post(base, "/api/fund-me", { auth: auth(), role: "seller" })).json();
  assert.deepEqual(first, { gasTx: "0xgas", tokenTx: "0xtoken" });
  assert.equal((await post(base, "/api/fund-me", { auth: auth(), role: "buyer" })).status, 429);
  const other = await (await post(base, "/api/fund-me", { auth: auth(STRANGER), role: "buyer" })).json();
  assert.deepEqual(other, { gasTx: "0xgas" });
});

test("sends no gas to a funded wallet", async () => {
  const { base } = await serve({ balance: async () => 10n ** 18n });
  assert.deepEqual(await (await post(base, "/api/fund-me", { auth: auth(), role: "buyer" })).json(), {});
});

test("limits drips per network", async () => {
  const { base } = await serve();
  const statuses = [];
  for (let i = 1; i <= 6; i++) {
    const address = `0x${String(i).repeat(40)}`;
    statuses.push((await post(base, "/api/fund-me", { auth: auth(address) })).status);
  }
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
});

test("opens a bot order for the signing wallet", async () => {
  const { base, sent } = await serve();
  assert.equal((await post(base, "/api/bot/open", { auth: auth() })).status, 400);
  const response = await post(base, "/api/bot/open", { auth: auth(), handle: HANDLE, proof: "0x01" });
  assert.deepEqual(await response.json(), { tx: "0xhash", orderId: "9" });
  assert.deepEqual(sent, [["seller", "openOrder", [ME, HANDLE, "0x01"]]]);
});

test("lets only the human counterparty drive the bot", async () => {
  const { base, sent } = await serve();
  const input = { handle: HANDLE, proof: "0x01" };
  assert.equal((await post(base, "/api/bot/7/accept", { auth: auth(STRANGER), ...input })).status, 403);
  // Order 8 has the bot as seller, so the bot buyer has no part in it.
  assert.equal((await post(base, "/api/bot/8/accept", { auth: auth(), ...input })).status, 403);
  assert.equal((await post(base, "/api/bot/99/release", { auth: auth() })).status, 400);
  assert.equal((await post(base, "/api/bot/99/release", { auth: auth(), ...input })).status, 403);
  assert.equal((await post(base, "/api/bot/7/markPaid", { auth: auth() })).status, 409);
  assert.equal(sent.length, 0);
  assert.equal((await post(base, "/api/bot/7/accept", { auth: auth(), ...input })).status, 200);
  assert.equal((await post(base, "/api/bot/8/fund", { auth: auth(), ...input })).status, 200);
  assert.deepEqual(sent.map(([role, fn]) => `${role}:${fn}`), ["buyer:accept", "seller:fund"]);
});

test("runs one request per wallet at a time", async () => {
  let release;
  const { base } = await serve({ drip: () => new Promise((resolve) => (release = resolve)) });
  const first = post(base, "/api/fund-me", { auth: auth() });
  while (!release) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal((await post(base, "/api/fund-me", { auth: auth() })).status, 429);
  release("0xgas");
  assert.equal((await first).status, 200);
});

test("reports a failed transaction without details", async () => {
  const { base } = await serve({
    botSend: async () => {
      throw new Error("secret internal detail");
    },
  });
  const response = await post(base, "/api/bot/open", { auth: auth(), handle: HANDLE, proof: "0x01" });
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /secret/);
});

test("refuses when not ready, from other origins, or with bad bodies", async () => {
  const notReady = await serve({ health: () => ({ ready: false, reason: "no gas" }) });
  assert.equal((await post(notReady.base, "/api/fund-me", { auth: auth() })).status, 503);
  const { base } = await serve({ origin: "https://app.example/" });
  assert.equal((await post(base, "/api/fund-me", {}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await post(base, "/api/fund-me", "x", { "content-type": "text/plain" })).status, 415);
  assert.equal((await post(base, "/api/fund-me", "nope")).status, 400);
  assert.equal((await post(base, "/api/fund-me", "x".repeat(30_000))).status, 413);
});

test("survives an aborted upload", async () => {
  const { base, port } = await serve();
  await new Promise((resolve) => {
    const socket = connect(port, "127.0.0.1", () => {
      socket.write("POST /api/fund-me HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 50\r\n\r\n{");
      setTimeout(() => (socket.destroy(), resolve()), 20);
    });
  });
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
});
