import { addressUrl } from "../chain/client";
import { ADDRESSES } from "../chain/contracts";

const ACCESS = [
  ["Order amount", "Seller and buyer", "An encrypted handle"],
  ["Locked amount (full or 0.00)", "Seller and buyer", "An encrypted handle"],
  ["Buyer's committed payer", "No wallet. The contract compares it", "An encrypted handle"],
  ["Payer the seller's bank showed", "No wallet. The contract compares it", "An encrypted input"],
  ["Warning list entries", "No wallet. Only the escrow screens against it", "Encrypted entries and who wrote one"],
  ["Why 0.00 locked", "Never published. The buyer and seller may work it out", "The same StateChanged: Funded event either way"],
  ["Wallet addresses, order state, timing", "Everyone", "Public"],
];

const PROTECTS = [
  ["A stranger pays you", "The ₹1 shows who is paying before the real money moves. Wrong payer, nothing locks."],
  ["The payer switches after the ₹1", "To release, the seller submits who sent the full payment, encrypted. If it isn't the ₹1 payer, the contract holds the tokens."],
  ["A payer others have reported", "Reports from two other approved sellers stop the lock. Each is reviewed before it counts and ends after 90 days."],
  ["Your bank asks questions", "Download a trade record with the order's details and transactions."],
  ["People watching the chain", "Names and amounts are encrypted. No wallet, including ours, has permission to decrypt the payer."],
];

const CONTRACTS = [
  ["FirstRupeeEscrow", ADDRESSES.escrow],
  ["WarningGuard", ADDRESSES.guard],
  ["Zama test cUSDC", ADDRESSES.token],
];

const sourceUrl = (address: string) => `https://sourcify.dev/server/repo-ui/97/${address}`;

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
                <td data-label="Can decrypt">{who}</td>
                <td data-label="Chain shows">{chain}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>How it protects you</h2>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="How FirstRupee protects you">
        <table>
          <thead>
            <tr>
              <th scope="col">Risk</th>
              <th scope="col">What FirstRupee does</th>
            </tr>
          </thead>
          <tbody>
            {PROTECTS.map(([risk, does]) => (
              <tr key={risk}>
                <th scope="row">{risk}</th>
                <td data-label="What we do">{does}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>About this demo</h2>
      <p>
        It runs on BSC testnet with test tokens and made-up names, and the bank step is simulated. The bot is ours: our server never receives the payer's name, and
        the bot's wallet can read the amount of its own orders. We added the two reports on Ravi Kumar 9999 ourselves.
      </p>

      <h2>Contracts on BSC testnet</h2>
      <ul>
        {CONTRACTS.map(([name, address]) => (
          <li key={name}>
            {name}{" "}
            <a className="mono" href={addressUrl(address)} target="_blank" rel="noreferrer">
              {address}
            </a>{" "}
            {address !== ADDRESSES.token && (
              <a href={sourceUrl(address)} target="_blank" rel="noreferrer">
                Verified source<span className="sr"> of {name}</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
