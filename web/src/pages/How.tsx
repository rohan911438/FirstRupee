import { addressUrl } from "../chain/client";
import { ADDRESSES } from "../chain/contracts";

const ACCESS = [
  ["Order amount", "Seller and buyer", "An encrypted handle"],
  ["Locked amount (full or 0.00)", "Seller and buyer", "An encrypted handle"],
  ["Buyer's committed payer", "No wallet. The contract compares it", "An encrypted handle"],
  ["Payer the seller's bank showed", "No wallet. The contract compares it", "An encrypted input"],
  ["Warning list entries", "No wallet. Only the escrow screens against it", "Encrypted entries and who wrote one"],
  ["Why 0.00 locked", "Not disclosed to anyone", "The same StateChanged: Funded event either way"],
  ["Wallet addresses, order state, timing", "Everyone", "Public"],
];

const CONTRACTS = [
  ["FirstRupeeEscrow", ADDRESSES.escrow],
  ["WarningGuard", ADDRESSES.guard],
  ["Zama test cUSDC", ADDRESSES.token],
];

export function How() {
  return (
    <div className="how">
      <h1>Who can read what</h1>
      <p>
        The buyer commits the account they will pay from. After a ₹1 test payment the seller enters what their bank shows. The contract compares the two
        encrypted fingerprints and the encrypted warning list, then locks the full amount or zero, without branching on either.
      </p>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Who can decrypt what">
        <table>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Who can decrypt it</th>
              <th scope="col">What the chain shows</th>
            </tr>
          </thead>
          <tbody>
            {ACCESS.map(([data, who, chain]) => (
              <tr key={data}>
                <th scope="row">{data}</th>
                <td>{who}</td>
                <td>{chain}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Honest limits</h2>
      <ul>
        <li>
          <strong>Warnings can be probed.</strong> Selling is open on this demo, so any seller can fund an order with a chosen payer and learn from 0.00
          that it is warned. A real deployment needs sellers to be admitted.
        </li>
        <li>
          <strong>The bank step is the seller's word.</strong> No bank is connected, and nothing checks that the seller typed what the bank showed.
        </li>
        <li>
          <strong>The seeded warnings are ours.</strong> Ravi Kumar 9999 was reported by two seller wallets run by this project, not by independent people.
        </li>
        <li>
          <strong>Only admitted reporters count.</strong> A payer is blocked only when two or more other admitted sellers have reported it. Warnings last 90
          days.
        </li>
        <li>
          <strong>It does not stop account freezes</strong> or tell whether money is clean. It only refuses to lock when the payer differs or is reported.
        </li>
        <li>
          <strong>It is not anonymous and makes no compliance claim.</strong> Wallets, timing and order state are public.
        </li>
        <li>
          <strong>The bot is a project wallet.</strong> In Try it alone, its inputs are encrypted in your browser, so its server never receives a name or an
          amount.
        </li>
        <li>
          <strong>Testnet only.</strong> Encryption depends on Zama's testnet relayer, and proofs take tens of seconds. Desktop Chrome or Edge is the tested
          path.
        </li>
      </ul>

      <h2>Contracts on BSC testnet</h2>
      <ul>
        {CONTRACTS.map(([name, address]) => (
          <li key={name}>
            {name}{" "}
            <a className="mono" href={addressUrl(address)} target="_blank" rel="noreferrer">
              {address}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
