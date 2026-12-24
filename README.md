# FirstRupee

**A confidential P2P escrow on Zama FHEVM. Test stablecoin locks only if the payer the seller's bank shows matches the buyer's commitment, and two other sellers have not warned about them.**

Entry for the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), Zama track "Confidential Onchain Finance". BSC testnet, mock tokens and synthetic data only. "FirstRupee" is a working name. Not affiliated with Binance. Not legal advice.

## The problem

An honest P2P seller learns who really paid only after rupees are in their bank account. If that money is stolen, it is the seller's account that gets frozen. Sellers could warn each other, but a public list of accused payers would name people, tip off mules and be easy to game. More in [Problem](docs/PROBLEM.md) and [Why this, and why Zama](docs/WHY.md).

## How it works

1. The seller opens an order for a hidden amount.
2. The buyer commits an encrypted fingerprint of the account they will pay from, then sends Rs 1.
3. The seller enters what the bank alert shows. It is encrypted before it reaches the chain.
4. The contract compares the two fingerprints, checks a shared encrypted warning list, and locks the full amount or zero.
5. The buyer decrypts what was locked before sending the large payment. The seller releases after checking their bank.

| Value | Who can decrypt it |
| --- | --- |
| Order amount and locked amount | Seller and buyer of that order |
| Payer fingerprints and warnings | No wallet. The contracts compute on them |

Addresses, timing and order states are public.

## Proven on BSC testnet

| Scenario | Buyer decrypted | Time |
| --- | --- | --- |
| Clean payer | 500.00 | 81s |
| Payer warned by two other sellers | 0.00 | 66s |
| Paid from a different account | 0.00 | 65s |

At funding, the clean and warned orders emitted the same 37 logs and used 1,037,942 and 1,037,918 gas. This is one measurement of each, and later steps are public and differ. Transaction links are in [Testnet evidence](docs/TESTNET.md).

Contracts: [escrow](https://testnet.bscscan.com/address/0x1cf662e4444b04251903b0a55421df87be78a963), [warning guard](https://testnet.bscscan.com/address/0x58324eeb4e06bd88e19713c86d3f8a5d6471f5c6). The source is not yet verified on the explorer.

In the hosted demo the server runs the test wallets, and the few made-up values are encrypted ahead of time: one proof takes about 33 CPU-seconds, too much for a free server. A real app would encrypt in each user's browser.

## What it does not do

It does not prove money is clean or stop a freeze. A buyer can send the Rs 1 from one account and the large sum from another. A mule on an unreported account passes. Two seller keys in one hand can frame a payer, so seller admission is the real defence. The full list is in the web app and in [Solution](docs/SOLUTION.md). A real launch needs legal advice on India's DPDP Act and virtual asset rules.

## Repository

| Folder | What is in it |
| --- | --- |
| `contracts/` | `FirstRupeeEscrow`, `WarningGuard`, tests and testnet scripts |
| `server/` | Demo backend that runs test wallets ([notes](server/README.md)) |
| `web/` | React app: three scenarios, comparison, seller and buyer screens ([notes](web/README.md)) |
| `docs/` | [Problem](docs/PROBLEM.md), [Why](docs/WHY.md), [Solution](docs/SOLUTION.md), [Architecture](docs/ARCHITECTURE.md), [Testnet](docs/TESTNET.md), [Roadmap](docs/ROADMAP.md), [Submission](docs/SUBMISSION.md) |
| `prompts/` | Staged build prompts and their [status](prompts/STATUS.md) |

## Run it

Needs Node 22 or later.

```
cd contracts && npm ci && npm test     # contract tests on Zama's local mock
cd server && npm ci && npm test        # backend tests, no chain needed
cd web && npm ci && npm run dev        # web app; simulated unless VITE_API_URL is set
```

The contract tests also run the backend's order flow, so install `server/` first.

### Live mode

1. `cd contracts && node scripts/make-wallets.mjs` creates test wallets in `contracts/.env`. Never commit it.
2. Send test BNB to the deployer, then `node scripts/deploy.mjs`.
3. `cd ../server && node --env-file=../contracts/.env src/seed.mjs` records the two demo warnings, once. Then `node --env-file=../contracts/.env src/make-pool.mjs 15` prepares the encrypted inputs.
4. `node --env-file=../contracts/.env src/server.mjs`, then run the web app with `VITE_API_URL=http://localhost:8787`.

Hosting: `web/` on Vercel with `VITE_API_URL`; `server/` on Render from `render.yaml`, with the four wallet keys and `WEB_ORIGIN` set in its dashboard.

## Compute

Worst case (a full warning list), measured on the local mock. On testnet with two warnings, `fund` used about 1.04M gas.

| `fund` | Measured | Limit per transaction |
| --- | --- | --- |
| Total FHE compute (HCU) | 2,386,288 | 20,000,000 |
| Sequential depth (HCU) | 1,117,032 | 5,000,000 |
| Gas | 2,793,533 | |

## Judging criteria and evidence

| Criterion | Evidence | Still missing |
| --- | --- | --- |
| Use case | [Why this, and why Zama](docs/WHY.md) | Bank display test, seller interviews |
| Who can decrypt | Table above and in [Architecture](docs/ARCHITECTURE.md) | |
| Works end to end | All three scenarios on BSC testnet | |
| UX | One-click scenarios, no wallet needed, replay of real runs | User test |
| Mainnet readiness | Internal audit (not independent), tests, threat table, known limits | Verified contracts, independent audit |
