import { Ban, Lock } from "lucide-react";
import { useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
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

interface PairProps {
  /** Keeps tab and panel ids unique when the pair appears twice. */
  idPrefix: string;
  panels: [seller: ReactNode, buyer: ReactNode];
  tab: number;
  onTab: (tab: number) => void;
}

/** Two slips side by side; tabs on phones. */
export function SlipPair({ idPrefix, panels, tab, onTab }: PairProps) {
  const narrow = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - tab;
    onTab(next);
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
              id={`${idPrefix}tab-${name}`}
              aria-controls={`${idPrefix}panel-${name}`}
              aria-selected={tab === i}
              tabIndex={tab === i ? 0 : -1}
              onClick={() => onTab(i)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {TABS.map((name, i) => (
        <section
          key={name}
          id={`${idPrefix}panel-${name}`}
          className="slip"
          hidden={narrow && tab !== i}
          role={narrow ? "tabpanel" : undefined}
          aria-labelledby={narrow ? `${idPrefix}tab-${name}` : undefined}
        >
          {panels[i]}
        </section>
      ))}
    </div>
  );
}

export function Slips({ scenario, run }: { scenario: Scenario; run: Run | undefined }) {
  const [tab, setTab] = useState(0);
  return (
    <SlipPair
      idPrefix=""
      panels={[<SellerSlip scenario={scenario} run={run} />, <BuyerSlip scenario={scenario} run={run} />]}
      tab={tab}
      onTab={setTab}
    />
  );
}
