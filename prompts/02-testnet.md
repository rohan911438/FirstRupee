# BSC testnet round trip

## Goal
Prove the design on chain 97 before building any screen.

## Context
Local mocks do not prove relayer, decryption or `FHE.isIn` behaviour on testnet.
Official cUSDCMock: `0xbD875FBC6048461f703691793049Da082CeF9e78`. Check it against Zama's docs before use.

## Tasks
- Read the key from `.env` (a new wallet used only for testnet).
- Deploy both contracts, approve the escrow as consumer, add three sellers.
- Mint and wrap the mock USDC, set the escrow as operator, run one clean and one warned order.
- Decrypt the locked amount through `@zama-fhe/sdk` with the `bscTestnet` preset.
- Verify the contracts on BscScan. Record transaction links and latency.

## Constraints
Free test BNB only. No mainnet. Stop and report if the relayer fails; do not fake a result.

## Done when
A clean order decrypts to the full amount, a warned one to zero, and the two transactions have been compared on the explorer.

## Tests
A script that runs both orders and exits non-zero on a wrong amount.
