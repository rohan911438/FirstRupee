import { ExternalLink } from "lucide-react";
import { useId } from "react";
import { txUrl, type Health } from "../api";
import { CALLS, short, type Run } from "../data";

interface Props {
  run: (Pick<Run, "live" | "steps"> & { result?: { orderId: string } }) | undefined;
  health: Health | undefined;
  title?: string;
  empty?: string;
}

export function Vault({ run, health, title = "What the chain saw", empty = "No transactions yet. Run a scenario to fill this ledger." }: Props) {
  const titleId = useId();
  const simulated = run ? !run.live : !health;
  const rows = run?.steps.filter((step) => step.state === "done" && CALLS[step.id]) ?? [];
  const lockedHandle = run?.steps.find((step) => step.id === "confirm")?.ciphertext;

  return (
    <section className="vault" aria-labelledby={titleId}>
      <h3 id={titleId}>
        {title}
        {simulated && " (simulated preview)"}
      </h3>
      <p className="vault-note">
        {simulated
          ? "The calls and events the contract code would produce. Nothing was sent, so there are no hashes or handles."
          : "Function calls and public events. Amounts and payer fingerprints appear only as encrypted handles."}
      </p>
      {rows.length === 0 ? (
        <p className="vault-empty">{empty}</p>
      ) : (
        <div className="scroll">
          <table className="ledger" role="table">
            <thead role="rowgroup">
              <tr role="row">
                {["Call", "Order", "From", "Public event", "Encrypted input", "Transaction"].map((heading) => (
                  <th key={heading} role="columnheader" scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map((step, i) => {
                const call = CALLS[step.id];
                const url = txUrl(health, step.txHash);
                return (
                  <tr key={step.id} role="row" style={{ "--i": i } as React.CSSProperties}>
                    <th role="rowheader" scope="row" className="mono">
                      {call.fn}
                    </th>
                    <td role="cell" data-label="Order" className="mono">
                      {run?.live && run.result?.orderId ? `#${run.result.orderId}` : run?.live ? "pending" : "none"}
                    </td>
                    <td role="cell" data-label="From">
                      {call.wallet} wallet
                    </td>
                    <td role="cell" data-label="Public event" className="mono">
                      {call.event}
                    </td>
                    <td role="cell" data-label="Encrypted input">
                      {step.ciphertext && run?.live ? (
                        <span className="seal-mark mono" aria-label="encrypted value">
                          {short(step.ciphertext)}
                        </span>
                      ) : ["open", "accept", "fund"].includes(step.id) ? (
                        <span className="seal-mark">{run?.live ? "sealed" : "would be encrypted"}</span>
                      ) : (
                        "none"
                      )}
                    </td>
                    <td role="cell" data-label="Transaction" className="mono">
                      {url ? (
                        <a href={url} target="_blank" rel="noreferrer">
                          {short(step.txHash!)} <ExternalLink aria-hidden="true" size={14} strokeWidth={1.5} />
                          <span className="sr-only"> opens the block explorer in a new tab</span>
                        </a>
                      ) : run?.live && step.txHash ? (
                        short(step.txHash)
                      ) : (
                        "not sent"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {run?.live && lockedHandle && (
        <p className="vault-note">
          Locked amount stored on the order:{" "}
          <span className="seal-mark mono" aria-label="encrypted value">
            {short(lockedHandle)}
          </span>
        </p>
      )}
      <p className="vault-note">The public event says Funded even when 0 was locked; the buyer decrypts to find out.</p>
      <p className="vault-note">
        Warnings are public too, as <span className="mono">Reported(orderId, seller)</span> events. Who is being warned about is not.
      </p>
    </section>
  );
}
