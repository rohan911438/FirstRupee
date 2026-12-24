// One order per screen. The role comes from the connected wallet, and only the current step is open.
import { Check, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Address } from "viem";
import { escrow, guard, publicClient, token } from "../chain/client";
import { ADDRESSES } from "../chain/contracts";
import { Lens, type Clear } from "../components/Lens";
import { Checklist, useSetup } from "../components/Setup";
import { Button, CopyButton, PayerFields, ProofNote, Status, TxLink } from "../components/ui";
import { ensureAuth, send, type Signer } from "../lib/actions";
import { decrypt, discard, hasPermit, take } from "../lib/fhe";
import { OUTCOMES, PAYERS, payerKey, validPayer, type Payer } from "../lib/fingerprint";
import { money, same, short, ZERO_HANDLE } from "../lib/format";
import { useServer } from "../lib/health";
import { useNow, usePoll, useProof } from "../lib/hooks";
import { readEvents, readOrder, State, STATE_NAMES, waitForState, type Order } from "../lib/order";
import { Link } from "../lib/router";
import { botAction, type BotAction } from "../lib/server";
import { savedOrder, saveOrder, type Saved } from "../lib/store";
import { useTask, type Report } from "../lib/task";
import { useWallet } from "../lib/wallet";

const EMPTY: Payer = { name: "", digits: "" };
const PRESETS = [PAYERS.asha, PAYERS.neha, PAYERS.ravi];

export function OrderRoom({ id }: { id: string }) {
  const valid = /^[1-9]\d{0,9}$/.test(id);
  const poll = usePoll(valid ? () => readOrder(BigInt(id)) : undefined, `order:${id}`, 4000);
  const order = poll.data;

  if (!valid || order?.state === State.None) {
    return (
      <div className="empty">
        <h1>No order #{id}</h1>
        <p>This escrow has no such order. Check the link.</p>
        <Link to="/">Back to start</Link>
      </div>
    );
  }
  if (!order) {
    return (
      <div className="empty">
        <h1>Order #{id}</h1>
        <p role="status">{poll.failed ? "The testnet node did not answer. Retrying." : "Reading the order from the chain."}</p>
      </div>
    );
  }
  return <Room id={BigInt(id)} order={order} refresh={poll.refresh} stale={poll.failed} />;
}

interface StepProps {
  n: number;
  title: string;
  status: "done" | "current" | "todo" | "skipped";
  tx?: string;
  children?: ReactNode;
}

function Step({ n, title, status, tx, children }: StepProps) {
  return (
    <li className={`step is-${status}`} aria-current={status === "current" ? "step" : undefined}>
      <span className="step-mark" aria-hidden>
        {status === "done" ? <Check size={16} /> : n}
      </span>
      <div className="step-head">
        <h2>{title}</h2>
        <span className="sr">{status === "current" ? "Current step" : status === "done" ? "Done" : status === "skipped" ? "Skipped" : "Not started"}</span>
        {tx && <TxLink hash={tx} label="transaction" />}
      </div>
      {children && <div className="step-body">{children}</div>}
    </li>
  );
}

/** The key moment: the sealed handle gives way to the decrypted number and what to do about it. */
function Reveal({ handle, locked, busy }: { handle: string; locked?: bigint; busy: boolean }) {
  const open = locked !== undefined;
  const full = open && locked > 0n;
  return (
    <div className={`reveal${open ? " is-open" : ""}${open && !full ? " is-zero" : ""}${busy ? " is-busy" : ""}`}>
      <span className="reveal-seal mono" aria-hidden={open}>
        <Lock size={20} />
        {handle.slice(0, 18)}…
      </span>
      <div className="reveal-result" role="status">
        {open && (
          <>
            <span className="reveal-icon" aria-hidden>
              <span className="reveal-ring" />
              {full ? <ShieldCheck size={40} /> : <ShieldAlert size={40} />}
            </span>
            <p>
              <span className="sr">{money(locked)}</span>
              <span className="reveal-number mono" aria-hidden>
                {[...money(locked)].map((digit, i) => (
                  <span key={i}>{digit}</span>
                ))}
              </span>{" "}
              locked. <strong className="reveal-verdict">{full ? "Safe to pay." : "Do not pay."}</strong>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function Countdown({ deadline }: { deadline: bigint }) {
  const now = useNow(true);
  const left = Number(deadline) - Math.floor(now / 1000);
  if (left <= 0) return <span>Payment window closed</span>;
  return (
    <span>
      <span className="mono">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </span>{" "}
      left to pay
    </span>
  );
}

function Room({ id, order, refresh, stale }: { id: bigint; order: Order; refresh: () => Promise<unknown>; stale: boolean }) {
  const wallet = useWallet();
  const server = useServer();
  const task = useTask();
  const unseal = useTask();
  const [saved, setSaved] = useState<Saved | undefined>(() => savedOrder(String(id)));
  const [values, setValues] = useState<Clear & { account?: Address }>({});

  const { provider } = wallet;
  const account = wallet.wrongChain ? undefined : wallet.account;
  const me = same(account, order.seller) ? "seller" : same(account, order.buyer) ? "buyer" : "viewer";
  const bot = server.health;
  const botSells = same(order.seller, bot?.botSeller) || saved?.solo === "buyer";
  const botBuys = same(order.buyer, bot?.botBuyer) || saved?.solo === "seller";
  const clear: Clear = values.account && same(values.account, account) ? values : {};
  const { state } = order;
  const funded = order.locked !== ZERO_HANDLE;
  const outcome = saved?.outcome ? OUTCOMES[saved.outcome] : undefined;
  const botCommits = outcome?.committed ?? OUTCOMES.clean.committed;
  const botSees = outcome?.seen ?? OUTCOMES.clean.seen;

  const [typed, setTyped] = useState<Payer>(EMPTY);
  // A different account must never see what the previous one typed.
  useEffect(() => setTyped(EMPTY), [account]);
  // Solo orders start with the chosen story filled in; two people type their own.
  const prefill = me === "buyer" ? outcome?.committed : me === "seller" ? outcome?.seen : undefined;
  const payer = typed === EMPTY && prefill ? prefill : typed;
  const payerValue = validPayer(payer) ? payerKey(payer) : undefined;

  const myTurnToType = (me === "buyer" && state === State.Opened) || (me === "seller" && state === State.Accepted);
  const myJob = useProof(myTurnToType ? account : undefined, "euint128", payerValue);
  const botJob = useProof(
    me === "seller" && botBuys && state === State.Opened ? bot?.botBuyer : me === "buyer" && botSells && state === State.Accepted ? bot?.botSeller : undefined,
    "euint128",
    payerKey(state === State.Opened ? botCommits : botSees),
    0,
  );
  const job = myTurnToType ? myJob : botJob;
  const spoken = (p: Payer) => `${p.name} ${p.digits}`;
  const plain = myTurnToType ? (validPayer(payer) ? spoken(payer) : undefined) : spoken(state === State.Opened ? botCommits : botSees);

  const needsSeller = me === "seller" && state === State.Accepted;
  const needsBuyer = me === "buyer" && state === State.Opened;
  const setup = useSetup(needsBuyer ? "buyer" : "seller", needsSeller || needsBuyer);
  const [tooFew, setTooFew] = useState(false);
  // The log index can lag the order itself, so keep asking until it shows the current state.
  const [logged, setLogged] = useState<number>();
  const eventsPoll = usePoll(() => readEvents(id), `events:${id}:${state}:${order.reported}`, logged === state ? 0 : 5000);
  const events = eventsPoll.data ?? [];
  const hasCurrent = events.some((e) => e.label === `StateChanged: ${STATE_NAMES[state]}`);
  useEffect(() => {
    if (hasCurrent) setLogged(state);
  }, [hasCurrent, state]);
  const txFor = (key: string, label: string) => saved?.txs[key] ?? events.find((e) => e.label === label)?.hash;
  const reporter = usePoll(
    me === "seller" && account ? () => publicClient.readContract({ ...guard, functionName: "isReporter", args: [account] }) : undefined,
    `reporter:${account}`,
    0,
  );

  const remember = useCallback(
    (patch: Partial<Omit<Saved, "id">>) => {
      saveOrder(String(id), patch);
      setSaved(savedOrder(String(id)));
    },
    [id],
  );

  const readValues = useCallback(async () => {
    if (!provider || !account) return;
    const current = await readOrder(id);
    const items = [{ handle: current.amount, contract: ADDRESSES.escrow }];
    if (current.locked !== ZERO_HANDLE) items.push({ handle: current.locked, contract: ADDRESSES.escrow });
    const [amount, locked] = await decrypt(provider, account, items);
    setValues({ account, amount, locked });
    return { amount, locked };
  }, [provider, account, id]);

  const reveal = () =>
    void unseal.run("reveal", async (report) => {
      report("decrypting");
      await readValues();
    });

  // After a reload, an order that is already past the reveal shows its values without another prompt.
  useEffect(() => {
    if (!provider || !account || me === "viewer" || state < State.Paid || state === State.Cancelled || values.locked !== undefined) return;
    void hasPermit(provider, account).then((ok) => {
      if (ok) readValues().catch(() => {});
    });
  }, [provider, account, me, state, values.locked, readValues]);

  // --- Actions ---

  const run = (name: string, work: (signer: Signer, report: Report) => Promise<void>) => {
    if (!provider || !account) return;
    void task.run(name, async (report) => {
      await work({ provider, account }, report);
      await refresh();
    });
  };

  const settle = async (report: Report, states: number[]) => {
    report("syncing");
    await waitForState(id, states);
  };

  const mine = (name: "markPaid" | "release" | "concede" | "cancel" | "expire" | "dispute" | "report", states: number[]) => () =>
    run(name, async (signer, report) => {
      const { hash } = await send(signer, { ...escrow, functionName: name, args: [id] }, report);
      remember({ txs: { [name]: hash } });
      await settle(report, states);
    });

  const botDo = (name: BotAction, states: number[], input?: { user: Address; payer: Payer }) => () =>
    run(name, async (signer, report) => {
      const auth = await ensureAuth(signer, report);
      let proof;
      if (input) {
        report("encrypting");
        proof = await take(input.user, "euint128", payerKey(input.payer));
      }
      report("server");
      const { tx } = await botAction(auth, id, name, proof);
      if (input) discard(input.user, "euint128", payerKey(input.payer));
      remember({ txs: { [name]: tx } });
      await settle(report, states);
    });

  const commit = () =>
    run("accept", async (signer, report) => {
      if (payerValue === undefined) return;
      report("encrypting");
      const input = await take(signer.account, "euint128", payerValue);
      report("syncing");
      const { hash } = await send(signer, { ...escrow, functionName: "accept", args: [id, input.handle, input.proof] }, report);
      discard(signer.account, "euint128", payerValue);
      remember({ committed: payer, txs: { accept: hash } });
      setTyped(EMPTY);
      await settle(report, [State.Accepted, State.Funded, State.Cancelled]);
    });

  const lock = () =>
    run("fund", async (signer, report) => {
      if (payerValue === undefined) return;
      // A transfer the seller cannot cover locks zero without reverting, which would look like a warning.
      report("decrypting");
      const balance = await publicClient.readContract({ ...token, functionName: "confidentialBalanceOf", args: [signer.account] });
      const [amount, held] = await decrypt(signer.provider, signer.account, [
        { handle: order.amount, contract: ADDRESSES.escrow },
        { handle: balance, contract: ADDRESSES.token },
      ]);
      setValues((old) => ({ ...old, account: signer.account, amount }));
      setTooFew(held < amount);
      if (held < amount) throw new Error(`You hold ${money(held)} test cUSDC but the order is ${money(amount)}. Get more, then retry.`);
      report("encrypting");
      const input = await take(signer.account, "euint128", payerValue);
      report("syncing");
      const { hash } = await send(signer, { ...escrow, functionName: "fund", args: [id, input.handle, input.proof] }, report);
      discard(signer.account, "euint128", payerValue);
      remember({ seen: payer, txs: { fund: hash } });
      await settle(report, [State.Funded]);
    });

  // --- Render ---

  const current =
    state === State.Opened ? 2 : state === State.Accepted ? 3 : state === State.Funded ? (me !== "viewer" && clear.locked === undefined ? 4 : 5) : state === State.Paid || state === State.Disputed ? 6 : 0;
  const ended = state >= State.Released;
  const stepStatus = (n: number, happened: boolean): StepProps["status"] => (n === current ? "current" : happened ? "done" : ended ? "skipped" : "todo");

  const overdue = state === State.Funded && Date.now() / 1000 > Number(order.deadline);
  const zero = clear.locked === 0n;
  const link = `${window.location.origin}/o/${id}`;
  const busy = task.busy;

  const waiting = (text: string) => (
    <>
      <p>{text}</p>
      {!botSells && !botBuys && <CopyButton text={link}>Copy order link</CopyButton>}
    </>
  );
  const connectFirst = (who: string) => (
    <>
      <p>Connect the {who} wallet to take this step.</p>
      {!wallet.account ? (
        <Button variant="primary" onClick={() => void wallet.connect()} loading={wallet.busy} disabled={!provider}>
          {provider ? "Connect wallet" : "No browser wallet found"}
        </Button>
      ) : wallet.wrongChain ? (
        <Button variant="primary" onClick={() => void wallet.switchChain()} loading={wallet.busy}>
          Switch to BSC testnet
        </Button>
      ) : (
        <p className="hint">
          This wallet ({short(wallet.account)}) is not the {who}.
        </p>
      )}
    </>
  );
  const botBlocked = server.status !== "ready" && (
    <p className="hint">
      {server.status === "checking" ? "Waking the bot server." : `The bot is unavailable: ${server.reason}`}{" "}
      {server.status === "down" && (
        <Button variant="quiet" onClick={server.retry}>
          Check again
        </Button>
      )}
    </p>
  );
  const botButton = (label: string, onClick: () => void) => (
    <>
      <Button variant="primary" onClick={onClick} loading={busy} disabled={server.status !== "ready"}>
        {label}
      </Button>
      {botBlocked}
    </>
  );

  let accept: ReactNode;
  if (current === 2) {
    if (me === "buyer") {
      accept = (
        <>
          <p>Name the account you will pay from. Only an encrypted fingerprint leaves this browser.</p>
          <PayerFields value={payer} onChange={setTyped} presets={PRESETS} disabled={busy} />
          {setup.data && !setup.gasOk && <Checklist setup={setup} primary={false} />}
          <Button variant="primary" onClick={commit} loading={busy} disabled={payerValue === undefined}>
            Commit this account
          </Button>
          <ProofNote job={busy ? undefined : job} plain={plain} />
        </>
      );
    } else if (me === "seller" && botBuys) {
      accept = (
        <>
          <p>
            The bot buyer will commit <strong>{botCommits.name}</strong> <span className="mono">{botCommits.digits}</span>.
          </p>
          {botButton("Let the bot buyer commit", botDo("accept", [State.Accepted, State.Funded], { user: bot?.botBuyer ?? order.buyer, payer: botCommits }))}
          <ProofNote job={busy ? undefined : job} plain={plain} />
        </>
      );
    } else {
      accept = me === "viewer" ? connectFirst("buyer") : waiting("Waiting for the buyer to commit the paying account. Send them this order.");
    }
  }

  let fund: ReactNode;
  if (current === 3) {
    if (me === "seller") {
      fund = (
        <>
          <p>After the ₹1 test payment arrives, enter the payer your bank shows. You attest this; no bank is connected.</p>
          <PayerFields value={payer} onChange={setTyped} presets={PRESETS} disabled={busy} />
          {needsSeller && setup.data && (!setup.ready || tooFew) && <Checklist setup={setup} primary={false} topUp={tooFew} />}
          <Button variant="primary" onClick={lock} loading={busy} disabled={payerValue === undefined || !setup.ready}>
            Lock the order
          </Button>
          <ProofNote job={busy ? undefined : job} plain={plain} />
        </>
      );
    } else if (me === "buyer" && botSells) {
      fund = (
        <>
          <p>
            The bot seller's bank will show <strong>{botSees.name}</strong> <span className="mono">{botSees.digits}</span>. It enters this and locks.
          </p>
          {botButton("Let the bot seller check and lock", botDo("fund", [State.Funded], { user: bot?.botSeller ?? order.seller, payer: botSees }))}
          <ProofNote job={busy ? undefined : job} plain={plain} />
        </>
      );
    } else {
      fund = me === "viewer" ? connectFirst("seller") : waiting("Send the ₹1 test payment from that account. Then the seller enters what their bank shows.");
    }
  }

  const unsealed = funded && me !== "viewer" && (
    <>
      <Reveal handle={order.locked} locked={clear.locked} busy={unseal.busy} />
      {clear.locked === undefined && (
        <>
          <p className="hint">The chain says only "Funded". Sign once to read how much actually locked.</p>
          <Button variant={current === 4 ? "primary" : "secondary"} onClick={reveal} loading={unseal.busy}>
            Reveal locked amount
          </Button>
        </>
      )}
      <Status task={unseal} />
    </>
  );

  let pay: ReactNode;
  if (current === 5) {
    const expire = overdue && (
      <Button onClick={mine("expire", [State.Refunded])} loading={busy}>
        Return tokens to the seller (window closed)
      </Button>
    );
    if (me === "viewer") {
      pay = connectFirst("buyer or seller");
    } else if (zero) {
      pay = (
        <>
          <p>
            <strong>Do not send money.</strong> Either the bank showed a different payer or two other sellers reported this one. The chain does not say which.
          </p>
          {me === "buyer" ? (
            <Button variant="primary" onClick={mine("concede", [State.Refunded])} loading={busy}>
              Close this order
            </Button>
          ) : botBuys ? (
            botButton("Let the bot buyer close it", botDo("concede", [State.Refunded]))
          ) : (
            <p>The buyer can close it. After the payment window, you can too.</p>
          )}
          {me === "seller" && expire}
        </>
      );
    } else if (me === "buyer") {
      pay = (
        <>
          <p>Press Mark paid first, then send the rupees. If you do not, the tokens go back to the seller after one hour.</p>
          <Button variant="primary" onClick={mine("markPaid", [State.Paid, State.Released])} loading={busy} disabled={overdue}>
            Mark paid
          </Button>
          <Button variant="quiet" onClick={mine("concede", [State.Refunded])} disabled={busy}>
            Give up my claim
          </Button>
          {expire}
        </>
      );
    } else {
      pay = (
        <>
          {botBuys ? botButton("Let the bot buyer mark paid", botDo("markPaid", [State.Paid, State.Released])) : waiting("Waiting for the buyer to mark the order paid.")}
          {expire}
        </>
      );
    }
  }

  let release: ReactNode;
  if (current === 6) {
    const extra = me !== "viewer" && (
      <>
        {state === State.Paid && (
          <Button variant="quiet" onClick={mine("dispute", [State.Disputed])} disabled={busy}>
            Raise a dispute
          </Button>
        )}
        {me === "buyer" && (
          <Button variant="quiet" onClick={mine("concede", [State.Refunded])} disabled={busy}>
            Give up my claim
          </Button>
        )}
      </>
    );
    release = (
      <>
        {state === State.Disputed && <p>This order is disputed. The arbiter decides, unless the seller releases or the buyer gives up.</p>}
        {me === "seller" ? (
          <>
            <p>Release only after the rupees are in your bank. Check the account, not a message.</p>
            <Button variant="primary" onClick={mine("release", [State.Released])} loading={busy}>
              Release the tokens
            </Button>
          </>
        ) : me === "buyer" && botSells ? (
          botButton("Let the bot seller release", botDo("release", [State.Released]))
        ) : me === "buyer" ? (
          waiting("Marked paid. Waiting for the seller to check their bank and release.")
        ) : (
          connectFirst("seller")
        )}
        {extra}
      </>
    );
  }

  const cancel = me !== "viewer" && (state === State.Opened || state === State.Accepted) && (
    <Button variant="quiet" onClick={mine("cancel", [State.Cancelled])} disabled={busy}>
      Cancel this order
    </Button>
  );

  const outcomeText =
    state === State.Cancelled
      ? "Cancelled before anything locked."
      : state === State.Released
        ? "Released to the buyer."
        : clear.locked === 0n
          ? "Closed. Nothing had locked, so nothing moved."
          : "Returned to the seller.";

  return (
    <>
      <div className="room-head">
        <h1>Order #{String(id)}</h1>
        <span className="badge">{me === "viewer" ? "Public view" : `You are the ${me}`}</span>
        <span className="badge">{STATE_NAMES[state]}</span>
        {(botSells || botBuys) && <span className="badge">with the {botSells ? "bot seller" : "bot buyer"}</span>}
        {state === State.Funded && (
          <span className="badge">
            <Countdown deadline={order.deadline} />
          </span>
        )}
      </div>
      {stale && <p className="note" role="status">The testnet node is not answering. This screen may be behind.</p>}

      <div className="room">
        <Lens
          order={order}
          clear={clear}
          party={me !== "viewer"}
          notes={{ seller: botSells ? "bot" : undefined, buyer: botBuys ? "bot" : undefined }}
          payer={
            me === "buyer" && saved?.committed
              ? { label: "Payer you committed", value: saved.committed }
              : me === "seller" && saved?.seen
                ? { label: "Payer your bank showed", value: saved.seen }
                : undefined
          }
          events={events}
          eventsFailed={eventsPoll.failed}
          decrypting={unseal.busy}
          onDecrypt={reveal}
        />

        <div>
          <ol className="timeline">
            <Step n={1} title="Seller opens the order" status="done" tx={txFor("open", "StateChanged: Opened")} />
            <Step n={2} title="Buyer commits the paying account" status={stepStatus(2, order.buyerKey !== ZERO_HANDLE)} tx={txFor("accept", "StateChanged: Accepted")}>
              {accept}
            </Step>
            <Step n={3} title="What did your bank show?" status={stepStatus(3, funded)} tx={txFor("fund", "StateChanged: Funded")}>
              {fund}
            </Step>
            <Step n={4} title="Reveal the locked amount" status={stepStatus(4, funded)}>
              {unsealed}
            </Step>
            <Step
              n={5}
              title={zero ? "Nothing locked" : "Buyer marks paid, then sends rupees"}
              status={stepStatus(5, order.paid || (zero && ended))}
              tx={zero ? txFor("concede", "StateChanged: Refunded") : txFor("markPaid", "StateChanged: Paid")}
            >
              {pay}
            </Step>
            <Step n={6} title="Seller releases" status={stepStatus(6, state === State.Released)} tx={txFor("release", "StateChanged: Released")}>
              {release}
            </Step>
          </ol>

          {ended && (
            <section className="card done">
              <h2>{outcomeText}</h2>
              <Link to="/" className="btn btn-primary">
                Start another order
              </Link>
            </section>
          )}

          {me === "seller" && order.paid && !order.reported && <Warn onConfirm={mine("report", [state])} busy={busy} counts={reporter.data === true} />}
          {order.reported && <p className="note">The seller has reported this order's payer.</p>}

          <div className="actions">
            {cancel}
            <Status task={task} job={job} plain={plain} />
          </div>
        </div>
      </div>
    </>
  );
}

function Warn({ onConfirm, busy, counts }: { onConfirm: () => void; busy: boolean; counts: boolean }) {
  const [asking, setAsking] = useState(false);
  return (
    <section className="card">
      <h2>Warn other sellers</h2>
      <p className="hint">
        Stores this payer's encrypted fingerprint. Once per order. The event is public; the payer is not.
        {!counts && " Your wallet is not an admitted reporter, so on this demo your warning is stored but does not count toward blocking."}
      </p>
      {asking ? (
        <div className="chips">
          <Button onClick={onConfirm} loading={busy}>
            Confirm warning
          </Button>
          <Button variant="quiet" onClick={() => setAsking(false)}>
            Keep no warning
          </Button>
        </div>
      ) : (
        <Button onClick={() => setAsking(true)}>Report this payer</Button>
      )}
    </section>
  );
}
