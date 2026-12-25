# Solution

**Test stablecoin locks only if the payer the seller's bank shows is the one the buyer committed to, and is not warned about.**

## A trade, step by step

| Step | Who | What happens | On chain |
| --- | --- | --- | --- |
| 1. Open | Seller | Names the buyer's wallet and an encrypted amount | `openOrder` |
| 2. Commit | Buyer | Declares who will pay, encrypted | `accept` |
| 3. Test payment | Buyer | Sends ₹1 by UPI or bank | Off chain |
| 4. Fund | Seller | Enters who the bank shows. The contract locks the amount or zero | `fund` |
| 5. Confirm | Buyer | Decrypts the locked amount, and pays the rest only if it is right | Read only |
| 6. Paid | Buyer | Marks the order paid, before sending rupees | `markPaid` |
| 7. Release | Seller | Enters who sent the full sum. Same payer releases, anyone else is held | `release` |
| 8. Report | Seller | If the money later proves bad, warns other sellers | `report` |

Step 5 is essential: a confidential transfer with too little balance moves zero without failing, so the buyer must check the amount.

## The fingerprint

```
fingerprint = first 16 bytes of keccak256( NAME | tail )
```

- `NAME` is the first 8 letters of the payer name, upper case, letters only. "Asha Verma" becomes `ASHAVERM`.
- `tail` is the last four digits when the identifier is masked (`XXXXXX3210` or `3210`), or the full UPI ID when it is shown.

The buyer computes it from their own account and the seller from the bank alert. It uses only visible fields on purpose: if the buyer typed a full account number and the seller confirmed four digits, a liar could declare any clean number with the same ending. It is encrypted in the browser and never stored on chain in the clear.

## When things go wrong

| Situation | Result |
| --- | --- |
| Payer differs, or two other sellers warned about them | 0.00 locks. Nobody should send the large payment |
| Buyer does not mark paid within one hour | Anyone can expire the order, and the tokens return to the seller |
| Full payment comes from someone else | Tokens stay held. The seller may retry once for a typing mistake |
| Buyer gives up | `concede` returns the tokens to the seller |
| Seller accepts a different account after all | `releaseAnyway` pays the buyer |
| The two disagree | Either opens a dispute and the arbiter decides |

## Trade record

Either party can download a record of an order from the browser. It separates what the blockchain shows, what that wallet decrypted, and what the person typed, including the payment reference (UTR). It is the user's own unverified account, and does not prove where money came from.

## What the contract can and cannot show

| It can show | It cannot show |
| --- | --- |
| The buyer's fingerprint equals the one the seller entered | That the seller read a real alert, or that rupees moved |
| Fewer than two other sellers had a reviewed warning about it | That the payer is honest |
| The escrow locked the agreed amount or zero | That the money is clean |

## Demo scope

Testnet, test tokens and made-up names. The bank alert is simulated: the seller types it. Threats and limits are in [Security](SECURITY.md).
