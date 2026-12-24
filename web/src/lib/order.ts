// Orders are read straight from the chain, so they work without the demo server.
import { decodeEventLog, type Address, type Hex } from "viem";
import { escrow, publicClient } from "../chain/client";
import { escrowAbi } from "../chain/contracts";
import { same, sleep, ZERO_HANDLE } from "./format";

export const State = { None: 0, Opened: 1, Accepted: 2, Funded: 3, Paid: 4, Disputed: 5, Released: 6, Refunded: 7, Cancelled: 8, Checked: 9 } as const;
export const STATE_NAMES = Object.keys(State);

export interface Order {
  seller: Address;
  buyer: Address;
  state: number;
  deadline: bigint;
  reported: boolean;
  paid: boolean;
  amount: Hex;
  locked: Hex;
  buyerKey: Hex;
  reportable: Hex;
  /** What the escrow still holds. After a check, zero means the tokens reached the buyer. */
  held: Hex;
  checks: number;
}

export const MAX_CHECKS = 2;

export const readOrder = (id: bigint) => publicClient.readContract({ ...escrow, functionName: "getOrder", args: [id] }) as Promise<Order>;

/** Waits until the RPC node shows the new state. After funding, also until the locked handle is real. */
export async function waitForState(id: bigint, states: number[]) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const order = await readOrder(id);
    if (states.includes(order.state) && (order.state !== State.Funded || order.locked !== ZERO_HANDLE)) return order;
    await sleep(1500);
  }
  throw new Error("The network is slow to show this step. Your transaction is safe; reload in a moment.");
}

export function orderIdFrom(logs: { address: string; topics: Hex[] | [] ; data: Hex }[]) {
  for (const log of logs) {
    if (!same(log.address, escrow.address) || !log.topics[0]) continue;
    const event = decodeEventLog({ abi: escrowAbi, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
    if (event.eventName === "StateChanged") return event.args.id;
  }
  throw new Error("The order id was not in the receipt.");
}

export interface OrderEvent {
  label: string;
  hash: Hex;
  block: bigint;
}

// The public RPC serves at most 10,000 blocks per log query, and BSC testnet makes a block every half second.
const SPAN = 9_999n;
const WINDOWS = 4;

export async function readEvents(id: bigint): Promise<OrderEvent[]> {
  const latest = await publicClient.getBlockNumber();
  const windows = Array.from({ length: WINDOWS }, (_, i) => latest - BigInt(i) * (SPAN + 1n));
  const found = await Promise.all(
    windows.flatMap((toBlock) =>
      (["StateChanged", "Reported"] as const).map((eventName) =>
        publicClient
          .getContractEvents({ ...escrow, eventName, args: { id }, fromBlock: toBlock - SPAN, toBlock })
          .catch(() => []),
      ),
    ),
  );
  return found
    .flat()
    .map((log) => {
      const { eventName, args } = log as unknown as { eventName: string; args: { state?: number } };
      return {
        label: eventName === "Reported" ? "Reported" : `StateChanged: ${STATE_NAMES[args.state ?? 0]}`,
        hash: log.transactionHash,
        block: log.blockNumber,
      };
    })
    .sort((a, b) => Number(a.block - b.block));
}

/** The latest orders where this wallet is the seller or the buyer. */
export async function myOrders(account: Address) {
  const count = (await publicClient.readContract({ ...escrow, functionName: "orderCount" })) as bigint;
  const ids = Array.from({ length: Number(count < 25n ? count : 25n) }, (_, i) => count - BigInt(i));
  const orders = await Promise.all(ids.map(async (id) => ({ id, order: await readOrder(id) })));
  return orders.filter(({ order }) => same(order.seller, account) || same(order.buyer, account));
}
