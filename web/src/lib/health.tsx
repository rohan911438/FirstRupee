import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { same } from "./format";
import { ADDRESSES } from "../chain/contracts";
import { getHealth, type Health } from "./server";

export interface Server {
  status: "checking" | "ready" | "down";
  reason?: string;
  health?: Health;
  retry: () => void;
}

const Context = createContext<Server>({ status: "checking", retry: () => {} });
export const useServer = () => useContext(Context);

export function ServerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<Server, "retry">>({ status: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const down = (reason: string) => {
      if (!alive) return;
      setState({ status: "down", reason });
      timer = setTimeout(() => setAttempt((n) => n + 1), 30_000);
    };
    getHealth().then(
      (health) => {
        if (!alive) return;
        if (!health.ready) down(health.reason ?? "The demo bot is not available.");
        else if (!health.botBuyer || !health.botSeller || !same(health.escrow, ADDRESSES.escrow)) down("The demo bot runs an older version.");
        else setState({ status: "ready", health });
      },
      (error: Error) => down(error.message),
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: "checking" });
    setAttempt((n) => n + 1);
  };
  return <Context.Provider value={{ ...state, retry }}>{children}</Context.Provider>;
}
