// What an encryption is doing right now. The stages come from the job itself. The rolling characters are an
// illustration and never settle; the real handle is shown only once the proof exists.
import { Check, Lock } from "lucide-react";
import type { Job } from "../lib/fhe";
import { short } from "../lib/format";

const GLYPHS = "7c3fa90e5b12d846";
// Nine characters per reel: the last repeats the first, so the loop has no jump.
const REELS = Array.from({ length: 12 }, (_, i) => Array.from({ length: 9 }, (_, j) => GLYPHS[(i * 5 + (j % 8) * 3) % GLYPHS.length]));
const STAGES = ["Waiting its turn", "Encrypting and proving", "Ready"];

export function CipherScene({ job, plain }: { job: Job; plain?: string }) {
  if (job.status === "failed") return null;
  const stage = job.status === "queued" ? 0 : job.status === "encrypting" ? 1 : 2;
  return (
    <div className={`cipher is-${job.status}`} aria-hidden>
      <div className="cipher-row mono">
        {plain && <span className="cipher-plain">{plain}</span>}
        <Lock className="cipher-lock" size={16} />
        {job.status === "ready" && job.handle ? (
          <span className="cipher-handle">{short(job.handle)}</span>
        ) : (
          <span className="cipher-reels">
            0x
            {REELS.map((reel, i) => (
              <span className="reel" key={i}>
                <span className="reel-strip">
                  {reel.map((glyph, j) => (
                    <span key={j}>{glyph}</span>
                  ))}
                </span>
              </span>
            ))}
          </span>
        )}
      </div>
      <ol className="cipher-stages">
        {STAGES.map((label, i) => (
          <li key={label} className={i < stage || stage === 2 ? "is-done" : i === stage ? "is-now" : undefined}>
            {(i < stage || stage === 2) && <Check size={14} />}
            {label}
          </li>
        ))}
      </ol>
      {stage < 2 && <p className="cipher-note">Rolling characters are an illustration, not the ciphertext.</p>}
    </div>
  );
}
