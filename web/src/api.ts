import type { Run, Scenario } from "./data";

export const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") || "";

export interface Health {
  ready: boolean;
  reason?: string;
  chainId: number;
  network: "bscTestnet" | "local";
  explorer?: string;
  escrow?: string;
  guard?: string;
}

async function request<T>(path: string, timeout: number, signal: AbortSignal, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { ...init, signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]) });
  } catch {
    throw new Error("The demo server did not answer.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new Error(body?.error ?? "The demo server sent an unexpected answer.");
  return body as T;
}

// A sleeping free-tier server can take most of a minute to wake.
export const getHealth = (signal: AbortSignal) => request<Health>("/api/health", 60_000, signal);

export const startRun = (scenario: Scenario, signal: AbortSignal) =>
  request<{ runId: string }>("/api/runs", 30_000, signal, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ scenario }),
  });

export const getRun = (runId: string, signal: AbortSignal) =>
  request<Pick<Run, "status" | "steps" | "result" | "error">>(`/api/runs/${encodeURIComponent(runId)}`, 15_000, signal);

export function txUrl(health: Health | undefined, hash: string | undefined) {
  if (!health?.explorer?.startsWith("https://") || !hash || !/^0x[0-9a-fA-F]{64}$/.test(hash)) return undefined;
  return `${health.explorer.replace(/\/+$/, "")}/tx/${hash}`;
}
