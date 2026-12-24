// HTTP layer: hands out test funds and runs the counterparty bot. It never sees a plaintext value:
// encrypted inputs arrive already made in the visitor's browser.
import { createServer } from "node:http";

export const GAS_DRIP = 1_000_000_000_000_000n; // 0.001 tBNB, about four trades
export const GAS_LOW = 600_000_000_000_000n;

export const authMessage = (address, expires) => `FirstRupee testnet demo\nAddress: ${address}\nExpires: ${expires}`;

const HANDLE = /^0x[0-9a-fA-F]{64}$/;
const PROOF = /^0x[0-9a-fA-F]{2,16000}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

// Which bot wallet acts, from which order states, and whether it submits an encrypted input.
// States: 1 Opened, 2 Accepted, 3 Funded, 4 Paid, 5 Disputed, 9 Checked.
const ACTIONS = {
  accept: { bot: "buyer", states: [1], input: true },
  fund: { bot: "seller", states: [2], input: true },
  markPaid: { bot: "buyer", states: [3] },
  concede: { bot: "buyer", states: [3, 4, 5, 9] },
  release: { bot: "seller", states: [3, 4], input: true },
  cancel: { bot: "seller", states: [1, 2] },
};

/** Fixed counts per UTC day, so one visitor cannot spend the demo's test gas. */
function createLimits() {
  let day = "";
  const counts = new Map();
  return (entries) => {
    const now = new Date().toISOString().slice(0, 10);
    if (now !== day) {
      day = now;
      counts.clear();
    }
    if (entries.some(([key, max]) => (counts.get(key) ?? 0) >= max)) return false;
    for (const [key] of entries) counts.set(key, (counts.get(key) ?? 0) + 1);
    return true;
  };
}

export function createApp({ health, verify, bot, getOrder, botSend, balance, drip, giveTokens, origin = "*", retryMs = 2000 }) {
  const allow = createLimits();
  const busy = new Set();
  const allowedOrigin = origin === "*" ? "*" : origin.replace(/\/+$/, "");

  function reply(response, status, body) {
    response.writeHead(status, {
      "content-type": "application/json",
      "cache-control": "no-store",
      "access-control-allow-origin": allowedOrigin,
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "x-content-type-options": "nosniff",
      "cross-origin-resource-policy": "cross-origin",
    });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  }

  async function body(request, response) {
    // Forces a CORS preflight, so other websites cannot make their visitors spend the demo's gas.
    if (!request.headers["content-type"]?.startsWith("application/json")) {
      return void reply(response, 415, { error: "Send JSON" });
    }
    const from = request.headers.origin;
    if (allowedOrigin !== "*" && from && from !== allowedOrigin) return void reply(response, 403, { error: "Origin not allowed" });
    let text = "";
    for await (const part of request) {
      text += part;
      if (text.length > 20_000) return void reply(response, 413, { error: "Request too large" });
    }
    try {
      return JSON.parse(text) ?? {};
    } catch {
      return void reply(response, 400, { error: "Body must be JSON" });
    }
  }

  /** The wallet that signed, or undefined. The signature lasts at most an hour. */
  async function signer(auth) {
    const { address, expires, signature } = auth ?? {};
    const now = Math.floor(Date.now() / 1000);
    if (!ADDRESS.test(address ?? "") || !Number.isInteger(expires) || expires < now || expires > now + 3700) return;
    if (typeof signature !== "string" || !(await verify(address, authMessage(address, expires), signature).catch(() => false))) return;
    return address.toLowerCase();
  }

  // Render sits behind Cloudflare, which sets cf-connecting-ip itself. Otherwise use what the last proxy added.
  const ipOf = (request) =>
    request.headers["cf-connecting-ip"] || request.headers["x-forwarded-for"]?.split(",").at(-1).trim() || request.socket.remoteAddress;

  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const limited = (response) => reply(response, 429, { error: "Today's demo limit is reached for this wallet or network." });

  async function fundMe(response, who, ip, role) {
    const sent = {};
    if ((await balance(who)) < GAS_LOW) {
      if (!allow([[`gas:${who}`, 1], [`gas-ip:${ip}`, 5], ["gas", 50]])) return limited(response);
      sent.gasTx = await drip(who);
    }
    if (role === "seller") {
      if (!allow([[`token:${who}`, 1], [`token-ip:${ip}`, 5], ["token", 60]])) {
        if (!sent.gasTx) return limited(response);
      } else {
        sent.tokenTx = await giveTokens(who);
      }
    }
    return reply(response, 200, sent);
  }

  function spend(who, ip) {
    return allow([[`bot:${who}`, 30], [`bot-ip:${ip}`, 60], ["bot", 500]]);
  }

  async function open(response, who, ip, input) {
    if (!HANDLE.test(input.handle ?? "") || !PROOF.test(input.proof ?? "")) {
      return reply(response, 400, { error: "Missing the encrypted amount" });
    }
    if (!spend(who, ip)) return limited(response);
    const { hash, orderId } = await botSend("seller", "openOrder", [input.auth.address, input.handle, input.proof]);
    return reply(response, 200, { tx: hash, orderId: String(orderId) });
  }

  async function act(response, who, ip, id, name, input) {
    const action = ACTIONS[name];
    if (action.input && (!HANDLE.test(input.handle ?? "") || !PROOF.test(input.proof ?? ""))) {
      return reply(response, 400, { error: "Missing the encrypted input" });
    }
    const counterparty = action.bot === "buyer" ? "seller" : "buyer";
    // Only the person on the other side of a bot order may drive it. A lagging RPC node may need a moment.
    let order;
    for (let attempt = 0; attempt < 5; attempt++) {
      order = await getOrder(id);
      if (action.states.includes(Number(order.state))) break;
      await new Promise((resolve) => setTimeout(resolve, retryMs));
    }
    if (!same(order[action.bot], bot[action.bot]) || !same(order[counterparty], who)) {
      return reply(response, 403, { error: "This order is not between your wallet and the demo bot" });
    }
    if (!action.states.includes(Number(order.state))) return reply(response, 409, { error: "That step is not available now" });
    if (!spend(who, ip)) return limited(response);
    const args = action.input ? [BigInt(id), input.handle, input.proof] : [BigInt(id)];
    const { hash } = await botSend(action.bot, name, args);
    return reply(response, 200, { tx: hash });
  }

  async function handle(request, response) {
    const pathname = request.url.split("?")[0];
    if (request.method === "OPTIONS") return reply(response, 204);
    if (request.method === "GET" && pathname === "/api/health") return reply(response, 200, health());

    const route = /^\/api\/(?:(fund-me)|bot\/(open)|bot\/([1-9]\d{0,9})\/(accept|fund|markPaid|concede|release|cancel))$/.exec(pathname);
    if (request.method !== "POST" || !route) return reply(response, 404, { error: "Not found" });
    const input = await body(request, response);
    if (input === undefined) return;
    const who = await signer(input.auth);
    if (!who) return reply(response, 401, { error: "Sign in with your wallet again" });
    const state = health();
    if (!state.ready) return reply(response, 503, { error: state.reason });

    // One request per wallet at a time.
    if (busy.has(who)) return reply(response, 429, { error: "Your previous step is still running." });
    busy.add(who);
    try {
      const [, funding, opening, id, name] = route;
      const ip = ipOf(request);
      if (funding) return await fundMe(response, who, ip, input.role);
      if (opening) return await open(response, who, ip, input);
      return await act(response, who, ip, id, name, input);
    } catch (error) {
      console.error("request failed:", error.shortMessage ?? error.message);
      return reply(response, 502, { error: "The testnet step did not go through. Try again." });
    } finally {
      busy.delete(who);
    }
  }

  return createServer((request, response) => {
    // Aborted uploads and odd URLs must never take the process down.
    handle(request, response).catch((error) => {
      console.error("request failed:", error.message);
      if (!response.headersSent && !response.destroyed) reply(response, 400, { error: "Bad request" });
    });
  });
}
