/**
 * T1307 B — A CHARTED LAKE SHOWS ITS COLOUR OR ITS BANDS AT EVERY ZOOM, NEVER NEITHER, NEVER A FADE BETWEEN (owner 2026-11-29: "the color
 * disappears before chart is visible").
 *
 * Under the Depth colouring a charted lake's fill is cleared where its colour bands begin (`depth_band`'s minzoom). The clear was an
 * `interpolate` from `from - 0.001` to `from`; MapLibre builds a paint value that reads feature-state per integer zoom and blends the two
 * levels round the camera, so the colour thinned over the whole zoom below the bands (0.6 at z10, 0.15 at z10.75) and was gone before they
 * drew. It is a `step` now: the same fill up to the bands' zoom, none from it. Pinned here at every zoom 0 to 22 in steps of a quarter,
 * through MapLibre's own evaluator on the paint the app hands the renderer (`paintFor`), for the fill and the shore, in every theme.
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
  it("the bands begin at z11, where the tiles' depth lines and bands begin", () => {
    expect(BANDS_FROM).toBe(11);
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

  it("the clear is one outermost zoom STEP, not an interpolate (MapLibre blends feature-state paint between integer zooms)", () => {
    for (const t of THEMES)
      for (const [id, prop] of [["lake", "fill-opacity"], ["lake__edge", "line-opacity"]] as const) {
        const expr = paintFor(id, "surveyed", resolveTheme(t))[prop] as unknown[];
        expect([t, id, expr[0], JSON.stringify(expr[1]), expr[3]]).toEqual([t, id, "step", '["zoom"]', BANDS_FROM]);
      }
  });
});
