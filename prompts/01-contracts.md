# Contracts and local tests

## Goal
`FirstRupeeEscrow` and `WarningGuard` behave as `docs/ARCHITECTURE.md` says, proven on the local mock.

## Context
Code in `contracts/`. The mock token mimics ERC-7984: a short balance moves zero without reverting.

## Tasks
- Keep the order flow: open, accept, fund, mark paid, release, expire, dispute, resolve, report.
- Keep the guard callable only by the escrow.
- Review access rules for every encrypted handle.

## Constraints
At most 5 reporters and 10 live warnings each. Change these only with a new compute measurement.

## Done when
All tests pass and the worst-case `fund` is under 20,000,000 HCU and 5,000,000 depth.

## Tests
`npm test`
