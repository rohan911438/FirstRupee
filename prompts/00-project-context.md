# Project context

## Goal
FirstRupee: a P2P escrow on Zama FHEVM (BSC testnet) that locks test stablecoin only if the bank-shown payer matches the buyer's commitment and two other sellers have not warned about them.

## Context
Read `docs/WHY.md`, `docs/SOLUTION.md` and `docs/ARCHITECTURE.md`. Deadline 15 January 2027, 23:59 UTC; submit on 13 January.

## Tasks
Follow the stage prompts in order. Do not start a stage until the one before meets "Done when".

## Constraints
- Testnet, mock tokens and synthetic payers only. No real payer data.
- Free tools only. Keys live in `.env`; never print or commit them.
- No `require`, branch, event or public decryption that depends on a secret.
- Never claim a result that was not run. Never say "prevents freezes", "anonymous" or "compliant".
- Pinned: `@fhevm/solidity` 0.14.9, Hardhat 3 with `@fhevm/hardhat-plugin-v3` 0.14.2, `@zama-fhe/sdk` 3.10.0, Node 22 or later.

## Done when
A stranger can finish the demo in the browser and the README shows the evidence.

## Tests
`cd contracts && npm test` passes after every change.
