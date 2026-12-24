import { existsSync, readFileSync } from "node:fs";

export function artifact(name, folder = "") {
  const path = new URL(`../artifacts/contracts/${folder}${name}.sol/${name}.json`, import.meta.url);
  if (!existsSync(path)) throw new Error("Run npm run build first");
  return JSON.parse(readFileSync(path, "utf8"));
}
