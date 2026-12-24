// The home diagram: two payer details become ciphertext, the contract compares them, the vault locks all or nothing.
// Every moving part is animated in motion.css. Without motion the same drawing is a complete still.
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function Chip({ x, y, width, text }: { x: number; y: number; width: number; text: string }) {
  return (
    <>
      <rect className="mech-chip-box" x={x} y={y} width={width} height="28" rx="6" />
      <text className="mech-cipher" x={x + width / 2} y={y + 18}>
        {text}
      </text>
    </>
  );
}

export function Mechanism() {
  const ref = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);

  // Off screen the loop stops, so it does not compete with an encryption that is running.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <figure ref={ref} className={paused || !visible ? "mech is-paused" : "mech"}>
      <svg viewBox="0 0 360 440" role="img" aria-labelledby="mech-title mech-desc">
        <title id="mech-title">How the check works</title>
        <desc id="mech-desc">
          The buyer's account and the payer in the seller's bank alert are each encrypted. The escrow contract compares the two ciphertexts and the encrypted
          warning list without reading them. The full 500.00 locks, or 0.00.
        </desc>
        <defs>
          <pattern id="mech-dots" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle className="mech-dot" cx="2" cy="2" r="1" />
          </pattern>
        </defs>
        <rect width="360" height="440" fill="url(#mech-dots)" />

        <path className="mech-wire" d="M93 78V172M267 78V172M180 314V334" />

        <rect className="mech-card" x="12" y="12" width="162" height="66" rx="8" />
        <rect className="mech-card" x="186" y="12" width="162" height="66" rx="8" />
        <rect className="mech-glow" x="12" y="12" width="162" height="66" rx="8" />
        <rect className="mech-glow" x="186" y="12" width="162" height="66" rx="8" />
        <text className="mech-label" x="93" y="33">
          Buyer's account
        </text>
        <text className="mech-label" x="267" y="33">
          Bank alert shows
        </text>
        <text className="mech-plain" x="93" y="60">
          Asha Verma 3210
        </text>
        <text className="mech-plain mech-first" x="267" y="60">
          Asha Verma 3210
        </text>
        <text className="mech-plain mech-second" x="267" y="60">
          Neha Singh 1111
        </text>

        <rect className="mech-contract" x="12" y="156" width="336" height="158" rx="12" />
        <rect className="mech-slot" x="32" y="172" width="140" height="28" rx="6" />
        <rect className="mech-slot" x="188" y="172" width="140" height="28" rx="6" />
        <Chip x={32} y={210} width={296} text="Warning list 0x5be0… 0xd21c…" />
        <circle className="mech-ring" cx="180" cy="254" r="12" />
        <circle className="mech-eq" cx="180" cy="254" r="12" />
        <text className="mech-eq-text" x="180" y="259">
          =?
        </text>
        <text className="mech-name" x="180" y="286">
          Escrow contract
        </text>
        <text className="mech-label" x="180" y="304">
          compares ciphertext, reads neither
        </text>

        <g className="mech-fly">
          <Chip x={32} y={172} width={140} text="0x7c1e…4a9f" />
        </g>
        <g className="mech-fly">
          <g className="mech-first">
            <Chip x={188} y={172} width={140} text="0x93d0…e27b" />
          </g>
          <g className="mech-second">
            <Chip x={188} y={172} width={140} text="0x1af8…06c5" />
          </g>
        </g>

        <rect className="mech-vault" x="60" y="334" width="240" height="94" rx="12" />
        <rect className="mech-vault-ok mech-result-a" x="60" y="334" width="240" height="94" rx="12" />
        <rect className="mech-vault-stop mech-result-b" x="60" y="334" width="240" height="94" rx="12" />
        <text className="mech-label" x="180" y="355">
          Locked in escrow
        </text>
        <text className="mech-sealed" x="180" y="397">
          ••••••
        </text>
        <g className="mech-result-a">
          <text className="mech-amount mech-ok" x="180" y="394">
            500.00
          </text>
          <text className="mech-label" x="180" y="417">
            payer matches
          </text>
        </g>
        <g className="mech-result-b">
          <text className="mech-amount mech-stop" x="180" y="394">
            0.00
          </text>
          <text className="mech-label" x="180" y="417">
            payer differs
          </text>
        </g>
        <g className="mech-still">
          <text className="mech-amount mech-both" x="180" y="392">
            <tspan className="mech-ok">500.00</tspan> or <tspan className="mech-stop">0.00</tspan>
          </text>
          <text className="mech-label" x="180" y="417">
            full amount, or nothing
          </text>
        </g>
      </svg>
      <figcaption>
        <span>Illustration with made-up names.</span>
        <button type="button" className="mech-toggle" onClick={() => setPaused(!paused)}>
          {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
          {paused ? "Play" : "Pause"}
        </button>
      </figcaption>
    </figure>
  );
}
