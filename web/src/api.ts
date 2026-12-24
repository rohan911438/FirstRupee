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

export class ApiError extends Error {
  status: number | undefined;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, timeout: number, signal: AbortSignal, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { ...init, signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]) });
  } catch {
    throw new ApiError("The demo server did not answer.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new ApiError(body?.error ?? "The demo server sent an unexpected answer.", response.status);
  return body as T;
}

// A sleeping free-tier server can take most of a minute to wake.
export const getHealth = (signal: AbortSignal) => request<Health>("/api/health", 60_000, signal);

const post = <T>(path: string, body: object, signal: AbortSignal) =>
  request<T>(path, 30_000, signal, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const startRun = (scenario: Scenario, signal: AbortSignal) => post<{ runId: string }>("/api/runs", { scenario }, signal);

/** A synthetic payer: a made-up name and four digits. */
export interface Payer {
  name: string;
  digits: string;
}

export type OrderAction = "fund" | "paid" | "release" | "report";

export const createOrder = (payer: Payer, signal: AbortSignal) => post<{ orderId: string; runId: string }>("/api/orders", { payer }, signal);

export const orderAction = (orderId: string, action: OrderAction, payer: Payer | undefined, signal: AbortSignal) =>
  post<{ runId: string }>(`/api/orders/${encodeURIComponent(orderId)}/${action}`, payer ? { payer } : {}, signal);

export const getRun = (runId: string, signal: AbortSignal) =>
  request<Pick<Run, "status" | "steps" | "result" | "error">>(`/api/runs/${encodeURIComponent(runId)}`, 15_000, signal);

export function txUrl(health: Health | undefined, hash: string | undefined) {
  if (!health?.explorer?.startsWith("https://") || !hash || !/^0x[0-9a-fA-F]{64}$/.test(hash)) return undefined;
  return `${health.explorer.replace(/\/+$/, "")}/tx/${hash}`;
}
