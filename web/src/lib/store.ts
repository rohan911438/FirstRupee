// A convenience list only. Every order screen rebuilds from the chain.
import type { Hex } from "viem";
import { ADDRESSES } from "../chain/contracts";
import type { Outcome, Payer } from "./fingerprint";

export interface Saved {
  id: string;
  /** Which side the visitor took against the bot. Absent for a two-person order. */
  solo?: "buyer" | "seller";
  outcome?: Outcome;
  /** What this browser typed, kept here only. */
  committed?: Payer;
  seen?: Payer;
  /** Who the seller's bank showed for the full payment, and its reference number. */
  fullPayer?: Payer;
  utr?: string;
  txs: Partial<Record<string, Hex>>;
  at: number;
}

const KEY = `firstrupee:orders:${ADDRESSES.escrow.toLowerCase()}`;

export function savedOrders(): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const savedOrder = (id: string) => savedOrders().find((order) => order.id === id);

export function saveOrder(id: string, patch: Partial<Omit<Saved, "id">>) {
  const list = savedOrders();
  const old = list.find((order) => order.id === id);
  const next: Saved = { at: Date.now(), ...old, ...patch, id, txs: { ...old?.txs, ...patch.txs } };
  try {
    localStorage.setItem(KEY, JSON.stringify([next, ...list.filter((order) => order.id !== id)].slice(0, 30)));
  } catch {
    // Private mode or a full store: the chain still has the order.
  }
}
