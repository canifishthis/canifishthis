/**
 * (T1545) AN UNNAMED REACH'S OWN LINE, drawn on the phone's map (`MapProps.litLine`): the line the screen read for the one
 * section, in the highlight's own colour (`outlineColour`, the one paint path's) and width token (`width.stream.highlight`: what a named
 * water's lit line has), on a casing in the card's colour. PHONES ONLY and runtime layers, as `./corridorStretch.ts`, for the same
 * reason (corridor reads are off the web). Colours and width are tokens by name (`resolveTheme`), never literals.
 */
import { outlineColour } from "../paint";
import { resolveTheme } from "../style";

export const LIT_LINE_SOURCE = "reach-lit-line";

/** The lines as one collection. */
export function litShape(lines: readonly (readonly (readonly [number, number])[])[]) {
  return {
    type: "FeatureCollection" as const,
    features: lines.filter((l) => l.length > 1).map((l) => ({ type: "Feature" as const, properties: {},
                                                              geometry: { type: "LineString" as const, coordinates: l } })),
  };
}

/** The layers, bottom to top, in this theme. */
export function litLayers(theme: string) {
  const t = resolveTheme(theme);
  const w = Number(t["width.stream.highlight"]);
  const layout = { "line-join": "round", "line-cap": "round" };
  return [
    { id: "reach-lit-line-case", type: "line", layout, paint: { "line-color": t["color.ui.card"], "line-width": w + 4 } },
    { id: "reach-lit-line", type: "line", layout, paint: { "line-color": outlineColour(t), "line-width": w } },
  ];
}
