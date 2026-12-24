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

/** A made-up payer: a name and the last four digits of an account. */
export interface Payer {
  name: string;
  digits: string;
}

export const validPayer = (p: Payer) => /[a-z]/i.test(p.name) && /^\d{4}$/.test(p.digits);
export const payerKey = (p: Payer) => fingerprint(p.name, p.digits);

export const PAYERS = {
  asha: { name: "Asha Verma", digits: "3210" },
  ravi: { name: "Ravi Kumar", digits: "9999" },
  neha: { name: "Neha Singh", digits: "1111" },
} satisfies Record<string, Payer>;

export type Outcome = "clean" | "mismatch" | "warned";

export const OUTCOMES: Record<Outcome, { title: string; detail: string; committed: Payer; seen: Payer }> = {
  clean: {
    title: "Clean payment",
    detail: "The bank shows the account the buyer committed.",
    committed: PAYERS.asha,
    seen: PAYERS.asha,
  },
  mismatch: {
    title: "Different payer",
    detail: "The buyer commits Asha Verma 3210, the bank shows Neha Singh 1111.",
    committed: PAYERS.asha,
    seen: PAYERS.neha,
  },
  warned: {
    title: "Warned payer",
    detail: "Ravi Kumar 9999 matches, but two project-run sellers have reported this account.",
    committed: PAYERS.ravi,
    seen: PAYERS.ravi,
  },
};
