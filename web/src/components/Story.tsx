// The home page's one scroll moment: scrolling sends ₹1 through the check, and the vault locks all or nothing.
// Progress is written straight onto the elements, never through React state. Without motion, or on a short
// screen, the stage is not pinned and shows the finished drawing beside all four steps.
import { useEffect, useRef, useState } from "react";

const STEPS = [
  ["Your buyer says who will pay.", "It is encrypted before it leaves their browser."],
  ["They send ₹1.", "Your bank shows who really sent it."],
  ["We compare. Nobody peeks.", "The contract checks both names while they stay encrypted."],
];

const CASES = {
  right: { label: "Right payer", buyer: "Asha Verma 3210", bank: "Asha Verma 3210", ok: true, verdict: "Right person? It locks." },
  wrong: { label: "Wrong payer", buyer: "Asha Verma 3210", bank: "Neha Singh 1111", ok: false, verdict: "Wrong person? Nothing locks." },
  reported: { label: "Reported payer", buyer: "Ravi Kumar 9999", bank: "Ravi Kumar 9999", ok: false, verdict: "Reported? Nothing locks." },
};
type Case = keyof typeof CASES;

const PINNED = "(prefers-reduced-motion: no-preference) and (min-height: 560px)";
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const range = (v: number, [a, b]: readonly [number, number]) => clamp((v - a) / (b - a));
const ease = (t: number) => 1 - (1 - t) ** 3;

// Windows of scroll progress, one per beat. Each step owns a quarter.
const BEATS = {
  sealBuyer: [0.04, 0.1], // the buyer's name becomes ciphertext
  dropBuyer: [0.1, 0.2], // and is committed to the contract
  coin: [0.27, 0.41], // ₹1 rides from the buyer to the seller's bank
  alert: [0.41, 0.45], // the bank alert shows who sent it
  sealBank: [0.52, 0.56],
  dropBank: [0.56, 0.65],
  compare: [0.66, 0.72],
  result: [0.77, 0.84],
  burst: [0.8, 0.92],
} as const;

export function Story() {
  const ref = useRef<HTMLElement>(null);
  const [picked, setPicked] = useState<Case>("right");
  const { buyer, bank, ok, verdict } = CASES[picked];
  const steps = [...STEPS, [verdict, "The buyer sees the result before sending the real money."]];

  useEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    const part = (name: string) => stage.querySelector<SVGElement>(`[data-part="${name}"]`)!;
    const steps = [...stage.querySelectorAll<HTMLElement>(".story-steps li")];
    const route = part("route") as unknown as SVGPathElement;
    const [coin, waiting, alert, chipBuyer, chipBank, compare, sealed, result] = ["coin", "waiting", "alert", "chip-buyer", "chip-bank", "compare", "sealed", "result"].map(part);
    const face = part("face");
    const bits = [...stage.querySelectorAll<SVGElement>(".scene-bit")];
    const length = route.getTotalLength();
    const media = window.matchMedia(PINNED);
    let frame = 0;

    const draw = () => {
      frame = 0;
      const rect = stage.getBoundingClientRect();
      if (media.matches && (rect.bottom < 0 || rect.top > window.innerHeight)) return;
      const p = media.matches ? clamp(-rect.top / Math.max(1, rect.height - window.innerHeight)) : 1;
      const at = (beat: keyof typeof BEATS) => ease(range(p, BEATS[beat]));

      const ride = at("coin");
      const point = route.getPointAtLength(length * ride);
      coin.setAttribute("transform", `translate(${point.x} ${point.y})`);
      route.style.strokeDashoffset = String(1 - ride);
      waiting.style.opacity = String(1 - at("alert"));
      alert.style.opacity = String(at("alert"));
      chipBuyer.style.opacity = String(at("sealBuyer"));
      chipBuyer.setAttribute("transform", `translate(0 ${-112 * (1 - at("dropBuyer"))})`);
      chipBank.style.opacity = String(at("sealBank"));
      chipBank.setAttribute("transform", `translate(0 ${-112 * (1 - at("dropBank"))})`);
      compare.style.opacity = String(at("compare"));
      sealed.style.opacity = String(1 - at("result"));
      result.style.opacity = String(at("result"));

      // Two whole turns, so the coin always lands face on.
      face.setAttribute("transform", `scale(${Math.max(0.08, Math.abs(Math.cos(ride * Math.PI * 2)))} 1)`);
      const burst = at("burst");
      bits.forEach((bit, i) => {
        const angle = (i / bits.length) * Math.PI * 2;
        const reach = (i % 2 ? 1 : 0.8) * burst;
        bit.setAttribute("transform", `translate(${Math.cos(angle) * 158 * reach} ${Math.sin(angle) * 74 * reach}) rotate(${burst * (120 + i * 40)})`);
        bit.style.opacity = String(Math.min(1, burst * 3));
      });

      const now = Math.min(steps.length - 1, Math.floor(p * steps.length));
      steps.forEach((step, i) => step.classList.toggle("is-now", i === now));
      stage.dataset.step = String(now);
    };
    const queue = () => {
      frame ||= requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    media.addEventListener("change", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      media.removeEventListener("change", queue);
    };
  }, []);

  return (
    <section ref={ref} id="story" className={ok ? "story" : "story is-stop"} data-step="3" aria-labelledby="story-title">
      <div className="story-pin">
        <div className="wrap story-grid">
          <div className="story-copy">
            <h2 id="story-title" className="story-title">
              How it works
            </h2>
            <ol className="story-steps">
              {steps.map(([title, body], i) => (
                <li key={i}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </div>

          <svg className="scene" viewBox="0 -12 360 468" role="img" aria-label={`The buyer names ${buyer}. The bank shows ${bank}. ${ok ? "500.00 locks." : "0.00 locks."}`}>
            <path className="scene-ghost" d="M93 50C93 -4 267 -4 267 50" />
            <path className="scene-route" data-part="route" pathLength={1} strokeDasharray="1 1" d="M93 50C93 -4 267 -4 267 50" />

            <rect className="scene-box" x="12" y="72" width="162" height="68" rx="14" />
            <rect className="scene-box" x="186" y="72" width="162" height="68" rx="14" />
            <text className="scene-label" x="93" y="96">
              Buyer names
            </text>
            <text className="scene-label" x="267" y="96">
              Bank shows
            </text>
            <text className="scene-plain" x="93" y="123">
              {buyer}
            </text>
            <text className="scene-label" x="267" y="123" data-part="waiting">
              waiting for ₹1
            </text>
            <text className="scene-plain" x="267" y="123" data-part="alert">
              {bank}
            </text>
            <g data-part="coin">
              <g data-part="face">
                <circle className="scene-coin" r="19" />
                <text className="scene-coin-text" y="6">
                  ₹1
                </text>
              </g>
            </g>

            <path className="scene-ghost" d="M93 140V218M267 140V218M180 330V352" />
            <rect className="scene-box" x="12" y="194" width="336" height="136" rx="20" />
            <rect className="scene-slot" x="28" y="214" width="146" height="32" rx="6" />
            <rect className="scene-slot" x="186" y="214" width="146" height="32" rx="6" />
            <text className="scene-name" x="180" y="284">
              Same payer? Not reported?
            </text>
            <text className="scene-label" x="180" y="308">
              Escrow contract
            </text>
            <rect className="scene-compare" data-part="compare" x="12" y="194" width="336" height="136" rx="20" />
            <g data-part="chip-buyer">
              <rect className="scene-chip" x="28" y="214" width="146" height="32" rx="6" />
              <text className="scene-cipher" x="101" y="235">
                0x7c1e…4a9f
              </text>
            </g>
            <g data-part="chip-bank">
              <rect className="scene-chip" x="186" y="214" width="146" height="32" rx="6" />
              <text className="scene-cipher" x="259" y="235">
                0x93d0…e27b
              </text>
            </g>

            {/* Confetti for a lock; hidden when nothing locks. It flies out from behind the vault. */}
            <g className="scene-burst" transform="translate(180 398)">
              {Array.from({ length: 18 }, (_, i) => (
                <rect key={i} className={`scene-bit bit-${i % 4}`} x="-5" y="-3" width="10" height="6" rx="1.5" />
              ))}
            </g>
            <rect className="scene-box scene-vault" x="60" y="352" width="240" height="92" rx="20" />
            <g data-part="sealed">
              <text className="scene-cipher scene-big" x="180" y="409">
                ••••••
              </text>
            </g>
            <g data-part="result" className={ok ? "scene-ok" : "scene-stop"}>
              <rect className="scene-verdict" x="60" y="352" width="240" height="92" rx="20" />
              <text className="scene-big" x="180" y="402">
                {ok ? "500.00" : "0.00"}
              </text>
              <text className="scene-label" x="180" y="426">
                {ok ? "full amount locked" : "nothing locked"}
              </text>
            </g>
          </svg>

          <fieldset className="cases">
            <legend>Who pays? (made-up names)</legend>
            {(Object.keys(CASES) as Case[]).map((key) => (
              <label key={key}>
                <input type="radio" name="case" className="sr" checked={picked === key} onChange={() => setPicked(key)} />
                <span>{CASES[key].label}</span>
              </label>
            ))}
          </fieldset>
        </div>
      </div>
    </section>
  );
}
