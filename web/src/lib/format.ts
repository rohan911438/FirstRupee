/** Token amounts have 6 decimals. */
export const money = (units: bigint) => (Number(units) / 1e6).toFixed(2);

export function parseMoney(text: string): bigint | undefined {
  if (!/^\d{1,7}(\.\d{1,6})?$/.test(text.trim())) return;
  const [whole, part = ""] = text.trim().split(".");
  const units = BigInt(whole) * 1_000_000n + BigInt(part.padEnd(6, "0"));
  return units > 0n ? units : undefined;
}

export const short = (value: string) => (value.length > 14 ? `${value.slice(0, 6)}…${value.slice(-4)}` : value);

export const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export const ZERO_HANDLE = `0x${"0".repeat(64)}`;
export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
