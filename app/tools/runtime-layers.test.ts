/**
 * (T1074) AGENTS rule 28 names the runtime map layers: the style a map is handed holds, besides `layers.source.json`'s
 * layers, a fixed set built at run time (feature-state overlays such as `stream-closed`, the issue stripe and the one-bank
 * cue, which the source DSL cannot express; the trace, selection, credit and town layers), and a few files add a layer to
 * a live map. A NEW one fails here until it is listed and said in rule 28 (owner-visible rule, no unnoticed layer).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runtimeStyle } from "../packages/map/src/runtime-style";
import { PMTILES } from "../packages/map/src/tile-access";
import { themeNames } from "../packages/map/src/style";
import style from "../packages/map/style/style.json";

/** every layer `runtimeStyle` builds that `style.json` (the build of `layers.source.json`) does not hold, the basemap's aside */
const RUNTIME_LAYERS = [
  "background", "basemap-wash", "credit-depth", "credit-obstacles", "credit-places", "credit-runs", "credit-salmon", "credit-stocking",
  "lake-age-edge", "lake-age-stripes", "lake-gear-bait", "lake-gear-fly", "lake-names", "lake-veil", "outside", "outside-bc", "region-band", "region-names",
  "river-place-marks", "river-places", "selection-casing", "selection-glow", "selection-ring-lake", "selection-ring-wetland",
  "stream-age", "stream-bank-cue-l", "stream-bank-cue-r", "stream-bank-l", "stream-bank-r", "stream-closed", "stream-gear-bait",
  "stream-gear-bait-bank", "stream-gear-fly", "stream-gear-fly-bank", "stream-heavy", "stream-issue-casing",
  "stream-issue-stripe", "stream-noaccess", "stream-nobaseline", "stream-runs-pass", "stream-salmon-casing",
  "town-dots", "town-names", "trace-arrows", "trace-gauge", "trace-gauge-halo", "trace-here", "trace-here-label",
  "trace-here-ring", "trace-join", "trace-join-label", "trace-label", "trace-line-down", "trace-line-up", "trace-name",
  "trace-share", "water-copy-casing", "water-copy-fill", "water-copy-line",
];
/** the files that `addLayer` onto a live map (a marker set, the me dot, the info pins, the salmon circles, the stocked lakes, a scanned depth chart, a theme change) */
const ADD_LAYER_FILES = ["markers.ts", "restyle.ts", "useInfo.ts", "useMe.ts", "useSalmonCircles.ts", "useScan.ts", "useStockedMarks.ts"];

describe("the runtime map layers are the listed ones (T1074, AGENTS 28)", () => {
  it("runtimeStyle builds no layer outside style.json and the list", () => {
    const inSource = new Set((style as unknown as { layers: { id: string }[] }).layers.map((l) => l.id));
    const found = new Set<string>();
    for (const theme of themeNames()) for (const mode of ["", "salmon", "standing", "profile", "runs"]) {
      const s = runtimeStyle({ atlas: "a.pmtiles", basemap: "b.pmtiles", outside: "o.geojson" } as never, theme,
                             mode ? { stream: mode } : {}, PMTILES) as unknown as { layers: { id: string; source?: string }[] };
      for (const l of s.layers) if (!inSource.has(l.id) && l.source !== "basemap") found.add(l.id);
    }
    expect([...found].sort()).toEqual([...RUNTIME_LAYERS].sort());
  });

  it("only the listed files add a layer to a live map", () => {
    const root = join(__dirname, "../packages/map/src");
    const files: string[] = [];
    const walk = (d: string) => { for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && /\.addLayer\(/.test(readFileSync(p, "utf8"))) files.push(f);
    } };
    walk(root);
    expect(files.sort()).toEqual([...ADD_LAYER_FILES].sort());
  });
});
