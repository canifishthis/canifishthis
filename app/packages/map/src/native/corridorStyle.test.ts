import { describe, expect, it } from "vitest";
import { corridorShape, plainGround, type Corridor } from "@app/core/corridors";
import { runtimeStyle } from "../runtime-style";
import { resolveTheme } from "../style";
import { PMTILES } from "../tile-access";
import { CORRIDOR_LAYERS, CORRIDOR_PLAIN_SOURCE, CORRIDOR_SOURCE, withCorridors } from "./corridorStyle";

const style = () => runtimeStyle({ atlas: "a", basemap: "b", outside: "o" } as never, "light", {}, PMTILES) as
  unknown as { sources: Record<string, { data?: unknown }>; layers: { id: string; paint?: Record<string, unknown>; minzoom?: number }[] };
const { shape, box } = corridorShape([[[-123.0, 49.0], [-122.9, 49.0]]])!;
const kept: Corridor = { id: "a", item: "item-a", name: "River A", detail: "standard", state: "kept", bytes: null, box, shape };
const coming: Corridor = { ...kept, id: "b", state: "downloading" };

describe("(T1411, option B) the corridors in a phone's style", () => {
  it("nothing to draw: the very same style", () => {
    const s = style();
    expect(withCorridors(s, null, "light")).toBe(s);
    expect(withCorridors(s, { drawn: [], plain: null }, "light")).toBe(s);
  });

  it("the plain ground right over the satellite and under the wash and the mask; the rings right under the first water", () => {
    const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept, coming]) }, "light");
    const ids = s.layers.map((l) => l.id);
    const at = (id: string) => ids.indexOf(id);
    expect(ids.slice(at("imagery"), at("imagery") + 4)).toEqual(["imagery", CORRIDOR_LAYERS.plain, "basemap-wash", "outside"]);
    expect(ids.slice(at(CORRIDOR_LAYERS.pending), at(CORRIDOR_LAYERS.pending) + 3))
      .toEqual([CORRIDOR_LAYERS.pending, CORRIDOR_LAYERS.outline, "wetland"]);
  });

  it("the theme's tokens, never a literal: the drawn map's paper, the accent, the faint grey; plain from the first saved zoom", () => {
    for (const theme of ["light", "dark", "cvd"]) {
      const t = resolveTheme(theme);
      const s = withCorridors(style(), { drawn: [kept, coming], plain: plainGround([kept]) }, theme);
      const l = (id: string) => s.layers.find((x) => x.id === id)!;
      expect([l(CORRIDOR_LAYERS.plain).paint!["fill-color"], l(CORRIDOR_LAYERS.outline).paint!["line-color"],
              l(CORRIDOR_LAYERS.pending).paint!["line-color"], l(CORRIDOR_LAYERS.plain).minzoom])
        .toEqual([t["color.ui.basemap.ground"], t["color.ui.accent"], t["color.ui.faint"], 11]);
    }
  });

  it("the outlines' data, and no plain ground unless it is drawn now", () => {
    const s = withCorridors(style(), { drawn: [kept, coming], plain: null }, "light");
    expect((s.sources[CORRIDOR_SOURCE]!.data as { features: { properties: unknown }[] }).features.map((f) => f.properties))
      .toEqual([{ pending: false }, { pending: true }]);
    expect([CORRIDOR_PLAIN_SOURCE in s.sources, s.layers.some((l) => l.id === CORRIDOR_LAYERS.plain)]).toEqual([false, false]);
  });
});
