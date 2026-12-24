// A trade record made only in this browser: what the chain shows, and what this person typed, kept apart.
import type { Address, Hex } from "viem";
import { addressUrl, publicClient, txUrl } from "../chain/client";
import { ADDRESSES } from "../chain/contracts";
import type { Payer } from "./fingerprint";
import { money } from "./format";
import { STATE_NAMES, type Order, type OrderEvent } from "./order";

export interface RecordInput {
  id: string;
  order: Order;
  me: "seller" | "buyer";
  account: Address;
  events: OrderEvent[];
  /** Transactions this browser remembers, for steps the log search no longer reaches. */
  txs: Partial<Record<string, Hex>>;
  amount?: bigint;
  locked?: bigint;
  held?: bigint;
  committed?: Payer;
  seen?: Payer;
  fullPayer?: Payer;
  utr?: string;
}

type Row = [label: string, value: string, href?: string];

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const table = (rows: Row[]) =>
  `<table>${rows
    .map(([label, value, href]) => `<tr><th>${escape(label)}</th><td>${href ? `<a href="${escape(href)}">${escape(value)}</a>` : escape(value)}</td></tr>`)
    .join("")}</table>`;
const payer = (p?: Payer) => (p ? `${p.name}, ${p.digits}` : "Not entered");
const when = (seconds: bigint) => new Date(Number(seconds) * 1000).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "medium" });

export async function buildRecord(input: RecordInput): Promise<string> {
  const { id, order, me, events } = input;
  const times = await Promise.all(
    events.map((e) =>
      publicClient.getBlock({ blockNumber: e.block }).then(
        (b) => `${when(b.timestamp)} IST`,
        () => `Block ${e.block}`,
      ),
    ),
  );
  const known = new Set(events.map((e) => e.hash));
  const remembered = Object.entries(input.txs).filter(([, hash]) => hash && !known.has(hash)) as [string, Hex][];
  const chain: Row[] = [
    ["Network", "BSC testnet (chain 97)"],
    ["Escrow contract", ADDRESSES.escrow, addressUrl(ADDRESSES.escrow)],
    ["Seller wallet", order.seller, addressUrl(order.seller)],
    ["Buyer wallet", order.buyer, addressUrl(order.buyer)],
    ["Status", STATE_NAMES[order.state]],
    ...events.map((e, i): Row => [e.label.replace("StateChanged: ", ""), `${times[i]}, ${e.hash}`, txUrl(e.hash)]),
    ...remembered.map(([step, hash]): Row => [`Transaction: ${step}`, hash, txUrl(hash)]),
    ...(events.length || remembered.length ? [] : [["Transactions", "The public node no longer lists them. See the escrow contract page.", addressUrl(ADDRESSES.escrow)] as Row]),
  ];
  const decrypted: Row[] = [
    ["Order amount", input.amount === undefined ? "Not decrypted" : `${money(input.amount)} test cUSDC`],
    ["Locked amount", input.locked === undefined ? "Not decrypted" : `${money(input.locked)} test cUSDC`],
    ...(input.held === undefined ? [] : [["Held after the full-payment check", `${money(input.held)} test cUSDC`] as Row]),
  ];
  const typed: Row[] =
    me === "seller"
      ? [
          ["₹1 test payment came from", payer(input.seen)],
          ["Full payment came from", payer(input.fullPayer)],
          ["UTR of the full payment", input.utr || "Not entered"],
        ]
      : [["Payer I committed to", payer(input.committed)]];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>FirstRupee trade record, order ${escape(id)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#17123f}h1{margin-bottom:0}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:.5rem;border-bottom:1px solid #ccc;overflow-wrap:anywhere}th{width:35%}</style>
<h1>Trade record: order #${escape(id)}</h1><p>Made by the ${me} (${escape(input.account)}) on ${escape(when(BigInt(Math.floor(Date.now() / 1000))))} IST. Testnet demo.</p>
<h2>From the blockchain</h2>${table(chain)}
<h2>Decrypted by the ${me}'s wallet</h2>${table(decrypted)}
<h2>Typed by the ${me}</h2>${table(typed)}
<p>FirstRupee did not check the typed entries with any bank. This record does not prove where the money came from. Keep it with your bank statement and your chat with the ${me === "seller" ? "buyer" : "seller"}.</p></html>`;
}

export function download(name: string, html: string) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
