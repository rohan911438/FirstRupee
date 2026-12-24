# Demo service

Hands a visitor's wallet test funds and runs the counterparty bot for people trying the app alone. It never encrypts, decrypts or sees a value: encrypted inputs are made in the visitor's browser for the bot's address. Two people can trade without it.

| Endpoint | Does |
| --- | --- |
| `GET /api/health` | Readiness, contract and bot addresses |
| `POST /api/fund-me` | Sends 0.001 tBNB to an empty wallet; for a seller also 5,000 test cUSDC |
| `POST /api/bot/open` | Bot seller opens an order for the caller |
| `POST /api/bot/:id/:action` | `accept`, `markPaid`, `concede` as bot buyer; `fund`, `release`, `cancel` as bot seller |

Every POST is signed by the visitor's wallet, is rate limited, and may act only on an order between that wallet and the bot.

- Env: `FAUCET_KEY`, `BOT_SELLER_KEY` (bot seller), `BUYER_KEY` (bot buyer), `WEB_ORIGIN`, optional `PORT`. The deployer key is never put on the host.
- Needs `deployments/bscTestnet.json` (written by `contracts/scripts/deploy.mjs`).
- Below 0.0012 tBNB on any of the three wallets the service reports not ready. Top them up before judging.
- After deployment, once: `node --env-file=../contracts/.env src/seed.mjs` (needs the two warning sellers' keys), then `node scripts/confirm-warnings.mjs` in `contracts/` so the admin confirms them.
- Local run: `node --env-file=../contracts/.env src/service.mjs`
