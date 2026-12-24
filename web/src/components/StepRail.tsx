import { Check, Circle, LoaderCircle, Minus, X } from "lucide-react";
import type { Run, StepState } from "../data";

const RAIL = [
  { name: "Open", ids: ["open"] },
  { name: "Accept", ids: ["accept"] },
  { name: "Fund", ids: ["fund"] },
  { name: "Confirm", ids: ["confirm"] },
  { name: "Release", ids: ["paid", "release"] },
];

type RailState = StepState | "skipped";

const WORDS: Record<RailState, string> = {
  pending: "Not started",
  active: "In progress",
  done: "Done",
  failed: "Failed",
  skipped: "Not reached",
};

const ICONS = { pending: Circle, active: LoaderCircle, done: Check, failed: X, skipped: Minus };

export const stopped = (run: Run | undefined) => run?.status === "done" && run.result?.locked === "0.00";

function railState(run: Run | undefined, ids: string[]): RailState {
  const steps = run?.steps.filter((step) => ids.includes(step.id)) ?? [];
  if (!steps.length) return ids.includes("release") && stopped(run) ? "skipped" : "pending";
  if (steps.some((step) => step.state === "failed")) return "failed";
  if (steps.every((step) => step.state === "done")) return "done";
  if (steps.some((step) => step.state !== "pending")) return "active";
  return "pending";
}

export function StepRail({ run }: { run: Run | undefined }) {
  return (
    <ol className="rail" aria-label="Order steps">
      {RAIL.map(({ name, ids }) => {
        const state = railState(run, ids);
        const Icon = ICONS[state];
        // The step being worked on (or that failed); otherwise the latest one finished.
        const matching = run?.steps.filter((step) => ids.includes(step.id)) ?? [];
        const shown =
          matching.find((step) => step.state === "active" || step.state === "failed") ??
          [...matching].reverse().find((step) => step.state === "done") ??
          matching[0];
        const label = shown?.label;
        return (
          <li key={name} data-state={state} aria-current={state === "active" ? "step" : undefined}>
            <span className="rail-icon">
              <Icon aria-hidden="true" size={20} strokeWidth={1.5} />
            </span>
            <span className="rail-name">{name}</span>
            <span className="rail-word">{WORDS[state]}</span>
            {label && state !== "skipped" && <span className="rail-label">{label}</span>}
          </li>
        );
      })}
    </ol>
  );
}
