# Architecture

Status: deployed on BSC testnet (escrow `0x1cf662e4444b04251903b0a55421df87be78a963`, guard `0x58324eeb4e06bd88e19713c86d3f8a5d6471f5c6`). Clean, warned and mismatched orders have run on testnet, including `FHE.isIn` (see `docs/TESTNET.md`).

## Measured so far

Worst case `fund` (four other sellers, ten warnings each) on the local mock: about 2.39M HCU of 20M, depth 1.12M of 5M, 2.79M gas. This uses the mock token; the real testnet token still has to be measured.

## Parts

| Part | Role |
| --- | --- |
| `FirstRupeeEscrow` | Orders, encrypted match, holding and releasing tokens |
| `WarningGuard` | Encrypted warnings; returns the amount or encrypted zero; only the escrow may call it |
| Web app | Seller, buyer and observer views of the demo runs |
| Token | Zama's confidential test USDC (ERC-7984) on BSC testnet; a mock in local tests |
| Arbiter | Named address that settles disputes |

The one-click demo adds a backend that runs test wallets: it encrypts and decrypts for them. It holds no readable warning list and no real money. A real deployment would do the encryption in each user's browser.

## Order states

`Opened -> Accepted -> Funded -> Paid -> Released`, with `Cancelled`, `Disputed` and `Refunded` as exits. The buyer can concede a refund and the seller can release, including during a dispute.

## Who can decrypt

| Value | Who |
| --- | --- |
| Fingerprints and warning entries | No member wallet; only the contracts compute on them |
| Order amount and locked amount | That seller and buyer |
| Verdict | Never published; the two parties infer it from the locked amount |
| Public | Wallets, who trades with whom, timing, order state, who reported when |

## Rules

- No `require` or branch on a secret. No public decryption. No separate "blocked" event.
- A report needs an order marked paid, and stores the fingerprint only if it matched with at least 10 tokens locked.
- The guard's escrow address is set once. The admin can add and remove sellers but cannot add a second reader.
- A seller's own warnings are ignored; each other seller counts once; two are needed.
- Warnings expire after 90 days, each seller has a cap, and entries can be revoked.
- The guard is not open: an open guard could be queried with amount 1 to test guessed identities.

## Threats

| Attack | Defence | Left over |
| --- | --- | --- |
| Guess identities through the guard | Only the one escrow calls it; checks happen inside orders | One seller with a second wallet can still probe, one order at a time |
| False report | Paid order with tokens locked, two distinct sellers, expiry, revocation, seller removal | One person holding two seller keys can frame a payer; the tokens come back to them |
| Seller types a different identity | A mismatch locks zero of the seller's own tokens | The seller can still report only matched orders |
| Buyer pays against empty escrow | Buyer decrypts the locked amount first | A buyer who skips the check |
| Removed seller keeps querying | `fund` requires the seller to still be a reporter | Results they already saw |
| Buyer avoids a report by never marking paid | Releasing marks the order paid, so the seller can still report | A seller who neither releases nor sees a paid mark cannot report |
| Stuck funds | Expiry, concede, release, arbiter | A false "paid" waits for the arbiter, who is trusted |

## What funding reveals

Blocked and clean orders run the same code. On testnet, one of each against the same warning list emitted the same 37 logs and used gas within 24 units (`docs/TESTNET.md`). Later steps are public and differ. The local mock cannot test this, because it stores plaintext values on chain.

## Main tests

- Clean order locks the full amount and releases to the buyer.
- Mismatch and two-warning orders lock zero; one warning does not block.
- A seller's own report is ignored.
- Outsiders cannot decrypt amounts.
- Only the escrow can call the guard.
- No double release; expiry refunds the seller.
