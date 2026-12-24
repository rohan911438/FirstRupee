import { Ban, Lock } from "lucide-react";
import { useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { AMOUNT, SCENARIOS, type Run, type Scenario } from "../data";

const query = "(max-width: 767px)";
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

function Outcome({ run }: { run: Run | undefined }) {
  if (run?.status === "error") return <p className="outcome stop">Not checked. Do not proceed.</p>;
  if (!run?.result) return <p className="outcome idle">{run ? "Waiting for the lock. Not checked yet." : "Not checked yet."}</p>;
  const full = run.result.locked !== "0.00";
  const Icon = full ? Lock : Ban;
  return (
    <p className={`outcome ${full ? "ok" : "stop"}`}>
      <Icon aria-hidden="true" size={20} strokeWidth={1.5} />
      <span>
        {full ? "Locked in full" : "Locked nothing"}: <span className="mono">{run.result.locked}</span> of{" "}
        <span className="mono">{run.result.agreed}</span>
        {!run.live && " (simulated)"}
      </span>
    </p>
  );
}

function SellerSlip({ scenario, run }: { scenario: Scenario; run: Run | undefined }) {
  return (
    <>
      <h3>Seller slip</h3>
      <dl className="pairs">
        <dt>Order amount</dt>
        <dd className="mono">{AMOUNT} mock USDC</dd>
        <dt>Bank alert shows (simulated)</dt>
        <dd className="mono">{SCENARIOS[scenario].seen}</dd>
      </dl>
      <Outcome run={run} />
      {run?.result && (
        <p className="next">
          {run.result.locked === "0.00"
            ? "Do not proceed. Nothing was locked."
            : "After the buyer marks paid, check name, amount and bank balance, then release."}
        </p>
      )}
    </>
  );
}

function BuyerSlip({ scenario, run }: { scenario: Scenario; run: Run | undefined }) {
  return (
    <>
      <h3>Buyer slip</h3>
      <dl className="pairs">
        <dt>Agreed amount</dt>
        <dd className="mono">{AMOUNT} mock USDC</dd>
        <dt>Account committed (synthetic)</dt>
        <dd className="mono">{SCENARIOS[scenario].declared}</dd>
      </dl>
      <Outcome run={run} />
      {run?.result && (
        <p className="next">
          {run.result.locked === "0.00" ? "Do not pay. Payment details are not shown." : "The lock is confirmed. Payment details may be shown (none in this demo)."}
        </p>
      )}
    </>
  );
}

const TABS = ["Seller", "Buyer"] as const;

export function Slips({ scenario, run }: { scenario: Scenario; run: Run | undefined }) {
  const narrow = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
  const [tab, setTab] = useState(0);
  const panels = [<SellerSlip scenario={scenario} run={run} />, <BuyerSlip scenario={scenario} run={run} />];

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - tab;
    setTab(next);
    event.currentTarget.querySelectorAll("button")[next].focus();
  }

  return (
    <div className="slips">
      {narrow && (
        <div role="tablist" aria-label="Whose slip" className="tabs" onKeyDown={onKey}>
          {TABS.map((name, i) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`tab-${name}`}
              aria-controls={`panel-${name}`}
              aria-selected={tab === i}
              tabIndex={tab === i ? 0 : -1}
              onClick={() => setTab(i)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {TABS.map((name, i) => (
        <section
          key={name}
          id={`panel-${name}`}
          className="slip"
          hidden={narrow && tab !== i}
          role={narrow ? "tabpanel" : undefined}
          aria-labelledby={narrow ? `tab-${name}` : undefined}
        >
          {panels[i]}
        </section>
      ))}
    </div>
  );
}
