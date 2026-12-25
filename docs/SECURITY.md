# Security

**Reviewed internally only. There is no independent audit, and this code is for testnet.**

## Trust assumptions

| Party | Trusted to | Cannot |
| --- | --- | --- |
| Zama Protocol and its threshold KMS | Compute correctly and decrypt only for permitted wallets | |
| Admin | Admit honest sellers and review warnings fairly | Read any fingerprint or amount, or add a second reader of the list |
| Arbiter | Settle disputes fairly | Act on an order that is not disputed |
| Seller | Type what the bank really shows | Read the warning list |
| Demo server | Run the bot and hand out test funds | See a payer name or decrypt a visitor's inputs |

The demo bot's wallet is a party to its own orders, so it can decrypt their amounts.

## Threats

| Attack | Defence | What remains |
| --- | --- | --- |
| Guess identities through the list | Only the escrow can query it. Each check needs a real order, with a daily limit per seller | A seller with a second wallet can probe slowly. On the open demo, anyone can use more wallets |
| False or colluding reports | Tokens locked on a paid order, two distinct sellers, admin review, expiry, revocation | Two admitted sellers who fool the review can block a payer |
| Seller types a different identity | A mismatch locks zero of the seller's own tokens | The seller can misreport the bank alert |
| Full payment from another account | The release check holds the tokens | Relies on the seller entering it truthfully |
| Seller keeps the rupees and enters a wrong payer | A mismatch holds the tokens, it never refunds them | Resolved by the arbiter |
| Buyer pays against an empty escrow | Buyer decrypts the locked amount first | A buyer who skips the check |
| Removed seller keeps querying | `fund` requires current seller status, and removal bans the wallet | Results already seen |
| Buyer avoids a report by not marking paid | Releasing marks the order paid | A seller who does neither cannot report |
| Buyer falsely marks paid | Seller opens a dispute | Waits for the arbiter |
| Replayed encrypted input | Input proofs are bound to contract and sender | |
| Draining the demo server | Signed requests, per-wallet and per-address daily limits, one request at a time | Limits reset when the server restarts |

## Privacy

**Hidden:** payer names and identifiers, warning contents, order amounts, and the reason an order locked zero.

**Public:** wallet addresses, who trades with whom, timing, order states, who reported and when.

At funding, clean and blocked orders emit the same number of logs and differ by at most 24 gas in our repeat runs ([Testnet](TESTNET.md)). Later steps differ by design: a blocked order is never paid or released, so an observer can guess from what follows.

Two payers with the same first eight letters and last four digits share a fingerprint. A false match only locks nothing, and the product must never call a person a fraudster.

## Release and legal limits

- A mule on an unreported account passes.
- A hold or investigation can still happen.
- A shared list of payer fingerprints is likely personal data under India's DPDP Act.
- Holding tokens for others, even by contract, can fall under [FIU-IND virtual asset guidelines](https://fiuindia.gov.in/pdfs/downloads/VDA08012026.pdf), which also restrict anonymity-enhancing products. Whether confidential amounts are covered needs legal advice.

## Before real money

1. Independent audit.
2. Legal opinion on the two points above.
3. Seller admission with verified identity, and a documented review and appeal process for warnings.
4. Admin and arbiter keys moved to multisignature wallets.
5. `openSelling` set to false.

## Reporting a vulnerability

Please do not post details publicly. Open an issue asking the maintainers for a private contact, and send the details there.
