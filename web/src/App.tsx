import { useState } from "react";
import { Access } from "./components/Access";
import { DemoStage } from "./components/DemoStage";
import { Hero } from "./components/Hero";
import { Limits } from "./components/Limits";
import { SectionNav } from "./components/SectionNav";
import { TryIt } from "./components/TryIt";
import { Twins } from "./components/Twins";
import type { Scenario } from "./data";
import { useDemo } from "./useDemo";
import { useOrder } from "./useOrder";
import { useReveal } from "./useReveal";

export function App() {
  const { mode, runs, current, busy, run, replay, checkHealth } = useDemo();
  const [picked, setPicked] = useState<Scenario>("clean");
  const health = mode.kind === "live" ? mode.health : undefined;
  const order = useOrder(mode.kind === "live");
  useReveal();
  // While a run is in progress the stage follows it.
  const scenario = busy && current ? current : picked;

  return (
    <>
      <a className="skip" href="#demo">
        Skip to the demo
      </a>
      <aside className="banner" aria-label="Demo status">
        <ul aria-label="Demo conditions">
          <li>
            {mode.kind === "preview" ? "preview: no chain" : mode.kind === "checking" ? "checking server" : health?.network === "local" ? "local test chain" : "BSC testnet"}
          </li>
          <li>test token: mock USDC</li>
          <li>simulated bank alert</li>
          <li>synthetic names</li>
          <li>not affiliated with Binance</li>
        </ul>
        {mode.kind === "preview" && (
          <p className="preview">
            <strong>Preview: simulated, nothing is sent to any chain.</strong> {mode.reason}{" "}
            {import.meta.env.VITE_API_URL && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  order.reset();
                  void checkHealth();
                }}
                disabled={busy || order.busy}
              >
                Check again
              </button>
            )}
          </p>
        )}
      </aside>
      <Hero />
      <SectionNav running={{ demo: busy, try: order.busy }} />
      <main>
        <DemoStage
          mode={mode}
          run={runs[scenario]}
          runs={runs}
          busy={busy}
          blocked={order.busy}
          scenario={scenario}
          onPick={setPicked}
          onRun={(id) => void run(id)}
          onReplay={replay}
        />
        <Twins
          runs={runs}
          health={health}
          busy={busy || order.busy || mode.kind === "checking"}
          ownOrderBusy={order.busy}
          onReplayBoth={() => {
            replay("clean");
            replay("warned");
          }}
          onRunBoth={() => {
            setPicked("warned");
            void run("clean", "warned");
          }}
        />
        <TryIt mode={mode} order={order} blocked={busy || mode.kind === "checking"} />
        <Access />
      </main>
      <Limits health={health} />
    </>
  );
}
