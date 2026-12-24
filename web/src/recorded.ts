// Real BSC testnet runs, captured from the demo backend. Add a scenario only with its own recording.
import type { Run, Scenario, Step } from "./data";
import data from "./recorded.json";

export const RECORDED_EXPLORER = "https://testnet.bscscan.com";

const recordings = data as Partial<Record<Scenario, { date: string; seconds: number; steps: Step[]; result: Run["result"] }>>;

export function recordedRun(scenario: Scenario): Run | undefined {
  const found = recordings[scenario];
  if (!found) return undefined;
  const { date, seconds, steps, result } = found;
  return { scenario, status: "done", steps, result, live: true, recorded: date, startedAt: 0, endedAt: seconds * 1000 };
}
