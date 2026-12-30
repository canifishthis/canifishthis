/**
 * (T2149) A LOOK CHANGE WRITTEN PROPERTY BY PROPERTY, where the two styles allow it.
 *
 * A map tab (Rules, Conditions, Info), the Game fish / Salmon toggle, a picked day: each composes a whole style that is the
 * last one with 1-63 paint, visibility or zoom values changed: the same sources, the same 189 layers in the same order.
 * Handed whole (`styleJSON`, 166 kB) Mapbox drops every source, tile and feature-state for it, asks for every tile again,
 * and the shell sends every section's label again, one bridge call each. The web map never did that: it sets the paint. This is the phone's
 * half: what differs between the style on the map and the next one as `setStyleLayerProperty` writes, or null when the
 * change is more than that (a theme, satellite, a corridor, a scan, another archive) and the style must be loaded whole.
 *
 * Null is always safe, so every doubt is null: another layer list, a property taken away (a default is the SDK's to say,
 * not ours), a source that differs in anything but the two things below.
 */
import { CREDIT_PREFIX } from "../credits";
import { COPY_SOURCE } from "../water-copy";
import { TRACE_PINS_SOURCE, TRACE_SOURCE } from "../trace-overlay";

type Json = Record<string, unknown>;
interface Layer { id: string; paint?: Json; layout?: Json }
interface Style { layers: Layer[]; sources: Record<string, Json> }

export interface LayerWrite { layer: string; property: string; value: unknown }

/** Sources whose data the map's own elements push as it changes (`mapbox/View.tsx`): the copy in the style is only what they start with. */
const PUSHED: readonly string[] = ["gauges", TRACE_SOURCE, TRACE_PINS_SOURCE, COPY_SOURCE];
/** Layer keys that are layer properties to the SDK too, so they can be written like one. */
const TOP: readonly string[] = ["minzoom", "maxzoom", "filter"];

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

function sameSource(id: string, a: Json, b: Json): boolean {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) =>
    (k === "data" && PUSHED.includes(id))
    // the credits card is ours (`creditLines`, from the look); the SDK's own (i), the one reader of these, is off (T1435)
    || (k === "attribution" && id.startsWith(CREDIT_PREFIX))
    || same(a[k], b[k]));
}

/**
 * The writes that take a map wearing `was` to `next`, in layer order; null: load `next` whole. `held`: the label layers whose
 * visibility their own elements write (`HeldLabels`), never written here, or a write would show a label the zoom holds away.
 */
export function stylePatch(was: object, next: object, held: ReadonlySet<string>): LayerWrite[] | null {
  const { layers: a, sources: sa, ...ra } = was as Style & Json, { layers: b, sources: sb, ...rb } = next as Style & Json;
  if (!same(ra, rb) || a.length !== b.length || !same(Object.keys(sa), Object.keys(sb))) return null;
  for (const id of Object.keys(sa)) if (!sameSource(id, sa[id]!, sb[id]!)) return null;
  const out: LayerWrite[] = [];
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!, y = b[i]!;
    if (x === y) continue;
    if (x.id !== y.id) return null;
    const add = (p: Json, n: Json): boolean => {
      for (const k of new Set([...Object.keys(p), ...Object.keys(n)])) {
        if (same(p[k], n[k])) continue;
        if (n[k] === undefined) return false;
        if (k === "visibility" && held.has(y.id)) continue;
        out.push({ layer: y.id, property: k, value: n[k] });
      }
      return true;
    };
    const { paint: xp = {}, layout: xl = {}, ...xt } = x as Layer & Json, { paint: yp = {}, layout: yl = {}, ...yt } = y as Layer & Json;
    const top = [...new Set([...Object.keys(xt), ...Object.keys(yt)])].filter((k) => !same(xt[k], yt[k]));
    if (top.some((k) => !TOP.includes(k))) return null;
    if (!add(xt, yt) || !add(xl, yl) || !add(xp, yp)) return null;
  }
  return out;
}
