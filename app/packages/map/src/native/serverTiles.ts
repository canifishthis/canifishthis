/**
 * (T1445) THE PHONE'S JS READS THE ATLAS AND BASEMAP THROUGH ITS TILE SERVER. Route lines, info marks and the corridors'
 * ground and lines copy shapes out of the installed archives (`trace-geometry.ts`). pmtiles js could read only gzip there
 * (Hermes has no wasm for zstd, and brotli would need a JS decoder), so these reads ask the local tile server
 * (`mapbox/tileServer.ts`, `modules/tile-server`) for the DECODED tile instead: the very server the map's own tiles come
 * from, which already reads gzip, brotli and zstd with a dictionary. One decoder per platform, one read path per archive.
 * Chosen over a native module method because the server is already running for the map, its URL template is the contract
 * Mapbox itself uses, and a plain `fetch` of the loopback url needs no new native code (the cleartext loopback is configured for it).
 *
 * A failed read THROWS naming the tile and the status (the callers report it, W46): a 204 is the archive having no such
 * tile (a miss, as pmtiles js's `undefined`), nothing else is.
 */
import type { ArchiveOpener, ArchiveSource } from "../trace-geometry";
import { tileServer } from "./mapbox/tileServer";

interface TileJson { tiles?: string[]; maxzoom?: number }

/** The archive at `path` (a `file://` uri of an installed archive), its tiles read from the tile server. */
export const serverArchive: ArchiveOpener = (path: string): ArchiveSource => {
  const url = tileServer.archive(path);   // sync; throws with the module's own error when the app has none
  let meta: Promise<{ template: string; maxZoom: number }> | null = null;
  const info = () => (meta ??= (async () => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`tile server: the archive's TileJSON ${url} answered ${r.status}`);
    const j = await r.json() as TileJson;
    const template = j.tiles?.[0];
    if (!template || typeof j.maxzoom !== "number") throw new Error(`tile server: ${url} names no tiles or no maxzoom`);
    return { template, maxZoom: j.maxzoom };
  })().catch((e) => { meta = null; throw e; }));
  return {
    tile: async (z, x, y) => {
      const { template } = await info();
      // `?quiet=1`: this read is not a tile the map holds, so the server must not report it to the colouring or replay it
      const r = await fetch(`${template.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y))}?quiet=1`);
      if (r.status === 204) return null;
      if (!r.ok) throw new Error(`tile server: tile ${z}/${x}/${y} of ${path} answered ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    },
    maxZoom: async () => (await info()).maxZoom,
  };
};
