// Encrypted inputs made ahead of time. A small free server cannot generate the proofs itself (one
// takes about 33 CPU-seconds). The values are the demo's made-up payers and fixed amount.
import { existsSync, readFileSync } from "node:fs";

export const POOL_FILE = new URL("../pool.json", import.meta.url);
const keyOf = (role, type, value) => `${role}|${type}|${value}`;

export function createPool(data) {
  const groups = new Map();
  for (const { proof, inputs } of data.batches) {
    for (const [role, type, value, handle] of inputs) {
      const key = keyOf(role, type, value);
      if (!groups.has(key)) groups.set(key, { entries: [], next: 0 });
      groups.get(key).entries.push({ handle, proof });
    }
  }
  return {
    escrow: data.escrow,
    has: (role, type, value) => groups.has(keyOf(role, type, value)),
    /** Each entry is used once, starting at a random point; only then are they repeated. */
    take(role, type, value) {
      const group = groups.get(keyOf(role, type, value));
      if (!group) return undefined;
      if (group.next === 0) group.next = Math.floor(Math.random() * group.entries.length) + 1;
      return group.entries[group.next++ % group.entries.length];
    },
  };
}

export const loadPool = () => (existsSync(POOL_FILE) ? createPool(JSON.parse(readFileSync(POOL_FILE, "utf8"))) : null);
