/**
 * (T1155) THE MAPBOX ENGINE'S DIALECT of the phone's style: what `nativeStyle` (`../../native-style.ts`) hands Mapbox
 * differently from the web, and why.
 *
 *   tiles        Mapbox reads no PMTiles: each archive is a TileJSON url of the app's local tile server
 *                (`http://` on the loopback, the module's own port, `tileServer.ts`), which also reports each tile's ids (`tiles.ts`).
 *   the rest     what every phone engine does alike (promoteId dropped, the area layers' values as literal tables, the
 *                generated images under a name per theme): `../engineStyle.ts`, MapLibre Native's pass unchanged. (The
 *                Maps SDK does read promoteId; dropping it keeps a section addressed by its MVT id on both engines.)
 *   glyphs, sprite  left as composed: the installed release's `file://…/map-assets/v1/` folder. Whether the Maps SDK v11
 *                loads a `file://` glyph range and sprite on a phone is not documented by Mapbox (community notes say
 *                `file://` and `asset://` both load); a failure is reported by the style-asset watch (`log.ts`), and the
 *                device walk is the proof. Should it fail, the tile server can serve that folder too.
 */
import type { StyleDialect } from "../../native-style";
import { areaLayer, phoneFinish } from "../engineStyle";
import { tileServer } from "./tileServer";

export const mapboxDialect: StyleDialect = {
  id: "mapbox",
  tiles: { archive: (path) => tileServer.archive(path) },
  areaLayer,
  finish: phoneFinish,
};
