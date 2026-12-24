import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, createOrder, orderAction, type OrderAction, type Payer } from "./api";
import { AMOUNT, type Step } from "./data";
import { pollRun, sleep } from "./useDemo";

/** Where the order stands. "commit" exists only on screen: nothing has been sent yet. */
export type Phase = "start" | "commit" | "accepted" | "funded" | "paid" | "released";
type Kind = "create" | OrderAction;
type Locked = "500.00" | "0.00";

export interface Order {
  phase: Phase;
  orderId?: string;
  chainId?: string;
  buyer?: Payer;
  seen?: Payer;
  locked?: Locked;
  reported: boolean;
  steps: Step[];
  /** The step list of the request in flight. */
  pending?: { kind: Kind; queued: boolean; steps: Step[]; startedAt: number };
  error?: string;
  /** The order cannot be continued. */
  dead: boolean;
}

const EMPTY: Order = { phase: "start", reported: false, steps: [], dead: false };

const SIMULATED: Record<Kind, [string, Step["actor"], string][]> = {
  create: [
    ["open", "seller", "Open order with a hidden amount"],
    ["accept", "buyer", "Commit the paying account, encrypted"],
  ],
  fund: [
    ["fund", "seller", "Enter what the bank shows, encrypted"],
    ["confirm", "contract", "Buyer decrypts what was locked"],
  ],
  paid: [["paid", "buyer", "Mark the order paid"]],
  release: [["release", "seller", "Release to the buyer"]],
  report: [["report", "seller", "Warn other sellers about this payer"]],
};

// Same name rule as the fingerprint: first 8 letters, uppercase.
const normalise = (name: string) => name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8);

/** The preview's stand-in for the contract check. */
export function simulatedLock(buyer: Payer, seen: Payer): Locked {
  const same = normalise(buyer.name) === normalise(seen.name) && buyer.digits === seen.digits;
  const warned = normalise(seen.name) === normalise("Ravi Kumar") && seen.digits === "9999";
  return same && !warned ? AMOUNT : "0.00";
}

interface Answer {
  steps: Step[];
  orderId?: string;
  chainId?: string;
  locked?: Locked;
}

export function useOrder(live: boolean) {
  const [order, setOrder] = useState<Order>(EMPTY);
  const controller = useRef<AbortController>(null);
  const running = useRef(false);

  useEffect(() => () => controller.current?.abort(), []);

  const reset = useCallback(() => {
    if (!running.current) setOrder(EMPTY);
  }, []);

  const open = () => setOrder({ ...EMPTY, phase: "commit" });

  async function request(kind: Kind, payer: Payer | undefined, signal: AbortSignal, progress: (steps: Step[], queued: boolean) => void): Promise<Answer> {
    if (!live) {
      const steps: Step[] = SIMULATED[kind].map(([id, actor, label]) => ({ id, actor, label, state: "pending" }));
      for (let i = 0; i < steps.length; i++) {
        steps[i] = { ...steps[i], state: "active" };
        progress([...steps], false);
        await sleep(600, signal);
        steps[i] = { ...steps[i], state: "done" };
      }
      return { steps, locked: kind === "fund" ? simulatedLock(order.buyer!, payer!) : undefined };
    }

    let orderId = order.orderId;
    let runId: string;
    if (kind === "create") ({ orderId, runId } = await createOrder(payer!, signal));
    else ({ runId } = await orderAction(orderId!, kind, payer, signal));

    // A failed warning leaves the order usable; any other failure ends it.
    const fatal = kind === "report" ? 500 : 404;
    let run;
    try {
      run = await pollRun(runId, signal, (next) => progress(next.steps, next.status === "queued"));
    } catch (error) {
      // The server may or may not have acted, so the order cannot be trusted any more.
      throw new ApiError((error as Error).message, fatal);
    }
    // Keep the transactions that did happen in the ledger, even when a later step failed.
    progress(run.steps, false);
    if (run.status === "error") {
      throw new ApiError(kind === "report" ? "The warning was not recorded. You can still release." : (run.error ?? "The run did not finish."), fatal);
    }
    const locked = run.result?.locked;
    if (!run.result?.orderId || (kind === "fund" && locked !== AMOUNT && locked !== "0.00")) {
      throw new ApiError("The server finished without a readable result.", 404);
    }
    return { steps: run.steps, orderId, chainId: run.result.orderId, locked: kind === "fund" ? (locked as Locked) : undefined };
  }

  async function send(kind: Kind, payer?: Payer) {
    if (running.current) return;
    running.current = true;
    const own = (controller.current = new AbortController());
    const startedAt = Date.now();
    const progress = (steps: Step[], queued: boolean) => setOrder((now) => ({ ...now, pending: { kind, queued, steps, startedAt } }));
    setOrder((now) => ({ ...now, error: undefined, pending: { kind, queued: false, steps: [], startedAt } }));
    try {
      const answer = await request(kind, payer, own.signal, progress);
      if (own.signal.aborted) return;
      setOrder((now) => ({
        ...now,
        pending: undefined,
        steps: [...now.steps, ...answer.steps],
        orderId: answer.orderId ?? now.orderId,
        chainId: answer.chainId ?? now.chainId,
        locked: answer.locked ?? now.locked,
        buyer: kind === "create" ? payer : now.buyer,
        seen: kind === "fund" ? payer : now.seen,
        reported: now.reported || kind === "report",
        phase: ({ create: "accepted", fund: "funded", paid: "paid", release: "released", report: now.phase } as const)[kind],
      }));
    } catch (error) {
      if (own.signal.aborted) return;
      // A refused request leaves the order as it was. A 404 on an order, or a failed run, ends it.
      const dead = error instanceof ApiError && error.status === 404;
      setOrder((now) => ({
        ...now,
        pending: undefined,
        steps: [...now.steps, ...(now.pending?.steps.filter((step) => step.state === "done") ?? [])],
        error: (error as Error).message,
        dead,
      }));
    } finally {
      running.current = false;
    }
  }

  return { order, live, busy: Boolean(order.pending), open, send, reset };
}
