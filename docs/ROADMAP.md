# Roadmap

Deadline: **15 January 2027, 23:59 UTC** (BNB Privacy Hackathon, Zama track).

## Build gates

| Date | Gate |
| --- | --- |
| 24 Dec | Rs 1 test across three banks or apps: is a payer ID or account number visible? |
| 27 Dec | Encrypt, submit and decrypt on BSC testnet |
| 30 Dec | `check` works on testnet within compute limits |
| 4 Jan | Honest, reported and mismatch flows run on testnet |
| 9 Jan | Feature freeze; a new user completes the flow |
| 13 Jan | Submit |

If the Rs 1 test shows no usable identifier on any route, the shared warning is dropped and the design is revisited.

## Submission checklist

- [ ] Testnet deployment and live demo
- [ ] Documented code
- [ ] Three-minute video
- [ ] X thread or article
- [ ] Website

## Setup

Node 26 or later, `@zama-fhe/sdk@alpha`, `@fhevm/solidity` 0.14.9, free BSC testnet gas. Testnet and synthetic data only.

## After the hackathon

Interview merchants and frozen sellers, try the Rs 1 check with a plain evidence file, and ask a bank officer, cyber-cell officer and advocates whether it helps. Stop if there is no real user by the end of June 2027.

## Open questions

- Can India-based teams receive the prize?
- Will sellers ask for Rs 1, and will buyers send it?
- Is sharing payer identifiers lawful under DPDP and FIU rules? Use synthetic data until an advocate answers.
