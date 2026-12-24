// The injected EIP-1193 wallet, with no connector library and no project id.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createWalletClient, custom, getAddress, numberToHex, type Address, type EIP1193Provider } from "viem";
import { chain, EXPLORER, RPC_URL } from "../chain/client";

interface Announced {
  info: { uuid: string; name: string };
  provider: EIP1193Provider;
}

interface Wallet {
  provider?: EIP1193Provider;
  /** Installed wallets, when more than one announces itself. */
  choices: Announced[];
  account?: Address;
  chainId?: number;
  wrongChain: boolean;
  busy: boolean;
  error?: string;
  connect: (provider?: EIP1193Provider) => Promise<void>;
  switchChain: () => Promise<void>;
  disconnect: () => void;
}

const Context = createContext<Wallet | null>(null);
const FLAG = "firstrupee:connected";

const code = (error: unknown) => (error as { code?: number })?.code;

export function WalletProvider({ children }: { children: ReactNode }) {
  const [announced, setAnnounced] = useState<Announced[]>([]);
  const [picked, setPicked] = useState<EIP1193Provider>();
  const [account, setAccount] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const injected = (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
  const provider = picked ?? injected ?? announced[0]?.provider;

  useEffect(() => {
    const onAnnounce = (event: Event) => {
      const detail = (event as CustomEvent<Announced>).detail;
      setAnnounced((list) => (list.some((w) => w.info.uuid === detail.info.uuid) ? list : [...list, detail]));
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    return () => window.removeEventListener("eip6963:announceProvider", onAnnounce);
  }, []);

  useEffect(() => {
    if (!provider) return;
    const onAccounts = (accounts: string[]) => setAccount(accounts[0] ? getAddress(accounts[0]) : undefined);
    const onChain = (id: string) => setChainId(Number(id));
    provider.on?.("accountsChanged", onAccounts);
    provider.on?.("chainChanged", onChain);
    void provider.request({ method: "eth_chainId" }).then((id) => onChain(id as string), () => {});
    // Reconnect quietly after a reload; this never opens a wallet prompt.
    if (localStorage.getItem(FLAG)) void provider.request({ method: "eth_accounts" }).then((a) => onAccounts(a as string[]), () => {});
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [provider]);

  const switchTo = useCallback(async (target: EIP1193Provider) => {
    const chainHex = numberToHex(chain.id);
    try {
      await target.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainHex }] });
    } catch (switchError) {
      if (code(switchError) === 4001) throw switchError;
      await target.request({
        method: "wallet_addEthereumChain",
        params: [
          { chainId: chainHex, chainName: "BSC Testnet", nativeCurrency: chain.nativeCurrency, rpcUrls: [RPC_URL], blockExplorerUrls: [EXPLORER] },
        ],
      });
    }
    setChainId(Number(await target.request({ method: "eth_chainId" })));
  }, []);

  const attempt = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      setError(code(e) === 4001 ? "You rejected the request in your wallet. Nothing was sent." : "The wallet did not answer. Open it and try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  const connect = useCallback(
    (chosen?: EIP1193Provider) =>
      attempt(async () => {
        const target = chosen ?? provider;
        if (!target) return;
        if (chosen) setPicked(() => chosen);
        const accounts = (await target.request({ method: "eth_requestAccounts" })) as string[];
        if (!accounts[0]) return;
        localStorage.setItem(FLAG, "1");
        setAccount(getAddress(accounts[0]));
        const current = Number(await target.request({ method: "eth_chainId" }));
        setChainId(current);
        if (current !== chain.id) await switchTo(target);
      }),
    [attempt, provider, switchTo],
  );

  const value = useMemo<Wallet>(
    () => ({
      provider,
      choices: announced,
      account,
      chainId,
      wrongChain: !!account && chainId !== chain.id,
      busy,
      error,
      connect,
      switchChain: () => attempt(async () => void (provider && (await switchTo(provider)))),
      disconnect: () => {
        localStorage.removeItem(FLAG);
        setAccount(undefined);
      },
    }),
    [provider, announced, account, chainId, busy, error, connect, attempt, switchTo],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useWallet() {
  const wallet = useContext(Context);
  if (!wallet) throw new Error("WalletProvider is missing");
  return wallet;
}

export const walletClientFor = (provider: EIP1193Provider, account: Address) =>
  createWalletClient({ account, chain, transport: custom(provider) });
