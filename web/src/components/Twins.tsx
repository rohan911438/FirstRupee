import { Ban, Lock, LockOpen } from "lucide-react";
import { useState } from "react";
import { txUrl, type Health } from "../api";
import { SCENARIOS, type Run, type Scenario } from "../data";
import { RECORDED_EXPLORER, recordedRun } from "../recorded";
import { Elapsed } from "./RunStatus";

function Twin({ name, run, open }: { name: string; run: Run | undefined; open: boolean }) {
  const locked = open ? run?.result?.locked : undefined;
  const full = run?.result?.locked !== "0.00";
  const Icon = full ? Lock : Ban;
  return (
    <article className="twin" data-open={Boolean(locked)}>
      <h3>
        {name}
        {run && !run.live && <span className="sim"> simulated</span>}
      </h3>
      <dl>
        <div>
          <dt>Calls</dt>
          <dd className="mono">openOrder, accept, fund</dd>
        </div>
        <div>
          <dt>State event</dt>
          <dd className="mono">{run ? "Funded" : "not run yet"}</dd>
        </div>
        <div>
          <dt>Locked amount</dt>
          <dd className="seal-slot">
            {!run && <span>No result yet</span>}
            <span className="seal" hidden={!run} aria-hidden={Boolean(locked)}>
              <span />
              <span />
              <span className="sr-only">{run && !run.live ? "value that would be encrypted" : "encrypted value"}</span>
            </span>
            <span className="opened">
              <span className="amount mono">
                <span>{run?.result?.locked}</span>
              </span>
              <span className={`verdict ${full ? "ok" : "stop"}`}>
                <Icon aria-hidden="true" size={20} strokeWidth={1.5} />
                {full ? "Locked in full" : "Locked nothing"}
              </span>
            </span>
          </dd>
        </div>
      </dl>
    </article>
  );
}

interface Props {
  runs: Partial<Record<Scenario, Run>>;
  health: Health | undefined;
  busy: boolean;
  /** A step of "Try it yourself" is running. */
  ownOrderBusy: boolean;
  onRunBoth: () => void;
  onReplayBoth: () => void;
}

export function Twins({ runs, health, busy, ownOrderBusy, onRunBoth, onReplayBoth }: Props) {
  const running = Object.values(runs).find((run) => run.status === "queued" || run.status === "running");
  const step = running?.steps.find((s) => s.state === "active")?.label;
  const clean = runs.clean?.result ? runs.clean : undefined;
  const warned = runs.warned?.result ? runs.warned : undefined;
  const ready = Boolean(clean && warned);
  const [want, setOpen] = useState(false);
  const open = want && ready;
  // A new run of either order seals both cards again.
  if (want && !ready) setOpen(false);

  // Real results, whether from a live server or from the stored testnet runs.
  const real = Boolean(clean?.live && warned?.live);
  const explorer = clean?.recorded && warned?.recorded ? ({ explorer: RECORDED_EXPLORER } as Health) : health;
  const links = [clean, warned].map((run) => (run?.live ? txUrl(explorer, run.result?.fundTx) : undefined));

  return (
    <section id="compare" className="wrap section" aria-labelledby="twins-title">
      <h2 id="twins-title">{health || real ? "What an outsider sees." : "What an outsider is meant to see."}</h2>
      <p className="lede">
        {health || real
          ? "A clean order and a warned order, as an outsider sees them. Only the seller and buyer can decrypt the amount."
          : "Simulated. Up to funding only; later steps differ."}
      </p>

      <div className="twins">
        <Twin name="Clean order" run={clean} open={open} />
        <Twin name="Warned order" run={warned} open={open} />
        <aside className="observer">
          <h3>The observer's column</h3>
          <p>{ready ? "Two funded orders. Two sealed amounts. No payer name, no verdict." : "Run both orders to compare them."}</p>
          <p className="muted">This column does not change when the seals open.</p>
        </aside>
      </div>

      <div className="actions">
        {ready ? (
          <button type="button" className="btn btn-primary seal-btn" data-open={open} onClick={() => setOpen(!open)}>
            <span className="fill" aria-hidden="true" />
            <LockOpen aria-hidden="true" size={20} strokeWidth={1.5} />
            <span>{open ? "Seal again" : "Open both seals"}</span>
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onRunBoth} disabled={busy}>
            {busy ? "A run is in progress" : "Run clean and warned"}
          </button>
        )}
        {!health && !real && recordedRun("clean") && recordedRun("warned") && (
          <button type="button" className="btn btn-quiet" onClick={onReplayBoth} disabled={busy}>
            Show the real testnet runs
          </button>
        )}
        {!ready && running && (
          <p className="progress">
            {SCENARIOS[running.scenario].name}: {step ?? "waiting to start"}. <Elapsed key={running.startedAt} run={running} />
            {running.live && ". A live run usually takes under half a minute."}
          </p>
        )}
        {!ready && ownOrderBusy && <p className="progress">Waiting for your own order to finish its step.</p>}
        {ready && <p className="progress">Both orders already ran. These cards use the runs from the demo above.</p>}
      </div>
      {!ready && <p className="muted">The seals can be opened once both runs have a result.</p>}
      {ready && (
        <p className="muted">
          {clean!.live
            ? "The buyer test wallet on the demo server decrypted these amounts during each run. This button shows them on screen."
            : "Preview values, simulated in your browser. Nothing was encrypted or decrypted."}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {open ? `Clean order locked ${clean!.result!.locked}. Warned order locked ${warned!.result!.locked}.${clean!.live ? "" : " These are simulated values."}` : ""}
      </p>
      {real && (
        <p className="same">
          Up to funding: same calls, same events. In our testnet run on 24 December the two fund transactions used 1,037,942 and 1,037,918 gas.
          {links[0] && links[1] && (
            <>
              {" "}
              Compare the fund transactions:{" "}
              <a href={links[0]} target="_blank" rel="noreferrer">
                clean
              </a>{" "}
              and{" "}
              <a href={links[1]} target="_blank" rel="noreferrer">
                warned
              </a>
              . Wallet nonces, order ids and handles differ.
            </>
          )}
        </p>
      )}
    </section>
  );
}
