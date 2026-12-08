# T1276 — Tiles compatibility must name the calm-channel vintage

Status: OPEN — must land before the first data-only release after 0.10.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1276 | Tiles compatibility must name the calm-channel vintage | OPEN — before the first data-only release after 0.10.0 | — | the fix below, its test, a data-only release rehearsal |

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
