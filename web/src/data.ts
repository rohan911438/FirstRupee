export type Scenario = "clean" | "warned" | "mismatch";
export type StepState = "pending" | "active" | "done" | "failed";

export interface Step {
  id: string;
  actor: "seller" | "buyer" | "contract";
  label: string;
  state: StepState;
  txHash?: string;
  ciphertext?: string;
}

export interface Result {
  orderId: string;
  agreed: "500.00";
  locked: "500.00" | "0.00";
  fundTx: string;
}

export interface Run {
  scenario: Scenario;
  status: "queued" | "running" | "done" | "error";
  steps: Step[];
  result?: Result;
  error?: string;
  /** false means the run was simulated in this browser. */
  live: boolean;
  /** Set when this is a replay of a real testnet run, with the date it ran. */
  recorded?: string;
  startedAt: number;
  endedAt?: number;
}

export const AMOUNT = "500.00";

export const SCENARIOS: Record<Scenario, { name: string; hint: string; declared: string; seen: string }> = {
  clean: {
    name: "Clean payer",
    hint: "The bank shows the account the buyer committed.",
    declared: "ASHA VERMA XXXXXX3210",
    seen: "ASHA VERMA XXXXXX3210",
  },
  warned: {
    name: "Warned payer",
    hint: "The account matches, but two other sellers warned about it.",
    declared: "RAVI KUMAR XXXXXX9999",
    seen: "RAVI KUMAR XXXXXX9999",
  },
  mismatch: {
    name: "Mismatched payer",
    hint: "The buyer commits one account and pays from another.",
    declared: "ASHA VERMA XXXXXX3210",
    seen: "NEHA SINGH XXXXXX1111",
  },
};

export const SCENARIO_IDS = Object.keys(SCENARIOS) as Scenario[];

/** What the contract code does for each transaction step. */
export const CALLS: Record<string, { fn: string; event: string; wallet: "seller" | "buyer" }> = {
  open: { fn: "openOrder", event: "StateChanged: Opened", wallet: "seller" },
  accept: { fn: "accept", event: "StateChanged: Accepted", wallet: "buyer" },
  fund: { fn: "fund", event: "StateChanged: Funded", wallet: "seller" },
  paid: { fn: "markPaid", event: "StateChanged: Paid", wallet: "buyer" },
  release: { fn: "release", event: "StateChanged: Released", wallet: "seller" },
  report: { fn: "report", event: "Reported", wallet: "seller" },
};

export const short = (value: string) => (value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value);
