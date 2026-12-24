// The setup checklist: each row says done or needed, and only the first needed row gets the primary button.
import { Check, Circle } from "lucide-react";
import { maxUint256 } from "viem";
import { guard, publicClient, token, underlying } from "../chain/client";
import { ADDRESSES } from "../chain/contracts";
import { ensureAuth, send } from "../lib/actions";
import { ZERO_HANDLE } from "../lib/format";
import { useServer } from "../lib/health";
import { usePoll } from "../lib/hooks";
import { fundMe } from "../lib/server";
import { useTask, type Report } from "../lib/task";
import { useWallet } from "../lib/wallet";
import { Button, Status } from "./ui";

export type Role = "buyer" | "seller";

// A buyer sends two small transactions; a seller sends up to five, one of them heavy.
const MIN_GAS: Record<Role, bigint> = { buyer: 100_000_000_000_000n, seller: 300_000_000_000_000n };
const TEST_TOKENS = 5_000_000_000n;
const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";

export function useSetup(role: Role, enabled = true) {
  const wallet = useWallet();
  const account = wallet.wrongChain || !enabled ? undefined : wallet.account;
  const load = account
    ? async () => {
        const [gas, joined, balance, approved] = await Promise.all([
          publicClient.getBalance({ address: account }),
          publicClient.readContract({ ...guard, functionName: "isSeller", args: [account] }),
          publicClient.readContract({ ...token, functionName: "confidentialBalanceOf", args: [account] }),
          publicClient.readContract({ ...token, functionName: "isOperator", args: [account, ADDRESSES.escrow] }),
        ]);
        return { gas, joined: joined as boolean, tokens: balance !== ZERO_HANDLE, approved };
      }
    : undefined;
  const { data, failed, refresh } = usePoll(load, `setup:${account}`, 8000);
  const gasOk = !!data && data.gas >= MIN_GAS[role];
  // A buyer may bring tBNB from anywhere, or later: only their own transactions need it.
  const ready = !!data && (role === "buyer" || (gasOk && data.joined && data.tokens && data.approved));
  return { role, data, failed, gasOk, ready, refresh };
}

export type Setup = ReturnType<typeof useSetup>;

interface Row {
  id: string;
  label: string;
  done: boolean;
  /** Shown and offered, but never blocks the next step. */
  optional?: boolean;
  detail: string;
  action?: { label: string; run: () => void };
  extra?: React.ReactNode;
}

export function Checklist({ setup, primary = true, topUp = false }: { setup: Setup; primary?: boolean; topUp?: boolean }) {
  const wallet = useWallet();
  const server = useServer();
  const task = useTask();
  const { role, data } = setup;
  const { provider, account } = wallet;

  const act = (name: string, work: (signer: { provider: NonNullable<typeof provider>; account: NonNullable<typeof account> }, report: Report) => Promise<unknown>) => () => {
    if (!provider || !account) return;
    void task.run(name, async (report) => {
      await work({ provider, account }, report);
      report("syncing");
      await setup.refresh();
    });
  };

  const requestFunds = act("funds", async (signer, report) => {
    const auth = await ensureAuth(signer, report);
    report("server");
    const sent = await fundMe(auth, role);
    if (!sent.gasTx && !sent.tokenTx) throw new Error("Nothing was sent: this wallet already has enough, or today's limit is used.");
    // The server waited for its receipts; this node may still lag a little.
    await new Promise((resolve) => setTimeout(resolve, 2500));
  });

  const mintOwn = act("mint", async (signer, report) => {
    await send(signer, { ...underlying, functionName: "mint", args: [signer.account, TEST_TOKENS] }, report);
    report("syncing");
    await send(signer, { ...underlying, functionName: "approve", args: [ADDRESSES.token, maxUint256] }, report);
    report("syncing");
    await send(signer, { ...token, functionName: "wrap", args: [signer.account, TEST_TOKENS] }, report);
  });

  const serverUp = server.status === "ready";
  const rows: Row[] = [
    {
      id: "wallet",
      label: "Wallet connected",
      done: !!account,
      detail: account ? "Connected." : provider ? "A browser wallet such as MetaMask." : "No browser wallet found. Install MetaMask, then reload. Best on desktop.",
      action: provider ? { label: "Connect wallet", run: () => void wallet.connect() } : undefined,
      extra:
        !account && wallet.choices.length > 1 ? (
          <div className="chips" role="group" aria-label="Choose a wallet">
            {wallet.choices.map((choice) => (
              <button type="button" className="chip" key={choice.info.uuid} onClick={() => void wallet.connect(choice.provider)}>
                {choice.info.name}
              </button>
            ))}
          </div>
        ) : null,
    },
    {
      id: "network",
      label: "Network: BSC testnet",
      done: !!account && !wallet.wrongChain,
      detail: wallet.wrongChain ? "Your wallet is on another network." : "Chain 97. Added to your wallet if missing.",
      action: { label: "Switch to BSC testnet", run: () => void wallet.switchChain() },
    },
    {
      id: "gas",
      label: role === "buyer" ? "Test gas (optional)" : "Test gas",
      done: setup.gasOk,
      optional: role === "buyer",
      detail: `${data ? `${(Number(data.gas) / 1e18).toFixed(4)} tBNB in your wallet.` : "tBNB pays the testnet fees. It is free."}${role === "buyer" && !setup.gasOk ? " You need a little to commit your account." : ""}`,
      action: serverUp ? { label: "Get test funds", run: requestFunds } : undefined,
      extra: !setup.gasOk && account && (
        <p className="hint">
          Any BSC testnet tBNB works, for example from the <a href={FAUCET} target="_blank" rel="noreferrer">BNB Chain faucet</a>.
        </p>
      ),
    },
  ];

  if (role === "seller") {
    rows.push(
      {
        id: "join",
        label: "Joined as a seller",
        done: !!data?.joined,
        detail: "One transaction. Anyone may sell on this testnet demo.",
        action: { label: "Join as seller", run: act("join", (s, report) => send(s, { ...guard, functionName: "join" }, report)) },
      },
      {
        id: "tokens",
        label: "Zama test cUSDC",
        done: !!data?.tokens,
        detail: data?.tokens ? "You hold a confidential balance. It is checked before you lock." : "The amount you sell is locked from this balance.",
        action: serverUp ? { label: "Get test cUSDC", run: requestFunds } : { label: "Mint test cUSDC (3 transactions)", run: mintOwn },
        extra: !data?.tokens && serverUp && account && (
          <Button variant="quiet" onClick={mintOwn} disabled={task.busy}>
            Or mint it with your own wallet (3 transactions)
          </Button>
        ),
      },
      {
        id: "operator",
        label: "Escrow allowed to move your cUSDC",
        done: !!data?.approved,
        detail: "One approval, valid for 30 days.",
        action: {
          label: "Approve escrow",
          run: act("operator", (s, report) =>
            send(s, { ...token, functionName: "setOperator", args: [ADDRESSES.escrow, Math.floor(Date.now() / 1000) + 30 * 86400] }, report),
          ),
        },
      },
    );
  }

  const next = rows.find((row) => !row.done && !row.optional)?.id;
  const onChain = !!account && !wallet.wrongChain;
  const open = (row: Row) => row.id === next || (!!row.optional && !row.done && onChain);
  return (
    <div>
      <ol className="checklist">
        {rows.map((row) => (
          <li key={row.id} className={row.done ? "is-done" : undefined}>
            {row.done ? <Check className="tick" size={20} aria-label="Done" /> : <Circle className="todo" size={20} aria-label={row.optional ? "Optional" : "Needed"} />}
            <div className="row-body">
              <strong>{row.label}</strong>
              <span className="hint">{row.detail}</span>
              {open(row) && row.extra}
            </div>
            {open(row) && row.action && (
              <Button variant={primary && !row.optional ? "primary" : "secondary"} onClick={row.action.run} loading={task.busy || (wallet.busy && !account)}>
                {row.action.label}
              </Button>
            )}
          </li>
        ))}
      </ol>
      {topUp && (
        <Button onClick={mintOwn} loading={task.busy}>
          Mint 5,000 more test cUSDC (3 transactions)
        </Button>
      )}
      {setup.failed && <p className="field-error">The testnet node did not answer. Retrying.</p>}
      <Status task={task} />
    </div>
  );
}
