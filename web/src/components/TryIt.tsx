import { Ban, Lock, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Payer } from "../api";
import { AMOUNT } from "../data";
import type { Mode } from "../useDemo";
import type { Order, useOrder } from "../useOrder";
import { RunStatus } from "./RunStatus";
import { SlipPair } from "./Slips";
import { Vault } from "./Vault";

const account = ({ name, digits }: Payer) => `${name.toUpperCase()} XXXXXX${digits}`;

const NEHA: Payer = { name: "Neha Singh", digits: "1111" };

// The server's own rules.
const NAME = /^[A-Za-z][A-Za-z .]{1,39}$/;
const DIGITS = /^\d{4}$/;

interface FormProps {
  id: string;
  legend: string;
  submit: string;
  initial?: Payer;
  disabled: boolean;
  loading: boolean;
  /** Buttons that fill the fields. They send nothing. */
  quick: [label: string, payer: Payer][];
  onSubmit: (payer: Payer) => void;
}

function PayerForm({ id, legend, submit, initial, disabled, loading, quick, onSubmit }: FormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [digits, setDigits] = useState(initial?.digits ?? "");
  const [tried, setTried] = useState(false);
  const badName = tried && !NAME.test(name.trim());
  const badDigits = tried && !DIGITS.test(digits);

  function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    const payer = { name: name.trim(), digits };
    if (NAME.test(payer.name) && DIGITS.test(digits)) return onSubmit(payer);
    const form = event.currentTarget;
    form.querySelector<HTMLInputElement>(NAME.test(payer.name) ? `#${id}-digits` : `#${id}-name`)?.focus();
  }

  return (
    <form className="form" onSubmit={handle} noValidate aria-label={legend}>
      <p id={`${id}-rule`} className="muted">
        {legend}. Made-up names only, never a real person's details.
      </p>
      <div className="actions" role="group" aria-label="Fill the fields">
        {quick.map(([label, payer]) => (
          <button
            key={label}
            type="button"
            className="btn btn-quiet btn-fill"
            disabled={disabled}
            onClick={() => {
              setName(payer.name);
              setDigits(payer.digits);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor={`${id}-name`}>Name</label>
        <input
          id={`${id}-name`}
          data-next
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={disabled}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={badName}
          aria-describedby={badName ? `${id}-name-error ${id}-rule` : `${id}-rule`}
        />
        {badName && (
          <p id={`${id}-name-error`} className="field-error">
            Use 2 to 40 letters, spaces or dots, starting with a letter.
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor={`${id}-digits`}>Last four digits</label>
        <input
          id={`${id}-digits`}
          value={digits}
          onChange={(event) => setDigits(event.target.value)}
          disabled={disabled}
          inputMode="numeric"
          maxLength={4}
          autoComplete="off"
          aria-invalid={badDigits}
          aria-describedby={badDigits ? `${id}-digits-error` : undefined}
        />
        {badDigits && (
          <p id={`${id}-digits-error`} className="field-error">
            Enter exactly four digits.
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary" disabled={disabled} aria-busy={loading}>
        {loading ? "Sending" : submit}
      </button>
    </form>
  );
}

function LockOutcome({ order, live }: { order: Order; live: boolean }) {
  if (order.error) return <p className="outcome stop">Not checked. Do not proceed.</p>;
  if (!order.locked) return <p className="outcome idle">Not checked yet.</p>;
  const full = order.locked === AMOUNT;
  const Icon = full ? Lock : Ban;
  return (
    <p className={`outcome ${full ? "ok" : "stop"}`}>
      <Icon aria-hidden="true" size={20} strokeWidth={1.5} />
      <span>
        {full ? "Funded in full" : "Do not proceed"}. Locked <span className="mono">{order.locked}</span> of <span className="mono">{AMOUNT}</span>
        {!live && " (simulated)"}
      </span>
    </p>
  );
}

function sentence(order: Order, live: boolean, checking: boolean) {
  const prefix = live ? "" : "Simulated: ";
  if (order.pending) {
    if (order.pending.queued) return `${prefix}Waiting in the queue.`;
    const active = order.pending.steps.find((step) => step.state === "active");
    return `${prefix}${active ? active.label : "Sending your request"}.`;
  }
  if (order.error) return `${prefix}Not checked. Do not proceed. ${order.error}`;
  switch (order.phase) {
    case "start":
      return checking ? "Checking the demo server. A sleeping server can take a minute." : "You are the seller first. Press Open order.";
    case "commit":
      return "Now the buyer: commit the paying account. Nothing has been sent yet.";
    case "accepted":
      return `${prefix}The buyer committed an account and sent ₹1 from it (simulated), not the rest. Seller: type what your bank alert shows.`;
    case "funded":
      return order.locked === AMOUNT
        ? `${prefix}Funded in full. ${AMOUNT} of ${AMOUNT} is locked. The buyer can now see payment details.`
        : `${prefix}Do not proceed. Locked 0.00 of ${AMOUNT}. Nothing was locked, and no payment details are shown.`;
    case "paid":
      return `${prefix}${order.reported ? "Payer reported. " : "The buyer marked the order paid. "}Seller: check your bank balance, then release.`;
    case "released":
      return `${prefix}Released ${AMOUNT} mock USDC to the buyer. The order is complete.`;
  }
}

interface Props {
  mode: Mode;
  order: ReturnType<typeof useOrder>;
  /** The scripted demo is running or the server is still being checked. */
  blocked: boolean;
}

export function TryIt({ mode, order: { order, live, busy, open, send, reset }, blocked }: Props) {
  const health = mode.kind === "live" ? mode.health : undefined;
  const { phase, dead, locked, reported, buyer } = order;
  const disabled = busy || blocked || dead;
  const full = locked === AMOUNT;
  const over = dead || phase === "released" || (phase === "funded" && !full);
  const loading = (kind: string) => order.pending?.kind === kind;

  // On phones, show the slip of whoever acts next.
  const actor = phase === "commit" || (phase === "funded" && full) ? 1 : 0;
  const [tab, setTab] = useState(0);
  const [seenActor, setSeenActor] = useState(actor);
  if (actor !== seenActor) {
    setSeenActor(actor);
    setTab(actor);
  }

  // A used button disappears, so move keyboard focus on to the next control.
  const section = useRef<HTMLElement>(null);
  const acted = useRef(false);
  useEffect(() => {
    if (!acted.current || busy) return;
    const focused = document.activeElement;
    if (focused && focused !== document.body && !section.current?.contains(focused)) return;
    const next = [...(section.current?.querySelectorAll<HTMLElement>("[data-next]:not(:disabled)") ?? [])].find((el) => el.offsetParent);
    next?.focus();
  }, [phase, busy, dead, reported]);

  const notChecked = <p className="outcome stop">Not checked. Do not proceed.</p>;

  const seller = (
    <>
      <h3>Your seller slip</h3>
      <dl className="pairs">
        <dt>Order amount</dt>
        <dd className="mono">{AMOUNT} mock USDC</dd>
        {order.seen && (
          <>
            <dt>Bank alert showed (simulated)</dt>
            <dd className="mono">{account(order.seen)}</dd>
          </>
        )}
      </dl>
      {dead ? (
        notChecked
      ) : phase === "start" ? (
        <div className="actions">
          <button type="button" className="btn btn-primary" data-next onClick={open} disabled={disabled}>
            Open order
          </button>
        </div>
      ) : phase === "commit" ? (
        <p className="next">Waiting for the buyer. The order opens on chain together with their commitment.</p>
      ) : phase === "accepted" ? (
        <>
          {order.error && notChecked}
          <p className="next">The buyer sent ₹1. Type the name your bank alert shows.</p>
          <PayerForm
            key="seen"
            id="try-seen"
            legend="What your bank alert shows (simulated)"
            submit="Send what the alert shows"
            disabled={disabled}
            loading={loading("fund")}
            quick={[
              ["Same account", buyer!],
              ...(account(buyer!) === account(NEHA) ? [] : [["Different account (Neha Singh 1111)", NEHA] as [string, Payer]]),
            ]}
            onSubmit={(payer) => void send("fund", payer)}
          />
        </>
      ) : (
        <>
          <LockOutcome order={order} live={live} />
          {phase === "funded" && full && <p className="next">Wait for the buyer to mark the order paid.</p>}
          {phase === "funded" && !full && <p className="next">Nothing was locked. The contract does not say why.</p>}
          {phase === "paid" && (
            <>
              <p className="next">Check name, amount and bank balance. You may report this payer before you release, once.</p>
              <div className="actions">
                <button type="button" className="btn btn-primary" data-next onClick={() => void send("release")} disabled={disabled} aria-busy={loading("release")}>
                  {loading("release") ? "Releasing" : "Release"}
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => void send("report")} disabled={disabled || reported} aria-busy={loading("report")}>
                  {loading("report") ? "Reporting" : reported ? "Payer reported" : "Report payer"}
                </button>
              </div>
            </>
          )}
          {phase === "released" && <p className="next">Released to the buyer.{reported && " You also reported this payer."}</p>}
        </>
      )}
    </>
  );

  const buyerSlip = (
    <>
      <h3>Your buyer slip</h3>
      <dl className="pairs">
        <dt>Agreed amount</dt>
        <dd className="mono">{AMOUNT} mock USDC</dd>
        {buyer && (
          <>
            <dt>Account you committed (synthetic)</dt>
            <dd className="mono">{account(buyer)}</dd>
          </>
        )}
      </dl>
      {dead ? (
        notChecked
      ) : phase === "start" ? (
        <p className="next">Waiting for the seller to open the order.</p>
      ) : phase === "commit" ? (
        <>
          {order.error && notChecked}
          <PayerForm
            key="buyer"
            id="try-buyer"
            legend="The account you will pay from"
            submit="Commit this account"
            initial={{ name: "Asha Verma", digits: "3210" }}
            disabled={disabled}
            loading={loading("create")}
            quick={[["Warned account (Ravi Kumar 9999)", { name: "Ravi Kumar", digits: "9999" }]]}
            onSubmit={(payer) => void send("create", payer)}
          />
        </>
      ) : phase === "accepted" ? (
        <>
          {order.error ? notChecked : <p className="next">Committed. Now send ₹1 from this account (simulated). Do not send the rest yet.</p>}
        </>
      ) : (
        <>
          <LockOutcome order={order} live={live} />
          {!full && <p className="next">Do not pay. Payment details are not shown.</p>}
          {full && phase === "funded" && (
            <>
              {!order.error && (
                <div className="pay">
                  <h4>Payment details (fake placeholder)</h4>
                  <p className="mono">FAKE-ACCOUNT-0000-0000</p>
                  <p className="muted">Not a real account. Do not send money.</p>
                </div>
              )}
              <div className="actions">
                <button type="button" className="btn btn-primary" data-next onClick={() => void send("paid")} disabled={disabled} aria-busy={loading("paid")}>
                  {loading("paid") ? "Sending" : "I have paid"}
                </button>
              </div>
            </>
          )}
          {phase === "paid" && <p className="next">You marked the order paid. Waiting for the seller to release.</p>}
          {phase === "released" && <p className="next">The seller released {AMOUNT} mock USDC to you.</p>}
        </>
      )}
    </>
  );

  return (
    <section
      id="try"
      ref={section}
      className="wrap section"
      aria-labelledby="try-title"
      onClickCapture={() => (acted.current = true)}
      onSubmitCapture={() => (acted.current = true)}
    >
      <h2 id="try-title">Try it yourself.</h2>
      <p className="lede">
        {health
          ? "You choose what the seller and buyer enter, from three made-up payers: Asha Verma 3210, Ravi Kumar 9999 or Neha Singh 1111. Their encrypted forms were prepared in advance, because the free demo server is too small to encrypt on the spot; a real app would encrypt in your browser. Each step sends real testnet transactions."
          : "You play the seller and the buyer. This preview is simulated in your browser: nothing is sent, so there are no transaction hashes."}
      </p>
      <p className="hint">
        Synthetic payers to try: commit <span className="mono">Asha Verma / 3210</span>, send the ₹1 (simulated), and type the same as seller to
        fund in full. Type a different account, such as <span className="mono">Neha Singh / 1111</span>, for a mismatch. Use{" "}
        <span className="mono">Ravi Kumar / 9999</span> on both sides: that account has two warnings from other sellers. Made-up names only,
        never a real person's details.
      </p>

      <RunStatus
        message={sentence(order, live, mode.kind === "checking")}
        stop={Boolean(order.error || (phase === "funded" && !full))}
        activity={order.pending && { live, startedAt: order.pending.startedAt, queued: order.pending.queued, steps: order.pending.steps }}
        typical={live ? "A step usually takes a few seconds." : undefined}
        slowAfter={45}
      />
      {blocked && mode.kind !== "checking" && <p className="muted">Waiting for the scripted demo to finish.</p>}

      <SlipPair idPrefix="try-" panels={[seller, buyerSlip]} tab={tab} onTab={setTab} />

      {(phase !== "start" || order.error) && (
        <div className="actions">
          <button type="button" className="btn btn-quiet" data-next={over || undefined} onClick={reset} disabled={busy}>
            <RotateCcw aria-hidden="true" size={20} strokeWidth={1.5} />
            Start again
          </button>
        </div>
      )}

      <Vault
        run={{ live: Boolean(health), steps: [...order.steps, ...(order.pending?.steps ?? [])], result: order.chainId ? { orderId: order.chainId } : undefined }}
        health={health}
        title="What the chain saw of your order"
        empty="No transactions from your order yet."
      />
    </section>
  );
}
