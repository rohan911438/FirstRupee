import { keccak256, toBytes } from "viem";

/**
 * Port of server/src/fingerprint.mjs. It must give the same number, or a seller's entry would not match
 * a buyer's commitment: first 8 letters of the name, plus the last 4 digits, cut to 128 bits.
 */
export function fingerprint(payerName: string, identifier: string): bigint {
  const name = payerName.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8);
  const id = identifier.trim().toLowerCase();
  const local = id.split("@")[0];
  const masked = /^[x*]+\d{4}$/.test(local) || /^\d{4}$/.test(local);
  return BigInt(keccak256(toBytes(`${name}|${masked ? local.slice(-4) : id}`)).slice(0, 34));
}

/** A made-up payer: a name, and the last four digits of an account or a UPI ID. */
export interface Payer {
  name: string;
  digits: string;
}

export const validPayer = (p: Payer) => /[a-z]/i.test(p.name) && /^(\d{4}|[\w.-]{2,}@[a-z][a-z0-9.]+)$/i.test(p.digits.trim());
export const samePayer = (a: Payer, b: Payer) => payerKey(a) === payerKey(b);
export const payerKey = (p: Payer) => fingerprint(p.name, p.digits);

export const PAYERS = {
  asha: { name: "Asha Verma", digits: "3210" },
  ravi: { name: "Ravi Kumar", digits: "9999" },
  neha: { name: "Neha Singh", digits: "1111" },
} satisfies Record<string, Payer>;

export type Outcome = "clean" | "mismatch" | "warned";

export const OUTCOMES: Record<Outcome, { title: string; detail: string; committed: Payer; seen: Payer }> = {
  clean: {
    title: "Right payer",
    detail: "The bank shows the name the buyer gave.",
    committed: PAYERS.asha,
    seen: PAYERS.asha,
  },
  mismatch: {
    title: "Wrong payer",
    detail: "The buyer names Asha, the bank shows Neha.",
    committed: PAYERS.asha,
    seen: PAYERS.neha,
  },
  warned: {
    title: "Reported payer",
    detail: "Ravi matches, but two sellers (both ours) reported this account.",
    committed: PAYERS.ravi,
    seen: PAYERS.ravi,
  },
};
