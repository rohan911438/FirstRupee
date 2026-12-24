import { keccak256, toBytes } from "viem";

/** Same rule as contracts/scripts/fingerprint.ts; a test checks they agree. */
export function fingerprint(payerName, identifier) {
  const name = payerName.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8);
  const id = identifier.trim().toLowerCase();
  const local = id.split("@")[0];
  const masked = /^[x*]+\d{4}$/.test(local) || /^\d{4}$/.test(local);
  return BigInt(keccak256(toBytes(`${name}|${masked ? local.slice(-4) : id}`)).slice(0, 34));
}
