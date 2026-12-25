# Testnet evidence

BNB Smart Chain testnet (chain 97). Contracts are listed in [Contracts](CONTRACTS.md). Every transaction below can be opened on BscScan.

## Summary

| Claim | Result |
| --- | --- |
| A matched, unwarned payer locks the full amount | 500.00 |
| A warned or different payer locks nothing | 0.00 |
| Clean and blocked funding look alike | Same log count, at most 24 gas apart |
| A full order costs | About 2.5M gas |

## Funding outcomes, current contracts, 25 December 2026

Run by the project's own scripts with its own test wallets.

| Order | How it ran | Buyer decrypted | Funding transaction | Gas | Logs |
| --- | --- | --- | --- | --- | --- |
| #5 different payer | script | 0.00 | [0x86638cad](https://testnet.bscscan.com/tx/0x86638cad876fa5760905b29174c31eae851b5f321cd7dd8730929b0c2370a534) | 1,068,605 | 37 |
| #6 clean | through the hosted server, then seller release check | 500.00 | [0xee25038a](https://testnet.bscscan.com/tx/0xee25038a673ff412994cda58b00c168fc3cb60e7247aabf2bbc4b2611f8837e4) | 1,068,593 | 37 |
| #7 warned | script | 0.00 | [0x3ef548d1](https://testnet.bscscan.com/tx/0x3ef548d13c7ff41b501c61e9b3734d52235f2dc1beceb706d6c256861dde16b0) | 1,068,581 | 37 |
| #8 clean | script | 500.00 | [0x685ccc00](https://testnet.bscscan.com/tx/0x685ccc00347f1b8c9759d0f1238ce88fd37b6279b7ba86685a6cfd5fbb45f5cd) | 1,068,593 | 37 |
| #9 warned | script | 0.00 | [0x81bb7267](https://testnet.bscscan.com/tx/0x81bb7267776faddc8a26e53a6fbc02dd78e7a4df78a6816f15def0b8dfa731fd) | 1,068,605 | 37 |
| #10 clean | script | 500.00 | [0xcb9ea7d1](https://testnet.bscscan.com/tx/0xcb9ea7d1445f1065b3199fe34275d40d5ed4872771c640d46c26995af014cf37) | 1,068,581 | 37 |

Clean and blocked orders differ by at most 24 gas, in either direction. Order #3, the first clean order by the demo bot, used 1,085,657 gas, a one-time cost of a first order.

## Gas per step

Clean orders on the current contracts.

| Step | Gas | Transaction |
| --- | --- | --- |
| `openOrder` | 390,797 | [0x0063e196](https://testnet.bscscan.com/tx/0x0063e19654383a05355f6490edea0b937d8d10e715a9686832952cfd8e945d6d) |
| `accept` | 284,615 | [0x35c5feac](https://testnet.bscscan.com/tx/0x35c5feac5ed7348287ac019f00acb2f0c8b2072a36d541650f4e210b00d56e8f) |
| `fund` | 1,068,593 | [0x685ccc00](https://testnet.bscscan.com/tx/0x685ccc00347f1b8c9759d0f1238ce88fd37b6279b7ba86685a6cfd5fbb45f5cd) |
| `markPaid` | 28,662 | [0x490026fe](https://testnet.bscscan.com/tx/0x490026febd6c16146111e21b7ec8414ec54a4e242a93e725433a15538bd4fbac) |
| `release` | 762,482 | [0x073754bb](https://testnet.bscscan.com/tx/0x073754bb69f892e8f245976a8fe0b8fdc8fc3a53286e72bfac561e5de637492c) |
| **Total** | **2,535,149** | About 0.00025 tBNB at 0.1 gwei |

`fund` is from order #8. The other steps are from order #3, whose own `fund` used 1,085,657 gas as a first order. Worst-case FHE compute is in [Architecture](ARCHITECTURE.md#compute-budget).

## Timings

| Operation | Measured |
| --- | --- |
| First encryption proof in the browser | 29 to 50 s |
| Later proofs | 15 to 17 s |
| User decryption in the browser | 4 to 8 s |
| Scripted order, open to result | 61 to 90 s |

Browser timings are from one laptop on 24 December. Scripted timings are from 25 December with transactions sent one after another.

## Method

- Orders are run by the project's own scripts and test wallets. They are not user traffic.
- Warnings on the demo payer come from two project-run seller wallets (`server/src/seed.mjs`, then `contracts/scripts/confirm-warnings.mjs`).
- A handful of measurements shows no visible difference. It is not a proof against every kind of analysis.

# Earlier runs on the previous contracts, 24 December 2026

Previous pair: [escrow](https://testnet.bscscan.com/address/0x42aae5f96bf7683ca13a3c050ff08fd4e81895b3), [warning guard](https://testnet.bscscan.com/address/0xf41452d4d305ff94ef071a0b7dc5de4909791a52). Kept because these are the runs through the web app.

## Orders run through the web app

An automated browser (headless Edge) ran the production build with an injected test wallet. Encryption and decryption happened in the browser; the server only drove the bot.

| Order | Result | Transactions |
| --- | --- | --- |
| #3 buyer against bot seller, clean | 500.00, released | open [0x64a3001a](https://testnet.bscscan.com/tx/0x64a3001a619c6299b83e6979a1c2074442a8fe4182cc3176500fae157340f76b), accept [0x4b978228](https://testnet.bscscan.com/tx/0x4b978228fbb7fd6fb9d38762ac0a9fd280595322169d7b848ba4dac675bba027), fund [0x356ddbd6](https://testnet.bscscan.com/tx/0x356ddbd6370020b6598e711463402219fbd2d268ef87b92d3e59dbe140da56ad), paid [0x33a74683](https://testnet.bscscan.com/tx/0x33a74683bae052588b35a885e32a02d6dde87481b2c822a5b0a1b88c38bb832f), release [0x8efbd453](https://testnet.bscscan.com/tx/0x8efbd453d5bde7c36ae8f6a9aaa5a5345a940aa07f8fa3924e54e4d51eee3731) |
| #4 two wallets, server blocked | 500.00, released, reported | open [0xfcba6c09](https://testnet.bscscan.com/tx/0xfcba6c09137eda6824caae19aa52f429f9e3137561307dd9d30bd51af74ed919), accept [0xd0bfcf0b](https://testnet.bscscan.com/tx/0xd0bfcf0be6459d13f6c66dd54461f84f7d04c71b3003cac93873cc34f3ce229a), fund [0x5e8a4c8f](https://testnet.bscscan.com/tx/0x5e8a4c8fcd8b781dbda0eb106bd21f77b52f612fea8fe2a09b4cdc66708cb3e1), paid [0xdb27a2a7](https://testnet.bscscan.com/tx/0xdb27a2a7f3d1c7c73ee6ef72413cb6f9dbc76308ff899444a82f7009e0dce9e0), release [0x80a1391a](https://testnet.bscscan.com/tx/0x80a1391aedd04f3f4f897242991f55c4cd2bc9208c9b386b152defea77543253) |
| #5 buyer against bot seller, warned payer | 0.00, closed | open [0x216673b7](https://testnet.bscscan.com/tx/0x216673b73b4b75421eeb74239750c463948ede8f500727e95a296a195ca60591), accept [0x0c816e91](https://testnet.bscscan.com/tx/0x0c816e91bb680a60fba35984e257cea0b433a6e9743b0dfb2f699d099bd98e83), fund [0x1bcda279](https://testnet.bscscan.com/tx/0x1bcda2799c2e55e7a1179a28136da19bab4cffd11012b5ce6495364f7c4d3371), concede [0xf8272989](https://testnet.bscscan.com/tx/0xf827298977ae1094295d0cfe2a2d635e346ef495e83a46011d70b3a1fa0b0d21) |
| #6 seller against bot buyer, clean | 500.00, released | fund [0x2911ce49](https://testnet.bscscan.com/tx/0x2911ce497199cdae50092ce79437e339b1ae65fe18ee41a375cdfe60590ba83a), paid [0x56c269f5](https://testnet.bscscan.com/tx/0x56c269f511b340e9732aae1fd760f33305431b8ac47015fd0e12aa928877b1a6), release [0x2039931d](https://testnet.bscscan.com/tx/0x2039931d70b5bf0d576a2ce00e6b23764ec335ca5477aae0ddb768f0ed8d2f78) |

The two warnings on the demo payer were recorded by two project-run seller wallets with `server/src/seed.mjs`.

## The public site, from an empty wallet

On the deployed site, a new wallet with no funds got test gas from the service, traded against the bot seller as order #8, decrypted 500.00 and was released. The wallet was injected by an automated browser.

## Zama testnet delay seen on 24 December 2026

Orders funded up to 08:41 UTC decrypt in about 5 seconds. Values computed on chain from 11:57 UTC on did not become decryptable while we were testing (last check about 13:00 UTC): the relayer answers `readiness_check_timed_out: Ciphertext not ready for decryption`. Fresh encrypted inputs still decrypt. A plain `wrap` of Zama's cUSDCMock to a new address, [0x9b74d5c7](https://testnet.bscscan.com/tx/0x9b74d5c7b8df66ed1f62a8cdbaab4d52dde33ff88effa9b646ca729289e0c233), is stuck in the same way and uses none of our contracts. Affected orders stay safe on chain and can be revealed once the network catches up. On 25 December a fresh wrap decrypted in 13 seconds, and the orders above decrypted normally.

## Not yet run

- A manual session with MetaMask or a mobile wallet
- The "different payer" outcome through the web app (run by script)
- A full list of 50 warnings on testnet (measured on the local mock only)
