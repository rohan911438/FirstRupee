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

// What the product does today, and what is left for the person to know. Keep both columns true.
const PROTECTS = [
  ["A stranger pays you", "The ₹1 shows who is paying before the real money moves. Wrong payer, nothing locks.", "You read the name in your own bank app. We don't connect to your bank."],
  ["The payer switches after the ₹1", "Before release, you check the full payment too. A different payer blocks the release button.", "This check runs in your browser, not in the contract yet."],
  ["A payer others have reported", "Two approved sellers' reports stop the lock. Each is reviewed before it counts and ends after 90 days.", "A review can still be wrong, and a seller gets 10 checks a day. The reviewer, arbiter and reporters here are ours."],
  ["Your bank asks questions", "Download a trade record with every step and transaction.", "It can't prove money is clean or stop an account freeze."],
  ["People watching the chain", "Names and amounts are encrypted. Even we can't read the payer.", "Wallets, timing and order status are public, as on any blockchain."],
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
              <th scope="col">Good to know</th>
            </tr>
          </thead>
          <tbody>
            {PROTECTS.map(([risk, does, know]) => (
              <tr key={risk}>
                <th scope="row">{risk}</th>
                <td data-label="What we do">{does}</td>
                <td data-label="Good to know">{know}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>About this demo</h2>
      <p>
        It runs on BSC testnet with test tokens and works best in desktop Chrome or Edge. It depends on Zama's test network, which can be slow. The bot is ours and
        never sees a name or an amount. We added the two reports on Ravi Kumar 9999 ourselves. Any wallet can sell here; at launch, sellers would be approved first.
      </p>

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
