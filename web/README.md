# FirstRupee web app

A wallet-connected dApp on BSC testnet. The visitor's browser encrypts with `@zama-fhe/sdk`, their wallet signs every transaction and read permit, and orders are read straight from chain.

```
npm ci
npm run dev       # http://localhost:5173 (isolation headers only; no CSP in development)
npm run lint
npm run build     # type check and production build in dist/
npm run preview   # http://localhost:4173 with the same headers as vercel.json
```

`VITE_API_URL` points at the faucet and bot server (unset: the hosted one). For a local server:

```
cd ../server && node --env-file=../contracts/.env src/service.mjs
cd ../web && VITE_API_URL=http://localhost:8787 npm run build && VITE_API_URL=http://localhost:8787 npm run preview
```

Two-person orders need no server. Without it a seller mints test cUSDC from their own wallet, and both sides need their own tBNB.

After a redeploy, update `src/chain/contracts.ts` from `server/deployments/bscTestnet.json` and `server/abi/`.

## Routes

| Route | Screen |
| --- | --- |
| `/` | ₹1 scroll story, who can read what, then the app: bot order, invite and new order, your orders. `/?buyer=0x…` skips the pitch |
| `/o/:id` | Order room; the role comes from the connected wallet |
| `/how` | Who can decrypt what, how each risk is handled and what is left, contracts |

## Third-party assets

| Asset | License |
| --- | --- |
| IBM Plex Sans and Mono, Figtree (Fontsource) | SIL OFL 1.1 |
| Lucide icons (`lucide-react`) | ISC |
| React, Vite, viem | MIT |
| `@zama-fhe/sdk` | See the package's licence file; check before any commercial use |

The logo (a rupee sign whose leg is a tick) is original. It is drawn in `src/components/Logo.tsx` and `public/favicon.svg`; the PNG and ICO sizes are exported from it.
