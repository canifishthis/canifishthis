/**
 * T1269 — THE DEPTH LINES, AS THE STYLE DRAWS THEM.
 *
 * The atlas carries lake depth lines in the source layer `depth_contour` (attributes `item`, `depth_m` in metres, `index`
 * on every 10 m line). The OLD source layer `contour` stays empty for ever: installed 0.9.0 apps draw it with no numbers
 * and no credit, so no 0.10.0 layer may read it. Pinned here: the layers, their zoom ladder, the filter that splits index
 * lines from the rest (for `index` as a boolean or as 1, absent on the rest), the number written along the line with its
 * unit, and the web style. The phone's composed style is held by style-golden.test.ts.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createExpression, featureFilter } from "@maplibre/maplibre-gl-style-spec";
import { runtimeStyle } from "@app/map";
import { PMTILES } from "../packages/map/src/tile-access";

const style = JSON.parse(readFileSync(new URL("../packages/map/style/style.json", import.meta.url), "utf8")) as
  { layers: { id: string; "source-layer"?: string; minzoom?: number; filter?: unknown; layout: Record<string, unknown> }[] };
const L = (id: string) => style.layers.find((l) => l.id === id)!;
const WEB = { atlas: "https://tiles.example.invalid/atlas.pmtiles", basemap: "https://tiles.example.invalid/basemap.pmtiles",
              outside: "https://tiles.example.invalid/bc_outside.geojson", assets: "https://tiles.example.invalid/map-assets/" };

const keeps = (id: string, props: Record<string, unknown>) =>
  (featureFilter(L(id).filter as never, `layers.${id}.filter`).filter as (g: unknown, f: unknown) => boolean)({ zoom: 14 }, { type: 2, properties: props, geometry: [] });

describe("(T1269) depth lines in the style", () => {
  it("the four layers read depth_contour and none reads the old `contour` source layer", () => {
    for (const id of ["contour", "contour_index", "contour__label", "contour_index__label"]) expect(L(id)["source-layer"]).toBe("depth_contour");
    expect(style.layers.filter((l) => l["source-layer"] === "contour")).toEqual([]);
  });

  it("both line layers start at z8, the bands' zoom (the tiles thin by zoom: index lines from z8, the rest from z12-13); the numbers start at z12 (10 m lines) and z13 (the rest)", () => {
    expect([L("contour_index").minzoom, L("contour").minzoom]).toEqual([8, 8]);
    expect([L("contour_index__label").minzoom, L("contour__label").minzoom]).toEqual([12, 13]);
  });

  it("no filter or zoom rule reads a depth value: the tiles decide what a zoom carries (a feet chart's lines are 3.048 m, 15.24 m)", () => {
    for (const id of ["contour", "contour_index", "contour__label", "contour_index__label"]) {
      const f = JSON.stringify(L(id).filter);
      expect(f, id).not.toMatch(/"%"|mod|floor|round/);
      // the only property a line or its label is filtered on besides `depth_m` being there is `index`
      expect([...f.matchAll(/\["get","([a-z_]+)"\]/g)].map((m) => m[1]).filter((k) => k !== "index" && k !== "depth_m"), id).toEqual([]);
      expect(f.includes('"depth_m"') ? f.match(/\["has","depth_m"\]/) : true, id).not.toBeNull();
    }
  });

  it("an index line is `index` true or 1; every other line is the one with none (absent, false or 0)", () => {
    for (const index of [true, 1]) {
      expect([keeps("contour_index", { index, depth_m: 10 }), keeps("contour", { index, depth_m: 10 })]).toEqual([true, false]);
    }
    for (const props of [{ depth_m: 5 }, { index: false, depth_m: 5 }, { index: 0, depth_m: 5 }, { index: null, depth_m: 5 }])
      expect([keeps("contour_index", props), keeps("contour", props)]).toEqual([false, true]);
    // a label needs the number
    expect(featureFilter(L("contour__label").filter as never, "layers.contour__label.filter").filter({ zoom: 14 }, { type: 2, properties: { index: 0 }, geometry: [] } as never)).toBe(false);
  });

  it("(T1293) the label is metres AND feet, whole composed string: 3.048 -> \"3 m / 10 ft\", 15.24 -> \"15.2 m / 50 ft\", 10 -> \"10 m / 33 ft\", 12.5 -> \"12.5 m / 41 ft\", 99.06 -> \"99.1 m / 325 ft\"", () => {
    for (const id of ["contour_index__label", "contour__label"]) {
      const e = createExpression(L(id).layout["text-field"] as never, `layers.${id}.layout.text-field`);
      if (e.result !== "success") throw new Error("text-field does not parse");
      const at = (depth_m: number) => e.value.evaluate({ zoom: 14 }, { type: 2, properties: { depth_m }, geometry: [] } as never);
      expect([3.048, 15.24, 10, 12.5, 99.06].map(at), id).toEqual(["3 m / 10 ft", "15.2 m / 50 ft", "10 m / 33 ft", "12.5 m / 41 ft", "99.1 m / 325 ft"]);
      expect(L(id).layout["symbol-placement"]).toBe("line");
    }
  });

  it("the composed web style carries the four from the atlas (the phone's is held by style-golden.test.ts, every view and theme)", () => {
    const web = runtimeStyle(WEB, "light", {}, PMTILES).layers as { id: string; source?: string; "source-layer"?: string }[];
    for (const id of ["contour", "contour_index", "contour__label", "contour_index__label"])
      expect(web.find((l) => l.id === id), id).toMatchObject({ source: "atlas", "source-layer": "depth_contour" });
  });
});
