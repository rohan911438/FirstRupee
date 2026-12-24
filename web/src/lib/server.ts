// The server only hands out test funds and plays the labelled bot. It never sees a plaintext value.
import type { Address, Hex } from "viem";
import type { Proof } from "./fhe";

export const API = ((import.meta.env.VITE_API_URL as string | undefined) || "https://firstrupee-server.onrender.com").replace(/\/+$/, "");

export interface Health {
  ready: boolean;
  reason?: string;
  escrow?: Address;
  botBuyer?: Address;
  botSeller?: Address;
}

export interface Auth {
  address: Address;
  expires: number;
  signature: Hex;
}

async function request<T>(path: string, timeout: number, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      signal: AbortSignal.timeout(timeout),
      ...(body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("The demo server did not answer. It may be waking up; try again in a minute.");
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || !json) throw new Error(json?.error ?? "The demo server sent an unexpected answer.");
  return json as T;
}

// A sleeping free-tier server can take most of a minute to wake.
export const getHealth = () => request<Health>("/api/health", 75_000);

export const authMessage = (address: string, expires: number) =>
  `FirstRupee testnet demo\nAddress: ${address}\nExpires: ${expires}`;

const KEY = "firstrupee:auth:";

/** A signature made earlier in this tab, if it still has a few minutes left. */
export function savedAuth(address: Address): Auth | undefined {
  try {
    const auth = JSON.parse(sessionStorage.getItem(KEY + address.toLowerCase()) ?? "null") as Auth | null;
    return auth && auth.expires > Date.now() / 1000 + 180 ? auth : undefined;
  } catch {
    return;
  }
}

export const saveAuth = (auth: Auth) => sessionStorage.setItem(KEY + auth.address.toLowerCase(), JSON.stringify(auth));
export const clearAuth = (address: Address) => sessionStorage.removeItem(KEY + address.toLowerCase());

export const fundMe = (auth: Auth, role: "buyer" | "seller") =>
  request<{ gasTx?: Hex; tokenTx?: Hex }>("/api/fund-me", 150_000, { auth, role });

export const botOpen = (auth: Auth, input: Proof) =>
  request<{ orderId: string; tx: Hex }>("/api/bot/open", 150_000, { auth, ...input });

export type BotAction = "accept" | "fund" | "markPaid" | "concede" | "release" | "cancel";

export const botAction = (auth: Auth, orderId: bigint, action: BotAction, input?: Proof) =>
  request<{ tx: Hex }>(`/api/bot/${orderId}/${action}`, 150_000, { auth, ...input });
