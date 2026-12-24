// One state machine for every step: encrypting, confirm in wallet, sent, confirmed, or a plain error.
import { useCallback, useRef, useState } from "react";
import { BaseError, ContractFunctionRevertedError, InsufficientFundsError, UserRejectedRequestError, type Hex } from "viem";

export type Phase = "idle" | "sign" | "encrypting" | "wallet" | "sent" | "server" | "syncing" | "decrypting" | "done" | "error";

export interface TaskState {
  name?: string;
  phase: Phase;
  since: number;
  hash?: Hex;
  error?: string;
}

export type Report = (phase: Phase, hash?: Hex) => void;

const REVERTS: Record<string, string> = {
  NotAllowed: "The contract does not allow this wallet to do that step.",
  WrongState: "This order has already moved on. Reload to see where it is.",
  TooLate: "The one-hour payment window has closed.",
  TooEarly: "The payment window is still open.",
  NoChecksLeft: "This order has used both payer checks. Release anyway, or raise a dispute.",
  EntryLimit: "This wallet already has ten live warnings.",
  DailyLimit: "This wallet has used its 10 payer checks for today. Try again after midnight UTC.",
};

/** Selector of WarningGuard's DailyLimit(). */
const DAILY_LIMIT = "0x05d6f43b";

export function explain(error: unknown): string {
  const code = (error as { code?: number })?.code;
  if (/not ready for decryption|readiness_check/i.test(`${(error as Error)?.message} ${((error as Error)?.cause as Error)?.message}`)) {
    return "Zama's test network has not processed this value yet. It is usually seconds, but can be hours when that network is down. Your order is safe; reveal again later.";
  }
  if (error instanceof BaseError) {
    if (error.walk((e) => e instanceof UserRejectedRequestError || (e as { code?: number }).code === 4001)) {
      return "You rejected the request in your wallet. Nothing was sent.";
    }
    if (error.walk((e) => e instanceof InsufficientFundsError)) return "This step needs a little tBNB for the network fee. Get some test gas, then retry.";
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    // This error comes from the guard behind the escrow, so the escrow's ABI cannot name it.
    if (reverted?.signature === DAILY_LIMIT) return REVERTS.DailyLimit;
    if (reverted) return REVERTS[reverted.data?.errorName ?? ""] ?? "The contract refused this step, so nothing was sent.";
    return `${error.shortMessage.replace(/\.$/, "")}. Retry when ready.`;
  }
  if (code === 4001) return "You rejected the request in your wallet. Nothing was sent.";
  return error instanceof Error ? error.message : "Something went wrong. Retry.";
}

const IDLE: TaskState = { phase: "idle", since: 0 };
export const isBusy = (task: TaskState) => !["idle", "done", "error"].includes(task.phase);

export function useTask() {
  const [state, setState] = useState<TaskState>(IDLE);
  const active = useRef(false);

  const run = useCallback(async (name: string, work: (report: Report) => Promise<void>) => {
    if (active.current) return false;
    active.current = true;
    let hash: Hex | undefined;
    const report: Report = (phase, sent) => {
      hash = sent ?? hash;
      setState((old) => ({ name, phase, hash, since: old.name === name && old.phase === phase ? old.since : Date.now() }));
    };
    report("syncing");
    try {
      await work(report);
      report("done");
      return true;
    } catch (error) {
      console.warn(name, error);
      setState({ name, phase: "error", hash, since: Date.now(), error: explain(error) });
      return false;
    } finally {
      active.current = false;
    }
  }, []);

  const reset = useCallback(() => {
    if (!active.current) setState(IDLE);
  }, []);

  return { ...state, busy: isBusy(state), run, reset };
}

export type Task = ReturnType<typeof useTask>;
