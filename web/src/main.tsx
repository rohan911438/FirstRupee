import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-ext-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-ext-600.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-ext-500.css";
import "@fontsource/figtree/latin-700.css";
import "@fontsource/figtree/latin-ext-700.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ServerProvider } from "./lib/health";
import { WalletProvider } from "./lib/wallet";
import "./tokens.css";
import "./styles.css";
import "./motion.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WalletProvider>
      <ServerProvider>
        <App />
      </ServerProvider>
    </WalletProvider>
  </StrictMode>,
);
