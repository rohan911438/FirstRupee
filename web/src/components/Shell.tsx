import { Wallet } from "lucide-react";
import { useState, type ReactNode } from "react";
import { addressUrl } from "../chain/client";
import { ADDRESSES } from "../chain/contracts";
import { short } from "../lib/format";
import { Link, usePath } from "../lib/router";
import { useWallet } from "../lib/wallet";
import { Logo } from "./Logo";
import { Button } from "./ui";

function WalletButton() {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  if (!wallet.account) {
    return (
      <Button onClick={() => void wallet.connect()} loading={wallet.busy} disabled={!wallet.provider}>
        <Wallet size={18} aria-hidden />
        <span className="wallet-label">{wallet.provider ? "Connect" : "No wallet"}</span>
        <span className="sr"> wallet</span>
      </Button>
    );
  }
  if (wallet.wrongChain) {
    return (
      <Button onClick={() => void wallet.switchChain()} loading={wallet.busy}>
        Switch network
      </Button>
    );
  }
  return (
    <div className="wallet" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <Button aria-expanded={open} onClick={() => setOpen(!open)}>
        <Wallet size={18} aria-hidden />
        <span className="mono">{short(wallet.account)}</span>
      </Button>
      {open && (
        <div className="menu">
          <a href={addressUrl(wallet.account)} target="_blank" rel="noreferrer">
            View on BscScan
          </a>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              wallet.disconnect();
            }}
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePath();
  const wallet = useWallet();
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="wrap top-row">
          <Link to="/" className="brand">
            <Logo />
            FirstRupee
          </Link>
          <nav aria-label="Main">
            <Link to="/how" aria-current={path === "/how" ? "page" : undefined}>
              Privacy and limits
            </Link>
          </nav>
          <span className="net">BSC testnet</span>
          <WalletButton />
        </div>
        {wallet.error && (
          <p className="wrap wallet-error" role="alert">
            {wallet.error}
          </p>
        )}
      </header>
      <main id="main" className="wrap" tabIndex={-1}>
        {children}
      </main>
      <footer className="foot">
        <div className="wordmark" aria-hidden />
        <div className="wrap foot-row">
          <p>Test tokens, made-up names, not affiliated with Binance.</p>
          <p className="foot-links">
            <Link to="/how">Who can read what</Link>
            <a href={addressUrl(ADDRESSES.escrow)} target="_blank" rel="noreferrer">
              Escrow contract
            </a>
            <a href={addressUrl(ADDRESSES.guard)} target="_blank" rel="noreferrer">
              Warning guard
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
