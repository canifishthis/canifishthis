/**
 * (T1155) THE MAPBOX ENGINE'S PER-TILE IDS: the local tile server's `onTileIds` (`tileServer.ts`), the same
 * `TileIdsEvent` MapLibre's patched binding sent as `MLRNTileIds` (before T1433), so the colouring engine (`../useColouring.ts`) labels
 * a tile the moment Mapbox requests it, exactly as on MapLibre. The event's `tag` is the archive's (the atlas handle's
 * `nativeTag()` answers the atlas archive's tag, `handle.ts`).
 *
 * `sentMax`: the server sends a tile's ids on EVERY request and never a repeat without them, so no repeat ever asks the
 * hold to have kept a tile (`TileHold.touch` is never reached). What `sentMax` still sizes is the hold itself (2 ×
 * `sentMax` tiles): the tiles a new labelling or a style swap relabels without a new request (`TileRenderer.loaded`).
 * That need is the same as on MapLibre — the tiles on and around the screen — so it keeps MapLibre's number, 256 (a hold
 * of 512). A tile Mapbox draws from its own cache without asking the server again brings no ids; one older than the
 * hold's 512 then stays uncoloured until it is requested again (T1155's device walk measures whether that happens).
 */
import type { EngineTiles } from "../engine";
import { tileServer } from "./tileServer";

export const mapboxTiles: EngineTiles = {
  sentMax: 256,
  event: "TileServer.onTileIds",
  onTileIds: (listener) => tileServer.onTileIds(listener),
};
