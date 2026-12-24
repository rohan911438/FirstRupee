// Two views of one order: what this wallet can read, and what anyone can read on chain.
import { useState, type KeyboardEvent } from "react";
import { addressUrl } from "../chain/client";
import { money, short, ZERO_HANDLE } from "../lib/format";
import type { Payer } from "../lib/fingerprint";
import { STATE_NAMES, type Order, type OrderEvent } from "../lib/order";
import { Button, TxLink } from "./ui";

export interface Clear {
  amount?: bigint;
  locked?: bigint;
  held?: bigint;
}

const TABS = ["You see", "Chain sees"] as const;

const Address = ({ value, note }: { value: string; note?: string }) => (
  <>
    <a className="mono ext" href={addressUrl(value)} target="_blank" rel="noreferrer">
      {short(value)}
    </a>
    {note && <span className="muted"> {note}</span>}
  </>
);

// Keyed by the value, so a handle that changes on chain arrives again.
const Handle = ({ value }: { value: string }) =>
  value === ZERO_HANDLE ? (
    <span className="muted">not set yet</span>
  ) : (
    <span key={value} className="mono seal handle" title={value}>
      {[value.slice(0, 6), value.slice(6, 12), "…", value.slice(-8, -4), value.slice(-4)].map((part, i) => (
        <span key={i}>{part}</span>
      ))}
    </span>
  );

interface Props {
  order: Order;
  clear: Clear;
  party: boolean;
  notes: { seller?: string; buyer?: string };
  payer?: { label: string; value: Payer };
  events: OrderEvent[];
  eventsFailed: boolean;
  decrypting: boolean;
  onDecrypt: () => void;
}

export function Lens({ order, clear, party, notes, payer, events, eventsFailed, decrypting, onDecrypt }: Props) {
  const [tab, setTab] = useState(0);
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = 1 - tab;
    setTab(next);
    (event.currentTarget.children[next] as HTMLElement).focus();
  };

  return (
    <aside className="lens" aria-label="What you see and what the chain sees">
      <div className="tabs" role="tablist" onKeyDown={keys}>
        {TABS.map((label, i) => (
          <button key={label} type="button" role="tab" id={`tab-${i}`} aria-controls={`panel-${i}`} aria-selected={tab === i} tabIndex={tab === i ? 0 : -1} onClick={() => setTab(i)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 0 ? (
        <div key="you" role="tabpanel" id="panel-0" aria-labelledby="tab-0">
          {party ? (
            <dl>
              <dt>Order amount</dt>
              <dd className="big mono">
                {clear.amount !== undefined ? (
                  money(clear.amount)
                ) : (
                  <Button onClick={onDecrypt} loading={decrypting}>
                    Decrypt amount
                  </Button>
                )}
              </dd>
              <dt>Locked in escrow</dt>
              <dd className="big mono">{clear.locked !== undefined ? money(clear.locked) : <span className="muted">sealed</span>}</dd>
              {clear.held !== undefined && (
                <>
                  <dt>Still held after the check</dt>
                  <dd className="big mono">{money(clear.held)}</dd>
                </>
              )}
              {payer && (
                <>
                  <dt>{payer.label}</dt>
                  <dd>
                    {payer.value.name} <span className="mono">{payer.value.digits}</span>
                    <span className="muted"> (kept in this browser)</span>
                  </dd>
                </>
              )}
            </dl>
          ) : (
            <p className="muted">Only the seller and buyer wallets can decrypt this order's amounts.</p>
          )}
        </div>
      ) : (
        <div key="chain" role="tabpanel" id="panel-1" aria-labelledby="tab-1">
          <dl>
            <dt>Seller</dt>
            <dd>
              <Address value={order.seller} note={notes.seller} />
            </dd>
            <dt>Buyer</dt>
            <dd>
              <Address value={order.buyer} note={notes.buyer} />
            </dd>
            <dt>State</dt>
            <dd className="mono">{STATE_NAMES[order.state]}</dd>
            <dt>Amount</dt>
            <dd>
              <Handle value={order.amount} />
            </dd>
            <dt>Buyer's committed payer</dt>
            <dd>
              <Handle value={order.buyerKey} />
            </dd>
            <dt>Locked</dt>
            <dd>
              <Handle value={order.locked} />
            </dd>
            <dt>Still held</dt>
            <dd>
              <Handle value={order.held} />
            </dd>
          </dl>
          <h2>Events</h2>
          {events.length === 0 ? (
            <p className="muted">{eventsFailed ? "The node did not return events." : "None in the last few hours."}</p>
          ) : (
            <ul className="events">
              {events.map((event) => (
                <li key={`${event.hash}${event.label}`}>
                  <span className="mono">{event.label}</span>
                  <TxLink hash={event.hash} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
