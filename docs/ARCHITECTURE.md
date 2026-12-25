# Architecture

Status: deployed on BSC testnet (escrow `0x761905d41f63c1c98fa53be5d65fd40b9370a2d6`, guard `0x08134c9aa938134fffa18c25cc3d343500582d76`). Clean, warned and mismatched orders have run on testnet, including `FHE.isIn` (see `docs/TESTNET.md`).

## Measured so far

Worst case `fund` (four other sellers, ten warnings each) on the local mock: about 2.39M HCU of 20M, depth 1.12M of 5M, 2.79M gas. This uses the mock token. On testnet, with two warnings and the real token, `fund` used about 1.07M gas.

## Parts

| Part | Role |
| --- | --- |
| `FirstRupeeEscrow` | Orders, encrypted match, holding and releasing tokens |
| `WarningGuard` | Encrypted warnings; returns the amount or encrypted zero; only the escrow may call it |
| Web app | Connects the user's wallet, encrypts and decrypts in the browser, shows what the user sees and what the chain sees |
| Token | Zama's confidential test USDC (ERC-7984) on BSC testnet; a mock in local tests |
| Arbiter | Named address that settles disputes |

A small server hands visitors test gas and tokens and runs a bot wallet for people trying the app alone. The visitor's browser makes even the bot's encrypted inputs, so the server never sees a value.

## Order states

`Opened -> Accepted -> Funded -> Paid -> Checked`, with `Cancelled`, `Disputed`, `Released` and `Refunded` as exits.

To release, the seller submits who sent the full payment, encrypted. If it equals the buyer's committed payer, the tokens go to the buyer; otherwise the contract holds them. The state is `Checked` either way, and only the seller and buyer can decrypt `held`. The seller gets one retry for a typing mistake. Held tokens move when the buyer concedes, the seller releases anyway, or the arbiter decides. The contract compares what the seller types; it does not read a bank.

This is the version deployed on testnet and used by the website.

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
- Selling and warning are separate. Only admin-admitted sellers' warnings count. On the testnet demo any wallet may `join()` and sell; a production deployment would set that off.
- The guard's escrow address is set once. The admin can add and remove sellers but cannot add a second reader.
- A seller's own warnings are ignored; each other seller counts once; two are needed.
- A warning counts only after the admin confirms it; unreviewed warnings lapse after 14 days.
- Each seller has a daily limit on checks.
- Warnings expire after 90 days, each seller has a cap, and entries can be revoked.
- The guard is not open: an open guard could be queried with amount 1 to test guessed identities.

## Threats

| Attack | Defence | Left over |
| --- | --- | --- |
| Guess identities through the guard | Only the one escrow calls it; checks happen inside orders | A seller with a second wallet can still probe, one order at a time. On the open testnet demo, anyone can |
| False report | Paid order with tokens locked, two distinct sellers, admin review, expiry, revocation, seller removal | The admin is trusted to review honestly |
| Seller types a different identity | A mismatch locks zero of the seller's own tokens | The seller can still report only matched orders |
| Buyer pays against empty escrow | Buyer decrypts the locked amount first | A buyer who skips the check |
| Removed seller keeps querying | `fund` requires the sender to still be a seller; removal bans the wallet | Results they already saw |
| Buyer avoids a report by never marking paid | Releasing marks the order paid, so the seller can still report | A seller who neither releases nor sees a paid mark cannot report |
| Stuck funds | Expiry, concede, release, arbiter | A false "paid" waits for the arbiter, who is trusted |

## What funding reveals

Blocked and clean orders run the same code. On testnet, repeat runs against the same warning list each emitted 37 logs and differed by at most 24 gas, around 1,068,600 (`docs/TESTNET.md`). Later steps are public and differ. The local mock cannot test this, because it stores plaintext values on chain.

## Main tests

- Clean order locks the full amount and releases to the buyer.
- Mismatch and two-warning orders lock zero; one warning does not block.
- A seller's own report is ignored.
- Outsiders cannot decrypt amounts.
- Only the escrow can call the guard.
- No double release; expiry refunds the seller.
