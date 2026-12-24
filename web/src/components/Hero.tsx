import { ArrowDown } from "lucide-react";
import { AMOUNT, SCENARIOS } from "../data";

export function Hero() {
  return (
    <header className="hero wrap">
      <div>
        <p className="wordmark">FirstRupee</p>
        <h1>The seller finds out who paid only after the money arrives.</h1>
        <p className="lede">
          Before the big payment, a ₹1 test payment is checked on chain: {AMOUNT} test USDC locks only if the payer the bank shows matches the
          buyer's commitment and has not been warned about by two other sellers. Payer details and the warning list go on chain only encrypted.
        </p>
        <div className="actions">
          <a className="btn btn-primary" href="#demo">
            Run the demo <ArrowDown aria-hidden="true" size={20} strokeWidth={1.5} />
          </a>
          <a className="btn btn-quiet" href="#limits">
            Honest limits
          </a>
        </div>
      </div>
      <div className="hero-side">
        <figure className="slip alert-slip">
          <figcaption>Bank alert</figcaption>
          <p className="mono big">₹1.00 credited</p>
          <dl className="pairs">
            <dt>From</dt>
            <dd className="mono">{SCENARIOS.clean.seen}</dd>
            <dt>To</dt>
            <dd className="mono">Seller account XXXXXX4400</dd>
          </dl>
          <span className="stamp">SIMULATED</span>
        </figure>
        <ol className="mechanism" aria-label="How the check works">
          <li>A ₹1 test payment arrives.</li>
          <li>Payer and warnings are compared while encrypted.</li>
          <li>
            Either <span className="mono">{AMOUNT}</span> locks, or <span className="mono">0.00</span>.
          </li>
        </ol>
      </div>
    </header>
  );
}
