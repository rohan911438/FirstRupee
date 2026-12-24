import { useState } from "react";
import { Access } from "./components/Access";
import { DemoStage } from "./components/DemoStage";
import { Hero } from "./components/Hero";
import { Limits } from "./components/Limits";
import { Twins } from "./components/Twins";
import type { Scenario } from "./data";
import { useDemo } from "./useDemo";

export function App() {
  const { mode, runs, current, busy, run, checkHealth } = useDemo();
  const [picked, setPicked] = useState<Scenario>("clean");
  const health = mode.kind === "live" ? mode.health : undefined;
  // While a run is in progress the stage follows it.
  const scenario = busy && current ? current : picked;

  return (
    <>
      <a className="skip" href="#demo">
        Skip to the demo
      </a>
      <aside className="banner" aria-label="Demo status">
        <ul aria-label="Demo conditions">
          <li>{health?.network === "local" ? "local test chain" : "BSC testnet"}</li>
          <li>test token: mock USDC</li>
          <li>simulated bank alert</li>
          <li>synthetic names</li>
          <li>not affiliated with Binance</li>
        </ul>
        {mode.kind === "preview" && (
          <p className="preview">
            <strong>Preview: simulated, nothing is sent to any chain.</strong> {mode.reason}{" "}
            {import.meta.env.VITE_API_URL && (
              <button type="button" className="link" onClick={() => void checkHealth()} disabled={busy}>
                Check again
              </button>
            )}
          </p>
        )}
      </aside>
      <Hero />
      <main>
        <DemoStage
          mode={mode}
          run={runs[scenario]}
          busy={busy}
          scenario={scenario}
          onPick={setPicked}
          onRun={(id) => void run(id)}
        />
        <Twins
          runs={runs}
          health={health}
          busy={busy || mode.kind === "checking"}
          onRunBoth={() => {
            setPicked("warned");
            void run("clean", "warned");
          }}
        />
        <Access />
      </main>
      <Limits health={health} />
    </>
  );
}
