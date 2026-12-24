import { History, Play, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { SCENARIOS, SCENARIO_IDS, type Run, type Scenario } from "../data";
import type { Health } from "../api";
import { RECORDED_EXPLORER, recordedRun } from "../recorded";
import type { Mode } from "../useDemo";
import { Slips } from "./Slips";
import { StepRail, stopped } from "./StepRail";
import { Vault } from "./Vault";

export function Elapsed({ run }: { run: Pick<Run, "startedAt" | "endedAt"> }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (run.endedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [run.endedAt]);
  const seconds = Math.max(0, Math.round(((run.endedAt ?? now) - run.startedAt) / 1000));
  return <span className="mono">{seconds}s</span>;
}

/** One whole sentence per change, for screen readers and as the visible status line. */
function sentence(run: Run | undefined, mode: Mode) {
  if (!run) return mode.kind === "checking" ? "Checking the demo server. A sleeping server can take a minute." : "Pick a scenario, then press Run.";
  const name = SCENARIOS[run.scenario].name;
  const prefix = run.recorded ? `Recorded testnet run, ${run.recorded}. ` : run.live ? "" : "Simulated: ";
  if (run.status === "error") return `${prefix}${name} was not checked. Do not proceed. ${run.error}`;
  if (run.result) {
    return run.result.locked === "0.00"
      ? `${prefix}${name} finished. Locked 0.00 of ${run.result.agreed}. Do not proceed. Nothing was locked.`
      : `${prefix}${name} finished. Locked ${run.result.locked} of ${run.result.agreed} in full.`;
  }
  const active = run.steps.find((step) => step.state === "active");
  if (active) return `${prefix}${name}: ${active.label}.`;
  return run.status === "queued" ? `${name} is waiting in the queue.` : `${name} is running.`;
}

function lastResult(run: Run | undefined) {
  if (!run) return "Not run yet.";
  const sim = run.recorded ? " (recorded)" : run.live ? "" : " (simulated)";
  if (run.status === "error") return `Last run: not checked. Do not proceed.${sim}`;
  if (!run.result) return "Running now.";
  return run.result.locked === "0.00" ? `Last run: locked nothing.${sim}` : `Last run: locked ${run.result.locked} in full.${sim}`;
}

interface Props {
  mode: Mode;
  run: Run | undefined;
  runs: Partial<Record<Scenario, Run>>;
  busy: boolean;
  /** A request from "Try it yourself" is running. */
  blocked: boolean;
  scenario: Scenario;
  onPick: (scenario: Scenario) => void;
  onRun: (scenario: Scenario) => void;
  onReplay: (scenario: Scenario) => void;
}

export function DemoStage({ mode, run, runs, busy, blocked, scenario, onPick, onRun, onReplay }: Props) {
  const health = mode.kind === "live" ? mode.health : undefined;
  const failed = run?.status === "error";
  // Offered when nothing live can be shown: no server, or a run that failed.
  const canReplay = (!health || failed) && !run?.recorded && Boolean(recordedRun(scenario));

  return (
    <section id="demo" className="wrap section" aria-labelledby="demo-title">
      <h2 id="demo-title">Three payers, one button.</h2>
      <p className="lede">
        {health ? "The demo operator runs the test wallets. Each run sends real testnet transactions." : "Each run plays in your browser."}
      </p>

      <form
        className="picker"
        onSubmit={(event) => {
          event.preventDefault();
          onRun(scenario);
        }}
      >
        <fieldset disabled={busy || blocked}>
          <legend className="sr-only">Scenario</legend>
          {SCENARIO_IDS.map((id) => (
            <label key={id} className="choice">
              <input type="radio" name="scenario" value={id} checked={scenario === id} onChange={() => onPick(id)} />
              <span className="choice-name">{SCENARIOS[id].name}</span>
              <span className="choice-hint">{SCENARIOS[id].hint}</span>
              <span className="choice-last">{lastResult(runs[id])}</span>
            </label>
          ))}
        </fieldset>
        <button type="submit" className="btn btn-primary" disabled={busy || blocked || mode.kind === "checking"} aria-busy={busy}>
          {failed ? <RotateCcw aria-hidden="true" size={20} strokeWidth={1.5} /> : <Play aria-hidden="true" size={20} strokeWidth={1.5} />}
          {busy ? "Running" : mode.kind === "checking" ? "Checking server" : failed ? "Run again" : "Run"}
        </button>
        {canReplay && (
          <button type="button" className="btn btn-quiet" disabled={busy || blocked} onClick={() => onReplay(scenario)}>
            <History aria-hidden="true" size={20} strokeWidth={1.5} />
            Show a real testnet run
          </button>
        )}
      </form>
      {blocked && <p className="muted">Waiting for your own order, further down, to finish its step.</p>}

      <p className={`status ${failed || stopped(run) ? "stop" : ""}`} role="status" aria-live="polite">
        {sentence(run, mode)}
      </p>
      {run && (
        <p className="elapsed">
          {run.endedAt ? "Took" : "Time since start:"} <Elapsed key={run.startedAt} run={run} />
        </p>
      )}

      <StepRail run={run} />
      {stopped(run) && (
        <p className="expiry">
          Release is not reached. If the buyer does not mark it paid, the order can be expired after one hour and whatever was locked, here
          nothing, goes back to the seller. The contract does not say why it locked nothing.
        </p>
      )}

      <Slips scenario={scenario} run={run} />
      <Vault run={run} health={run?.recorded ? ({ ...health, explorer: RECORDED_EXPLORER } as Health) : health} />
    </section>
  );
}
