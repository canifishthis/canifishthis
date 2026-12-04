/**
 * (T1155) THE MAPBOX ENGINE'S DIALECT of the phone's style: what `nativeStyle` (`../../native-style.ts`) hands Mapbox
 * differently from the web, and why.
 *
 *   tiles        Mapbox reads no PMTiles: each archive is a TileJSON url of the app's local tile server
 *                (`http://` on the loopback, the module's own port, `tileServer.ts`), which also reports each tile's ids (`tiles.ts`).
 *   the rest     what every phone engine does alike (promoteId dropped, the area layers' values as literal tables, the
 *                generated images under a name per theme): `../engineStyle.ts`, MapLibre Native's pass unchanged. (The
 *                Maps SDK does read promoteId; dropping it keeps a section addressed by its MVT id on both engines.)
 *   spelling     (T1155, found by `app/tools/mapbox-style-check.mjs`) MapLibre's `text-variable-anchor-offset` (a table of
 *                anchor -> offset; the route map's labels) is not Mapbox's: it becomes `text-variable-anchor` (the anchors,
 *                in order) and one absolute `text-offset` [x, y], which Mapbox applies per anchor (`fromTextOffset` in
 *                mapbox-gl-js: left +x, right -x, top +y, bottom -y, the corners both). A table that rule cannot say
 *                stops the style, named (W46): never a label drawn somewhere else.
 *   glyphs, sprite  left as composed: the installed release's `file://…/map-assets/v1/` folder. Whether the Maps SDK v11
 *                loads a `file://` glyph range and sprite on a phone is not documented by Mapbox (community notes say
 *                `file://` and `asset://` both load); a failure is reported by the style-asset watch (`log.ts`), and the
 *                device walk is the proof. Should it fail, the tile server can serve that folder too.
 */
import type { StyleDialect } from "../../native-style";
import { areaLayer, phoneFinish } from "../engineStyle";
import { tileServer } from "./tileServer";

/** Where Mapbox puts a label's anchor for an absolute `text-offset` [x, y] (mapbox-gl-js `fromTextOffset`). */
export function mapboxAnchorOffset(anchor: string, [x, y]: readonly [number, number]): [number, number] {
  const ax = Math.abs(x), ay = Math.abs(y);
  return [anchor.endsWith("left") ? ax : anchor.endsWith("right") ? -ax : 0,
          anchor.startsWith("top") ? ay : anchor.startsWith("bottom") ? -ay : 0];
}

/** `text-variable-anchor-offset` (a literal table) in Mapbox's spelling, or a named error when it cannot be said. */
export function mapboxVariableAnchor(layerId: string, table: unknown): { anchors: string[]; offset: [number, number] } {
  const flat = Array.isArray(table) && table[0] === "literal" ? table[1] : table;
  const fail = (why: string) => new Error(`mapbox dialect: layer ${layerId}'s text-variable-anchor-offset ${why}: `
    + `${JSON.stringify(table)} (native/mapbox/dialect.ts, T1155)`);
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

export const mapboxDialect: StyleDialect = {
  id: "mapbox",
  tiles: { archive: (path) => tileServer.archive(path) },
  areaLayer,
  finish(s, o) {
    phoneFinish(s, o);
    // (T1155 Work 3, exp branch only) the head-to-head build draws MAPBOX SATELLITE as the imagery (the token stays
    // native: a `mapbox://` url the SDK resolves itself), so it can be compared on the phone and kept offline as packs
    if (process.env.EXPO_PUBLIC_H2H_IMAGERY === "mapbox" && s.sources.imagery) {
      s.sources.imagery = { type: "raster", url: "mapbox://mapbox.satellite", tileSize: 256,
                            attribution: "\u00a9 Mapbox \u00a9 Maxar" } as never;
    }
    for (const l of s.layers) {
      const table = l.layout?.["text-variable-anchor-offset"];
      if (table === undefined) continue;
      if (l.layout!["text-variable-anchor"] !== undefined || l.layout!["text-offset"] !== undefined)
        throw new Error(`mapbox dialect: layer ${l.id} has text-variable-anchor-offset beside text-variable-anchor or `
          + "text-offset; Mapbox has one place for both (native/mapbox/dialect.ts, T1155)");
      const { anchors, offset } = mapboxVariableAnchor(l.id, table);
      const { "text-variable-anchor-offset": _gone, ...rest } = l.layout!;
      l.layout = { ...rest, "text-variable-anchor": anchors, "text-offset": offset };
    }
  },
};
