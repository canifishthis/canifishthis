/**
 * (T1411 step 2, PR 2) A SATELLITE CORRIDOR KEPT BY THE MAPS SDK: Mapbox's offline tile regions (TileStore), through
 * @rnmapbox/maps' offline module (10.3.19). The phone's satellite is Mapbox Satellite (`mapbox://mapbox.satellite`), and a
 * tile region of the `satellite-v9` style holds exactly that tileset, so the phone's map draws the saved tiles with no
 * connection.
 *
 * THE OUTLINE, NOT A BOX. The module's JavaScript `createPack` takes only a box (`bounds`), but its native half takes
 * any GeoJSON (Android and iOS `convertPointPairToBounds`): so this calls the native module itself with the corridor's
 * outline (`@app/core/corridors` `corridorShape`), and a winding river fetches the packs along it, not its whole box.
 * The native half wraps any geometry but a point pair in a GeometryCollection, and a TileStore region of one loads
 * NOTHING (measured on the test phone: 0 resources): `app/patches/@rnmapbox__maps@10.3.19.patch` passes one geometry
 * as itself. Dropping the patch makes every corridor "kept" at 0 bytes.
 *
 * ONE SOURCE OF TRUTH. Each region carries its corridor's record in its own metadata (`corridor`): `list()` after an app
 * restart is everything the phone keeps, with no second list beside it.
 *
 * The module's quirks this keeps to: `getPacks` must run before a delete or resume after a restart (the module knows only
 * the regions it has listed or made; an unknown delete resolves doing nothing); a pause cancels the load, which the native
 * half reports as an error (the caller expects it); progress comes as events for every region at once.
 *
 * (T1581) A REMOVED REGION'S PICTURES ARE FREED AT ONCE. A delete only takes the region off the TileStore's list: its tiles
 * move to the TileStore's ambient cache and stay on disk until Mapbox evicts them some time later (measured on the test
 * phone: 152 MB still there after the next launch, T1576). Mapbox's `removeTileRegion` docs: "If you need to remove the
 * resources immediately @see clearAmbientCache"; tiles another region still holds stay. `free` calls that (Android
 * `TileStore.clearAmbientCache`, iOS MapboxMaps `TileStore.clearAmbientCache(completion:)`), through the patch's
 * `RNMBXOfflineModule.clearAmbientCache`.
 *
 * A phone's only (`@app/map/corridor-packs`, from `native` files alone). Every call that fails rejects, named.
 */
import { NativeEventEmitter, NativeModules } from "react-native";
import type { MultiPolygonCoords } from "@app/core/corridors";

/** The style whose tiles a corridor keeps: Mapbox Satellite alone (the phone's satellite source, `IMAGERY.url`). */
export const CORRIDOR_STYLE = "mapbox://styles/mapbox/satellite-v9";

/** A region as the engine holds it now. */
export interface PackStatus {
  readonly id: string;
  /** every resource it needs is on the phone */
  readonly done: boolean;
  /** bytes on the phone */
  readonly bytes: number;
  /** the share done, 0-1; null: not known (no resource counted yet) */
  readonly progress: number | null;
  /** tiles and other resources it needs, and has (the per-tile size is measured from these) */
  readonly required: number | null;
  readonly completed: number | null;
}

/** A region listed: its status and the corridor record kept with it (undefined: none). */
export interface PackListed extends PackStatus {
  readonly record: unknown;
}

export interface PackWatch {
  progress(s: PackStatus): void;
  /** a load failed, or was cancelled (a pause is a cancel): the module's words */
  error(id: string, message: string): void;
}

export interface CorridorPacks {
  list(): Promise<PackListed[]>;
  /** start a region: the outline, its zooms, the record kept with it */
  create(id: string, shape: MultiPolygonCoords, zooms: { minZoom: number; maxZoom: number }, record: unknown): Promise<void>;
  pause(id: string): Promise<void>;
  resume(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** (T1581) free, now, the pictures no region holds (a removed region's): the bytes freed */
  free(): Promise<number>;
  watch(w: PackWatch): () => void;
}

/** The module's own calls (`RNMBXOfflineModule`, both platforms). */
interface NativeOffline {
  createPack(o: { name: string; styleURL: string; bounds: string; minZoom: number; maxZoom: number; metadata: string;
                  tilesets: string[] }): Promise<unknown>;
  getPacks(): Promise<unknown[]>;
  pausePackDownload(name: string): Promise<void>;
  resumePackDownload(name: string): Promise<void>;
  deletePack(name: string): Promise<void>;
  /** (T1581, the patch) the TileStore's ambient cache cleared: the bytes freed */
  clearAmbientCache(): Promise<number>;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** A status payload (an event's, or a listed region's) read; a payload with no name is refused by name. */
export function packStatus(p: Record<string, unknown>): PackStatus {
  const id = typeof p.name === "string" ? p.name : null;
  if (id === null) throw new Error(`corridor pack: a status with no name (${JSON.stringify(Object.keys(p))})`);
  const pct = num(p.percentage);
  return { id, done: p.state === "complete", bytes: num(p.completedResourceSize) ?? 0,
           progress: pct === null ? null : Math.max(0, Math.min(1, pct / 100)),
           required: num(p.requiredResourceCount), completed: num(p.completedResourceCount) };
}

/** A listed region: its id is its metadata's name (Android and iOS both list the metadata as a JSON string). */
export function packListed(p: Record<string, unknown>): PackListed {
  const m = p.metadata;
  const meta = typeof m === "string" ? JSON.parse(m) as Record<string, unknown> : m as Record<string, unknown> | undefined;
  if (!meta || typeof meta.name !== "string") throw new Error("corridor pack: a listed region with no name in its metadata");
  return { ...packStatus({ ...p, name: meta.name }), record: meta.corridor };
}

/** The packs over a module (tested over a fake one). */
export function corridorPacksOver(mod: NativeOffline, events: { addListener(name: string, f: (e: { payload?: Record<string, unknown> }) => void): { remove(): void } },
                                  names: { Progress: string; Error: string }): CorridorPacks {
  const named = (what: string, id: string, e: unknown) =>
    new Error(`corridor pack ${id}: ${what} failed: ${e instanceof Error ? e.message : String(e)}`);
  return {
    list: async () => (await mod.getPacks().catch((e) => { throw named("listing", "*", e); })).map((p) => packListed(p as Record<string, unknown>)),
    create: async (id, shape, zooms, record) => {
      const bounds = JSON.stringify({ type: "FeatureCollection",
        features: [{ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: shape } }] });
      await mod.createPack({ name: id, styleURL: CORRIDOR_STYLE, bounds, minZoom: zooms.minZoom, maxZoom: zooms.maxZoom,
                             metadata: JSON.stringify({ name: id, corridor: record }), tilesets: [] })
        .catch((e) => { throw named("creating", id, e); });
    },
    pause: (id) => mod.pausePackDownload(id).catch((e) => { throw named("pausing", id, e); }),
    resume: (id) => mod.resumePackDownload(id).catch((e) => { throw named("resuming", id, e); }),
    remove: (id) => mod.deletePack(id).catch((e) => { throw named("removing", id, e); }),
    free: async () => {
      const freed = await (async () => mod.clearAmbientCache())().catch((e) => { throw named("freeing removed pictures", "*", e); });
      if (typeof freed !== "number" || !Number.isFinite(freed)) {
        throw new Error(`corridor pack *: freeing removed pictures answered ${JSON.stringify(freed)}, not a byte count`);
      }
      return freed;
    },
    watch: (w) => {
      const subs = [
        events.addListener(names.Progress, (e) => w.progress(packStatus(e.payload ?? {}))),
        events.addListener(names.Error, (e) => {
          const p = e.payload ?? {};
          w.error(typeof p.name === "string" ? p.name : "", typeof p.message === "string" ? p.message : JSON.stringify(p));
        }),
      ];
      return () => { for (const s of subs) s.remove(); };
    },
  };
}

let one: CorridorPacks | null = null;

/** The phone's packs: the Maps SDK's module (refused by name in a build without it). */
export function corridorPacks(): CorridorPacks {
  if (one) return one;
  const mod = NativeModules.RNMBXOfflineModule as NativeOffline | undefined;
  const names = (NativeModules.RNMBXModule as { OfflineCallbackName?: { Progress: string; Error: string } } | undefined)
    ?.OfflineCallbackName;
  if (!mod || !names) throw new Error("corridor pack: this build has no Mapbox offline module (RNMBXOfflineModule)");
  one = corridorPacksOver(mod, new NativeEventEmitter(NativeModules.RNMBXOfflineModule), names);
  return one;
}
