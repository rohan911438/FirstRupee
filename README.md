<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
    <img src="docs/images/logo-light.png" alt="FirstRupee" width="307">
  </picture>
</h1>

**Know who's paying. ₹1 first.** Selling crypto P2P? The buyer sends ₹1 before the real money. If your bank shows the wrong person, nothing locks. Payer details stay encrypted, even from the contract that compares them.

**[Open the app](https://firstrupee-five.vercel.app)** · [Testnet evidence](docs/TESTNET.md) · [Architecture](docs/ARCHITECTURE.md) · [Limits](#what-it-does-not-do)

Built on Zama FHEVM for the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon). BSC testnet, test tokens and made-up names only. Not affiliated with Binance. Not legal advice.

[![FirstRupee home page](docs/images/home.jpg)](https://firstrupee-five.vercel.app)

## Problem

P2P sellers learn who paid only after the money lands. If it was stolen, their bank account can be frozen. Sellers could warn each other, but a public list of accused payers would name people and tip off mules. [More](docs/PROBLEM.md)

## How it works

1. **The buyer says who will pay.** It is encrypted before it leaves their browser.
2. **They send ₹1.** The seller enters who their bank shows, also encrypted.
3. **The contract compares, without reading.** Same payer? Not reported by two other sellers?
4. **Right person? It locks.** Otherwise 0.00 locks. The buyer decrypts the result before sending the rest.

| On-chain data | Who can read it |
| --- | --- |
| Payer details and warnings | No wallet |
| Order amount and locked amount | That order's buyer and seller |
| Wallets, timing, order state | Everyone |

## Try it

Use desktop Chrome or Edge with a wallet such as MetaMask.

1. Connect. The app adds BSC testnet and can send you test gas.
2. Trade against our bot, or send a friend an invite link.
3. Pick who pays, and see whether 500.00 or 0.00 locks.

Encryption takes 30 to 50 seconds the first time and about 15 to 17 after that, measured on one laptop. The bot's free server can take a minute to wake; trading with a friend does not need it.

## Proven on BSC testnet

Run through the web app, with wallets injected by an automated browser test (not a manual MetaMask session), on 24 December 2026.

| Order | Buyer decrypted | Funding transaction | Gas | Logs |
| --- | --- | --- | --- | --- |
| Clean payer, against the bot seller | 500.00 | [0x356ddbd6](https://testnet.bscscan.com/tx/0x356ddbd6370020b6598e711463402219fbd2d268ef87b92d3e59dbe140da56ad) | 1,038,390 | 37 |
| Payer warned by two other sellers | 0.00 | [0x1bcda279](https://testnet.bscscan.com/tx/0x1bcda2799c2e55e7a1179a28136da19bab4cffd11012b5ce6495364f7c4d3371) | 1,038,390 | 37 |
| Two wallets, no server | 500.00 | [0x5e8a4c8f](https://testnet.bscscan.com/tx/0x5e8a4c8fcd8b781dbda0eb106bd21f77b52f612fea8fe2a09b4cdc66708cb3e1) | 1,041,300 | 37 |

The clean and warned orders used the same gas and log count at funding. This is one measurement of each, and later steps are public and differ. All steps are in [Testnet evidence](docs/TESTNET.md).

Contracts: [escrow](https://testnet.bscscan.com/address/0x42aae5f96bf7683ca13a3c050ff08fd4e81895b3), [warning guard](https://testnet.bscscan.com/address/0xf41452d4d305ff94ef071a0b7dc5de4909791a52). Source verified on Sourcify, exact match: [escrow](https://sourcify.dev/server/repo-ui/97/0x42aae5f96bf7683ca13a3c050ff08fd4e81895b3), [guard](https://sourcify.dev/server/repo-ui/97/0xf41452d4d305ff94ef071a0b7dc5de4909791a52).

The two warnings on the demo payer come from two seller wallets run by this project. On this testnet deployment any wallet may join and sell, so judges can try it; only admitted sellers' warnings count.

## What it does not do

- It does not prove money is clean or stop a freeze.
- A buyer can send the ₹1 from one account and the rest from another.
- A mule on an unreported account passes.
- Two colluding sellers can frame a payer, so a real launch must admit sellers carefully.
- No bank is connected. The seller types what the bank shows.

Full list in [Solution](docs/SOLUTION.md). A real launch also needs legal advice on India's DPDP Act and virtual asset rules.

## Repository

| Folder | What is in it |
| --- | --- |
| `contracts/` | `FirstRupeeEscrow`, `WarningGuard`, tests and testnet scripts |
| `server/` | Test funds and the counterparty bot; it never receives a payer's name ([notes](server/README.md)) |
| `web/` | React app: wallet, in-browser encryption and decryption, order room ([notes](web/README.md)) |
| `docs/` | [Problem](docs/PROBLEM.md), [Why](docs/WHY.md), [Solution](docs/SOLUTION.md), [Architecture](docs/ARCHITECTURE.md), [Testnet](docs/TESTNET.md), [Roadmap](docs/ROADMAP.md), [Submission](docs/SUBMISSION.md) |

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

Hosting: `web/` on Vercel; `server/` on Render from `render.yaml`, with `FAUCET_KEY`, `BOT_SELLER_KEY`, `BUYER_KEY` and `WEB_ORIGIN` set in its dashboard.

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
| Mainnet readiness | Internal audit (not independent), tests, threat table, known limits, [verified source](#proven-on-bsc-testnet) | Independent audit |

## License

[MIT](LICENSE), by Team BROTHERHOOD.
