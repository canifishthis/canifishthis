/**
 * THE STYLE JSON THE PHONE'S MAP IS HANDED (N2). Platform-free, so it is tested in node.
 *
 * The web map sets its look imperatively on a live map. The Mapbox binding takes a whole style (`styleJSON`), so the same
 * look is written into a COPY of the same `runtimeStyle()` output, through the same adapter and the same `applyLook`
 * sequence (a `MapHandle` whose writes land in the JSON). Two stages, each a function:
 *
 *   composePhoneStyle   the look in the style spec the web shares: the archives read through the app's tile server
 *                       (`PHONE_TILES`), the channels' values, the credits, the route's pins and lines, then the phone's
 *                       own pass (`phoneFinish`: promoteId dropped, the area layers' values as literal tables, the
 *                       generated images under a name per theme).
 *   nativeStyle         that style in Mapbox's spelling (`mapboxSpelling`: the label anchor tables): what the map is
 *                       handed, and what `tools/style-golden.test.ts` holds byte for byte.
 *
 *   values       a colouring channel's style-borne values (`values`: the day's profiles, the salmon day, the basins'
 *                standings) are written in through the same adapter call the web makes (`setChannel`); the basins are
 *                an area layer, so theirs become `areaData`. The per-section labels are feature-state, set by the
 *                map as each tile arrives (`useColouring.ts`), exactly as on the web.
 *
 * A style whose layers and sources are the loaded one's is written to it value by value (`stylePatch.ts`, T2149). Any other
 * is a whole style swap (≈ 225 ms measured, N1), which also drops feature-state: the map re-applies status and selection
 * when the new style has loaded (`PhoneMap.tsx`).
 *
 * (T1433) Before, a phone map engine was handed in as a `StyleDialect` (two engines, MapLibre Native and Mapbox, shared
 * `phoneFinish`); Mapbox is the phone's one engine, so its addresses and spelling are written here directly.
 */
import { IMAGERY, type DepthUnit } from "@app/core";
import { baseAdapter, type MapHandle } from "../contract";
import { applyLook, type Look } from "../look";
import { creditId, groundCreditParts, MAP_CREDITS_DRAWN } from "../credits";
import type { TileEndpoints } from "../endpoints";
import { themedImageRefs } from "./images";
import { withDepthUnit } from "../depth-unit";
import { runtimeStyle } from "../runtime-style";
import { scanLook, type MapScan } from "../scan";
import { ATLAS_SOURCES, SECTION_SOURCE_LAYERS, stateTarget } from "../sections";
import { NO_VALUES, STYLE_META, type ChannelValues } from "../style";
import type { TileAccess } from "../tile-access";
import { pinCollection, TRACE_PINS_SOURCE, TRACE_SOURCE, type TracePin } from "../trace-overlay";
import type { TraceCollection } from "../trace-geometry";
import { tileServer } from "./mapbox/tileServer";

type Json = Record<string, unknown>;
type StyleLayer = { id: string; paint?: Json; layout?: Json; minzoom?: number; maxzoom?: number };
/** Per-feature values by layer → feature id → state (`NativeStyleInput.areaData`). */
type AreaData = Record<string, Record<string, Record<string, unknown>>>;

/** A composed style: its sources by id and its layers in order (written in place by the passes below). */
type Composed = { sources: Record<string, Json>; layers: StyleLayer[] } & Json;

/**
 * (T1155) HOW THE PHONE'S STYLE READS THE ARCHIVES: Mapbox reads no PMTiles, so each archive is a TileJSON url of the
 * app's local tile server (`http://` on the loopback, the module's own port, `mapbox/tileServer.ts`), which also reports
 * each tile's ids (`mapbox/tiles.ts`).
 */
const PHONE_TILES: TileAccess = { archive: (path) => tileServer.archive(path) };

export interface NativeStyleInput extends Look {
  at: TileEndpoints;
  /** Required here (a phone's style is built whole); applied by `applyLook` like every other part of the look. */
  basemap: "map" | "satellite";
  /** The gauge points the style starts with (GeoJSON text); later ticks go to the `gauges` source directly. */
  gauges: string;
  /**
   * (T831) The route map's pins (its gauges' dots and "you are here") the style starts with; later changes go to the
   * `trace-pins` source directly. Baked in for the same reason as `gauges`: the binding's `GeoJSONSource` ADOPTS a source
   * the style already declares and never pushes the data it was mounted with (MapLibre's `MLRNSource.addToMap`, before T1433) —
   * only a later change of its `data` reaches it — so the pins a route map opens with must be in the style itself.
   */
  tracePins?: readonly TracePin[];
  /** (T831) The route lines copied out of the atlas so far (`traceOverlay`), into the `trace` source likewise. */
  traceLines?: TraceCollection;
  /**
   * Per-feature values for the layers a phone cannot address by feature-state (`areaLayer`), as `MapProps.data` holds
   * them: layer → feature id → state. Written into the style; a change is a style swap.
   */
  areaData?: AreaData;
  /** The colouring engine's style-borne channel values (`useNativeColouring`); absent: none installed. */
  values?: ChannelValues;
  /** (T1910) a scanned depth chart laid on the map: its picture, its ground and what steps back for it, in the style itself */
  scan?: MapScan | null;
  /** (T1403) the Depth units setting: the depth lines' numbers in that one unit; absent: metres. */
  depthUnit?: DepthUnit;
}

/** The adapter's handle over a style JSON: paint, visibility and zoom range written into the layers. */
function jsonHandle(layers: StyleLayer[]): MapHandle {
  const byId = new Map(layers.map((l) => [l.id, l]));
  return {
    setVisibility: (id, v) => {
      const l = byId.get(id);
      if (l) l.layout = { ...l.layout, visibility: v ? "visible" : "none" };
    },
    setZoomRange: (id, minzoom, maxzoom) => {
      const l = byId.get(id);
      if (!l) return;
      l.minzoom = minzoom;
      if (maxzoom !== undefined) l.maxzoom = maxzoom;
    },
    setPaint: (id, prop, value) => {
      const l = byId.get(id);
      if (l) l.paint = { ...l.paint, [prop]: value };
    },
    // feature-state is not part of a style: it goes to the atlas source on the live map
    setFeatureState: () => {},
    clearFeatureStates: () => {},
  };
}

/** The field's values per basin id: its standing and its run state, in one state object each. */
function mergeArea(standing: Readonly<Record<string, number>> | undefined,
                   runs: Readonly<Record<string, string>> | undefined): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [id, v] of Object.entries(standing ?? {})) out[id] = { standing: v };
  for (const [id, v] of Object.entries(runs ?? {})) out[id] = { ...out[id], rt: v };
  return out;
}

/** (T1910) the chart into the style, as `web/useScan.ts` lays it on the live map: the marks are layers of their own over the style. */
function withScan(s: Composed, h: MapHandle, scan: MapScan, theme: string): void {
  const L = scanLook(s.layers as unknown as { id: string; type: string }[], scan, theme);
  for (const id of L.hide) h.setVisibility(id, false);
  Object.assign(s.sources, L.sources);
  for (const { layer, under } of L.layers) {
    const at = under === undefined ? s.layers.length : s.layers.findIndex((l) => l.id === under);
    if (at < 0) throw new Error(`scan: the style has no layer ${under}`);
    s.layers.splice(at, 0, { ...layer });
  }
}

/** The phone's style in the style spec the web shares (the first stage, above): everything but Mapbox's spelling. */
export function composePhoneStyle(o: NativeStyleInput): { style: Json; errors: Error[] } {
  // only the modes a layer has reach runtimeStyle (which throws on any other); `applyLook` reports the rest
  const known = Object.fromEntries(Object.entries(o.modes ?? {})
    .filter(([id, mode]) => STYLE_META.colorModes[id]?.[mode] !== undefined));
  // a deep copy: runtimeStyle shares the generated layers' objects with MAP_STYLE, which the web reads too
  const s = JSON.parse(JSON.stringify(runtimeStyle({ ...o.at, gauges: o.gauges }, o.theme, known, PHONE_TILES))) as Composed;
  const errors: Error[] = [];
  withDepthUnit(s.layers as never, o.depthUnit ?? "metres");
  const h = jsonHandle(s.layers);
  const ids = new Set(s.layers.map((l) => l.id));
  // a fresh adapter per style: it holds the modes and channel values it painted, and this style is all of them
  const adapter = baseAdapter();
  applyLook(adapter, h, (id) => ids.has(id), o, (e) => errors.push(e));
  if (o.scan) withScan(s, h, o.scan, o.theme);
  // THE CHANNELS' VALUES, through the web's own call (after the look, as the engine makes it on the web)
  const values = o.values ?? NO_VALUES;
  for (const ch of Object.keys(values) as (keyof ChannelValues)[])
    if (values[ch] !== null) adapter.setChannel(h, ch, values[ch] as never, o.theme);
  const basins = values.standing?.basins;
  // (T261) and the Runs tab's field: each watershed group's run state, beside its standing
  const runBasins = values.runs?.basins;
  const field = STYLE_META.field?.layer;
  const areaData: NativeStyleInput["areaData"] = (basins || runBasins) && field
    ? { ...o.areaData, [field]: { ...o.areaData?.[field], ...mergeArea(basins, runBasins) } }
    : o.areaData;
  // the ground (`o.basemap`) is part of the look: `applyLook` set it, as it does on the web map
  // THE IMAGERY'S CREDIT ONLY WHILE ITS IMAGERY IS DRAWN (the provider in use's source, `IMAGERY.source`: Esri's). The
  // web's control lists only sources a visible layer uses; MapLibre Native's (before T1433) attribution was not documented to, and a
  // credit for imagery that is not on screen (offline, or the drawn map chosen) is a claim about the map that is false.
  // The phone's style is rebuilt on every basemap change anyway.
  const imagery = s.sources[IMAGERY.source];
  if (imagery && o.basemap !== "satellite") delete imagery.attribution;
  // (T235) the same for a mode's or an overlay's credit: only while the look drew its layer (credits.ts)
  for (const c of MAP_CREDITS_DRAWN) {
    const l = s.layers.find((x) => x.id === creditId(c));
    if (l?.layout?.visibility === "none") delete s.sources[creditId(c)]?.attribution;
  }

  // (T1431 review) the always-drawn credits as sources the phone's (i) reads (`groundCreditParts`)
  const ground = groundCreditParts(o.basemap);
  Object.assign(s.sources, ground.sources);
  s.layers.push(...(ground.layers as unknown as StyleLayer[]));

  // (T831) the route map's pins and lines, as the web's `setTrace` writes them (`pinCollection`, `traceOverlay`)
  const pinSource = s.sources[TRACE_PINS_SOURCE];
  if (pinSource && o.tracePins?.length) pinSource.data = pinCollection(o.tracePins);
  const lineSource = s.sources[TRACE_SOURCE];
  if (lineSource && o.traceLines?.features.length) lineSource.data = o.traceLines;
  // THE PHONE'S OWN PASS, last: its addresses went in above (`PHONE_TILES`)
  phoneFinish(s, { theme: o.theme, areaData });
  // (T175, T399) the water copy stops where the atlas draws each section itself: its layers' filter reads each feature's
  // own `copy_until` (`WaterCopy.collection`) — data, so a phone never swaps its style for it
  return { style: s, errors };
}

/**
 * A style layer whose features have no id on a phone: an atlas layer keyed by a property that is not a section's.
 * Its per-feature values go into the style (`areaData`), never to feature-state, which would address nothing.
 */
export function areaLayer(layerId: string): boolean {
  const prop = areaKey(layerId);
  if (prop === undefined || prop === "section_id") return false;
  const t = stateTarget(layerId);
  return t !== null && ATLAS_SOURCES.includes(t.source) && !SECTION_SOURCE_LAYERS.includes(t.sourceLayer);
}

/** The property an area layer's features are keyed by: its own, or (a follower, the field's seam) its fill's. */
const areaKey = (layerId: string): string | undefined =>
  STYLE_META.featureIds[layerId] ?? STYLE_META.featureIds[STYLE_META.follows?.[layerId] ?? ""];

/** Every `["feature-state", key]` in `expr` replaced by `lookup(key)`. */
function withoutFeatureState(expr: unknown, lookup: (key: string) => unknown): unknown {
  if (!Array.isArray(expr)) return expr;
  if (expr[0] === "feature-state" && typeof expr[1] === "string") return lookup(expr[1]);
  if (expr[0] === "literal") return expr;
  return expr.map((x) => withoutFeatureState(x, lookup));
}

/**
 * (T1155) THE PHONE'S OWN PASS over the composed style; it writes `s` in place.
 *
 *   volatile     (T1584) every source the app's own tile server serves (the loopback): Mapbox keeps no copy of those
 *                tiles in its map cache (`files/.mapbox/map_data`). They are on the phone already, and their url names
 *                a port that changes each launch, so a cached copy was never read again (18-21 MB of a ~57 MB cache,
 *                T1576). The server's `no-store` (`TileHttpServer.kt`) did not stop it. Imagery stays cached.
 *   promoteId    dropped. MapLibre Native (before T1433) ignored it (N1 §2); a section is its MVT id (`../sections.ts`), so
 *                the feature-state the colouring sends addresses the tile's own feature id. (The Maps SDK does read
 *                promoteId; dropping it keeps a section addressed by its MVT id, as the colouring sends it.)
 *                The area layers keep their property styling and have no feature id on a phone.
 *   area ids     the layers keyed by a PROPERTY (`basin_id`; not a section, so no MVT id) cannot take feature-state on
 *                a phone. Their per-feature values (`areaData`: the Conditions basin field) are written INTO the style:
 *                every `["feature-state", k]` in such a layer becomes a lookup of the feature's own id in a literal
 *                table — N1's proven `match`-style fallback, applied by a style swap. Missing is null, as feature-state.
 *   images       the hatches, the gauge pill and the route's pin are the web's generated images (`images.ts`), handed
 *                to the map's image element as PNGs under a name per theme (`nativeImageName`: the binding adds a name
 *                once and never replaces it, so a theme swap asks for new names); every reference here is renamed to
 *                match (T74, N2-F1).
 */
function phoneFinish(s: { sources: Record<string, Json>; layers: StyleLayer[] },
                            { theme, areaData }: { theme: string; areaData: AreaData | undefined }): void {
  for (const id of ATLAS_SOURCES) if (s.sources[id]) delete s.sources[id]!.promoteId;
  for (const src of Object.values(s.sources))
    if (typeof src.url === "string" && tileServer.serves(src.url)) src.volatile = true;
  for (const l of s.layers) {
    // the generated images under this theme's names (`nativeImages`)
    if (l.paint?.["fill-pattern"] !== undefined)
      l.paint = { ...l.paint, "fill-pattern": themedImageRefs(l.paint["fill-pattern"], theme) };
    if (l.layout?.["icon-image"] !== undefined)
      l.layout = { ...l.layout, "icon-image": themedImageRefs(l.layout["icon-image"], theme) };
    // AN AREA LAYER'S VALUES, by its own property: `["get", <the feature's id as text>, <the table>]` is null where
    // the table has no entry — exactly what feature-state answers for a feature nobody set
    if (areaLayer(l.id)) {
      const prop = areaKey(l.id)!;
      // a follower (the field's seam) reads the values of the fill it follows
      const rows = areaData?.[l.id] ?? areaData?.[STYLE_META.follows?.[l.id] ?? ""] ?? {};
      const lookup = (key: string) => ["get", ["to-string", ["get", prop]], ["literal",
        Object.fromEntries(Object.entries(rows).filter(([, st]) => st[key] !== undefined)
          .map(([id, st]) => [id, st[key]]))]];
      const each = (props: Json) =>
        Object.fromEntries(Object.entries(props).map(([k, v]) => [k, withoutFeatureState(v, lookup)]));
      if (l.paint) l.paint = each(l.paint);
      if (l.layout) l.layout = each(l.layout);
    }
  }
}

/** Where Mapbox puts a label's anchor for an absolute `text-offset` [x, y] (mapbox-gl-js `fromTextOffset`). */
function mapboxAnchorOffset(anchor: string, [x, y]: readonly [number, number]): [number, number] {
  const ax = Math.abs(x), ay = Math.abs(y);
  return [anchor.endsWith("left") ? ax : anchor.endsWith("right") ? -ax : 0,
          anchor.startsWith("top") ? ay : anchor.startsWith("bottom") ? -ay : 0];
}

/** `text-variable-anchor-offset` (a literal table) in Mapbox's spelling, or a named error when it cannot be said. */
function mapboxVariableAnchor(layerId: string, table: unknown): { anchors: string[]; offset: [number, number] } {
  const flat = Array.isArray(table) && table[0] === "literal" ? table[1] : table;
  const fail = (why: string) => new Error(`mapbox dialect: layer ${layerId}'s text-variable-anchor-offset ${why}: `
    + `${JSON.stringify(table)} (native/style.ts, T1155)`);
  if (!Array.isArray(flat) || flat.length % 2 !== 0) throw fail("is not a literal anchor/offset table");
  const pairs: [string, [number, number]][] = [];
  for (let i = 0; i < flat.length; i += 2) {
    const [a, o] = [flat[i], flat[i + 1]];
    if (typeof a !== "string" || !Array.isArray(o) || o.length !== 2 || !o.every((v) => typeof v === "number"))
      throw fail(`has a pair that is not an anchor and an [x, y]`);
    pairs.push([a, o as [number, number]]);
  }
  const offset: [number, number] = [Math.max(0, ...pairs.map(([, o]) => Math.abs(o[0]))),
                                    Math.max(0, ...pairs.map(([, o]) => Math.abs(o[1])))];
  for (const [a, o] of pairs) {
    const got = mapboxAnchorOffset(a, offset);
    if (got[0] !== o[0] || got[1] !== o[1]) throw fail(`puts ${a} at ${JSON.stringify(o)}, which Mapbox cannot (it would be ${JSON.stringify(got)})`);
  }
  return { anchors: pairs.map(([a]) => a), offset };
}

/**
 * (T1155, found by `app/tools/mapbox-style-check.mjs`) MAPBOX'S SPELLING of the composed style, in place: MapLibre's
 * `text-variable-anchor-offset` (a table of anchor -> offset; the route map's labels) is not Mapbox's: it becomes
 * `text-variable-anchor` (the anchors, in order) and one absolute `text-offset` [x, y], which Mapbox applies per anchor
 * (`fromTextOffset` in mapbox-gl-js: left +x, right -x, top +y, bottom -y, the corners both). A table that rule cannot say
 * stops the style, named (W46): never a label drawn somewhere else.
 *
 * Glyphs and sprite are left as composed: the installed release's `file://…/map-assets/v1/` folder. Whether the Maps SDK
 * v11 loads a `file://` glyph range and sprite on a phone is not documented by Mapbox (community notes say `file://` and
 * `asset://` both load); a failure is reported by the style-asset watch (`mapbox/log.ts`), and the device walk is the
 * proof. Should it fail, the tile server can serve that folder too.
 */
function mapboxSpelling(s: { layers: StyleLayer[] }): void {
  for (const l of s.layers) {
    const table = l.layout?.["text-variable-anchor-offset"];
    if (table === undefined) continue;
    if (l.layout!["text-variable-anchor"] !== undefined || l.layout!["text-offset"] !== undefined)
      throw new Error(`mapbox dialect: layer ${l.id} has text-variable-anchor-offset beside text-variable-anchor or `
        + "text-offset; Mapbox has one place for both (native/style.ts, T1155)");
    const { anchors, offset } = mapboxVariableAnchor(l.id, table);
    const { "text-variable-anchor-offset": _gone, ...rest } = l.layout!;
    l.layout = { ...rest, "text-variable-anchor": anchors, "text-offset": offset };
  }
}

/** THE STYLE THE PHONE'S MAP IS HANDED: the composed style (`composePhoneStyle`) in Mapbox's spelling. */
export function nativeStyle(o: NativeStyleInput): { style: Json; errors: Error[] } {
  const out = composePhoneStyle(o);
  mapboxSpelling(out.style as { layers: StyleLayer[] });
  return out;
}
