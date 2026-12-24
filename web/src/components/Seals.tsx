import { Ban, Lock } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { AMOUNT, SCENARIOS, type Run, type Scenario } from "../data";

function Tile({ i, label, sealed, state, children }: { i: number; label: string; sealed: boolean; state: string; children: ReactNode }) {
  return (
    <li className="tile" data-sealed={sealed} style={{ "--i": i } as CSSProperties}>
      <span className="tile-label">{label}</span>
      <span className="tile-box">
        <span className="tile-value mono">{children}</span>
        <span className="shutter" aria-hidden="true" />
        <span className="shutter" aria-hidden="true" />
        <span className="tile-lock" aria-hidden="true">
          <Lock size={16} strokeWidth={2} />
        </span>
      </span>
      <span className="tile-state">{state}</span>
    </li>
  );
}

/** Each value closes only when its own step is reported done; the last one opens only on a real result. */
export function Seals({ scenario, run }: { scenario: Scenario; run: Run | undefined }) {
  const done = (id: string) => Boolean(run?.steps.some((step) => step.id === id && step.state === "done"));
  const simulated = Boolean(run && !run.live);
  const sealedWord = simulated ? "Would be encrypted (simulated)" : run?.recorded ? "Encrypted (recorded run)" : "Encrypted";
  const inputs = [
    ["Order amount", `${AMOUNT} mock USDC`, "open"],
    ["Buyer's account", SCENARIOS[scenario].declared, "accept"],
    ["Bank alert shows", SCENARIOS[scenario].seen, "fund"],
  ];
  const locked = run?.status === "error" ? undefined : run?.result?.locked;
  const full = locked !== "0.00";
  const Icon = full ? Lock : Ban;

  return (
    <div className="seals">
      <h3 className="seals-title">What gets sealed</h3>
      <ul>
        {inputs.map(([label, value, id], i) => (
          <Tile key={label} i={i} label={label} sealed={done(id)} state={done(id) ? sealedWord : "Not sent yet"}>
            {value}
          </Tile>
        ))}
        <Tile
          i={3}
          label="Locked amount"
          sealed={!locked && done("fund")}
          state={
            locked
              ? simulated
                ? "Simulated result"
                : run?.recorded
                  ? "Decrypted in the recorded run"
                  : "Decrypted by the buyer test wallet"
              : run?.status === "error"
                ? "Not checked. Do not proceed."
                : done("fund")
                  ? sealedWord
                  : "No result yet"
          }
        >
          {locked ? (
            <span className={`tile-result ${full ? "ok" : "stop"}`}>
              <span className="tile-amount">{locked}</span>
              <span className="tile-verdict">
                <Icon aria-hidden="true" size={16} strokeWidth={2} />
                {full ? "Locked in full" : "Locked nothing"}
              </span>
            </span>
          ) : done("fund") ? (
            <span className="sr-only">encrypted value</span>
          ) : (
            "?"
          )}
        </Tile>
      </ul>
    </div>
  );
}
