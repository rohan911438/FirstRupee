# Demo backend

Runs the three demo scenarios with testnet wallets so a judge needs no wallet. It holds those wallets' keys and decrypts on the buyer's behalf, and the web app says so.

- `GET /api/health`, `POST /api/runs {"scenario":"clean|warned|mismatch"}`, `GET /api/runs/:id`
- Env: `SELLER_A_KEY`, `SELLER_B_KEY`, `SELLER_C_KEY`, `BUYER_KEY`, `WEB_ORIGIN`, `DAILY_LIMIT`, optional `RPC_URL`, `PORT`
- Needs `deployments/bscTestnet.json` (written by `contracts/scripts/deploy.mjs`)
- `MIN_GAS_TBNB` (default 0.0015): below this balance on `SELLER_C` or `BUYER` the server reports not ready.
- Before judging: the sellers' operator approval lasts 60 days from setup and warnings last 90, so rerun `deploy.mjs` and the seed after that. Top up `SELLER_C` and `BUYER` with test gas.
- After each deployment, make the encrypted inputs and commit them: `node --env-file=../contracts/.env src/make-pool.mjs 15`. The hosted server cannot make proofs on a free plan.
- After deployment, once: `node --env-file=../contracts/.env src/seed.mjs`
- Local run: `node --env-file=../contracts/.env src/server.mjs`
