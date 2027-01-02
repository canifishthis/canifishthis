/** (T2211) On the Runs map a lake wears its run's colour whole, as the key shows it; on every other map its fill keeps its own strength. */
import { expect, it } from "vitest";
import { paintFor } from "./paint";
import { resolveTheme } from "./style";

it.each(["light", "dark", "cvd"])("lakes in runs are whole, %s", (theme) => {
  // the strength stands inside the fade of a water's other parts: [strength, 0.25]
  const t = resolveTheme(theme), at = (layer: string, mode: string) => JSON.stringify(paintFor(layer, mode, t)["fill-opacity"]);
  for (const layer of ["lake", "lake_flowing"]) {
    expect(at(layer, "runs")).toContain('["*",1,0.25],1]');
    for (const m of ["plain", "salmon", "profile"]) expect(at(layer, m)).toContain(`["*",${t["opacity.lake"]},0.25],${t["opacity.lake"]}]`);
  }
});
