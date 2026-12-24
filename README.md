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

## Try it

**https://firstrupee-five.vercel.app** (best in desktop Chrome or Edge, with a browser wallet such as MetaMask)

1. Connect your wallet. The app adds BSC testnet and can send you a little test gas.
2. **Try it alone:** play the buyer or the seller against a bot wallet run by this project. **Two people:** the buyer sends the seller an invite link.
3. Sign each step yourself. Your browser encrypts the inputs and decrypts the locked amount.

The first encryption takes about 30 to 50 seconds and later ones about 15 to 17, measured on one laptop. The app starts encrypting in the background as early as it can. The free server sleeps when idle, so the bot can take a minute to wake; two-person orders do not need it.

## Proven on BSC testnet

Run through the web app, with wallets injected by an automated browser test (not a manual MetaMask session), on 24 December 2026.

| Order | Buyer decrypted | Funding transaction | Gas | Logs |
| --- | --- | --- | --- | --- |
| Clean payer, against the bot seller | 500.00 | [0x356ddbd6](https://testnet.bscscan.com/tx/0x356ddbd6370020b6598e711463402219fbd2d268ef87b92d3e59dbe140da56ad) | 1,038,390 | 37 |
| Payer warned by two other sellers | 0.00 | [0x1bcda279](https://testnet.bscscan.com/tx/0x1bcda2799c2e55e7a1179a28136da19bab4cffd11012b5ce6495364f7c4d3371) | 1,038,390 | 37 |
| Two wallets, no server | 500.00 | [0x5e8a4c8f](https://testnet.bscscan.com/tx/0x5e8a4c8fcd8b781dbda0eb106bd21f77b52f612fea8fe2a09b4cdc66708cb3e1) | 1,041,300 | 37 |

The clean and warned orders used the same gas and log count at funding. This is one measurement of each, and later steps are public and differ. All steps are in [Testnet evidence](docs/TESTNET.md).

Contracts: [escrow](https://testnet.bscscan.com/address/0x42aae5f96bf7683ca13a3c050ff08fd4e81895b3), [warning guard](https://testnet.bscscan.com/address/0xf41452d4d305ff94ef071a0b7dc5de4909791a52). The source is not yet verified on the explorer.

The two warnings on the demo payer come from two seller wallets run by this project. On this testnet deployment any wallet may join and sell, so judges can try it; only admitted sellers' warnings count.

## What it does not do

It does not prove money is clean or stop a freeze. A buyer can send the Rs 1 from one account and the large sum from another. A mule on an unreported account passes. Two seller keys in one hand can frame a payer, so seller admission is the real defence. The full list is in the web app and in [Solution](docs/SOLUTION.md). A real launch needs legal advice on India's DPDP Act and virtual asset rules.

## Repository

| Folder | What is in it |
| --- | --- |
| `contracts/` | `FirstRupeeEscrow`, `WarningGuard`, tests and testnet scripts |
| `server/` | Test funds and the counterparty bot; it never sees a value ([notes](server/README.md)) |
| `web/` | React app: wallet, in-browser encryption and decryption, order room ([notes](web/README.md)) |
| `docs/` | [Problem](docs/PROBLEM.md), [Why](docs/WHY.md), [Solution](docs/SOLUTION.md), [Architecture](docs/ARCHITECTURE.md), [Testnet](docs/TESTNET.md), [Roadmap](docs/ROADMAP.md), [Submission](docs/SUBMISSION.md) |
| `prompts/` | Staged build prompts and their [status](prompts/STATUS.md) |

## Run it

Needs Node 22 or later.

```
cd server && npm ci && npm test                      # service tests, no chain needed
cd contracts && npm ci && npm test                   # contract tests on Zama's local mock
cd web && npm ci && npm run build && npm run preview # web app against the testnet contracts
```

The contract tests also run the server's order flow, so install `server/` first.

### Your own deployment

1. `cd contracts && node scripts/make-wallets.mjs` creates test wallets in `contracts/.env`. Never commit it. Add a `FAUCET_KEY` for the service.
2. Send test BNB to the deployer, then `node scripts/deploy.mjs`.
3. `cd ../server && node --env-file=../contracts/.env src/seed.mjs` records the two demo warnings, once.
4. `node --env-file=../contracts/.env src/service.mjs`, and build the web app with `VITE_API_URL=http://localhost:8787`.
5. The web app reads addresses from `web/src/chain/contracts.ts`; update them after deploying.

Hosting: `web/` on Vercel; `server/` on Render from `render.yaml`, with `FAUCET_KEY`, `SELLER_C_KEY`, `BUYER_KEY` and `WEB_ORIGIN` set in its dashboard.

## Compute

Worst case (a full warning list), measured on the local mock. On testnet with two warnings, `fund` used about 1.04M gas.

| `fund` | Measured | Limit per transaction |
| --- | --- | --- |
| Total FHE compute (HCU) | 2,386,288 | 20,000,000 |
| Sequential depth (HCU) | 1,117,032 | 5,000,000 |
| Gas | 2,793,993 | |

## Judging criteria and evidence

| Criterion | Evidence | Still missing |
| --- | --- | --- |
| Use case | [Why this, and why Zama](docs/WHY.md) | Bank display test, seller interviews |
| Who can decrypt | Table above and in [Architecture](docs/ARCHITECTURE.md) | |
| Works end to end | Solo and two-wallet orders through the web app on BSC testnet | A manual run with MetaMask |
| UX | Own wallet, one action per step, what you see beside what the chain sees | User test |
| Mainnet readiness | Internal audit (not independent), tests, threat table, known limits | Verified contracts, independent audit |
