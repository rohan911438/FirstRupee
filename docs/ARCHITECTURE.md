# Architecture

Status: contracts written and tested on the local mock. Nothing is deployed.

## Measured so far

Worst case `fund` (four other sellers, ten warnings each) on the local mock: about 2.25M HCU of 20M, depth 1.08M of 5M, 2.65M gas. This uses the mock token; the real testnet token still has to be measured.

## Parts

| Part | Role |
| --- | --- |
| `FirstRupeeEscrow` | Orders, encrypted match, holding and releasing tokens |
| `WarningGuard` | Encrypted warnings; returns the amount or encrypted zero; only the escrow may call it |
| Web app | Builds and encrypts the fingerprint in the browser; seller, buyer and observer views |
| Token | Zama's confidential test USDC (ERC-7984) on BSC testnet; a mock in local tests |
| Arbiter | Named address that settles disputes |

There is no backend holding money or a readable list.

## Order states

`Opened -> Accepted -> Funded -> Paid -> Released`, with `Cancelled`, `Expired`, `Disputed` and `Refunded` as exits.

## Who can decrypt

| Value | Who |
| --- | --- |
| Fingerprints and warning entries | No member wallet; only the contracts compute on them |
| Order amount and locked amount | That seller and buyer |
| Verdict | Never published; the two parties infer it from the locked amount |
| Public | Wallets, who trades with whom, timing, order state, who reported when |

## Rules

- No `require` or branch on a secret. No public decryption. No separate "blocked" event.
- A report stores the fingerprint only if it matched in that order, so a seller cannot type in a rival's buyer.
- A seller's own warnings are ignored; each other seller counts once; two are needed.
- Warnings expire after 90 days, each seller has a cap, and entries can be revoked.
- The guard is not open: an open guard could be queried with amount 1 to test guessed identities.

## Threats

| Attack | Defence | Left over |
| --- | --- | --- |
| Guess identities through the guard | Only the escrow calls it; checks happen inside orders | A colluding seller and buyer can still probe, one order at a time |
| False report | Match required, two distinct sellers, expiry, revocation | Two colluders can frame |
| Seller types a different identity | A mismatch locks zero of the seller's own tokens | The seller can still report only matched orders |
| Buyer pays against empty escrow | Buyer decrypts the locked amount first | A buyer who skips the check |
| Stuck funds | Expiry, arbiter | The arbiter is trusted |

## Main tests

- Clean order locks the full amount and releases to the buyer.
- Mismatch and two-warning orders lock zero; one warning does not block.
- A seller's own report is ignored.
- Outsiders cannot decrypt amounts.
- Only the escrow can call the guard.
- No double release; expiry refunds the seller.
