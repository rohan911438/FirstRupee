import type { Health } from "../api";

const LIMITS = [
  "A buyer can pass with one account and pay the large sum from another.",
  "A mule on an unreported account passes.",
  "Anyone who controls two seller keys can frame a payer by playing both sides with their own wallets. Seller admission is the real defence.",
  "A buyer who falsely marks an order paid holds the seller's tokens until the buyer concedes or the arbiter decides.",
  "A seller can report at most 10 orders in 90 days.",
  "An order can be expired after one hour unless the buyer has marked it paid, so the buyer must mark it paid before sending rupees.",
  "Two people can share a fingerprint. A false match locks nothing and means only: do not proceed.",
  "Banks may show different names for one payer, in which case warnings from different sellers never meet. Untested.",
  "It does not stop a freeze or an investigation, and funded never means the money is clean.",
  "It cannot show that the seller read a real alert or that rupees moved.",
  "A shared list of payer fingerprints is likely personal data under India's DPDP Act, and holding tokens in escrow can bring virtual asset rules into play. This is a demo until an advocate says otherwise.",
  "In this demo the server runs every wallet and encrypts the values. A real app would encrypt in each person's browser.",
];

const REPO = "https://github.com/rohan911438/Binance-Hack";

export function Limits({ health }: { health: Health | undefined }) {
  const addresses = [
    ["Escrow contract", health?.escrow],
    ["Warning guard", health?.guard],
  ] as const;
  return (
    <footer id="limits" className="limits">
      <div className="wrap">
        <h2>What this does not prove</h2>
        <ol>
          {LIMITS.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ol>
        <dl className="pairs">
          <dt>Code</dt>
          <dd>
            <a href={REPO}>Repository on GitHub</a>
          </dd>
          {addresses.map(([name, address]) => (
            <div key={name} className="contents">
              <dt>{name}</dt>
              <dd className="mono">
                {!address ? (
                  "No address to show: not connected to a ready demo server."
                ) : health?.explorer ? (
                  <a href={`${health.explorer}/address/${address}`}>{address}</a>
                ) : (
                  address
                )}
              </dd>
            </div>
          ))}
          <dt>Tests</dt>
          <dd>
            Contract tests run on Zama's local mock: <span className="mono">cd contracts && npm test</span>
          </dd>
        </dl>
        <p className="muted">Hackathon demo. Testnet and synthetic data only. Not affiliated with Binance. Not legal advice.</p>
      </div>
    </footer>
  );
}
