# FirstRupee web demo

```
npm install
npm run dev      # http://localhost:5173
npm run lint
npm run build    # output in dist/
```

Set `VITE_API_URL` to the backend URL (see `.env.example`). Unset, or with a backend that reports `ready: false`, the app runs a labelled Preview that sends nothing.

Vercel: set the project Root Directory to `web` and add `VITE_API_URL`. Set the backend's `WEB_ORIGIN` to the Vercel URL.

"Try it yourself" lets one person play seller and buyer through `POST /api/orders`. In Preview mode the lock rule is imitated in the browser and labelled simulated. Use made-up names only.

## Third-party assets

| Asset | License |
| --- | --- |
| Instrument Serif, IBM Plex Sans, IBM Plex Mono (via Fontsource) | SIL OFL 1.1 |
| Lucide icons (`lucide-react`) | ISC |
| React, Vite | MIT |

Backgrounds and favicon are original CSS and SVG.

## Recorded run

`src/recorded.json` holds real testnet runs captured from the backend. When there is no live server, the page offers to show one. Add a scenario only with its own recording.
