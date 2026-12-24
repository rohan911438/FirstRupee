# Why this, and why Zama

## Why this problem

- The harm lands on the honest side of the trade: a frozen bank account, then questions.
- Today's protection, matching the payer name, happens after the full sum has arrived.
- Sellers who have been burned cannot warn others without publishing accusations.

## Why an escrow and not just a lookup

A lookup answers a question. An escrow acts on the answer: the warning decides how much money locks. That is finance, not only screening, and it can be shown in one screen: the same transaction locks 500.00 in one order and 0.00 in another.

## Why the data must be private

| If it were public | What breaks |
| --- | --- |
| Warning list | It publicly accuses people on unproven reports and invites defamation claims |
| Warning list | A flagged payer sees the flag and switches accounts |
| Payer fingerprint | A name plus four digits is personal data anyone could harvest |
| Order amounts | Competing sellers read each other's trade sizes |

## Why Zama FHE

FHE lets a contract compare and add values it cannot read.

| Option | Why it falls short here |
| --- | --- |
| Hashed list on a public chain | Names and four digits are guessable, so hashes can be brute-forced |
| Trusted server | It works technically, but one party reads every accusation and can change it. Competing sellers have to trust the keeper |
| Zero-knowledge proofs | Proves a statement about data someone already holds. It does not let many parties compute on a shared hidden list |
| Trusted hardware | Trust moves to the chip vendor and the operator |
| FHE on Zama | The list and the comparison stay encrypted on chain, with access rules set by the contract |

## Why Zama specifically

- The Zama Protocol runs on BNB Smart Chain testnet, the chain the track requires.
- Confidential ERC-7984 test tokens already exist there, so amounts stay hidden too.
- `FHE.isIn` and `FHE.select` express "is this payer warned, and if so lock zero" without a visible branch.

## What Zama does not give us

- Wallet addresses, order timing and who reported when stay public.
- Decryption rights rest on Zama's threshold key network, so "nobody can ever read it" is not a claim we make.
- FHE cannot see a bank account. It cannot prove the seller typed what the bank showed.
- A server would be simpler. FHE is worth it only because no seller should be the list keeper.
