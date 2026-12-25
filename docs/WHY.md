# Why this design

## Why this problem

- The harm lands on the honest side of the trade.
- Today's protection, matching the payer's name, comes after the money has arrived.
- Sellers who have been burned cannot warn others without publishing accusations.

## Why ₹1 first

A name typed into a chat proves nothing. A real transfer makes the bank itself show who is paying, while only ₹1 is at risk. The seller learns the payer before the large payment instead of after it.

## Why an escrow, not a lookup

A lookup answers a question and leaves the decision to a hurried person. An escrow acts on the answer: the check decides how much locks. The same function call locks 500.00 in one order and 0.00 in another.

## Why the data must be private

| If it were public | What breaks |
| --- | --- |
| Warning list | It accuses people on reports the public cannot test, and invites defamation claims |
| Warning list | A flagged payer sees the flag and switches accounts |
| Payer fingerprint | A name plus four digits is personal data anyone could harvest |
| Order amounts | Competing sellers read each other's trade sizes |

## Why FHE

The list and the comparison must be shared between sellers who compete, and readable by none of them.

| Option | Why it falls short here |
| --- | --- |
| Hashed list on a public chain | Names and four digits are guessable, so hashes can be brute-forced |
| Trusted server | Works technically, but one party reads every accusation and can change it |
| Zero-knowledge proofs | Prove a statement about data someone already holds. They do not let many parties compute on a shared hidden list |
| Trusted hardware | Trust moves to the chip vendor and the operator |
| **FHE** | The list and the comparison stay encrypted on chain, with access rules set by the contract |

A server would be simpler and faster. FHE is worth its cost only because no seller, and no operator, should be the keeper of the list.

## Why Zama

- The Zama Protocol runs on BNB Smart Chain testnet.
- Confidential ERC-7984 test tokens exist there, so amounts stay hidden too.
- `FHE.isIn` and `FHE.select` express "if this payer is warned about, lock zero" without a visible branch.

## What FHE does not give

- Wallet addresses, order timing, order state and who reported when stay public.
- Decryption rights rest on Zama's threshold key network. "Nobody can ever read it" is not a claim we make.
- FHE cannot see a bank account, so it cannot prove the seller typed what the bank showed.
