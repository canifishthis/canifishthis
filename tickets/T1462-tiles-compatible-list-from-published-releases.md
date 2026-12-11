# T1462 — Tiles compatibility lists the tile builds published releases named, not the local folders

Status: DONE — 2026-12-11 (9b13a7f65, c55976b73, 687d9a6b7: the committed published-tiles record); owner picked 2026-12-07; 0.12.1 (owner 2026-12-08: 0.12.0 ships tiles and data together, so the local-folder id only matters for a later data-only release)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1462 | Tiles compatibility lists the tile builds published releases named, not the local folders | DONE | 9b13a7f65, c55976b73, 687d9a6b7 | — |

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

Built 2026-12-11 (036c5ab2a seed, c55976b73, coordinator's go): `pipeline/deliver/release/published_tiles.json`, committed, {tile id:
sorted hidden handles | null}; `tiles_compatible` reads only it. Written only by the release flow (stage 5 follows, row
`published-tiles`, `release.stage_published_tiles`): the candidate's current tile build added and committed alone with
the release id on the release branch, pushed by the push gate, to main by the merge-back PR; a failed write or commit
stops the release. Seed: the releases tagged `data/<r-id>` on GitHub whose manifests were on this machine:
r-5fdc1a49235d → deb54c0d7e11b146.16c39578ec8b (its calm record, 730 pieces), r-cb33c6f1a341 →
d1d41f99e934f3a1.2fec32703b09 (null, released before T1276). r-0aec88ed3edb and r-cdf4f2afe5fe (tagged, manifests gone)
are older atlases' sid spaces: not judged by any release of today's atlas. Tests (`test_release_calm_vintage_t1276.py`):
an extra local folder, an unpublished local cut and a deleted published folder give the same list; a null build
narrows; folder glob back fails 2; `test_release_command.py`: a record that cannot be written stops at follows.

Review 2 2026-12-11 (687d9a6b7): (1) the release tests' world did not mock the record's commit, so the suite committed
for real (the seed commit, reworded as 036c5ab2a); now `R.published_tiles_changed` / `R.commit_published_tiles` are
mocked and an autouse guard asserts every test there leaves HEAD and the release's paths as found. (2) never widen on
a missing build: preflight check `published-tiles` reads the record at every `data/<r-id>` tag on GitHub and stops when
this checkout's record lacks one of its builds (or holds it with another hidden set), or a post-record tag holds no
record; exempt by name, `PRE_RECORD_TAGS`: r-0aec88ed3edb, r-5fdc1a49235d, r-cb33c6f1a341, r-cdf4f2afe5fe. This closes
the old known limit (a branch cut before the last merge-back PR now stops, never widens). Mutations: the missing-build
line off fails 2, the check out of PREFLIGHT fails 1. (3) moved: the step now runs last in the follows, after the tests
on the candidate, right before the push gate (the latest point on the release branch); a release that stops after it
leaves its build recorded, which only narrows. (4) the ledger is saved right after the commit; an uncommitted edit of
the record stops the step (mutation fails 1).
