import { useCallback, useEffect, useRef, useState } from "react";
import { API, getHealth, getRun, startRun, type Health } from "./api";
import { AMOUNT, type Run, type Scenario, type Step } from "./data";
import { recordedRun } from "./recorded";

export type Mode =
  | { kind: "checking" }
  | { kind: "preview"; reason: string }
  | { kind: "live"; health: Health };

const POLL_MS = 1500;
const MAX_POLL_FAILURES = 4;
const MAX_RUN_MS = 10 * 60_000;

export const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

// Preview labels: nothing is encrypted here, so they say what would be.
export const SIMULATED_STEPS = {
  open: ["open", "seller", "Open order (amount would be encrypted)"],
  accept: ["accept", "buyer", "Commit the paying account (would be encrypted)"],
  fund: ["fund", "seller", "Enter what the bank shows (would be encrypted)"],
  confirm: ["confirm", "contract", "Buyer would decrypt what was locked"],
  paid: ["paid", "buyer", "Mark the order paid"],
  release: ["release", "seller", "Release to the buyer"],
  report: ["report", "seller", "Warn other sellers about this payer"],
} satisfies Record<string, [string, Step["actor"], string]>;

const { open, accept, fund, confirm, paid, release } = SIMULATED_STEPS;
const STEPS: [string, Step["actor"], string][] = [open, accept, fund, confirm, paid, release] as [string, Step["actor"], string][];

async function simulate(scenario: Scenario, signal: AbortSignal, update: (patch: Partial<Run>) => void) {
  const steps: Step[] = STEPS.slice(0, scenario === "clean" ? 6 : 4).map(([id, actor, label]) => ({ id, actor, label, state: "pending" }));
  for (let i = 0; i < steps.length; i++) {
    steps[i] = { ...steps[i], state: "active" };
    update({ status: "running", steps: [...steps] });
    await sleep(600, signal);
    steps[i] = { ...steps[i], state: "done" };
  }
  const locked = scenario === "clean" ? AMOUNT : "0.00";
  update({ status: "done", steps: [...steps], result: { orderId: "", agreed: AMOUNT, locked, fundTx: "" }, endedAt: Date.now() });
}

type ServerRun = Awaited<ReturnType<typeof getRun>>;

/** Polls one server run until it is done or failed. Throws if it cannot be read. */
export async function pollRun(runId: string, signal: AbortSignal, progress: (run: ServerRun) => void): Promise<ServerRun> {
  const deadline = Date.now() + MAX_RUN_MS;
  let failures = 0;
  while (Date.now() < deadline) {
    await sleep(POLL_MS, signal);
    let next;
    try {
      next = await getRun(runId, signal);
      failures = 0;
    } catch (error) {
      if (++failures >= MAX_POLL_FAILURES) throw error;
      continue;
    }
    if (!Array.isArray(next.steps)) throw new Error("The server sent an unreadable run.");
    if (next.status === "done" || next.status === "error") return next;
    progress(next);
  }
  throw new Error("The run took too long.");
}

async function follow(scenario: Scenario, signal: AbortSignal, update: (patch: Partial<Run>) => void) {
  const { runId } = await startRun(scenario, signal);
  const { status, steps, result, error } = await pollRun(runId, signal, ({ status, steps }) => update({ status, steps }));
  if (status === "error") return update({ status, steps, error: error ?? "The run did not finish.", endedAt: Date.now() });
  // Only the two known amounts count as an answer. Anything else is "not checked".
  if (result?.locked !== AMOUNT && result?.locked !== "0.00") throw new Error("The server finished without a readable result.");
  update({ status, steps, result, endedAt: Date.now() });
}

export function useDemo() {
  const [mode, setMode] = useState<Mode>(API ? { kind: "checking" } : { kind: "preview", reason: "Live testnet mode is not switched on yet." });
  const [runs, setRuns] = useState<Partial<Record<Scenario, Run>>>({});
  const [current, setCurrent] = useState<Scenario>();
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController>(null);
  const healthController = useRef<AbortController>(null);
  const running = useRef(false);

  const checkHealth = useCallback(async () => {
    if (!API) return;
    healthController.current?.abort();
    const own = (healthController.current = new AbortController());
    setMode({ kind: "checking" });
    try {
      const health = await getHealth(own.signal);
      if (own.signal.aborted) return;
      setRuns({});
      setCurrent(undefined);
      setMode(health.ready ? { kind: "live", health } : { kind: "preview", reason: health.reason ?? "The demo server is not ready." });
    } catch (error) {
      if (!own.signal.aborted) setMode({ kind: "preview", reason: (error as Error).message });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
    return () => {
      healthController.current?.abort();
      controller.current?.abort();
    };
  }, [checkHealth]);

  const live = mode.kind === "live";

  /** Runs the given scenarios one after another. Stops if the server cannot be reached. */
  const run = useCallback(
    async (...scenarios: Scenario[]) => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      const own = (controller.current = new AbortController());
      for (const scenario of scenarios) {
        const update = (patch: Partial<Run>) => setRuns((all) => ({ ...all, [scenario]: { ...all[scenario]!, ...patch } }));
        setCurrent(scenario);
        setRuns((all) => ({ ...all, [scenario]: { scenario, status: "queued", steps: [], live, startedAt: Date.now() } }));
        try {
          await (live ? follow : simulate)(scenario, own.signal, update);
        } catch (error) {
          if (own.signal.aborted) break;
          update({ status: "error", error: (error as Error).message, result: undefined, endedAt: Date.now() });
          // A step left "in progress" next to "not checked" would mislead.
          setRuns((all) => {
            const failed = all[scenario]!;
            const steps = failed.steps.map((step) => (step.state === "active" ? { ...step, state: "failed" as const } : step));
            return { ...all, [scenario]: { ...failed, steps } };
          });
          break;
        }
      }
      running.current = false;
      setBusy(false);
    },
    [live],
  );

  /** Shows a stored testnet run. Sends nothing. */
  const replay = useCallback((scenario: Scenario) => {
    const stored = recordedRun(scenario);
    if (stored && !running.current) setRuns((all) => ({ ...all, [scenario]: stored }));
  }, []);

  return { mode, runs, current, busy, run, replay, checkHealth };
}
