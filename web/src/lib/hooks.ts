import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Address } from "viem";
import { getJob, inputKey, jobsVersion, prepare, subscribeJobs, type InputType } from "./fhe";

/** Re-renders every `ms` while `active`, for elapsed times and countdowns. */
export function useNow(active: boolean, ms = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [active, ms]);
  return now;
}

/** Reads something now and every `ms`. A failed read keeps the last good value. */
export function usePoll<T>(load: (() => Promise<T>) | undefined, key: string, ms: number) {
  const [state, setState] = useState<{ key: string; data?: T; failed: boolean }>({ key, failed: false });
  const loader = useRef(load);
  loader.current = load;

  const refresh = useCallback(async () => {
    const run = loader.current;
    if (!run) return;
    try {
      const data = await run();
      if (loader.current) setState({ key, data, failed: false });
      return data;
    } catch (error) {
      console.warn("read failed", error);
      setState((old) => ({ key, data: old.key === key ? old.data : undefined, failed: true }));
    }
  }, [key]);

  const enabled = !!load;
  useEffect(() => {
    if (!enabled) return;
    void refresh();
    if (!ms) return;
    const timer = setInterval(() => void refresh(), ms);
    return () => clearInterval(timer);
  }, [refresh, ms, enabled]);

  return { data: state.key === key ? state.data : undefined, failed: state.key === key && state.failed, refresh };
}

/** Encrypts in the background as soon as the value is known, and reports how that is going. */
export function useProof(user: Address | undefined, type: InputType, value: bigint | undefined, delay = 900) {
  useSyncExternalStore(subscribeJobs, jobsVersion);
  const key = user && value !== undefined ? inputKey(user, type, value) : undefined;
  useEffect(() => {
    if (!user || value === undefined) return;
    // Waits for typing to stop: a proof costs a lot of CPU.
    const timer = setTimeout(() => prepare(user, type, value), delay);
    return () => clearTimeout(timer);
  }, [user, type, value, delay]);
  return key ? getJob(key) : undefined;
}
