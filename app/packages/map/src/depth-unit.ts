/**
 * (T1403 item 4, owner 2026-12-07 "A: a chosen unit") THE DEPTH LINES' NUMBERS FOLLOW THE DEPTH UNITS SETTING (T1397): "22 m"
 * or "72 ft", never both. The style (`layers.source.json` `label.feetSuffix`, built into layer metadata `app:text-field-feet`)
 * draws metres; feet are the same text, written by the one function here on both engines: the web writes each layer's
 * `text-field` on the live map (`web/useDepthLabels.ts`), the phone's style is composed with it (`native/style.ts`).
 * The setting itself lives in `@app/ui`; the map is handed it through `MapDepthUnitContext` (`ui-native` `DepthUnitMapRoot`).
 */
import { createContext, useContext } from "react";
import type { DepthUnit } from "@app/core";

/** The layer metadata key that holds a depth label's text in feet (`tools/build-style.mjs`). */
export const FEET_TEXT_KEY = "app:text-field-feet";

export const MapDepthUnitContext = createContext<DepthUnit>("metres");
/** The unit the depth lines are written in: the app's Depth units setting, metres when none is provided. */
export const useMapDepthUnit = (): DepthUnit => useContext(MapDepthUnitContext);

interface Labelled { id: string; metadata?: Record<string, unknown>; layout?: Record<string, unknown> }

/** Each depth-label layer's `text-field` in `unit`: `base` supplies the metres text (the style as built). */
export function depthTextFields(base: readonly Labelled[], unit: DepthUnit): [string, unknown][] {
  const out: [string, unknown][] = [];
  for (const l of base) {
    const feet = l.metadata?.[FEET_TEXT_KEY];
    if (feet === undefined) continue;
    out.push([l.id, unit === "feet" ? feet : l.layout?.["text-field"]]);
  }
  return out;
}

/** A style's layers (the phone's copy, written in place) with the depth labels in `unit`. */
export function withDepthUnit(layers: Labelled[], unit: DepthUnit): void {
  if (unit !== "feet") return;
  const byId = new Map(layers.map((l) => [l.id, l]));
  for (const [id, field] of depthTextFields(layers, unit)) {
    const l = byId.get(id);
    if (l) l.layout = { ...l.layout, "text-field": field };
  }
}
