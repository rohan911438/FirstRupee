// The hero loop: a payer's name slides behind the ₹1 coin and comes out as ciphertext.
// Every part rests in its finished place, so without motion this is a complete still.
const RING = "0x7c1e4a9f · 0x93d0e27b · 0xd21c5be0 · 0x1af806c5 · 0x5be0a1d7 · 0xc4427f3e · ";
const PAIRS = [
  ["Asha Verma 3210", "0x7c1e…4a9f"],
  ["Neha Singh 1111", "0x1af8…06c5"],
  ["Ravi Kumar 9999", "0xd21c…5be0"],
];

export function HeroArt() {
  return (
    <svg className="art" viewBox="0 0 560 520" role="img" aria-label="A payer's name passes behind a one rupee coin and comes out encrypted.">
      <defs>
        <path id="art-ring" d="M280 260m-186 0a186 186 0 1 1 372 0a186 186 0 1 1 -372 0" />
      </defs>
      <circle className="art-disc" cx="280" cy="260" r="236" />
      <g className="art-rays">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M280 260L262 44L298 44Z" transform={`rotate(${i * 30} 280 260)`} />
        ))}
      </g>
      <circle className="art-well" cx="280" cy="260" r="191" />
      <g className="art-spin">
        <text className="art-cipher">
          <textPath href="#art-ring" textLength="1150">
            {RING}
          </textPath>
        </text>
      </g>

      {PAIRS.map(([name, cipher], i) => (
        <g key={name} className={`art-pair art-pair-${i}`}>
          <g className="art-in">
            <rect x="6" y="236" width="176" height="48" rx="24" />
            <text x="94" y="266">
              {name}
            </text>
          </g>
          <g className="art-out">
            <rect x="378" y="236" width="176" height="48" rx="24" />
            <text x="466" y="266">
              {cipher}
            </text>
          </g>
        </g>
      ))}

      <g className="art-bob">
        <g className="art-flip">
          <circle className="art-edge" cx="288" cy="266" r="112" />
          <circle className="art-coin" cx="280" cy="260" r="112" />
          <circle className="art-rim" cx="280" cy="260" r="94" />
          <text className="art-value" x="280" y="296">
            ₹1
          </text>
        </g>
      </g>

      <path className="art-star art-star-a" d="M96 84l9 25 25 9-25 9-9 25-9-25-25-9 25-9z" />
      <path className="art-star art-star-b" d="M478 372l8 22 22 8-22 8-8 22-8-22-22-8 22-8z" />
    </svg>
  );
}
