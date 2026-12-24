# Web app

## Goal
Three views that a judge understands in one minute: seller, buyer, observer.

## Context
`contracts/scripts/fingerprint.ts` builds the payer key. The bank alert is simulated and labelled.

## Tasks
- Seller: open order, type what the alert shows, see "Funded in full" or "Do not proceed", release, report.
- Buyer: commit the paying account, confirm the locked amount before payment details appear.
- Observer: the same transactions as the chain sees them, with no readable payer data.
- Three one-click scenarios: clean, warned, mismatched.

## Constraints
Never show a ciphertext as if it were an answer. Any error reads as "not checked", never as safe.
Banner: BSC testnet, mock USDC, simulated bank, not affiliated with Binance. Keyboard and AA contrast required.

## Done when
A new user completes all three scenarios without help.

## Tests
Run each scenario in a real browser against testnet.
