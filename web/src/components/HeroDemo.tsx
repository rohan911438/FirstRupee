// The whole product in one loop: the buyer names a payer, ₹1 lands in the seller's bank, and the escrow answers.
// Two passes alternate, a right payer and a wrong one. Resting styles show the right payer, finished.
import { Check, X } from "lucide-react";

export function HeroDemo() {
  return (
    <div
      className="demo"
      role="img"
      aria-label="The buyer says Asha Verma will pay and sends one rupee. If your bank shows Asha Verma, 500.00 locks. If it shows Neha Singh, nothing locks."
    >
      <div className="phone phone-buyer">
        <p className="phone-title">Your buyer</p>
        <p className="phone-card">
          <span>I will pay from</span>
          <strong>Asha Verma</strong>
        </p>
        <p className="phone-button">Send ₹1</p>
      </div>

      <div className="phone phone-bank">
        <p className="phone-title">Your bank</p>
        <div className="phone-alert">
          <span>₹1 received from</span>
          <span className="swap">
            <strong className="pass-a">Asha Verma</strong>
            <strong className="pass-b">Neha Singh</strong>
          </span>
        </div>
        <p className="phone-line" />
        <p className="phone-line phone-line-short" />
      </div>

      <div className="demo-fly">
        <span className="coin">₹1</span>
      </div>

      <div className="verdict">
        <p className="verdict-ok">
          <Check size={22} />
          <span>
            <strong>Right person.</strong> 500.00 locks.
          </span>
        </p>
        <p className="verdict-stop">
          <X size={22} />
          <span>
            <strong>Wrong person.</strong> Nothing locks.
          </span>
        </p>
      </div>
    </div>
  );
}
