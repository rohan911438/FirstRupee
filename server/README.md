# Demo backend

Runs the three demo scenarios with testnet wallets so a judge needs no wallet. It holds those wallets' keys and decrypts on the buyer's behalf, and the web app says so.

- `GET /api/health`, `POST /api/runs {"scenario":"clean|warned|mismatch"}`, `GET /api/runs/:id`
- Env: `SELLER_A_KEY`, `SELLER_B_KEY`, `SELLER_C_KEY`, `BUYER_KEY`, `WEB_ORIGIN`, `DAILY_LIMIT`, optional `RPC_URL`, `PORT`
- Needs `deployments/bscTestnet.json` (written by `contracts/scripts/deploy.mjs`)
- After deployment, once: `node --env-file=../contracts/.env src/seed.mjs`
- Local run: `node --env-file=../contracts/.env src/server.mjs`
