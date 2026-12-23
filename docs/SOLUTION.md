# Solution: FirstRupee (working name)

**The buyer sends Rs 1 before the large payment, and sellers share encrypted warnings about payer accounts.**

## Flow

1. The seller asks for Rs 1, quoting the order code, from the account the buyer will pay with.
2. The seller sees the payer name and UPI ID in their bank app and matches the name to the order.
3. The app encrypts the payer identifier and asks the contract about it.
4. The seller gets one of three answers:
   - **Stop: reported** (two or more other members reported it)
   - **Caution: seen by other sellers**
   - **No signal** (this is not clearance)
5. After the main payment, the seller matches account, name, amount and real bank balance, releases only if all agree, and saves an evidence file.

The Rs 1 counts toward the order total.

## Why it serves the problem

| Need | What the design does |
| --- | --- |
| Know the payer before real money moves | Rs 1 proves control of the paying account |
| Warn other sellers without exposing anyone | Encrypted comparison; stored identifiers cannot be decrypted by anyone |
| Show what you did if frozen | Evidence file with a tamper-evident hash |
| Cooperate with lawful requests | An officer's query is approved by 2 of 3 keyholders and logged |
| Avoid becoming a custodian | Holds no rupees, tokens or identity records |

A single seller benefits from the Rs 1 check and evidence file. The shared warning needs a group of sellers.

## Why Zama FHE

UPI IDs are guessable, so a hashed list on a public chain can be brute-forced. FHE lets competing sellers compare entries that no person can read. It is needed only for the shared list: the Rs 1 check and evidence file are ordinary software. A trusted server could also keep the list; FHE matters when no member should be the list keeper.

## Honest limits

- A buyer can pass with one account and pay from another. This is caught only after the money arrives.
- A mule paying from their own unreported account passes.
- A buyer may refuse to send Rs 1.
- Inside Binance P2P this is a tool beside the order. It cannot block anything, and no partner has agreed to it.
- "No signal" never means the money is clean.
