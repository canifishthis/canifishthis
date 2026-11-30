/**
 * T1307 B — A CHARTED LAKE SHOWS ITS COLOUR OR ITS BANDS AT EVERY ZOOM, NEVER NEITHER, NEVER A FADE BETWEEN (owner 2026-11-29: "the color
 * disappears before chart is visible").
 *
 * Under the Depth colouring a charted lake's fill is cleared where its colour bands begin (`depth_band`'s minzoom). The clear was an
 * `interpolate` from `from - 0.001` to `from`; MapLibre builds a paint value that reads feature-state per integer zoom and blends the two
 * levels round the camera, so the colour thinned over the whole zoom below the bands (0.6 at z10, 0.15 at z10.75) and was gone before they
 * drew. It is a `step` now.
 *
 * WHAT GUARDS WHAT. The blend between integer zooms is the renderer's; MapLibre's evaluator (used by the sweep below) holds the colour
 * under an interpolate too, so THE SWEEP CANNOT FAIL if the step goes back to a ramp. The guard against that is the strict shape check: the
 * expression is one outermost zoom `step` with exactly one stop, at exactly the bands' zoom, the held value below it and 0 from it, so any
 * smooth ramp fails there. The sweep (zooms 0-22 in quarters, every theme, fill and shore) pins the values the step yields.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { resolveTheme } from "@app/map";
import { paintFor } from "../packages/map/src/paint";

const style = JSON.parse(readFileSync(new URL("../packages/map/style/style.json", import.meta.url), "utf8")) as
  { layers: { id: string; minzoom?: number }[] };
const BANDS_FROM = style.layers.find((l) => l.id === "depth_band")!.minzoom!;
const THEMES = ["light", "dark", "cvd"];
const ZOOMS = Array.from({ length: 22 * 4 + 1 }, (_, i) => i / 4);

function at(expr: unknown, group: "paint_fill" | "paint_line", prop: string, zoom: number, state: Record<string, unknown>): number {
  const spec = (latest as unknown as Record<string, Record<string, unknown>>)[group]![prop];
  const e = createPropertyExpression(expr as never, prop as never, spec as never);
  if (e.result !== "success") throw new Error(`does not parse: ${JSON.stringify(e.value)}`);
  return e.value.evaluate({ zoom } as never, { type: 3, properties: {} } as never, state as never) as number;
}

describe("(T1307) the colour holds until the bands draw", () => {
  it("the bands begin at z8, where the tiles' depth bands and index lines begin (T1296, owner: depth tiles from z8)", () => {
    expect(BANDS_FROM).toBe(8);
  });

  it("ONE zoom for the whole depth look: the depth lines and the hatch start where the bands do, and the lake's clear is read from the bands' layer", () => {
    for (const id of ["contour", "contour_index", "lake_uncharted"])
      expect([id, style.layers.find((l) => l.id === id)!.minzoom], id).toEqual([id, BANDS_FROM]);
    const src = JSON.parse(readFileSync(new URL("../packages/map/style/layers.source.json", import.meta.url), "utf8")) as
      { layers: { id: string; clearIn?: { whereDrawn: string }; outline?: { clearIn?: { whereDrawn: string } } }[] };
    const lake = src.layers.find((l) => l.id === "lake")!;
    expect([lake.clearIn?.whereDrawn, lake.outline?.clearIn?.whereDrawn]).toEqual(["depth_band", "depth_band"]);
  });

  for (const t of THEMES)
    for (const [id, group, prop] of [["lake", "paint_fill", "fill-opacity"], ["lake__edge", "paint_line", "line-opacity"]] as const)
      it(`${t} ${id}: a charted lake wears its colour below the bands' zoom and none from it, at every zoom 0-22, never a fraction`, () => {
        const tk = resolveTheme(t);
        const expr = paintFor(id, "surveyed", tk)[prop];
        const held = at(paintFor(id, "plain", tk)[prop] ?? 1, group, prop, 5, {});
        expect(held, "the colour has a strength to hold").toBeGreaterThan(0);
        const seen = ZOOMS.map((z) => [z, at(expr, group, prop, z, { survey: "digitised" })] as const);
        for (const [z, v] of seen) expect([z, v], `z${z}`).toEqual([z, z < BANDS_FROM ? held : 0]);
        // colour or bands, at every zoom: the fill is drawn, or the bands are
        for (const [z, v] of seen) expect(v > 0 || z >= BANDS_FROM, `z${z}`).toBe(true);
        // every other lake keeps its fill and shore at every zoom
        for (const state of [{ survey: "sheet" }, {}]) for (const z of ZOOMS) expect(at(expr, group, prop, z, state), `${JSON.stringify(state)} z${z}`).toBe(held);
      });

  it("the clear is ONE outermost zoom STEP, at exactly the bands' zoom: the held value below it, 0 from it (a smooth ramp fails here)", () => {
    for (const t of THEMES)
      for (const [id, group, prop] of [["lake", "paint_fill", "fill-opacity"], ["lake__edge", "paint_line", "line-opacity"]] as const) {
        const tk = resolveTheme(t);
        const expr = paintFor(id, "surveyed", tk)[prop] as unknown[];
        const held = at(paintFor(id, "plain", tk)[prop] ?? 1, group, prop, 5, {});
        expect([t, id, expr[0], JSON.stringify(expr[1]), expr[3], expr.length], `${t} ${id}`)
          .toEqual([t, id, "step", '["zoom"]', BANDS_FROM, 5]);
        // the step's two outputs, read as what a charted lake wears: the held value below the stop, 0 at it
        const out = (e: unknown) => at(e, group, prop, 0, { survey: "digitised" });
        expect([out(expr[2]), out(expr[4])], `${t} ${id}`).toEqual([held, 0]);
      }
  });
});
