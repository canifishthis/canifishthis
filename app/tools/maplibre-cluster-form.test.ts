/**
 * (T1417) The MapLibre NATIVE view must hand both clusters' properties through `clusterReduceForm` (iOS read the bare
 * operator words as text: badges "min-max"). Reverting those two lines alone left every other test green.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("the MapLibre native view uses clusterReduceForm (T1417)", () => {
  const src = readFileSync(resolve(__dirname, "../packages/map/src/native/maplibre/View.tsx"), "utf8");
  it("the numbers' cluster", () => {
    expect(src).toContain("clusterProperties={clusterReduceForm(info.numbers.cluster.clusterProperties) as never}");
  });
  it("the access marks' cluster", () => {
    expect(src).toContain("clusterProperties={clusterReduceForm(info.access.cluster.clusterProperties) as never}");
  });
});
