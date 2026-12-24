import type { Health } from "../api";

/** [full, shorter text for phones] */
const LIMITS: [string, string][] = [
  ["A buyer can pass with one account and pay the large sum from another.", "The ₹1 and the large sum can come from different accounts."],
  ["A mule on an unreported account passes.", "An unreported mule account passes."],
  ["Anyone who controls two seller keys can frame a payer by playing both sides with their own wallets. Seller admission is the real defence.", "Two seller keys can frame a payer. Seller admission is the real defence."],
  ["A buyer who falsely marks an order paid holds the seller's tokens until the buyer concedes or the arbiter decides.", "A false \"paid\" holds the seller's tokens until the buyer concedes or the arbiter decides."],
  ["A seller can report at most 10 orders in 90 days.", "At most 10 reports per seller in 90 days."],
  ["An order can be expired after one hour unless the buyer has marked it paid, so the buyer must mark it paid before sending rupees.", "Unpaid orders can expire after one hour: mark paid before sending rupees."],
  ["Two people can share a fingerprint. A false match locks nothing and means only: do not proceed.", "Shared fingerprints happen. Zero locked means only: do not proceed."],
  ["Banks may show different names for one payer, in which case warnings from different sellers never meet. Untested.", "Banks may spell a name differently, so warnings may never meet. Untested."],
  ["It does not stop a freeze or an investigation, and funded never means the money is clean.", "Funded never means the money is clean, or stops a freeze."],
  ["It cannot show that the seller read a real alert or that rupees moved.", "No proof that the alert was real or rupees moved."],
  ["A shared list of payer fingerprints is likely personal data under India's DPDP Act, and holding tokens in escrow can bring virtual asset rules into play. This is a demo until an advocate says otherwise.", "Likely personal data (DPDP Act) and virtual asset rules. A demo until an advocate says otherwise."],
  ["In this demo the server runs every wallet, and the made-up values were encrypted in advance. A real app would encrypt in each person's browser.", "Here the server runs the wallets; values were encrypted in advance. A real app would encrypt in your browser."],
];

// From server/deployments/bscTestnet.json. Shown only when no live server reports its own.
const DEPLOYED = {
  explorer: "https://testnet.bscscan.com",
  escrow: "0x1cf662e4444b04251903b0a55421df87be78a963",
  guard: "0x58324eeb4e06bd88e19713c86d3f8a5d6471f5c6",
};

const REPO = "https://github.com/rohan911438/Binance-Hack";

export function Limits({ health }: { health: Health | undefined }) {
  const shown = health ?? DEPLOYED;
  const addresses = [
    ["Escrow contract", shown.escrow],
    ["Warning guard", shown.guard],
  ] as const;
  return (
    <footer id="limits" className="limits">
      <div className="wrap">
        <h2>What this does not prove</h2>
        <ol>
          {LIMITS.map(([full, brief]) => (
            <li key={full}>
              <span className="wide-only">{full}</span>
              <span className="phone-only">{brief}</span>
            </li>
          ))}
        </ol>
        <dl className="pairs">
          <dt>Code</dt>
          <dd>
            <a className="tap" href={REPO}>
              Repository on GitHub
            </a>
          </dd>
          {addresses.map(([name, address]) => (
            <div key={name} className="contents">
              <dt>{name}</dt>
              <dd className="mono">
                {address && shown.explorer ? (
                  <a className="tap" href={`${shown.explorer}/address/${address}`}>
                    {address}
                  </a>
                ) : (
                  (address ?? "Not reported by the server.")
                )}
              </dd>
            </div>
          ))}
          <dt>Tests</dt>
          <dd>
            Contract tests run on Zama's local mock: <span className="mono">cd contracts && npm test</span>
          </dd>
        </dl>
        {!health && <p>Deployed on BSC testnet, source not verified. This page is not sending orders to them.</p>}
        <p className="muted">Hackathon demo. Testnet and synthetic data only. Not affiliated with Binance. Not legal advice.</p>
      </div>
    </footer>
  );
}
