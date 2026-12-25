# Testnet evidence

BSC testnet (chain 97). Current contracts: [escrow](https://testnet.bscscan.com/address/0x761905d41f63c1c98fa53be5d65fd40b9370a2d6), [warning guard](https://testnet.bscscan.com/address/0x08134c9aa938134fffa18c25cc3d343500582d76). Token: Zama cUSDCMock.

## Current contracts, 25 December 2026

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

## Previous contracts, 24 December 2026

The sections from here to the Zama note ran on the previous pair: [escrow](https://testnet.bscscan.com/address/0x42aae5f96bf7683ca13a3c050ff08fd4e81895b3), [warning guard](https://testnet.bscscan.com/address/0xf41452d4d305ff94ef071a0b7dc5de4909791a52).

## Orders run through the web app

An automated browser (headless Edge) ran the production build with an injected test wallet. Encryption and decryption happened in the browser; the server only drove the bot.

| Order | Result | Transactions |
| --- | --- | --- |
| #3 buyer against bot seller, clean | 500.00, released | open [0x64a3001a](https://testnet.bscscan.com/tx/0x64a3001a619c6299b83e6979a1c2074442a8fe4182cc3176500fae157340f76b), accept [0x4b978228](https://testnet.bscscan.com/tx/0x4b978228fbb7fd6fb9d38762ac0a9fd280595322169d7b848ba4dac675bba027), fund [0x356ddbd6](https://testnet.bscscan.com/tx/0x356ddbd6370020b6598e711463402219fbd2d268ef87b92d3e59dbe140da56ad), paid [0x33a74683](https://testnet.bscscan.com/tx/0x33a74683bae052588b35a885e32a02d6dde87481b2c822a5b0a1b88c38bb832f), release [0x8efbd453](https://testnet.bscscan.com/tx/0x8efbd453d5bde7c36ae8f6a9aaa5a5345a940aa07f8fa3924e54e4d51eee3731) |
| #4 two wallets, server blocked | 500.00, released, reported | open [0xfcba6c09](https://testnet.bscscan.com/tx/0xfcba6c09137eda6824caae19aa52f429f9e3137561307dd9d30bd51af74ed919), accept [0xd0bfcf0b](https://testnet.bscscan.com/tx/0xd0bfcf0be6459d13f6c66dd54461f84f7d04c71b3003cac93873cc34f3ce229a), fund [0x5e8a4c8f](https://testnet.bscscan.com/tx/0x5e8a4c8fcd8b781dbda0eb106bd21f77b52f612fea8fe2a09b4cdc66708cb3e1), paid [0xdb27a2a7](https://testnet.bscscan.com/tx/0xdb27a2a7f3d1c7c73ee6ef72413cb6f9dbc76308ff899444a82f7009e0dce9e0), release [0x80a1391a](https://testnet.bscscan.com/tx/0x80a1391aedd04f3f4f897242991f55c4cd2bc9208c9b386b152defea77543253) |
| #5 buyer against bot seller, warned payer | 0.00, closed | open [0x216673b7](https://testnet.bscscan.com/tx/0x216673b73b4b75421eeb74239750c463948ede8f500727e95a296a195ca60591), accept [0x0c816e91](https://testnet.bscscan.com/tx/0x0c816e91bb680a60fba35984e257cea0b433a6e9743b0dfb2f699d099bd98e83), fund [0x1bcda279](https://testnet.bscscan.com/tx/0x1bcda2799c2e55e7a1179a28136da19bab4cffd11012b5ce6495364f7c4d3371), concede [0xf8272989](https://testnet.bscscan.com/tx/0xf827298977ae1094295d0cfe2a2d635e346ef495e83a46011d70b3a1fa0b0d21) |
| #6 seller against bot buyer, clean | 500.00, released | fund [0x2911ce49](https://testnet.bscscan.com/tx/0x2911ce497199cdae50092ce79437e339b1ae65fe18ee41a375cdfe60590ba83a), paid [0x56c269f5](https://testnet.bscscan.com/tx/0x56c269f511b340e9732aae1fd760f33305431b8ac47015fd0e12aa928877b1a6), release [0x2039931d](https://testnet.bscscan.com/tx/0x2039931d70b5bf0d576a2ce00e6b23764ec335ca5477aae0ddb768f0ed8d2f78) |

The two warnings on the demo payer were recorded by two project-run seller wallets with `server/src/seed.mjs`.

## Can an observer tell a blocked order from a clean one at funding?

Orders #3 (clean) and #5 (warned) ran against the same warning list. Each `fund` used **1,038,390 gas** and emitted **37 logs**. This is one measurement of each, not a proof against every kind of analysis.

What stays public: addresses, timing, order states, and everything after funding. A blocked order is never marked paid or released.

## The public site, from an empty wallet

On the deployed site, a new wallet with no funds got test gas from the service, traded against the bot seller as order #8, decrypted 500.00 and was released. The wallet was injected by an automated browser.

## Browser timings

One laptop: first proof 29 to 50 s, later proofs 15 to 17 s, decryption call 4 to 8 s.

## Earlier deployments

Earlier versions ran the trade from a server. A release audit of those found two gaps (a removed seller could query warnings through older orders; a buyer could avoid a report by not marking paid), both fixed in the current contracts.

## Zama testnet delay seen on 24 December 2026

Orders funded up to 08:41 UTC decrypt in about 5 seconds. Values computed on chain from 11:57 UTC on did not become decryptable while we were testing (last check about 13:00 UTC): the relayer answers `readiness_check_timed_out: Ciphertext not ready for decryption`. Fresh encrypted inputs still decrypt. A plain `wrap` of Zama's cUSDCMock to a new address, [0x9b74d5c7](https://testnet.bscscan.com/tx/0x9b74d5c7b8df66ed1f62a8cdbaab4d52dde33ff88effa9b646ca729289e0c233), is stuck in the same way and uses none of our contracts. Affected orders stay safe on chain and can be revealed once the network catches up. On 25 December a fresh wrap decrypted in 13 seconds, and the orders above decrypted normally.

## Not yet run

- A manual session with MetaMask or a mobile wallet
- The "different payer" outcome through the web app (run by script on testnet)
- A full list of 50 warnings on testnet (measured on the local mock only)
