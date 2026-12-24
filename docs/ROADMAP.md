# Roadmap

Deadline: **15 January 2027, 23:59 UTC**. We submit on 13 January.

## Gates

| Date | Gate | If it fails |
| --- | --- | --- |
| 26 Dec | Rs 1 test from one account to two or three banks: what name and digits show? | Use a labelled simulated bank screen |
| 27 Dec | Testnet: encrypt, decrypt, `FHE.isIn`, one token transfer, a handle passed between contracts | Merge the guard into the escrow; replace `isIn` with a loop |
| 30 Dec | Match and warning gating tested, compute measured | Lower the reporter cap |
| 4 Jan | Clean, warned and mismatch orders run from the browser | Drop stretch work |
| 6 Jan | Contracts frozen and verified | Fix before interface polish |
| 9 Jan | Feature freeze; a stranger finishes the flow | Remove screens, keep tests |
| 12 Jan | README, threat model, video, X thread | Shorten documents, not evidence |
| 13 Jan | Submit | |

## Submission checklist

- [ ] Verified contracts on BSC testnet
- [ ] Live web demo
- [ ] Tests and CI
- [ ] Threat model and measured compute
- [ ] Three-minute video
- [ ] X thread or article

## Setup

Node 22 or later, Hardhat 3 with `@fhevm/hardhat-plugin-v3`, `@fhevm/solidity` 0.14.9, `@zama-fhe/sdk` 3.10.0 for the web app, free test BNB. Keys stay in `.env`.

## Stretch, only if all gates pass

A judge path with no wallet setup, expiring reviewer access to amounts, and notes from one or two real sellers.

## Open questions

- Do different banks show one payer the same way?
- Can India-based teams receive the prize? Ask developer@zama.org.
- Is a shared warning list lawful under DPDP and FIU rules?

## After the hackathon

Talk to sellers who have been frozen, then a bank officer and advocates. Stop if there is no real user by the end of June 2027.

## Progress on 24 December

- [x] Contracts, audit fixes and 27 local mock tests
- [x] Compute measured on the mock
- [x] CI workflow written (not yet run)
- [ ] Rs 1 bank test
- [x] Testnet round trip: clean, warned and mismatched orders
