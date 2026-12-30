/**
 * (T1411, owner's pick A 2026-12-06: "I like A drag the rings") THE STRETCH BEING CHOSEN, drawn on the phone's map while the
 * save window is open: the river outside the stretch grey, the stretch bold in the accent, both on a casing in the card's
 * colour so they read over satellite, and the two rings at its ends (the prototype's white rings,
 * `tickets/T1155-files/offline-satellite-ui-spec`). What is drawn is core's (`@app/core/corridor-save` `stretchDraw`); the
 * rings are dragged through `./StretchRings.tsx`.
 *
 * PHONES ONLY, and runtime layers, not `layers.source.json` (AGENTS rule 28), for the reason `./corridorStyle.ts` gives: that
 * file builds the web's style too, and the owner ruled corridors off the web (2026-12-05). Its own GeoJSON source, NOT baked
 * into the style as the saved corridors are: a drag changes it many times a second, and a style swap per move would redraw
 * the whole map. Colours are tokens by name (`resolveTheme`), never literals.
 */
import type { StretchDraw } from "@app/core/corridor-save";
import { resolveTheme } from "../style";

export const STRETCH_SOURCE = "corridor-stretch";

/** The stretch, the river outside it and the rings as one collection (`kind`: "outside", "inside", "ring"). */
export function stretchShape(d: StretchDraw) {
  const line = (kind: string, c: readonly (readonly [number, number])[]) =>
    ({ type: "Feature" as const, properties: { kind }, geometry: { type: "LineString" as const, coordinates: c } });
  return {
    type: "FeatureCollection" as const,
    features: [
      ...d.outside.filter((l) => l.length > 1).map((l) => line("outside", l)),
      ...d.inside.filter((l) => l.length > 1).map((l) => line("inside", l)),
      ...d.rings.map((c, i) => ({ type: "Feature" as const, properties: { kind: "ring", ring: i },
                                  geometry: { type: "Point" as const, coordinates: c } })),
    ],
  };
}

/** The ring's radius on the map, px (its touch target is larger: `StretchRings.tsx`). */
export const RING_RADIUS = 13;

/** The layers, bottom to top, in this theme. */
export function stretchLayers(theme: string) {
  const t = resolveTheme(theme);
  const kind = (k: string) => ["==", ["get", "kind"], k];
  const line = (id: string, k: string, colour: unknown, width: number) => ({
    id, type: "line", filter: kind(k), layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": colour, "line-width": width },
  });
  return [
    line("corridor-stretch-outside-case", "outside", t["color.ui.card"], 8),
    line("corridor-stretch-outside", "outside", t["color.ui.sub"], 4),
    line("corridor-stretch-inside-case", "inside", t["color.ui.card"], 13),
    line("corridor-stretch-inside", "inside", t["color.ui.accent"], 7),
    { id: "corridor-stretch-ring", type: "circle", filter: kind("ring"),
      paint: { "circle-radius": RING_RADIUS, "circle-color": t["color.ui.card"], "circle-stroke-color": t["color.ui.ink"],
               "circle-stroke-width": 3.5 } },
    { id: "corridor-stretch-ring-dot", type: "circle", filter: kind("ring"),
      paint: { "circle-radius": 4.5, "circle-color": t["color.ui.accent"] } },
  ];
}
