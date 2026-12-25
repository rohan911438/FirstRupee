# Submission kit (draft)

Fill every `[pending]` with a real link or number. Delete any claim that testnet does not support.

## Judging criteria and evidence

| Criterion | Claim | Evidence |
| --- | --- | --- |
| Use case | A public warning list would accuse people and tip them off | `docs/WHY.md` |
| Who decrypts | Amounts: seller and buyer. Fingerprints and warnings: no wallet | Table in `docs/ARCHITECTURE.md` |
| Works end to end | Solo and two-wallet orders through the web app on BSC testnet | `docs/TESTNET.md`, with transaction links |
| UX | The judge's own wallet signs, encrypts and decrypts | https://firstrupee-five.vercel.app |
| Mainnet readiness | Audited by us, tests in CI, threat table, known limits | `contracts/test`, CI passing on `main`, `docs/ARCHITECTURE.md` |

"Audited by us" means an internal review, not an independent audit. Say it that way.

## Video script (3 minutes, one real narrator)

| Time | Screen | Words |
| --- | --- | --- |
| 0:00 | Home screen, connect wallet | "You sell USDT for rupees. You learn who paid only after the money is in your account. If it is stolen money, your account is the one that gets frozen." |
| 0:20 | "What did your bank show?" form, seller attests | "All your bank shows may be a name and four digits. So that is what we check." |
| 0:40 | Clean order in the order room | "The buyer commits the account they will pay from, sends one rupee, and I enter what my bank shows. The contract compares them without reading either, and locks the money." |
| 1:20 | Warned order, then both funding transactions | "Two other sellers warned about this payer. I cannot see their list, and they cannot see mine. The escrow locks zero, before any large payment." |
| 1:55 | Different payer order | "Declare one account, pay from another: zero again." |
| 2:20 | Who can decrypt | "Addresses and timing are public. Payer details are not readable by any member." |
| 2:40 | Limits | "It cannot prove money is clean or stop a freeze. A buyer can still send the large payment from a second account." |

Testnet showed the same log count and at most 24 gas of difference at funding (`docs/TESTNET.md`). Say "at funding": later steps differ.

## X thread

1. One stolen rupee transfer can freeze an honest P2P seller's bank account. You find out who paid only after it lands.
2. FirstRupee: the buyer commits who will pay, sends Rs 1, and the escrow locks test USDC only if the bank-shown payer matches.
3. Sellers share warnings that no member can read. Two warnings and the escrow locks zero. Built on @zama FHEVM, BNB Smart Chain testnet.
4. What it does not do: prove money is clean, stop a freeze, or catch a mule on a new account.
5. Demo https://firstrupee-five.vercel.app Code https://github.com/rohan911438/FirstRupee Video [pending]. #BNBPrivacyHackathon

Check the official account handles and any required hashtag on the HackQuest page before posting.

## Before submitting

- [ ] Open every link signed out
- [ ] Record a backup video of a successful testnet run
- [ ] Confirm the deadline and required items on HackQuest
- [ ] Ask developer@zama.org about India eligibility
