# Hardening

## Goal
Find the ways a judge can break it, then fix or state each one.

## Context
Threat table in `docs/ARCHITECTURE.md`.

## Tasks
- Try to probe the warning list, frame a payer, drain or strand escrow, and tell blocked from clean on chain.
- Add a test for every fix.
- Write measured gas, HCU and latency into the README.

## Constraints
State what is left unsolved; do not hide it.

## Done when
CI is green, contracts are frozen and verified, and each threat has a test or a written limit.

## Tests
`npm test` in CI.
