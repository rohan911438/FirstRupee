import { AlertTriangle, Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { txUrl } from "../chain/client";
import type { Job } from "../lib/fhe";
import type { Payer } from "../lib/fingerprint";
import { short } from "../lib/format";
import { useNow } from "../lib/hooks";
import { CipherScene } from "./CipherScene";
import type { Phase, Task } from "../lib/task";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "quiet";
  loading?: boolean;
}

export function Button({ variant = "secondary", loading, disabled, children, ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} className={`btn btn-${variant}`} disabled={disabled || loading} aria-busy={loading || undefined}>
      {loading && <Loader2 className="spin" size={18} aria-hidden />}
      {children}
    </button>
  );
}

export function TxLink({ hash, label }: { hash: string; label?: string }) {
  return (
    <a className="mono ext" href={txUrl(hash)} target="_blank" rel="noreferrer">
      {label ?? short(hash)}
      <ExternalLink size={14} aria-hidden />
      <span className="sr"> (BscScan, new tab)</span>
    </a>
  );
}

export function CopyButton({ text, children, variant }: { text: string; children: ReactNode; variant?: ButtonProps["variant"] }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <div className="copy">
      <Button
        variant={variant}
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => setState("done"),
            () => setState("failed"),
          )
        }
      >
        {state === "done" ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
        {state === "done" ? "Copied" : children}
      </Button>
      {state === "failed" && <input className="input mono" readOnly value={text} aria-label="Link to copy" onFocus={(e) => e.target.select()} />}
    </div>
  );
}

const STAGES: Record<Exclude<Phase, "idle" | "done" | "error">, string> = {
  sign: "Sign the message in your wallet. It sends no transaction.",
  encrypting: "Encrypting in your browser. The first proof takes 30 to 50 seconds, later ones less.",
  wallet: "Confirm the transaction in your wallet.",
  sent: "Sent. Waiting for the block.",
  server: "The demo server is sending its transaction.",
  syncing: "Reading the chain.",
  decrypting: "Sign the read permit if asked, then Zama's network decrypts.",
};

function Elapsed({ since }: { since: number }) {
  const now = useNow(true);
  return (
    <span className="elapsed mono" aria-hidden>
      {Math.max(0, Math.round((now - since) / 1000))} s
    </span>
  );
}

/** The one status line used by every step. */
/** Decryption normally takes seconds, so a long wait gets an explanation. */
function SlowDecrypt({ since }: { since: number }) {
  const slow = useNow(true) - since > 30_000;
  if (!slow) return null;
  return (
    <p className="hint slow">
      Zama's test network is slow right now. Your order is safe on-chain. Keep waiting, or come back to this page and reveal later. Do not pay before you see
      the amount.
    </p>
  );
}

export function Status({ task, names, job, plain }: { task: Task; names?: string[]; job?: Job; plain?: string }) {
  const shown = task.phase !== "idle" && task.phase !== "done" && (!names || names.includes(task.name ?? ""));
  return (
    <div role="status" className="status-slot">
      {shown && task.phase === "error" && (
        <p className="status status-error">
          <AlertTriangle size={18} aria-hidden />
          <span>
            {task.error} {task.hash && <TxLink hash={task.hash} label="Transaction" />}
          </span>
        </p>
      )}
      {shown && task.phase !== "error" && (
        <p className="status">
          <Loader2 className="spin" size={18} aria-hidden />
          <span>
            {STAGES[task.phase as keyof typeof STAGES]} {task.hash && task.phase === "sent" && <TxLink hash={task.hash} />}
          </span>
          <Elapsed since={task.since} />
        </p>
      )}
      {shown && task.phase === "decrypting" && <SlowDecrypt since={task.since} />}
      {shown && task.phase === "encrypting" && job && <CipherScene job={job} plain={plain} />}
    </div>
  );
}

/** What the background encryption of one value is doing. */
export function ProofNote({ job, plain }: { job?: Job; plain?: string }) {
  if (!job) return null;
  return (
    <div className="proof">
    <p className="hint">
      {job.status === "ready" && (
        <>
          <Check size={16} aria-hidden /> Encrypted and ready ({Math.round(job.seconds ?? 0)} s in this browser).
        </>
      )}
      {job.status === "queued" && "Waiting for the previous proof to finish."}
      {job.status === "encrypting" && (
        <>
          <Loader2 className="spin" size={16} aria-hidden /> Encrypting in the background <Elapsed since={job.startedAt!} />
        </>
      )}
      {job.status === "failed" && "Encryption failed. It will be retried when you press the button."}
    </p>
    <CipherScene job={job} plain={plain} />
    </div>
  );
}

export function Field({ label, hint, error, ...input }: { label: string; hint?: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" aria-invalid={!!error || undefined} aria-describedby={hint || error ? `${id}-note` : undefined} {...input} />
      {(error || hint) && (
        <p id={`${id}-note`} className={error ? "field-error" : "hint"}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function PayerFields({ value, onChange, presets, disabled }: { value: Payer; onChange: (p: Payer) => void; presets: Payer[]; disabled?: boolean }) {
  return (
    <fieldset className="payer" disabled={disabled}>
      <legend className="sr">Payer</legend>
      <div className="payer-row">
        <Field label="Payer name (made up)" value={value.name} maxLength={40} autoComplete="off" onChange={(e) => onChange({ ...value, name: e.target.value })} />
        <Field
          label="Last 4 digits or UPI ID"
          value={value.digits}
          maxLength={60}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => onChange({ ...value, digits: e.target.value.replace(/\s/g, "") })}
        />
      </div>
      <div className="chips" role="group" aria-label="Fill with a made-up payer">
        {presets.map((p) => (
          <button type="button" className="chip" key={p.digits} onClick={() => onChange(p)}>
            {p.name} {p.digits}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
