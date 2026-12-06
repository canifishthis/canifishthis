/** (T1411, T1433) CI's bundles job checks each phone bundle's map from its source maps (`tools/bundle-engine.mjs`). */
import { describe, expect, it } from "vitest";
import { PHONE_MAP, WEB_MAP, phoneMap, testBedFiles } from "./bundle-engine.mjs";

const at = (f: string) => `/home/runner/work/app/${f}`;
describe("(T1433) a phone bundle's map", () => {
  it("is the phone's (Mapbox and its imagery); a phone file missing, or a web map file carried, is named", () => {
    const phone = PHONE_MAP.map(at);
    expect(phoneMap([at("packages/core/src/imagery.ts"), ...phone])).toEqual({ missing: [], web: [] });
    expect(phoneMap([...phone, at("packages/core/src/engine-imagery/index.web.ts")]))
      .toEqual({ missing: [], web: ["packages/core/src/engine-imagery/index.web.ts"] });
    expect(phoneMap([phone[0]!]).missing).toEqual(["packages/map/src/native/mapbox/setup.ts",
                                                   "packages/core/src/engine-imagery/index.native.ts"]);
    expect(phoneMap(WEB_MAP.map(at))).toEqual({ missing: PHONE_MAP, web: WEB_MAP });
  });

  it("(T1411 review) a bundle carrying the test bed's corridor seed is named", () => {
    expect([testBedFiles([at("packages/ui-native/src/corridors/CorridorSave.native.tsx")]),
            testBedFiles([at("packages/ui-native/src/corridors/native/bench.ts")])])
      .toEqual([[], ["packages/ui-native/src/corridors/native/bench.ts"]]);
  });
});
