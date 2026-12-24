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

const LIMITS = [
  ["It can't prove money is clean", "or stop an account freeze."],
  ["One account can pass, another can pay.", "A buyer can send the ₹1 from one account and the rest from a second."],
  ["The bank step is the seller's word.", "No bank is connected."],
  ["Warnings can be probed.", "Selling is open on this demo, so any seller can test a payer and learn from 0.00. A real launch must admit sellers."],
  ["Two colluding sellers can frame a payer.", "A payer is blocked when two other admitted sellers report it. Warnings last 90 days."],
  ["The demo warnings are ours.", "Two wallets run by this project reported Ravi Kumar 9999."],
  ["It is not anonymous.", "Wallets, timing and order state are public. We make no compliance claim."],
  ["The bot is ours too.", "Your browser encrypts first, so its server never receives a name or an amount."],
  ["Testnet only.", "It relies on Zama's testnet relayer, and each proof takes tens of seconds. Tested on desktop Chrome and Edge."],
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
      <p>Payer details stay encrypted, even while the contract compares them. It never branches on the result.</p>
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
        {LIMITS.map(([claim, detail]) => (
          <li key={claim}>
            <strong>{claim}</strong> {detail}
          </li>
        ))}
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
