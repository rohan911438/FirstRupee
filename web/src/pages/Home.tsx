import { ArrowRight, Eye, EyeOff, IndianRupee, Landmark, LockOpen, Pause, Play, Snowflake, UserRoundSearch, UserRoundX, Users, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isAddress, type Address } from "viem";
import { escrow } from "../chain/client";
import { Checklist, useSetup, type Role, type Setup } from "../components/Setup";
import { HeroDemo } from "../components/HeroDemo";
import { Story } from "../components/Story";
import { Button, CopyButton, Field, ProofNote, Status, TxLink } from "../components/ui";
import { ensureAuth, send } from "../lib/actions";
import { discard, prepare, take } from "../lib/fhe";
import { OUTCOMES, payerKey, type Outcome } from "../lib/fingerprint";
import { money, parseMoney, same, short } from "../lib/format";
import { useServer } from "../lib/health";
import { usePoll, useProof } from "../lib/hooks";
import { myOrders, orderIdFrom, STATE_NAMES } from "../lib/order";
import { Link, navigate } from "../lib/router";
import { botOpen } from "../lib/server";
import { saveOrder, savedOrders } from "../lib/store";
import { useTask } from "../lib/task";
import { useWallet } from "../lib/wallet";

const AMOUNT = 500_000_000n;

const COMPARE: { name: string; steps: [LucideIcon, string][] }[] = [
  {
    name: "Today",
    steps: [
      [Landmark, "₹50,000 lands."],
      [UserRoundX, "Your bank shows a stranger."],
      [Snowflake, "Your account can be frozen."],
    ],
  },
  {
    name: "With FirstRupee",
    steps: [
      [IndianRupee, "₹1 lands."],
      [UserRoundX, "Your bank shows a stranger."],
      [LockOpen, "Nothing locks. You walk away."],
    ],
  },
];

function TryAlone({ setup, role, setRole, primary }: { setup: Setup; role: Role; setRole: (r: Role) => void; primary: boolean }) {
  const wallet = useWallet();
  const server = useServer();
  const task = useTask();
  const [outcome, setOutcome] = useState<Outcome>("clean");
  const account = wallet.wrongChain ? undefined : wallet.account;
  const bot = server.health;
  // The amount is already known, so its proof is built before the button is pressed.
  const amountFor = server.status === "ready" ? (role === "buyer" ? bot?.botSeller : account) : undefined;
  const job = useProof(amountFor, "euint64", AMOUNT, 0);

  const start = () => {
    const provider = wallet.provider;
    if (!provider || !account || !bot?.botSeller || !bot.botBuyer) return;
    const { committed, seen } = OUTCOMES[outcome];
    const botSeller = bot.botSeller;
    const botBuyer = bot.botBuyer;
    void task.run("start", async (report) => {
      const signer = { provider, account };
      if (role === "buyer") {
        const auth = await ensureAuth(signer, report);
        report("encrypting");
        const amount = take(botSeller, "euint64", AMOUNT);
        // The two payer inputs are built while the bot's transaction confirms.
        prepare(account, "euint128", payerKey(committed));
        prepare(botSeller, "euint128", payerKey(seen));
        const input = await amount;
        report("server");
        const { orderId, tx } = await botOpen(auth, input);
        discard(botSeller, "euint64", AMOUNT);
        saveOrder(orderId, { solo: "buyer", outcome, txs: { open: tx } });
        navigate(`/o/${orderId}`);
      } else {
        report("encrypting");
        const amount = take(account, "euint64", AMOUNT);
        prepare(botBuyer, "euint128", payerKey(committed));
        const input = await amount;
        report("syncing");
        const { hash, receipt } = await send(signer, { ...escrow, functionName: "openOrder", args: [botBuyer, input.handle, input.proof] }, report);
        discard(account, "euint64", AMOUNT);
        const id = String(orderIdFrom(receipt.logs));
        saveOrder(id, { solo: "seller", outcome, txs: { open: hash } });
        navigate(`/o/${id}`);
      }
    });
  };

  return (
    <section className="card split alone" aria-labelledby="alone">
      <div className="col">
      <h2 id="alone">With a bot</h2>
      <p className="hint">You take one side, our bot takes the other.</p>

      <fieldset className="segmented">
        <legend>Your side</legend>
        {(["buyer", "seller"] as const).map((r) => (
          <label key={r}>
            <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} disabled={task.busy} />
            <span>{r === "buyer" ? "Buyer (quickest)" : "Seller"}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="outcomes">
        <legend>Who pays?</legend>
        {(Object.keys(OUTCOMES) as Outcome[]).map((key) => (
          <label key={key}>
            <input type="radio" name="outcome" checked={outcome === key} onChange={() => setOutcome(key)} disabled={task.busy} />
            <span>
              <strong>{OUTCOMES[key].title}</strong>
              <span className="hint">{OUTCOMES[key].detail}</span>
            </span>
          </label>
        ))}
      </fieldset>

      </div>

      <div className="col">
      <h3>Setup</h3>
      <Checklist setup={setup} primary={primary} />

      <div className="actions">
        <Button variant={primary && setup.ready ? "primary" : "secondary"} onClick={start} loading={task.busy} disabled={!setup.ready || server.status !== "ready"}>
          {role === "buyer" ? "Start as buyer" : "Open an order to the bot buyer"}
        </Button>
        {server.status === "checking" && <p className="hint">Waking the bot server. This can take a minute.</p>}
        {server.status === "down" && (
          <p className="hint">
            The bot is unavailable: {server.reason} Trading between two people still works.{" "}
            <Button variant="quiet" onClick={server.retry}>
              Check again
            </Button>
          </p>
        )}
        <ProofNote job={task.busy ? undefined : job} plain={money(AMOUNT)} />
        <Status task={task} job={job} plain={money(AMOUNT)} />
      </div>
      </div>
    </section>
  );
}

function TwoPeople({ setup, invited, primary }: { setup: Setup; invited?: Address; primary: boolean }) {
  const wallet = useWallet();
  const task = useTask();
  const account = wallet.wrongChain ? undefined : wallet.account;
  const [buyer, setBuyer] = useState<string>(invited ?? "");
  const [amount, setAmount] = useState("500.00");
  const units = parseMoney(amount);
  const buyerOk = isAddress(buyer, { strict: false }) && !same(buyer, account);
  const job = useProof(buyerOk ? account : undefined, "euint64", units);

  const open = () => {
    const provider = wallet.provider;
    if (!provider || !account || !units || !buyerOk) return;
    void task.run("open", async (report) => {
      report("encrypting");
      const input = await take(account, "euint64", units);
      report("syncing");
      const { hash, receipt } = await send({ provider, account }, { ...escrow, functionName: "openOrder", args: [buyer, input.handle, input.proof] }, report);
      discard(account, "euint64", units);
      const id = String(orderIdFrom(receipt.logs));
      saveOrder(id, { txs: { open: hash } });
      navigate(`/o/${id}`);
    });
  };

  return (
    <section className={invited ? "card two" : "card split two"} aria-labelledby="two">
      <div className="col">
      <h2 id="two">With a friend</h2>
      {invited && <p className="note">You were invited to sell to {short(invited)}.</p>}
      {!invited && (
        <>
          <h3>Buying</h3>
          <p className="hint">Send the seller your link.</p>
          {account ? (
            <CopyButton text={`${window.location.origin}/?buyer=${account}`}>Copy invite link</CopyButton>
          ) : (
            <p className="hint">Connect a wallet to get your link.</p>
          )}
        </>
      )}
      </div>
      <div className="col">
      <h3>Selling</h3>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          open();
        }}
      >
        <Field
          label="Buyer's wallet address"
          value={buyer}
          spellCheck={false}
          autoComplete="off"
          placeholder="0x…"
          onChange={(e) => setBuyer(e.target.value.trim())}
          error={buyer && !buyerOk ? (same(buyer, account) ? "The buyer must be a different wallet." : "That is not a wallet address.") : undefined}
        />
        <Field
          label="Amount in test cUSDC"
          value={amount}
          inputMode="decimal"
          onChange={(e) => setAmount(e.target.value)}
          error={units ? undefined : "Enter a number above 0, up to 6 decimals."}
        />
        {account && setup.role === "seller" && !setup.ready && <p className="hint">Finish the seller setup first (it is under With a bot).</p>}
        <Button
          type="submit"
          variant={primary && setup.ready ? "primary" : "secondary"}
          loading={task.busy}
          disabled={!account || !buyerOk || !units || setup.role !== "seller" || !setup.ready}
        >
          Open order
        </Button>
        {setup.role !== "seller" && <p className="hint">Choose "Seller" under Your side to run the seller setup.</p>}
        <ProofNote job={task.busy ? undefined : job} plain={units ? money(units) : undefined} />
        <Status task={task} job={job} plain={units ? money(units) : undefined} />
      </form>
      </div>
    </section>
  );
}

function Orders() {
  const { account } = useWallet();
  const { data } = usePoll(account ? () => myOrders(account) : undefined, `mine:${account}`, 20_000);
  const saved = savedOrders();
  const rows = new Map<string, string>();
  saved.forEach((order) => rows.set(order.id, order.solo ? `with the bot, you as ${order.solo}` : "two people"));
  data?.forEach(({ id, order }) => rows.set(String(id), `${same(order.seller, account) ? "you sell" : "you buy"}, ${STATE_NAMES[order.state]}`));
  const list = [...rows].sort((a, b) => Number(b[0]) - Number(a[0]));

  return (
    <section className="card orders" aria-labelledby="mine">
      <h2 id="mine">Your orders</h2>
      {list.length === 0 ? (
        <p className="hint">None yet. Orders you open or join appear here.</p>
      ) : (
        <ul>
          {list.map(([id, note]) => (
            <li key={id}>
              <Link to={`/o/${id}`}>Order #{id}</Link>
              <span className="hint">{note}</span>
              {saved.find((o) => o.id === id)?.txs.open && <TxLink hash={saved.find((o) => o.id === id)!.txs.open!} label="opened" />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Plays its entrance once, when it first scrolls into view. */
function Seen({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section ref={ref} className={`${className} seen-wait${seen ? " is-seen" : ""}`}>
      {children}
    </section>
  );
}

export function Home() {
  const [invited] = useState(() => {
    const value = new URLSearchParams(window.location.search).get("buyer");
    return value && isAddress(value, { strict: false }) ? (value as Address) : undefined;
  });
  const [role, setRole] = useState<Role>(invited ? "seller" : "buyer");
  const setup = useSetup(role);
  const [paused, setPaused] = useState(false);

  const app = (
    <div className={invited ? "home invited" : "home"}>
      <TryAlone setup={setup} role={role} setRole={setRole} primary={!invited} />
      <TwoPeople setup={setup} invited={invited} primary={!!invited} />
      <Orders />
    </div>
  );

  // Someone who followed an invite came to trade, so they skip the pitch.
  if (invited) {
    return (
      <>
        <div className="intro">
          <h1>You're invited to sell.</h1>
          <p>The full amount locks only if your bank shows the payer this buyer named.</p>
        </div>
        {app}
      </>
    );
  }

  return (
    <>
      <div className={paused ? "opening is-paused" : "opening"}>
        <div className="hero">
          <h1>
            Know who's{" "}
            <span className="nowrap">
              <span className="glyph" aria-hidden>
                <UserRoundSearch />
              </span>{" "}
              paying.
            </span>{" "}
            <span className="hero-line">
              <span className="coin">₹1</span> first.
            </span>
          </h1>
          <p className="lead">Selling crypto P2P? The buyer sends ₹1 before the real money. If your bank shows the wrong person, nothing locks.</p>
          <p className="hero-actions">
            <a className="btn btn-ink btn-big" href="#try">
              Run a ₹1 check
              <span className="btn-chip" aria-hidden>
                <ArrowRight size={18} />
              </span>
            </a>
            <a className="btn btn-big btn-ghost" href="#video">
              Watch the 2-minute video
            </a>
          </p>
          <HeroDemo />
          <button type="button" className="pause" onClick={() => setPaused(!paused)}>
            {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
            {paused ? "Play" : "Pause"}
          </button>
        </div>
      </div>

      <section id="video" className="pitch" aria-labelledby="video-title">
        <h2 id="video-title" className="section-title">
          See it in two minutes. <span className="soft">The problem, then the fix.</span>
        </h2>
        {/* The captions are part of the picture, so the video needs no separate track. */}
        <video controls playsInline preload="none" poster="/pitch-poster.jpg" width={1280} height={720} aria-describedby="video-about">
          <source src="/pitch.mp4" type="video/mp4" />
          <a href="/pitch.mp4">Download the video</a>
        </video>
        <p id="video-about" className="hint">
          Meera sells crypto for rupees. The buyer names who will pay and sends ₹1, and the contract compares that with what her bank shows, without reading
          either. Captions are on screen.
        </p>
      </section>

      <Seen className="compare">
        <h2 className="section-title">
          The same stranger. <span className="soft">Caught at ₹1, not ₹50,000.</span>
        </h2>
        <div className="compare-grid">
          {COMPARE.map(({ name, steps }) => (
            <div className="compare-card" key={name}>
              <h3>{name}</h3>
              <ol>
                {steps.map(([Icon, text]) => (
                  <li key={text}>
                    <Icon size={24} aria-hidden />
                    {text}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </Seen>

      <Story />

      <Seen className="reads">
        <h2 className="section-title">
          Checked. <span className="soft">Never exposed.</span>
        </h2>
        <dl>
          <div className="tile tile-hidden">
            <EyeOff size={36} aria-hidden />
            <dt>Payer details on-chain</dt>
            <dd>No wallet can decrypt them</dd>
          </div>
          <div className="tile tile-shared">
            <Users size={36} aria-hidden />
            <dt>The amount</dt>
            <dd>Only you and your buyer</dd>
          </div>
          <div className="tile tile-public">
            <Eye size={36} aria-hidden />
            <dt>Wallets and timing</dt>
            <dd>Everyone</dd>
          </div>
        </dl>
        <p>
          Every trade comes with a record you can keep. <Link to="/how">How it protects you</Link>
        </p>
      </Seen>

      <section id="try" className="band try" aria-labelledby="try-title">
        <h2 id="try-title" className="section-title">
          Run a ₹1 check. <span className="soft">Your side or theirs.</span>
        </h2>
        <p className="lead">Test tokens and made-up names. The bank step is simulated, and no real rupees move.</p>
        {app}
      </section>
    </>
  );
}
