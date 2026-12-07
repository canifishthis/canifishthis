# T1324 updates lane: cheap atlas updates on the phone (plan, measured 2026-12-06)

Releases measured (`data/release/tiles/`): 12-01 `d1d41f99…` (r-cb33c6f1a341), 12-04am `e72f19b8…` (r-e22b659c4c63),
12-04pm `70ae251e…` (r-b2770f72b495). Atlas 207.3 MB, 225,911 tiles, 167,879 distinct contents. MB = 10^6 bytes.
Scripts in `scripts/` beside this file (venv: `pip install pmtiles mapbox-vector-tile`):
`tables.py` (handle → section id for each release), `sim.py` (per-tile hashes, ran under `scripts/heavy.sh`),
`delta.py <chunk KiB list> <pairs>` (changed tiles, patch and chunk sizes), `keymap.py` (key table and map size).

## How the simulation works (and what it assumes)
- Each tile's stream/lake feature ids are replaced by their SECTION ID through that release's own handle table, then the
  tile is hashed (features sorted, as `churn2.py`). An append-only table maps section id ↔ key 1:1 across releases, so
  equal hashes = byte-equal tiles under stable keys. Unmapped ids: 0 in all three archives.
- Tables: pm = `data/generated/atlas/full/section_handles.txt` (digest 70ae251e…), am = `full.prev` (e72f19b8…).
  12-01's table is not on disk: its STREAMS are decoded from that release's `lines` file (handle → `blk:from_m`; the
  decoder reproduces am's 1,232,482 stream handles exactly from am's `lines` file). Its LAKES are ASSUMED to be am's
  721,369 lake ids (same count; lakes sort last by `lake:<wbk>`). Not verified directly; consistent with only 167 new keys.
- Not built for real: a stable-key archive is simulated, not run through tippecanoe. Keys stay ≤ 1.96 M, so the id
  varints keep their size; the export must keep emitting features in section order (`export.py:382` sorts by handle).

## 1. Stable keys (tile feature ids that survive a rebuild)
Measured (stable keys vs today; "relabel" = same geometry, a section re-cut, so it gets a new key):

| update | today (real ids) | stable keys | of which re-cut only | ids ignored (findings) |
|---|---|---|---|---|
| 12-01 → 12-04am | 163,515 tiles, 206 MB | 8,311 tiles, 20.2 MB | 486 | 7,825, 19.0 MB |
| 12-04am → 12-04pm | 121,719 tiles, 170 MB | 223 tiles, 0.85 MB | 215 | 8, 0.06 MB |
| 12-01 → 12-04pm (skip one) | — | 8,311 tiles, 20.2 MB | 487 | 7,824 |

One re-cut (am→pm: three sections of `360885316` merged into one) touches 215 tiles, every zoom along the river. A small
update is ~1 MB, a regional rebuild ~20 MB. Key table carried 12-01→am→pm: 1,954,028 keys, 167 + 1 new, 179 retired.

Design (recommended: keys in the TILES only; the bundle keeps today's dense, water-ordered handle):
- `pipeline/common/tile_keys.py` (new, beside `section_handles.py`): `extend(prev_table, section_ids)` appends new
  sections at the end, marks removed ones retired (never reused), records `parent` = previous table's digest. Key 0 stays
  "no section". The handle (`section_handles.txt`) is unchanged: sorted, dense, line number, so `ORDER BY sid` = water
  order (`app/packages/data/src/sql/queries.ts:28`), `lines/1`'s strict block order and the sid-order pack files all hold.
- `pipeline/deliver/tiles/export.py`: feature id = key (172-174, 338, 382; keep sorting by handle = section order).
  `version.py`: version `"<keys16>.<tilebuild12>"`, stamp `tile_keys` (digest + count) in the metadata.
- Release: a new tiny file `tile-keys` (key → handle as runs; retired → 0): 408 runs, 3.3 KB raw / 1.1 KB gz measured.
  Its digest is the tiles' `keys16`. `pipeline/deliver/release/manifest.py` (`compatible: ["<keys16>.*"]`), `contract.py`,
  `pipeline/tools/emit/pack.py` → `app/packages/data/src/pack.generated.ts` (format registered, AGENTS 58 style).
- App: `packages/data` loads `tile-keys` (`release/loader.ts`, `boot.ts:473` pairing on keys16); `packages/map`
  translates at the ONE boundary between tile ids and handles (`native/useFeatureState.ts`, `useColouring.ts`,
  `live.ts`, `paint-default.ts`, web MapLibre colouring): handle → key for feature-state, key → handle for taps and
  `onTileIds`. Both engines (AGENTS memory: UI reaches both). Tile server (`modules/tile-server`, Kotlin + Swift): no
  change, it passes raw ids through (`MvtIds`).
- R2 / layout: the key table itself is pipeline state, not shipped: `data/release/tiles/keys/<keys16>.txt.gz` (~6 MB gz
  est.), uploaded with the tiles; the next atlas build extends the table the LIVE tiles used. Owner decision: git or R2.
- Rule 5: a key is a handle with a longer life; it lives in the tiles and the `tile-keys` file only, never a URL, pin,
  feed or API. Deep links keep item_id / PLACE. A key's "durability" is a cache property, not a contract (rule 6).
- Pairing check, how it changes: today `tiles.compatible = "<handles16>.*"` (manifest.ts `compatible`, boot.ts:473) and
  every data file's `section_handles` must equal the manifest's (loader.ts:215). After: data files keep `section_handles`
  (unchanged); the tile pair is `tile-keys` digest == tiles' `keys16`, and `tile-keys` itself carries `section_handles`,
  so tiles ↔ map ↔ data is one chain. Still exact (a new key table = a new tile version); only the BYTES persist.
Cost M. Risk: a key naming the wrong section (silent wrong regulations) if two builds extend different parents or a
table is lost. Guards: (1) `extend` refuses a table whose every earlier line is not identical and a retired key that comes
back (test); (2) release refuses a key table whose `parent` is not the last released one; (3) app refuses colouring when
the tiles' `tile_keys` ≠ the map's (as today with handles); (4) export parity test: for sampled tiles, map(key) = the
handle the export meant (`build_parity.py`-style, Tier 0 with data).

## 2. Delivering only changed tiles (measured on the stable-key deltas)

| option | 12-04am → pm | 12-01 → 12-04am |
|---|---|---|
| (a) patch: changed contents + new directory/metadata (0.32 MB) | **1.18 MB** | **20.50 MB** |
| (b) fixed-offset chunks 64 KiB / 256 KiB / 1 / 4 / 16 MiB | 206.9 MB at every size | 206.5-206.9 MB |
| (b) tile-aligned content-defined chunks 64 KiB / 256 KiB / 1 / 4 / 16 MiB | 18.3 / 42.6 / 88.7 / 130.9 / 206.9 | 135.1 / 172.4 / 197.4 / 206.8 / 206.9 |

Layout simulated as a clustered pmtiles writer does it (Hilbert tile-id order, each content once). Fixed chunks fail
because one changed tile length shifts every later byte. Content-defined chunks fail because changed tiles are scattered:
a re-cut touches every zoom, and each zoom is its own stretch of the archive. (b) is rejected.

(a) design: the release publishes `atlas-<from>-<to>.delta` for the last 3 tile versions (a copy/insert op list over the
OLD archive: copy runs of unchanged tile bytes, insert the new contents, header, directories, metadata). The phone
rebuilds the NEW archive byte for byte into `.part`, then the existing check runs: sha256 of the result == manifest
`tiles.current.sha256` (`install.ts` big-file path, native `hash`, T298), then the one rename. Any other held version →
full download (today's path). A variant with no per-pair files: publish a per-tile hash index (~1.3 MB est., not
measured) and range-fetch changed tiles from the full archive on R2; more requests, works from any version.
Files: `pipeline/deliver/tiles/delta.py` (new; writes delta + its sha/bytes into the manifest `tiles.deltas[]`),
`release/manifest.py`, `app/packages/data/src/manifest.ts` (`deltas`), `release/install.ts` (`bigFiles`: a delta in
place of the tiles when `held.tiles` has one; reconstruct step in `install.native.ts`), `net/verified.ts` unchanged
(the delta file is downloaded and verified like any release file). Tile server: none (a new path is a new archive).
Verification: delta sha256 + bytes (manifest) on download; reconstructed archive sha256 = the full archive's.
Failure recovery: bad delta sha → refetch once whole, then full download; bad result sha or crash mid-rebuild → delete
`.part`, rebuild from the held archive (local, seconds) once, then full download. The old pointer stays until rename.
Cost M. Risk: a reconstruct bug ships nothing wrong (the full sha catches it) but falls back to 207 MB.

## 3. Peak space during an atlas update (computed from the sizes above, not measured on a phone)
- Today: old + new archive = 2 × 207 = ~414 MB (+ 227 MB if the basemap moves in the same release).
- (a) write-new-then-swap: old + rebuilt + delta = 414 + ≤ 20.5 MB, for seconds instead of a 207 MB download. Simplest:
  reuses the atomic rename, prune and the full-file sha. Recommended first.
- Patch in place with a journal (append new contents + new directories, rewrite the 127-byte header last; journal holds
  the old header): 207 + ≤ 20.5 + ~0.3 MB. But the tile server holds the file open (re-opens on size/mtime change, dir
  LRU), the archive's sha no longer equals any published file, and dead bytes pile up (needs compaction = 2x again).
  Not recommended.
- Base + cumulative overlay (base untouched; a small pmtiles of tiles changed since the base, replaced each update):
  207 + old + new overlay ≤ ~248 MB. Needs the tile server (Kotlin + Swift) to look up the overlay then the base, a
  "deleted tile" list, and a new full base when the overlay passes ~25% (owner sets). Only if 2x space is a complaint.
- Chunk store: 207 + changed chunks; the download is (b)'s, rejected.

## 4. Slow basemap cadence
Already half there: the basemap has its own version (`basemap-<sha12>`, `pipeline/deliver/tiles/basemap.py:415`), its own
manifest block (`release/manifest.py:251` reads the `basemap.meta.json` sidecar), and the app fetches it only when its id
moves (`install.ts` `bigFiles`, `diff().basemap`). It moved once in the three releases (12-01 `6960ed933a82` → 12-04
`bde434178b47`, 225 → 227 MB) and a rebuild changes ~90% of it (OSM), so deltas do not help: only cadence does.
Plan: (1) the release refuses a basemap id different from the live release's unless `--new-basemap` is given (guard +
test in `pipeline/deliver/release/__main__.py`/`rebase.py`); the flag is used on a schedule (e.g. before season, ask owner)
or owner word. (2) Manifest `sources.basemap.date` already exists; add the basemap to the release notes/STATUS. (3) App:
an update that moves the basemap says its size and waits for Wi-Fi unless the user taps (owner to pick the words;
`ui-change` skill). (4) map-assets stay under the tile version (unchanged). Cost S. Risk: a style change that needs new
basemap layers ships with an old basemap; guard: the style's required basemap layers are checked against the pinned
basemap's `vector_layers` at release.

## Order
1. Basemap guard (4): S, independent, stops 227 MB moves that nobody asked for.
2. Stable tile keys (1): M; prerequisite for any delta (today 54-72% of tiles change on every rebuild).
3. Delta + write-new-then-swap (2a, 3): M; atlas updates become ~1-20 MB downloads.
4. Overlay only if 2x peak space matters on real phones.

## Not verified
12-01's lake table (assumed); real tippecanoe output with keys (simulated); delta reconstruct time and peak space on a
phone; R2 range behaviour for the index variant and its index size; the web build's tile loading (assumed: it reads the
current archive from R2, no install, so it is untouched).
