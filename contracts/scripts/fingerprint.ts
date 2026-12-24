import { keccak256, toUtf8Bytes } from "ethers";

/** Fingerprint built only from what a bank alert shows: first 8 letters of the name, plus the visible identifier. */
export function fingerprint(payerName: string, identifier: string): bigint {
  const name = payerName.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8);
  const id = identifier.trim().toLowerCase();
  const local = id.split("@")[0];
  const masked = /^[x*]+\d{4}$/.test(local) || /^\d{4}$/.test(local);
  const tail = masked ? local.slice(-4) : id;
  if (!name || !tail) throw new Error("Payer name and identifier are required");
  return BigInt(keccak256(toUtf8Bytes(`${name}|${tail}`)).slice(0, 34));
}
