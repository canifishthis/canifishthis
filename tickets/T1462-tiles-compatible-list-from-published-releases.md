# T1462 — Tiles compatibility lists the tile builds published releases named, not the local folders

Status: IN PROGRESS — part built 2026-12-11 (9b13a7f65), review found the gap below; owner picked 2026-12-07; 0.12.1 (owner 2026-12-08: 0.12.0 ships tiles and data together, so the local-folder id only matters for a later data-only release)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1462 | Tiles compatibility lists the tile builds published releases named, not the local folders | IN PROGRESS | 9b13a7f65 | a published record of each build's hidden set (design below; coordinator's call) |

Source: the batch 5a independent review of T1276, asked of the owner 2026-12-07. T1276's narrowed `tiles.compatible`
comes from `release/manifest.py` `tiles_compatible`, which globs the tile folders on the building machine, and a
narrowed list is part of the release id. The same inputs on another machine, or after old folders are deleted, give
another id (AGENTS 19). Deleting a folder also drops a build phones may still hold. Tile folders released before T1276
carry no record, so releases stay narrowed until those folders are deleted.

Owner 2026-12-07, asked as a dialog: A "Published releases": read the tile builds that published releases named (their
manifests), not the local folders. The same id on any machine, and a build phones may still hold is never dropped by a
local clean-up. A follow-up change after #705.

Work: `tiles_compatible` takes the tile ids from the published releases' manifests (the release root's kept manifests /
the published record), checks each one's `calm-hidden.json` record against the proven set, and a build with no record
counts as unproven, as today. Proof: the same release root with an extra or missing local tile folder gives the same id;
mutation-proved.
Size: S. Owner: picked. Default: n/a.

Done 2026-12-11 (9b13a7f65): `manifest.published_tile_ids` reads each kept release manifest's `tiles.current.id` and
the exact ids of a narrowed `tiles.compatible` (same sid space); `tiles_compatible` judges only those. A named build
whose folder is gone has no record, so it stays unproven (the list narrows; never widened by a clean-up). Proof:
`test_release_calm_vintage_t1276.py` (an extra or a missing local folder gives the same list); putting the folder glob
back fails 4 tests. On the real root, the unpublished local build `58f9ee22….06ae56442ec6` is no longer judged.

Review 2026-12-11 (HIGH): not done. 9b13a7f65 still reads the LOCAL release folders (an unpublished local cut counts, a
pruned one vanishes) and each build's record from its LOCAL tile folder, so deleting a proven build's folder moves the id.
Proposed smallest record: a committed `pipeline/deliver/release/published_tiles.json`, {tile id: sorted hidden piece
handles, or null for a build released before T1276}, appended by the staging publish step (`release/publish.py`) for each
release it publishes and committed with the release; seeded once from the published manifests' tile ids (null where no
record). `tiles_compatible` reads only that file: same on any machine, blind to local folders. A build in it with null is
unproven (narrows, as the ticket says); a build not in it was never published and is not judged.
