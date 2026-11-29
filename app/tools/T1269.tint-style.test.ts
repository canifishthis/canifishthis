/**
 * (T1269, the survey tint) THE DEPTH TINT, CHECKED IN THE STYLE A MAP IS HANDED — evaluated by MapLibre's own evaluator
 * (like `bank-cue.test.ts`), not only through `LakeFacts.survey(sid)`. Lives in tools/ because only this layer may import
 * the style spec (`layers.json`).
 */
import { describe, expect, it } from "vitest";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { decodeLakeFacts } from "@app/core";
import { nativeStyle } from "../packages/map/src/native-style";
import { maplibreDialect } from "../packages/map/src/native/maplibre/dialect";

const AT = { atlas: "file:///a.pmtiles", basemap: "file:///b.pmtiles" };
const base = { at: AT, theme: "light", view: "plain", modes: {}, hide: [], groups: {}, basemap: "map" as const,
               gauges: '{"type":"FeatureCollection","features":[]}' };

/**
 * THE TINT, THROUGH THE RENDERED STYLE (not only `facts.survey(sid)`): the lake fill the app hands the renderer under the
 * Depth colouring, EVALUATED by MapLibre's own evaluator with the feature-state the colouring engine sets from the release's
 * file — a lake the file marks digitised wears the survey colour, a lake it does not list wears the neutral one, in light and dark.
 */
describe("the Depth colouring tints and untints in the style a map is handed (T1269)", () => {
  const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
  /** lakes/2: sids 12 and 15 digitised, 20 a sheet (chart only). */
  const facts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 3, 12, 2, 0, 0, 0, 0, 3, 2, 0, 0, 0, 0, 5, 1, 0, 0, 0, 0]), "d768d6e135e62b99");
  type L = { id: string; type: string; "source-layer"?: string; paint?: Record<string, unknown> };
  const spec = (latest as unknown as Record<string, Record<string, unknown>>)["paint_fill"]!["fill-color"];
  const fill = (theme: string): L => {
    const { style } = nativeStyle({ ...base, theme, modes: { lake: "surveyed" } }, maplibreDialect);
    const layers = (style as unknown as { layers: L[] }).layers;
    const l = layers.find((x) => x.type === "fill" && x["source-layer"] === "lake" && x.paint?.["fill-color"] !== undefined);
    if (!l) throw new Error("no lake fill layer in the style");
    return l;
  };
  /** The fill colour MapLibre computes for a lake whose feature-state is what the engine sets for `sid` from the file. */
  const wears = (l: L, sid: number): string => {
    const label = facts.survey(sid);
    const e = createPropertyExpression(l.paint!["fill-color"], "fill-color" as never, spec as never);
    if (e.result !== "success") throw new Error(`does not parse: ${JSON.stringify(e.value)}`);
    return String(e.value.evaluate({ zoom: 12 } as never, { type: 3, properties: {} } as never,
                                    (label ? { survey: label } : {}) as never));
  };

  it("digitised lakes wear their own colour, a chart-only lake another, a lake the file does not list the neutral one", () => {
    for (const theme of ["light", "dark"]) {
      const l = fill(theme);
      const [digitised, digitised2, sheet, unlisted] = [12, 15, 20, 13].map((sid) => wears(l, sid));
      expect([theme, digitised === digitised2, digitised !== unlisted, sheet !== unlisted, sheet !== digitised])
        .toEqual([theme, true, true, true, true]);
    }
  });

  it("the switch off (a file with no survey value): every lake wears the neutral colour again", () => {
    const off = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 0]), "d768d6e135e62b99");
    const l = fill("light");
    const wornOff = [12, 15, 20].map((sid) => {
      const e = createPropertyExpression(l.paint!["fill-color"], "fill-color" as never, spec as never);
      if (e.result !== "success") throw new Error("does not parse");
      const label = off.survey(sid);
      return String(e.value.evaluate({ zoom: 12 } as never, { type: 3, properties: {} } as never, (label ? { survey: label } : {}) as never));
    });
    expect(new Set([...wornOff, wears(l, 13)]).size).toBe(1);
  });
});
