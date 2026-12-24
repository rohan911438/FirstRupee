# Testnet evidence

BSC testnet (chain 97), 24 December 2026. Contracts: [escrow](https://testnet.bscscan.com/address/0x1cf662e4444b04251903b0a55421df87be78a963), [warning guard](https://testnet.bscscan.com/address/0x58324eeb4e06bd88e19713c86d3f8a5d6471f5c6). Token: Zama cUSDCMock.

## Three scenarios, run from a browser

Backend on a laptop, contracts and Zama relayer on testnet. Each amount is what the buyer decrypted. Times are from click to result and include encryption, transactions and decryption.

| Scenario | Locked | Time | Transactions |
| --- | --- | --- | --- |
| Clean payer | 500.00 | 81s | open [0x2c8eea0e](https://testnet.bscscan.com/tx/0x2c8eea0e89c5db645dac513ce388e7ce139d1751e760468f1d31459f9abe1799), accept [0xf92cba3f](https://testnet.bscscan.com/tx/0xf92cba3fc04dcb0bd4a8ffec91ce721e5d8655560102360121c793bcb5057bd3), fund [0x7ba6b2f5](https://testnet.bscscan.com/tx/0x7ba6b2f52fb6a27c2c6bb0b0eeb867a80711291ae2a7171f57fd831e06979d78), paid [0x6832c23b](https://testnet.bscscan.com/tx/0x6832c23b941696dfca9cf14986990e0359db685206071f5d2428b69251dcf9ce), release [0x0f772ac3](https://testnet.bscscan.com/tx/0x0f772ac316f7f10e058a98b1067e494e77d0ff064f23d01d952e86cf7d7fed6b) |
| Payer warned by two other sellers | 0.00 | 66s | open [0x0e3463cf](https://testnet.bscscan.com/tx/0x0e3463cf3aea1b369da390188e00aa1e9c5395804d33592fb1b7cafcad51602d), accept [0x29849c70](https://testnet.bscscan.com/tx/0x29849c7072616f511ad106fc4cbc4f608b01ec75a7644716a9a1887af8fca544), fund [0xde65864a](https://testnet.bscscan.com/tx/0xde65864ab8363dd6b609a72c70ba14ca4bda3cedfdc90ab7ff7cf1fccf6a8534) |
| Paid from a different account | 0.00 | 65s | open [0x753ed62b](https://testnet.bscscan.com/tx/0x753ed62b29ae1afbca56fc9a4189ce48edba767cc8a7e5f51e04e00a97d21750), accept [0x23de5b7b](https://testnet.bscscan.com/tx/0x23de5b7ba67906bd227c7db18448dd240fbc604bfe86737a3d586f2b1b311e15), fund [0x295700c0](https://testnet.bscscan.com/tx/0x295700c0b8a9dac65f01cf38abf1e582737de532f876117cd975551eb564a10b) |

The step-by-step seller and buyer screens also ran on testnet: commit, fund in full, mark paid, report, release.

The two warnings were recorded by two separate seller wallets with `server/src/seed.mjs`.

## With inputs prepared in advance

The hosted server cannot make proofs on a free plan, so the fixed demo values are encrypted beforehand, many to a proof. The same scenarios then took 19s (clean), 14s (warned) and 12s (mismatch), with the same results. The times in the table above include encryption during the run.

## Earlier deployment

A release audit found two gaps: a removed seller could still query warnings through older orders, and a buyer could avoid a report by not marking an order paid. Both were fixed and the contracts redeployed to the addresses above.

## Can an observer tell a blocked order from a clean one at funding?

The three `fund` transactions above ran against the same warning list.

| | Clean | Warned | Mismatch |
| --- | --- | --- | --- |
| Gas | 1,037,942 | 1,037,918 | 1,037,894 |
| Logs | 37 | 37 | 37 |

The logs have the same signatures in the same order. The gas difference of 24 between clean and warned is the size of a few zero bytes of calldata. This is one measurement of each, not a proof against every kind of analysis.

What stays public: addresses, timing, order states, and everything after funding. A blocked order is never marked paid or released.

`fund` gas grows with the number of live warnings: 920,688 with none.

Backend memory peaked at about 216 MB.

## Not yet run

- The backend on Render and the web app on Vercel
- A full list of 50 warnings on testnet (measured on the local mock only)
- Contract source verification
