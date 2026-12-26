/**
 * A THEME SWITCH AFTER THE MAP IS MADE (T1400): the map is built once per set of archives, in the theme it was handed
 * (`runtimeStyle`: the basemap's flavour, the ground, the gauge label's ink, the sprite), so a light / dark change with
 * the app open reached only the layers the look pass paints (`applyLook`) and left the rest in the old theme — dark to
 * light kept the ground `#0A0B0D` and the label's light ink on a light card; light to dark kept the whole basemap light.
 *
 * The fix is the one style path: the style the map WOULD be made with in the new theme, against the style it was made
 * with, and every paint value (and the sprite) that differs is written to the live map. A fresh load and a switch at any
 * time end on the same style; the phone swaps the whole style from the same `runtimeStyle` (`nativeStyle`) and needs no
 * such step. The look pass runs after it and paints its own layers (modes, days) on top, as on a fresh load.
 */
import { keepStateful } from "../state-stable";
import type * as maplibregl from "maplibre-gl";
import type { TileEndpoints } from "../endpoints";
import { runtimeStyle } from "../runtime-style";
import { PMTILES } from "../tile-access";
import { EMPTY_FC } from "./ready";

interface Layer { id: string; paint?: Record<string, unknown> }
interface Built { sprite?: string; layers: Layer[] }

/** the theme each map's style was last made / restyled in */
const styledIn = new WeakMap<maplibregl.Map, string>();
export const markStyledIn = (m: maplibregl.Map, theme: string) => { styledIn.set(m, theme); };

/** What differs between two styles' layers: `[layer, property, value]` paint writes (undefined clears), and the new sprite. */
export function themeChanges(prev: Built, next: Built, has: (id: string) => boolean):
  { paint: [string, string, unknown][]; sprite: string | undefined } {
  const before = new Map(prev.layers.map((l) => [l.id, l.paint ?? {}]));
  const paint: [string, string, unknown][] = [];
  for (const l of next.layers) {
    const was = before.get(l.id);
    if (!was || !has(l.id)) continue;
    const now = l.paint ?? {};
    for (const k of new Set([...Object.keys(was), ...Object.keys(now)]))
      if (JSON.stringify(was[k]) !== JSON.stringify(now[k])) paint.push([l.id, k, now[k]]);
  }
  return { paint, sprite: next.sprite !== prev.sprite ? next.sprite : undefined };
}

/** Bring a live map to `theme`'s style from the theme it was last styled in; a no-op when it already wears it. */
export function restyleForTheme(m: maplibregl.Map, at: TileEndpoints, theme: string, modes: Record<string, string> | undefined): void {
  const was = styledIn.get(m);
  if (was === undefined || was === theme) return;
  const made = (t: string) => runtimeStyle({ ...at, gauges: EMPTY_FC }, t, modes, PMTILES) as unknown as Built;
  const prev = made(was), next = made(theme);
  const prevIds = new Set(prev.layers.map((l) => l.id));
  const { paint, sprite } = themeChanges(prev, next, (id) => m.getLayer(id) !== undefined);
  for (const [id, prop, value] of paint)
    m.setPaintProperty(id, prop as never, keepStateful(m.getPaintProperty(id, prop as never), value) as never);   // (T1365)
  // a layer the new theme draws and the old one did not (look C's glow, `hasGlow`), in its place in the order
  const after = next.layers.map((l) => l.id);
  next.layers.forEach((l, i) => {
    if (m.getLayer(l.id) || prevIds.has(l.id)) return;
    const before = after.slice(i + 1).find((id) => m.getLayer(id));
    m.addLayer(l as never, before);
  });
  // (T1900) and one that only the old theme draws (the light map's land cover) goes: it kept a pale ground under a dark app
  const nextIds = new Set(after);
  for (const id of prevIds) if (!nextIds.has(id) && m.getLayer(id)) m.removeLayer(id);
  if (sprite !== undefined) m.setSprite(sprite);
  styledIn.set(m, theme);
}
