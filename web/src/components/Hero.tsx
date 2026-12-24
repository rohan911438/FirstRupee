import { ArrowDown } from "lucide-react";
import { AMOUNT, SCENARIOS } from "../data";

export function Hero() {
  return (
    <header className="hero wrap">
      <div>
        <p className="wordmark">FirstRupee</p>
        <h1>The seller finds out who paid only after the money arrives.</h1>
        <p className="lede">
          Here, {AMOUNT} test USDC locks only if the payer on the bank alert for a first ₹1 matches the buyer's commitment and has not been
          warned about.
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
    </header>
  );
}
