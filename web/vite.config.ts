import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// The preview server sends the same headers Vercel will, read from one place.
const vercel = JSON.parse(readFileSync(new URL("./vercel.json", import.meta.url), "utf8")) as {
  headers: { headers: { key: string; value: string }[] }[];
};
const production = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));

export default defineConfig(({ mode }) => {
  // A local backend needs to be allowed by the preview's policy too.
  const api = loadEnv(mode, process.cwd()).VITE_API_URL;
  const preview = api ? { ...production, "Content-Security-Policy": production["Content-Security-Policy"].replace("connect-src 'self'", `connect-src 'self' ${new URL(api).origin}`) } : production;
  return {
    plugins: [react()],
    // Cross-origin isolation lets the FHE prover use every CPU thread. The full policy would break hot reload.
    server: { headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" } },
    preview: { headers: preview },
    // Pre-bundling breaks the SDK's worker URL in development.
    optimizeDeps: { exclude: ["@zama-fhe/sdk"] },
    worker: { format: "es" },
  };
});
