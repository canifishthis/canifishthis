# T1276 — Tiles compatibility must name the calm-channel vintage

Status: DONE — 77b57ea34 (b012/5a). built and tested; the data-only release rehearsal is owed (below): on staging, in batch 6 after all of 0.12.0's changes (owner 2026-12-08)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1276 | Tiles compatibility must name the calm-channel vintage | DONE (b012/5a) | 77b57ea34 | a data-only staging release rehearsal, batch 6 after all changes |

Source: T1241's second review (the main chat, 2026-11-28), a Medium finding. Related: T1241 (calm side channels),
T1240, P18.

## The scenario
T1241 makes the tiles carry first zooms derived from the reach run's bindings: a side channel bound like its river is
first drawn at z12 (`pipeline/deliver/tiles/calm.py`, `layers/calm.json`). The release still declares, as before T1241,
that ANY tile build of the atlas pairs with ANY data release of it:
- `pipeline/deliver/release/manifest.py:27` (the module doc) and `:52` (`tiles.compatible = ["<handles16>.*"]`);
- the app's `app/packages/data/src/manifest.ts:175` `pair()` takes the tiles a device holds when the manifest names
  none current, or when they match `compatible`.

When the manifest names current tiles, `pair()` takes those and the app fetches them (`manifest.ts:151,175`). The gap
is the window before that download completes, and an offline pack from an older tile build: there, after a data-only
release, the device draws NEW answers over OLD hide flags, which the bundle-side proof (`bundle/calm.check`) cannot
see. A channel that since gained its own closure or another answer is then hidden on that device zoomed out.

## Fix idea
- When the calm list a release was proved against differs from the one an older tile build carries, `compatible`
  names the exact tile id (or the calm digest, `calm.json`'s reach digest plus the hidden set) instead of
  `<handles16>.*`.
- The app then refuses the old pairing (`tiles-incompatible`) and fetches the current tiles.
- Unchanged calm lists keep the wildcard, so P18 still holds: no re-download.

## Not known
- Whether a device installs tiles atomically with the data (a release with new data and old tiles in between).
- How the offline-maps page reports an incompatible pack.

Severity: medium (a closure could be hidden below z12 on a device after a data-only release). Size: M (pipeline
manifest + app pairing + tests on both sides). Model: Opus.

## Nits from T1241's re-review (noted, not fixed there)
- `pipeline/release.py` `failed_stage_tail` has two cases where it can quote the wrong log:
  - with `--jobs 1` the stages write no logs of their own, so it may quote an older run's;
  - with `--jobs` > 1, a stage still running may be newer than the one that failed.

Acceptance: a pipeline test where the calm list differs from an older tile build's sees `compatible` name the exact build; an app test sees `pair()` refuse the old tiles (`tiles-incompatible`) and fetch; an unchanged calm list keeps the wildcard (no re-download).

## Built (b012/5a, 2026-12-07)
- Each released tile build keeps `calm-hidden.json` in its version folder (`tiles/calm.py` `RECORD`, written by
  `version.to_release`): the pieces it hides zoomed out.
- `release/manifest.py` `tiles_compatible`: the wildcard stays when every tile build of the sid space under the release
  root hides only pieces the bundle proved (the set beside `atlas.meta.json`, read by `bundle.calm.load`); else
  `compatible` names the exact builds that do, the current one first. A build with no record proves nothing. A current
  folder whose record differs from the proven layers is refused.
- A narrowed list is part of the release id (`build.ship`, `rebase.said_of`); the wildcard is not, so every older
  release recomputes to its own id. `slices` passes a narrowed list through.
- App: `pair()` already refused an exact list it is not in; a test now pins it (`release.test.ts`, T1276).
- Not known, answered: a phone installs data and tiles as one set (`install.ts` swaps the pointer after both), so it
  pairs new data with old tiles only when a manifest names no current tiles. A tile build pruned from the release
  root (production prunes them) is outside what a release can judge.
- First release after this: tile folders released before it have no record, so it names the exact current build.
  No phone re-downloads for that (it pairs the manifest's current tiles); it is the safe default.
- Nits fixed: `failed_stage_tail` reads the stage the last build run names as failed, from that run's folder only.
- Proof: `pipeline/tests/test_release_calm_vintage_t1276.py` (8), `test_tiles_calm.py` (two stage-tail tests),
  `app/packages/data/src/release.test.ts` (T1276). Mutations: narrowing off (3 fail), the id without the list
  (1 fails), a build with no record taken as proven (1 fails), exact ids read as the sid space (app, 1 fails), the old
  `failed_stage_tail` (2 fail).

Review note (batch 5a review, owner's call): the narrowed `compatible` list comes from the tile folders on the
building machine (`release/manifest.py` `tiles_compatible`), and a narrowed list is part of the release id. The same
inputs on a machine holding other tile folders give another id (AGENTS 19), and tile folders released before T1276
carry no record, so releases stay narrowed until those folders are deleted. The app pairs either form correctly. Left
as built in this PR. Owner 2026-12-07: list them from the published releases instead, as T1462 (after #705).
