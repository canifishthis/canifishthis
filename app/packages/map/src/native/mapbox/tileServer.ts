/**
 * (T1155) THE APP'S LOCAL TILE SERVER, as the Mapbox engine uses it. Mapbox reads no PMTiles, so the installed archives
 * are served to it over http on the phone's own loopback by the local Expo module `TileServer`
 * (`apps/mobile/modules/tile-server`: Expo autolinks it into EVERY phone build, MapLibre's too; it does nothing
 * until the Mapbox engine asks it for an archive). Its contract, typed here and nowhere else:
 *   archive(path)          sync: the archive at `path` (a `TileEndpoints` archive path, `file://…`) served; its TileJSON
 *                          url (`http://` on the loopback, the module's own port) and its TAG, the number every tile event of it carries.
 *                          Asked again for the same path, the same answer.
 *   watch(tag, layers)     SYNC (both platforms declare `Function("watch")`: it returns nothing, never a promise):
 *                          report each tile of that archive Mapbox requests, with its ids per source-layer in `layers`
 *                          (the colouring's label layers): `onTileIds` on EVERY request, never a repeat without ids;
 *                          and AGAIN for every tile of it served before the watch (Mapbox asks for the tiles in view
 *                          before the colouring watches, then keeps them), as MapLibre's binding resends on a watch.
 *   stats()                the server's own counts (requests, bytes, errors), for the trial's measurements (read by
 *                          the device walks, not by the map).
 *   onTileIds              `{ tag, z, x, y, layers }`, the event `../../tile-hold.ts` types (`TileIdsEvent`).
 *
 * The module is asked for once, lazily (`tileServer()`): a phone build without it (not yet rebuilt with it) fails at the
 * first map with the module's own error, never a map with no tiles. A MapLibre build never asks it, so its server never
 * starts there. (T1155 review) Unlinking it from MapLibre builds is for a go, not the trial: Expo's autolinking
 * exclude is per app, not per build switch.
 */
import { requireNativeModule } from "expo";
import type { TileIdsEvent } from "../tile-hold";
import { panProbe } from "../panProbe";

/** The native module, as lane S's `modules/tile-server` declares it (T1155). */
export interface TileServerModule {
  archive(path: string): { url: string; tag: number };
  watch(tag: number, sourceLayers: string[]): void;
  stats(): Record<string, number>;
  addListener(event: "onTileIds", listener: (e: TileIdsEvent) => void): { remove(): void };
}

let native: TileServerModule | null = null;
const server = (): TileServerModule => (native ??= requireNativeModule<TileServerModule>("TileServer"));

/** Each archive served, by its TileJSON url: the tag a source with that url reads tiles under. */
const tags = new Map<string, number>();
/** Each archive path asked for, for the life of the app: a release's archive paths name its content hash
 * (`tiles/<hash>/atlas-<hash>.pmtiles`), so a new release is a new path, never the same file rewritten. */
const byPath = new Map<string, { url: string; tag: number }>();

export const tileServer = {
  /** The archive at `path`, served: its TileJSON url (remembered with its tag for `tagOf`). */
  archive(path: string): string {
    let a = byPath.get(path);
    if (!a) {
      a = server().archive(path);
      byPath.set(path, a);
      tags.set(a.url, a.tag);
    }
    return a.url;
  },
  /** (T1584) whether `url` is an archive this app serves (the loopback): a style source Mapbox must never cache. */
  serves: (url: string): boolean => tags.has(url),
  /** The tag of the archive a source reads from its `url`: thrown when this app never served that url. */
  tagOf(url: string): number {
    const t = tags.get(url);
    if (t === undefined) throw new Error(`TileServer: ${url} is not an archive this app serves`);
    return t;
  },
  /** A promise for the callers (`AtlasHandle.watchTiles`): the module's own call is sync, so its throw is the rejection. */
  watch: async (tag: number, sourceLayers: string[]): Promise<void> => {
    server().watch(tag, sourceLayers);
    // (T1155 trial) where the colouring's tile events start: logged on a probe build only (`[tiles] …`, ReactNativeJS)
    if (panProbe.on()) console.log(`[tiles] watch tag ${tag} (${sourceLayers.length} layers); server ${JSON.stringify(server().stats())}`);
  },
  onTileIds(listener: (e: TileIdsEvent) => void): () => void {
    let seen = 0;
    const sub = server().addListener("onTileIds", (e) => {
      if (panProbe.on() && ++seen <= 3) console.log(`[tiles] event ${seen}: tag ${e.tag} ${e.z}/${e.x}/${e.y}, layers ${Object.keys(e.layers ?? {}).join(",") || "none"}`);
      listener(e);
    });
    return () => sub.remove();
  },
};
