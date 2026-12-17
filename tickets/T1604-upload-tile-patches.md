# T1604 — The uploads never send the tile patches a release names

Status: IN REVIEW — 7a99d3d4c: both scripts send the patches; owner: see ## Owner (the W69 review; the PR is unarmed)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1604 | The uploads never send the tile patches a release names | IN REVIEW — built, awaits the coordinator's review | 7a99d3d4c | the prune already refuses a named patch the bucket lacks (that is how it was found); no new network check |

Release: this release
Affects: data

Found 2026-12-16 (T1603, the 1.0.0 upload rehearsal). `deploy/prod/upload.sh r-b533cb47afd5 --bucket
bc-fishing-regulations-staging --dry-run` stopped: "prune REFUSED: release/tiles/patches/atlas-deb54c0d7e11b146.16c39578ec8b-
deb54c0d7e11b146.d546f3356598.patch, named by r-cfb8e97ccdb7's manifest, is not in the bucket".

## Cause (measured)
- T1447 writes `tiles.patches` into the manifest (`pipeline/deliver/release/__main__.py` → `tiles/patch.py`
  `patches_block`) and the file into `data/release/tiles/patches/`.
- Neither `deploy/staging/upload.sh` nor `deploy/prod/upload.sh` copies `release/tiles/patches/`: they send
  `tiles/<id>`, map assets, the basemap and `release/<id>` only. The staging bucket held no patch at all.
- So r-cfb8e97ccdb7 (rc.5's data) named a file staging never served. A phone that held tiles `deb54c….16c39578ec8b`
  got a 404, reported it (`install.ts` `[patch] … downloading the whole archive`) and downloaded the whole archive.
  Degraded, not broken: the size saving was lost and a failure was reported.
- r-b533cb47afd5 (1.0.0) names no patch, and production's live and previous manifests name none, so the 1.0.0
  production upload is not affected.

## Done on staging (2026-12-16, T1603)
The one missing patch was copied from `data/release/tiles/patches/` to the staging bucket (sha256 3dfc07b9… and 125934
bytes, as the manifest says; immutable header). Both rehearsals then passed.

## Work
1. Both upload scripts send each `tiles.patches[].url` under `release/` with the tiles' immutable header, before the
   pointer is written. Same headers on staging and prod.
2. A cheap check (release checks or the staging smoke) asks the bucket, or the data host, for every URL a manifest
   names, the patches included, and refuses a missing one. Add it to `scripts/fast-fail.sh` only if it needs no network
   (AGENTS 20a).
3. A test pins that a manifest with `tiles.patches` makes both scripts copy them.

## Acceptance
- A staging release that names a patch serves it (`curl -I` 200), and the smoke fails when one is missing.
- A second agent reviews it (W69: deploy scripts).

Depends: none. Size: S. Owner: no.

## Owner
- [ ] 2026-12-16 — W69 review of `deploy/staging/upload.sh` and `deploy/prod/upload.sh` (the tile-patch loop); the PR is open and NOT armed for the merge queue until the coordinator has read it

## Built (2026-12-16, 7a99d3d4c)
Both `deploy/staging/upload.sh` and `deploy/prod/upload.sh` copy each `tiles.patches[].url` to `release/<url>` with the immutable header, before the pointer; none named (or no `patches` key) copies nothing. `pipeline/tests/test_deploy_gates.py` runs the scripts' own block with a recording `cp_` for two patches, none and no key, and pins the order before the pointer; writing the loop as `[[ -n $PATCH ]] && cp_` ended the loop with status 1 on an empty list and stopped the upload under `set -e` (the test caught it). The check that a manifest's named file is in the bucket is the existing prune refusal (`prod_prune`): it fired on r-cfb8e97ccdb7; a new network check was not added (AGENTS 20a: fast-fail takes none).
