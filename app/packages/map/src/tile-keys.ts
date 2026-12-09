/**
 * (T1446) THE ONE BOUNDARY BETWEEN A TILE'S FEATURE IDS AND THE RELEASE'S SECTION HANDLES, for both engines.
 *
 * The tiles' section features carry a KEY (append-only across tile builds, `pipeline/common/tile_keys.py`), so a tile
 * rebuilt with one section added changes only where that section is drawn; everything above this file — the colouring,
 * the selection, a tap, the water copy, the data — speaks the release's HANDLE. The map translates here and nowhere
 * else:
 *   read    a feature the engine hands back (a tap, the sections on screen, a tile's ids, a lit water's shapes):
 *           `sectionOfFeature` — its key, through the release's `tile-keys`, to a handle (null: none, never a guess);
 *   write   a section's feature-state on the atlas: `featureOfSection` — its handle to its feature's key.
 * The water copy's own source is NOT the atlas: its features are written by the map with handles, and are never
 * translated.
 *
 * WHICH MAP IS IN FORCE is the map's endpoints' (`TileEndpoints.keys`, handed with the atlas they belong to): the Map
 * component sets it as it renders (`setTileKeys`), before any effect reads or writes a feature. `HANDLES` (none given):
 * tiles whose ids are the handles themselves (tiles cut before T1446, a test's). Keyed tiles whose map was not read
 * resolve nothing.
 */

/** A rendered feature's id as an integer ≥ 0 (a key on the atlas, a handle on the water copy), from a number or a numeric
 *  string (Android hands ids back as strings, N1 §3, and a feature with no id as `""`); else null. THE one conversion
 *  (`sections.ts` re-exports it). */
export function sectionIdOf(id: unknown): number | null {
  if (typeof id === "number") return Number.isSafeInteger(id) && id >= 0 ? id : null;
  if (typeof id === "string" && /^\d+$/.test(id)) {
    const n = Number(id);
    return Number.isSafeInteger(n) ? n : null;
  }
  return null;
}

/** A tile key <-> section handle map (`@app/data` `TileKeysMap` is one). */
export interface TileKeys {
  readonly id: string;
  handle(key: number): number | null;
  key(handle: number): number | null;
}

/** Tiles whose feature ids ARE the handles: no translation. */
export const HANDLES: TileKeys = { id: "handles", handle: (k) => k, key: (h) => h };

let current: TileKeys = HANDLES;

/** The map in force (the endpoints' `keys`, or `HANDLES`). Set by the Map component as it renders. */
export function setTileKeys(k: TileKeys | null | undefined): void {
  current = k ?? HANDLES;
}

/** A feature of the atlas, as the engine hands it back, as a section HANDLE; null for no section. */
export function sectionOfFeature(id: unknown): number | null {
  const k = sectionIdOf(id);
  return k === null ? null : current.handle(k);
}

/** A section's handle (a number, or digits as data keys arrive) as its atlas feature's id; null: no feature has it. Any
 *  other id (an area layer's string) is passed as it is. */
export function featureOfSection<T extends string | number>(id: T): T | number | null {
  const h = sectionIdOf(id);
  return h === null ? id : current.key(h);
}

/** Every handle of a feature list, through the map (the colouring's tile ids). */
export function sectionsOfFeatures(ids: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < ids.length; i++) {
    const h = current.handle(ids[i]!);
    if (h !== null) out.push(h);
  }
  return out;
}

/** (the phone's colouring) A tile event's ids per source-layer, as the handles they name. */
export function tileSections(layers: Readonly<Record<string, ArrayLike<number>>>): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const [l, ids] of Object.entries(layers)) out[l] = sectionsOfFeatures(ids);
  return out;
}

/** (the phone's colouring) One batch of states by handle (as the queue holds them, strings), as the binding takes it: by
 *  feature KEY, a handle no feature has left out; `sent` the handles that were sent (acknowledged when it lands). */
export function keyedBatch(handles: readonly string[], states: readonly Record<string, unknown>[]):
    { ids: string[]; states: Record<string, unknown>[]; sent: string[] } {
  const out = { ids: [] as string[], states: [] as Record<string, unknown>[], sent: [] as string[] };
  handles.forEach((h, i) => {
    const k = featureOfSection(Number(h));
    if (k !== null) { out.ids.push(String(k)); out.states.push(states[i]!); out.sent.push(h); }
  });
  return out;
}
