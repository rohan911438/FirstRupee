# Testnet evidence

BSC testnet (chain 97), 24 December 2026. Contracts: [escrow](https://testnet.bscscan.com/address/0x955171817d4a922445cc9de40955401a34a19156), [warning guard](https://testnet.bscscan.com/address/0x404897c0aa4b60f01051ac1028566f3b33291e26). Token: Zama's cUSDCMock.

## Clean order: passed

The buyer decrypted the locked amount through Zama's relayer: 500.000000, as expected.

| Step | Gas | Transaction |
| --- | --- | --- |
| openOrder | 407,342 | [0xfbcde718](https://testnet.bscscan.com/tx/0xfbcde7188b2a6a5db32216fdc0dd67788753352b79c8ee79e4c385bf8a081b59) |
| accept | 284,593 | [0xe3201077](https://testnet.bscscan.com/tx/0xe32010779c4ce2e77f635365fec4f005767fab3f2b4bc070fa9a4277fedef445) |
| fund | 946,113 | [0x355aa3aa](https://testnet.bscscan.com/tx/0x355aa3aa516a42e3d58006bed3498d9bc2ee48cc76a88a85e47edf5adfd6b7d4) |
| release | 424,028 | [0xef2f7bf8](https://testnet.bscscan.com/tx/0xef2f7bf892686cb710309c07268223ea99a6db4e93c2c179304fe94a8243c154) |

This order ran with an empty warning list, so `FHE.isIn` was not exercised.

## Mismatched payer: passed, end to end

Run from a headless browser through the web app and the demo backend (both on a laptop). The buyer committed one synthetic account, the seller entered another, and the buyer decrypted 0.000000. It took 68 seconds from click to result, including encryption and decryption.

| Step | Transaction |
| --- | --- |
| openOrder | [0x073cbd11](https://testnet.bscscan.com/tx/0x073cbd116020351466eee1c95924ff87c35c9c32b7ff3f230ea12a28cec714e7) |
| accept | [0xa460781c](https://testnet.bscscan.com/tx/0xa460781c570b1b347958a7f693e2aa72b96a235df81c70624ca8dd215a9e7a7f) |
| fund | [0xeaa422ae](https://testnet.bscscan.com/tx/0xeaa422aed1647345fef4f8288703035ec59f2330efeb552d4f06466d061511d7) |

The backend process peaked at about 216 MB of memory.

## Not yet run on testnet

- A warned order (two sellers report, a third is blocked)
- Gas comparison between a clean and a blocked `fund`
- Latency of a clean or warned order
- The backend on Render and the web app on Vercel
