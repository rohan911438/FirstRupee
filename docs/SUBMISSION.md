# Submission kit

Track: **Zama, Confidential Onchain Finance**. Deadline: 15 January 2027, 23:59 UTC. [Event page](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon).

## Required items

| Item | Status |
| --- | --- |
| Project codebase | [github.com/rohan911438/FirstRupee](https://github.com/rohan911438/FirstRupee) |
| App website | [firstrupee-five.vercel.app](https://firstrupee-five.vercel.app) |
| BSC testnet deployment | [Contracts](CONTRACTS.md) |
| Documentation | [Index](README.md) |
| Video pitch | [Watch on YouTube (2 minutes)](https://youtu.be/JzObKezkLro) |
| Demo video | [Watch the walkthrough on YouTube (3 minutes)](https://youtu.be/NFytQfmGfNY) |
| X post or article | [Six-post thread](https://x.com/Roan0i/status/2136505983031738484) |

## Video script (earlier three-minute draft)

| Time | Screen | Words |
| --- | --- | --- |
| 0:00 | Home screen, connect wallet | "You sell USDT for rupees on P2P. You learn who paid only after the money is in your account. If it is stolen money, your account is the one that gets frozen." |
| 0:20 | Bank form | "All your bank may show is a name and four digits. So that is what we check." |
| 0:40 | Clean order | "The buyer commits who will pay, sends one rupee, and I enter what my bank shows. The contract compares them without reading either, and locks the money." |
| 1:20 | Warned order, both funding transactions | "Two other sellers warned about this payer. I cannot see their list, and they cannot see mine. The escrow locks zero, before any large payment." |
| 1:55 | Different payer | "Declare one account, pay from another: zero again." |
| 2:20 | Who can decrypt | "Addresses and timing are public. Payer details are not readable by any member." |
| 2:40 | Limits | "It cannot prove money is clean or stop a freeze. It checks who is paying, before you are paid in full." |

Say "at funding" when comparing clean and blocked transactions: later steps differ.

## X thread

1. One stolen rupee transfer can freeze an honest P2P seller's bank account. You find out who paid only after it lands.
2. FirstRupee: the buyer commits who will pay, sends ₹1, and the escrow locks test USDC only if the payer your bank shows matches.
3. Sellers share warnings that no member can read. Two reviewed warnings and the escrow locks zero. Built on @zama FHEVM, BNB Smart Chain testnet.
4. What it does not do: prove money is clean, stop a freeze, or catch a mule on an unreported account.
5. Demo: https://firstrupee-five.vercel.app Code: https://github.com/rohan911438/FirstRupee #BNBPrivacyHackathon

Posted: [the thread on X](https://x.com/Roan0i/status/2136505983031738484). The text above was the earlier draft.

## Before submitting

- [ ] Open every link signed out
- [ ] Record a backup video of a successful testnet run
- [ ] Confirm the deadline and required items on HackQuest
- [x] Add the video and X links to the main README and to this file
