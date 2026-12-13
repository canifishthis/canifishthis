# T1446 — Stable tile keys for sections, so a rebuild changes only the tiles that changed

Status: IN PROGRESS — left (Claude): keyed tiles on both phones; a patch update needs two staging releases (rc.2 data, then rc.3 data), so it is proven when rc.3 is up; merged #721 #778

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1446 | Stable tile keys for sections, so a rebuild changes only the tiles that changed | IN PROGRESS | — | Claude: keyed tiles on both phones; a patch update needs two staging releases (rc.2 data, then rc.3 data), so it is proven when rc.3 is up |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
A section handle is its line number in the sorted list (`pipeline/common/section_handles.py`), so one section added
renumbers every later one: 72% / 54% of atlas tiles changed between the last builds (206 / 170 MB). Simulated with
stable keys: 12-04am -> pm 223 tiles, 0.85 MB; 12-01 -> 12-04am 8,311 tiles, 20.2 MB.

## Plan (`T1324-files/updates-plan.md`)
Tiles carry an append-only key; the bundle keeps its sorted handles; a small `tile-keys` file (408 runs, 1.1 KB gz)
maps key -> handle. The pairing check becomes: tile-keys digest == the tile version prefix. Rule 5 holds.
Guards: an append-only check against the last release's keys, a parent-digest chain, the exact pairing check.

## Acceptance
Two rebuilds with a section added change only the tiles around it; the pairing check refuses a mismatched pair;
taps resolve to the same section on web + phone. Size: M. Depends: none.

## Built (b012/4-keys)
- Keys: `pipeline/common/tile_keys.py`. The table is one section id per line, key = line number, append-only: a new
  table keeps every parent line (`check_extends`), new sections go at the end in water order, a retired key is never
  given to another section (a section that comes back gets its own key back). The first table is the handle order, so
  the live tiles (whose ids are handles) are the first parent (`parent_of_tiles` finds their `section_handles.txt`).
- Tile step: `tippe._copy_layer` writes the key as the MVT id (the layer files keep the handle, so the bundle, calm and
  undrawn readers are unchanged); a handle with no key stops the build. `--keys-parent auto|none|DIR|FILE`.
- Version: `"<keys16>.<build>"`, keys16 = the first 16 hex of the `tile-keys` file's sha256. Stamped in the archive and
  `atlas.meta.json`: `tile_keys`, `tile_keys_table`, `tile_keys_parent`. The release folder keeps `tile-keys.bin`,
  `tile_keys.json` and `tile_keys.txt.gz` (the table the next build extends; ~6 MB gz, uploaded with the tiles).
- Release file `tile-keys/1` (contract, OPTIONAL, gate 20 kB): key -> handle as runs, with the release's handles.
- Guards: (1) append-only (`check_extends`); (2) the release refuses tiles whose table is not the live release's tiles'
  table nor extends it (`release_problems`, `previous` = LATEST; live tiles from before T1446 hold no key, so the first keyed table may start anywhere — the 0.11 releases' handle tables were never kept); (3) exact pairing: `tiles_block` refuses a key map of
  other handles or whose digest is not the version prefix, `compatible` = `["<keys16>.*"]`; the app refuses the pair the
  same way (`tilesPaired` in `pair()` and in the phone's open). `app_gate.MUST_KNOW`: a release that ships `tile-keys`
  needs an app that reads it (0.12.0): an older app would read a key as a handle. App version bumped to 0.12.0 with a
  draft changelog entry, because `app_reads --check` requires it for a new format.
- App: `@app/data` `tileKeys.ts` decodes it (held to the pipeline's bytes by `app/fixtures/tile-keys/`); the boot reads
  it while the set opens (web: beside paint) into `Booted.tileKeys`; `releaseTiles` hands it with the atlas
  (`TileEndpoints.keys`). `@app/map` `tile-keys.ts` is the one boundary: reads (tap, visible, lit shapes, web per-tile
  ids, the phone's tile event, the MVT decoder) go key -> handle; atlas feature-state writes (both renderers, the web
  colouring target, the phone's batch) go handle -> key. Keyed tiles with no map read resolve nothing.
- Proof (small build, real tippecanoe, `test_tile_keys.py`): 96 streams z4-z10, one section added before all others:
  286 of 286 tiles change with handles, 8 with keys (only the tiles the new line is drawn in).
- Proof (full atlas, 2026-12-08, `data/generated/tiles-keys-a` -> `tiles-keys` in the b012/4-keys worktree): A = the
  12-04am atlas (`full.prev`, first table), B = the 12-04pm atlas (`full`) on A's table. Of B's 57,247 tiles 11 change
  with keys (one per zoom z5-z10, 3 at z11, 2 at z12) against 38,730 with handles (B cut again with handle ids). The
  T1447 patch A->B is 187,009 bytes for a 148,947,939-byte atlas (handles: 141,866,515), and rebuilds B exactly.
- Tests fail without the change (mutations: key not written; MUST_KNOW off; pairing check off; append-only check off;
  map read/write identity; app pairing off). Not covered by a test: the phone colouring hook's call into the helpers
  (`keyedBatch`, `tileSections` are tested).

## Owner

- [x] 2026-12-08 — ship in 0.12.0 or move to 0.12.1 like the forest (cost: one more full atlas build on top of the
  trims, plus phone proof of the patch update path)? Answer: "Ship in 0.12.0".
- [x] 2026-12-08 — Where the key table lives → "A: R2, with tiles": the gzipped table uploads with each tile release
  beside the archive, plus a copy beside the promoted tiles on the Mac; not in git.
- [x] 2026-12-08 — Keyed tiles were never on a phone (no release named them; Android ran on the old tiles). How to prove them: local release first, prove in batch 6, staging release now, or hold? → "C: Staging release now" (2026-12-08). Done as: a local `build --hold-latest` in the batch 4 worktree with the promoted keyed tiles, the staging site at 0.12.0, `deploy/staging/upload.sh` with MIN_APP_VERSION=0.12.0 (no release branch, no rc tag), then both phones against staging.
- [x] 2026-12-08 — The staging upload republishes run timing for the new tiles, and upload.sh runs that workflow only from
  origin's release/0.12.0, which the cut makes: phones on local data, push release/0.12.0 now, or wait for the cut?
  → "B: Push release/0.12.0 now". Pushed at a13b4eed1; the upload was never sent (answer below).
- [x] 2026-12-08 — Owner: "cant we just merge this untested megre both then cut and do test?" → yes: the staging
  detour stops; batch 4 and batch 6 merge on their checks, the keyed tiles are proven in the phone pass after the cut.
- [x] 2026-12-08 — release/0.12.0 could not be deleted (a repository rule protects release/*), and `release --cut`
  refuses a branch that exists → "A: You delete it": the owner deletes it on GitHub before the cut.

## Review (independent, 2026-12-08)
- Fixed (b7c9b7b99, second review): the install bar went back from the second stage (verify) to the download line
  when a downloaded patch would not rebuild and fell back to the full archive; the verify stage now waits until every
  patch has resolved. Test in patch.test.ts, mutation-checked.
- Fixed (6decf7a74): the regs store and Runs read the tile version's prefix as section_handles, which keyed tiles
  no longer carry (every Regulations page refused, Runs never painted); `tilesHandles` now names the handles the
  tiles stand for. Tests: regs.fixture (keyed manifest), tileKeys, runTiming; mutation-checked.
- Left, small: `useDrawn` `copyDraw` (test-bed probe only) reads `COPY_LINE` handles as keys; corridorLines and
  trace-geometry decode with the module-wide key map, not the call's (safe while every map sets the same keys);
  `tile_keys.live_meta` treats live keyed tiles with no local `tile_keys.json` as pre-T1446 (the per-release pairing
  stays exact).
- DEPLOY ORDER: keyed data needs app 0.12.0 (`MUST_KNOW`): a fresh 0.11 install says the app is too old once LATEST
  names a keyed release. Never promote keyed data to prod before 0.12.0 is in both stores.
