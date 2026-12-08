/**
 * (T1446) THE TILE KEYS (`tile-keys`, format `tile-keys/1`, `pipeline/common/tile_keys.py`): the tiles' feature ids are
 * KEYS, append-only across tile builds, so a section added renumbers no other tile; the release's data keeps its dense,
 * water-ordered HANDLES. This file is the map between them, and the map engine's boundary is the one place it is read
 * (`@app/map` `tile-keys.ts`): a tapped or coloured feature's key becomes the handle every reader uses, and a handle's
 * state goes to its key's feature.
 *
 *   "BCTK" u8 1, 8 bytes section_handles, 8 bytes the key table's digest, then LEB128: handles, keys, runs, and per run
 *   its length and its first handle (0: a run of retired keys). Key 1 starts the first run; a run's keys name
 *   consecutive handles; every handle 1..handles is named by exactly one key.
 *
 * THE PAIR IS EXACT (rule 5): the tile version is `"<keys16>.<build>"` where `keys16` is the first 16 hex of this file's
 * sha256 (`tilesPaired`), and the file carries the release's section_handles (checked on decode). A file that does not
 * decode, names another release's handles, or does not name every handle exactly once is refused: a key resolved
 * through the wrong map is a wrong water's regulations shown, silently.
 */
import type { Manifest } from "./manifest";

export const TILE_KEYS_FILE = "tile-keys";

export class TileKeysError extends Error {}

/** What the map engine's boundary needs: a feature's key -> its handle, a handle -> its feature's key (null: none). */
export interface TileKeysMap {
  /** The file's digest (`keys16`): the tile version's prefix. */
  readonly id: string;
  handle(key: number): number | null;
  key(handle: number): number | null;
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

function varint(b: Uint8Array, at: { i: number }): number {
  let v = 0, mul = 1;
  for (;;) {
    if (at.i >= b.length) throw new TileKeysError("tile-keys: truncated");
    const c = b[at.i++]!;
    v += (c & 0x7f) * mul;
    if (c < 0x80) return v;
    mul *= 128;
  }
}

/** Decode and check `tile-keys/1` against the release's `handles` (section_handles); `id` is the file's keys16. */
export function decodeTileKeys(b: Uint8Array, o: { handles: string; id: string }): TileKeysMap {
  if (b.length < 21 || b[0] !== 0x42 || b[1] !== 0x43 || b[2] !== 0x54 || b[3] !== 0x4b || b[4] !== 1)
    throw new TileKeysError("tile-keys: not a tile-keys/1 file");
  const handles16 = hex(b.subarray(5, 13));
  if (handles16 !== o.handles)
    throw new TileKeysError(`tile-keys: it maps the handles of ${handles16}, the release is ${o.handles}`);
  const at = { i: 21 };
  const nHandles = varint(b, at), nKeys = varint(b, at), nRuns = varint(b, at);
  const byKey = new Uint32Array(nKeys + 1);
  const byHandle = new Uint32Array(nHandles + 1);
  let k = 1;
  for (let r = 0; r < nRuns; r++) {
    const n = varint(b, at), h0 = varint(b, at);
    if (n < 1 || k + n - 1 > nKeys) throw new TileKeysError("tile-keys: a run outside the keys");
    for (let j = 0; j < n; j++, k++) {
      if (h0 === 0) continue;
      const h = h0 + j;
      if (h > nHandles || byHandle[h] !== 0) throw new TileKeysError(`tile-keys: handle ${h} is named twice or is outside`);
      byKey[k] = h;
      byHandle[h] = k;
    }
  }
  if (at.i !== b.length) throw new TileKeysError("tile-keys: trailing bytes");
  if (k !== nKeys + 1) throw new TileKeysError("tile-keys: the runs do not cover the keys");
  for (let h = 1; h <= nHandles; h++) if (byHandle[h] === 0) throw new TileKeysError(`tile-keys: handle ${h} has no key`);
  return {
    id: o.id,
    handle: (key) => (Number.isSafeInteger(key) && key > 0 && key <= nKeys ? byKey[key] || null : null),
    key: (handle) => (Number.isSafeInteger(handle) && handle > 0 && handle <= nHandles ? byHandle[handle]! : null),
  };
}

/**
 * THE EXACT PAIRING of a manifest's data with a tile version (`<prefix>.<build>`), on top of `tiles.compatible`: tiles
 * keyed by THIS release's `tile-keys` (its sha256 begins with the prefix), or, a release with none, tiles whose ids are
 * this release's handles (the prefix is its section_handles). Null when paired; else why not.
 */
/**
 * THE SECTION NUMBERING the tiles' ids stand for (what every reader pairs on): tiles keyed by this release's
 * `tile-keys` stand for the release's own section_handles (the keys map onto them at the map's boundary); tiles with
 * no keys carry the handles themselves, as their version's prefix. A keyed prefix is never a handles value.
 */
export function tilesHandles(m: Pick<Manifest, "files"> | null | undefined, tiles: string): string {
  const prefix = tiles.split(".")[0] ?? "";
  const keys = m?.files[TILE_KEYS_FILE];
  if (!m || !keys || prefix.length !== 16 || !keys.sha256.startsWith(prefix)) return prefix;
  return Object.values(m.files)[0]?.section_handles ?? prefix;
}

export function tilesPaired(m: Pick<Manifest, "files" | "data_release">, tiles: string): string | null {
  const prefix = tiles.split(".")[0] ?? "";
  const keys = m.files[TILE_KEYS_FILE];
  if (keys) return keys.sha256.startsWith(prefix) && prefix.length === 16 ? null
    : `release ${m.data_release}: tiles ${tiles} were not cut with its tile-keys (${keys.sha256.slice(0, 16)})`;
  const handles = Object.values(m.files)[0]?.section_handles;
  return handles === undefined || handles === prefix ? null
    : `release ${m.data_release}: tiles ${tiles} carry no keys and are not its handles (${handles})`;
}
