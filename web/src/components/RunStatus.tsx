import { Check, Clock, History, KeyRound, Lock, Send, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";

function useSeconds(startedAt: number | undefined, endedAt: number | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === undefined || endedAt !== undefined) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt, endedAt]);
  return startedAt === undefined ? 0 : Math.max(0, Math.round(((endedAt ?? now) - startedAt) / 1000));
}

export function Elapsed({ run }: { run: { startedAt: number; endedAt?: number } }) {
  return <span className="mono">{useSeconds(run.startedAt, run.endedAt)}s</span>;
}

/** What each step is doing, in plain words. [kind, on testnet, in the simulated preview] */
const WORK: Record<string, [kind: "seal" | "decrypt" | "send", live: string, simulated: string]> = {
  open: ["seal", "The demo server encrypts the order amount, then sends a transaction from the seller test wallet and waits for the chain.", "On testnet this step would encrypt the order amount and send a transaction."],
  accept: ["seal", "The demo server encrypts the buyer's account, then sends a transaction from the buyer test wallet and waits for the chain.", "On testnet this step would encrypt the buyer's account and send a transaction."],
  fund: ["seal", "The demo server encrypts what the bank alert shows, then sends a transaction from the seller test wallet and waits for the chain.", "On testnet this step would encrypt what the bank alert shows and send a transaction."],
  confirm: ["decrypt", "The buyer test wallet asks Zama's key network to decrypt what was locked, and waits for the answer.", "On testnet the buyer would ask Zama's key network to decrypt what was locked."],
  paid: ["send", "Sending a transaction from the buyer test wallet and waiting for the chain.", "On testnet the buyer would send a transaction."],
  release: ["send", "Sending a transaction from the seller test wallet and waiting for the chain.", "On testnet the seller would send a transaction."],
  report: ["send", "Sending a transaction from the seller test wallet and waiting for the chain.", "On testnet the seller would send a transaction."],
};

const KINDS = {
  seal: ["Encrypting and sending", Lock],
  decrypt: ["Waiting for decryption", KeyRound],
  send: ["Sending a transaction", Send],
} as const;

export interface Activity {
  live: boolean;
  startedAt: number;
  endedAt?: number;
  queued: boolean;
  steps: { id: string; state: string }[];
}

interface Props {
  /** The one-sentence status, announced to screen readers. */
  message: string;
  stop: boolean;
  /** The request in flight, or the finished run. Absent before anything has run. */
  activity?: Activity;
  recorded?: boolean;
  /** Shown before anything has run, and beside the elapsed time while waiting. */
  typical?: string;
  /** Seconds after which the wait is called longer than usual. */
  slowAfter: number;
}

/**
 * The status line and, while something runs, what is happening. It reports only what the server
 * has said (step, elapsed time), so there is deliberately no percentage or progress bar.
 */
export function RunStatus({ message, stop, activity, recorded, typical, slowAfter }: Props) {
  const running = Boolean(activity && activity.endedAt === undefined);
  const seconds = useSeconds(activity?.startedAt, activity?.endedAt);
  const index = activity?.steps.findIndex((step) => step.state === "active") ?? -1;
  const active = running && !activity!.queued && index >= 0 ? activity!.steps[index] : undefined;
  const work = active ? WORK[active.id] : undefined;
  const [kind, KindIcon] = work ? KINDS[work[0]] : activity?.queued ? (["In the queue", Clock] as const) : (["Starting", Send] as const);
  const Icon = running ? KindIcon : stop ? TriangleAlert : recorded ? History : activity ? Check : Clock;

  return (
    <div className="runstatus" data-running={running} data-stop={stop}>
      <span className="pulse" key={running ? kind : "rest"} aria-hidden="true">
        <Icon size={20} strokeWidth={1.5} />
      </span>
      <div className="runstatus-body">
        {running && (
          <p className="runstatus-kind">
            {kind}
            {active && (
              <span className="muted">
                {" "}
                · step {index + 1} of {activity!.steps.length}
              </span>
            )}
          </p>
        )}
        <p className={`status ${stop ? "stop" : ""}`} role="status" aria-live="polite">
          {message}
        </p>
        {activity ? (
          <p className="elapsed">
            {running ? "Time so far:" : "Took"} <span className="mono">{seconds}s</span>
            {running && typical && <>. {seconds > slowAfter ? "Longer than usual. Still waiting for the server." : typical}</>}
          </p>
        ) : (
          typical && <p className="elapsed">{typical}</p>
        )}
        {running && (
          <p className="runstatus-work" key={active?.id ?? "wait"}>
            {work
              ? work[activity!.live ? 1 : 2]
              : activity!.queued
                ? "The test wallets are busy with another run. This one starts when the runs ahead of it finish."
                : "Waiting for the demo server to start the first step."}
          </p>
        )}
      </div>
    </div>
  );
}
