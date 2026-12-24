# Testnet evidence

BSC testnet (chain 97), 24 December 2026. Contracts: [escrow](https://testnet.bscscan.com/address/0x955171817d4a922445cc9de40955401a34a19156), [warning guard](https://testnet.bscscan.com/address/0x404897c0aa4b60f01051ac1028566f3b33291e26). Token: Zama cUSDCMock.

## Three scenarios, run from a browser

Web app and backend on a laptop, contracts and Zama relayer on testnet. Each amount is what the buyer decrypted. Times are from click to result and include encryption, transactions and decryption.

| Scenario | Locked | Time | Transactions |
| --- | --- | --- | --- |
| Clean payer | 500.00 | 71s | open [0x4646a8a6](https://testnet.bscscan.com/tx/0x4646a8a6a2beceff1c609013189848b45e7beb03c244b9a31a6d1900f26ba771), accept [0x5f29c14b](https://testnet.bscscan.com/tx/0x5f29c14b77c7d5b8627b04da7c0a4535d2e81983860d6abc6502eae9002648eb), fund [0xadf5f959](https://testnet.bscscan.com/tx/0xadf5f959bc80b2a651d9dd7bc1f947ce5f4a59ccea9c62d2872e2c2ce8f873d7), paid [0x6847fd2f](https://testnet.bscscan.com/tx/0x6847fd2feebc9652b6fc4cf04187fc5d6365675a5e28c6729ea80bfa47878317), release [0x7641a825](https://testnet.bscscan.com/tx/0x7641a825a3d8a3b3b07ecfb967b0475219a5c2e43643934232817205eba808ef) |
| Payer warned by two other sellers | 0.00 | 58s | open [0x35e30a1a](https://testnet.bscscan.com/tx/0x35e30a1aab4a27a46d0c8b0d51982fd53a4b73cd0048ccbe69bf0ddad9822e21), accept [0x166baac2](https://testnet.bscscan.com/tx/0x166baac2550e7bb29cb9e4069d3f4e6f86272fd4a21a93fe794b3efad80b01d1), fund [0xe9c8f459](https://testnet.bscscan.com/tx/0xe9c8f459c4119405dd1521630c1cf794e44aaf74bca17474b2dc0231ea21223b) |
| Paid from a different account | 0.00 | 55s | open [0x6ca0a0ec](https://testnet.bscscan.com/tx/0x6ca0a0ec34f00c276e869bdec4e1550bb1b693d2eac6e2c83ca264e9669d408e), accept [0x99225b04](https://testnet.bscscan.com/tx/0x99225b04e9c22e7600b6b022e7439c64f624b8361e4e50d9535c8ab31d59d7bd), fund [0x140e443a](https://testnet.bscscan.com/tx/0x140e443a7247d346574b964c15a008dde387fcd247d07fd26139117bd125848a) |

The step-by-step seller and buyer screens also ran on testnet: commit, fund in full, mark paid, report, release.

The two warnings were recorded by two separate seller wallets with `server/src/seed.mjs`.

## Can an observer tell a blocked order from a clean one at funding?

The three `fund` transactions above ran against the same warning list.

| | Clean | Warned | Mismatch |
| --- | --- | --- | --- |
| Gas | 1,056,339 | 1,056,303 | 1,056,339 |
| Logs | 37 | 37 | 37 |

The logs have the same signatures in the same order. The gas difference of 36 is the size of a few zero bytes of calldata. This is one measurement of each, not a proof against every kind of analysis.

What stays public: addresses, timing, order states, and everything after funding. A blocked order is never marked paid or released.

`fund` gas grows with the number of live warnings: 920,688 with none.

Backend memory peaked at about 216 MB.

## Not yet run

- The backend on Render and the web app on Vercel
- A full list of 50 warnings on testnet (measured on the local mock only)
- Contract source verification
