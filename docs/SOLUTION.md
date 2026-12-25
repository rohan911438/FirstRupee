# Solution: FirstRupee (working name)

**Test stablecoin locks only if the bank-shown payer matches the buyer's commitment and is not warned about.**

## The key: built from what the bank shows

`fingerprint = hash(first 8 letters of the payer name | tail)`

`tail` is the last four digits when the bank masks the identifier, or the full UPI ID when it is shown. The buyer computes it from their own account and commits it first. The seller computes it from the bank alert. Both are encrypted before they reach the chain. Each person's browser does the encryption; the server only sends test funds and runs the optional bot.

We key on visible fields on purpose. If the buyer typed a full ID and the seller confirmed four digits, a liar could declare any clean number with the same ending.

## Flow

1. **Open.** A seller opens an order (on the testnet demo any wallet may join as one): buyer wallet and encrypted amount.
2. **Accept.** The buyer commits the encrypted fingerprint, then sends Rs 1.
3. **Fund.** The seller enters the fingerprint from the bank alert. The contract checks the match and the warnings, then pulls the full amount or zero into escrow.
4. **Confirm.** The buyer decrypts the locked amount. Only if it equals the agreed amount are they shown where to pay.
5. **Release.** The buyer marks paid. The seller matches name, amount and real bank balance, then releases.
6. **Exceptions.** Unpaid orders expire back to the seller. Disputes go to a named arbiter.
7. **Report.** If it goes wrong later, the seller reports that order. Two other sellers' reports, each reviewed by the admin, block the payer.

Step 4 matters: a confidential transfer with too little balance moves zero without failing.

## What the contract can and cannot prove

| It can show | It cannot show |
| --- | --- |
| The buyer's fingerprint equals the one the seller entered | That the seller read a real alert, or that rupees moved |
| Fewer than two other sellers have warned about it | That the payer is honest |
| The escrow locked the agreed amount or zero | That the large payment comes from the same account as the Rs 1 |

## Demo (3 minutes)

| Time | Screen |
| --- | --- |
| 0:00 | The problem: the seller learns who paid only after the money arrives |
| 0:20 | A masked bank alert, labelled simulated |
| 0:40 | Clean order: Rs 1, funded, release |
| 1:20 | Warned payer, side by side with the clean order: 500.00 locked against 0.00 |
| 1:55 | Buyer declares one account and pays from another: 0.00 |
| 2:20 | What the chain saw, and who can decrypt what |
| 2:40 | Tests and limits |

We will only claim the two transactions look alike after comparing the real testnet ones.

## Honest limits

- A buyer can pass with one account and pay the large sum from another.
- A mule on an unreported account passes.
- Anyone who controls two seller keys can report a payer twice. The reports count only if the admin's review passes them, so admission and review are the defence.
- A buyer who falsely marks an order paid holds the seller's tokens until the buyer concedes or the arbiter decides.
- A seller can report at most 10 orders in 90 days.
- An order can be expired after one hour unless the buyer has marked it paid, so the app must have the buyer mark it paid before sending rupees.
- Two people can share a fingerprint. A false match locks nothing; the app says "do not proceed", never "fraudster".
- Banks may show different names for one payer, in which case warnings from different sellers never meet. Untested.
- It does not stop a freeze or an investigation, and "funded" never means the money is clean.
- A shared list of payer fingerprints is likely personal data under India's DPDP Act, and holding tokens in escrow can bring virtual asset rules into play. This is a demo until an advocate says otherwise.
