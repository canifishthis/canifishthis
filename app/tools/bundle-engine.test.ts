/** (T1411) CI's bundles job names each phone bundle's map engine from its source maps (`tools/bundle-engine.mjs`). */
import { describe, expect, it } from "vitest";
import { bundleEngines, engineFiles, testBedFiles } from "./bundle-engine.mjs";

const at = (f: string) => `/home/runner/work/app/${f}`;
describe("(T1411) a phone bundle's map engine", () => {
  it("is the engine whose files it carries; another engine's file beside them, or one missing, is named", () => {
    const mapbox = engineFiles("mapbox").map(at);
    expect(bundleEngines([at("packages/core/src/imagery.ts"), ...mapbox], "mapbox")).toEqual({ carried: ["mapbox"], missing: [] });
    expect(bundleEngines([...mapbox, at("packages/core/src/engine-imagery/maplibre.ts")], "mapbox").carried).toEqual(["maplibre", "mapbox"]);
    expect(bundleEngines([mapbox[0]!], "mapbox").missing).toEqual(["packages/core/src/engine-imagery/mapbox.ts"]);
    expect(bundleEngines(mapbox, "maplibre")).toEqual({ carried: ["mapbox"], missing: engineFiles("maplibre") });
  });

  it("(T1411 review) a bundle carrying the test bed's corridor seed is named", () => {
    expect([testBedFiles([at("packages/ui-native/src/corridors/CorridorSave.native.tsx")]),
            testBedFiles([at("packages/ui-native/src/corridors/native/bench.ts")])])
      .toEqual([[], ["packages/ui-native/src/corridors/native/bench.ts"]]);
  });
});
