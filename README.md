# Binance-Hack: FirstRupee

Entry for the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), Zama track "Confidential Onchain Finance".

**A confidential P2P escrow: test stablecoin locks only if the payer the seller's bank shows matches the buyer's commitment and has not been warned about by two other sellers.**

## The idea in one minute

An honest P2P seller learns who really paid only after rupees are in their bank account. So before the large payment:

1. The seller opens an order for a hidden amount.
2. The buyer commits an encrypted fingerprint of their paying account and sends Rs 1.
3. The seller enters, encrypted, what the bank alert shows.
4. The contract compares the two, checks a shared encrypted warning list, and locks the full amount or zero.
5. The buyer confirms the lock, pays, and the seller releases.

Nobody in the app can read the warning list. A blocked order and a clean order run the same code.

## Docs

- [Problem](docs/PROBLEM.md): who gets hurt and how
- [Why this, and why Zama](docs/WHY.md)
- [Solution](docs/SOLUTION.md): flow, demo and limits
- [Architecture](docs/ARCHITECTURE.md): contracts, encrypted data, threats
- [Roadmap](docs/ROADMAP.md): dated gates and submission checklist
- [Build prompts](prompts/README.md)

## Measured compute

Local FHE mock, worst case (a full warning list). A clean testnet order is recorded in [Testnet evidence](docs/TESTNET.md); worst-case testnet gas and latency are not measured.

| `fund` | Measured | Limit per transaction |
| --- | --- | --- |
| Total FHE compute (HCU) | 2,386,288 | 20,000,000 |
| Sequential depth (HCU) | 1,117,032 | 5,000,000 |
| Gas | 2,790,598 | |

## Judging criteria and evidence

| Criterion | Evidence now | Still missing |
| --- | --- | --- |
| Use case | [Why this, and why Zama](docs/WHY.md) | Bank display test, seller interviews |
| Who can decrypt | Table in [Architecture](docs/ARCHITECTURE.md): amounts to seller and buyer, fingerprints and warnings to no wallet | |
| Works end to end | Three scenarios on the local mock; clean and mismatched orders on [BSC testnet](docs/TESTNET.md) | A warned order on testnet |
| UX | Web app with one-click scenarios, no wallet needed | Hosted link, user test |
| Mainnet readiness | Internal audit (not independent), tests, threat table, known limits | Verified contracts, CI run |

## Run the tests

```
cd contracts
npm ci
npm test
```

Needs Node 22 or later.

## Status

The two contracts are written and 27 tests pass on Zama's local mock. The contracts are deployed on BSC testnet: [escrow](https://testnet.bscscan.com/address/0x955171817d4a922445cc9de40955401a34a19156), [warning guard](https://testnet.bscscan.com/address/0x404897c0aa4b60f01051ac1028566f3b33291e26). **A clean order and a mismatched-payer order have completed on testnet** ([evidence](docs/TESTNET.md)); a warned order has not run there yet. A web app (`web/`) and a demo backend (`server/`) are written; neither is hosted yet. Testnet, mock tokens and synthetic data only. "FirstRupee" is a working name. Not affiliated with Binance. Not legal advice.
