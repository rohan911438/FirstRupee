# FirstRupee documentation

FirstRupee is a confidential P2P escrow on Zama FHEVM (BNB Smart Chain testnet). Tokens lock only if the person who sent ₹1 is the person the buyer declared, and fewer than two other sellers have warned about them.

| Document | Answers | Read it if you are |
| --- | --- | --- |
| [Problem](PROBLEM.md) | What goes wrong for P2P sellers in India | New to the subject |
| [Why](WHY.md) | Why an escrow, why private data, why FHE | Judging the use case |
| [Solution](SOLUTION.md) | How a trade works and what it does not prove | Using or reviewing the product |
| [Architecture](ARCHITECTURE.md) | Components, data flow, encryption, access control | Reviewing the design |
| [Contracts](CONTRACTS.md) | Functions, states, roles, constants | Reading or integrating the code |
| [Security](SECURITY.md) | Trust assumptions, threats, limits | Auditing |
| [Testnet](TESTNET.md) | Transactions, gas, compute and timings | Checking the claims |
| [Roadmap](ROADMAP.md) | What is done and what comes next | Following the project |
| [Submission](SUBMISSION.md) | Hackathon requirements, video script, X thread | On the team |

## Terms

| Term | Meaning |
| --- | --- |
| P2P trade | A buyer pays rupees directly to a seller's bank, and crypto moves through escrow |
| Payer | The person or account the rupees come from |
| Fingerprint | A 128-bit hash of the payer's name and visible identifier, encrypted before it reaches the chain |
| Warning | A seller's encrypted report about a payer fingerprint |
| FHE | Fully homomorphic encryption: computing on data without decrypting it |
| Handle | The on-chain reference to an encrypted value |
| Mule account | A bank account used, rented or borrowed to move fraud money |
