# T1448 — The basemap updates rarely: a release refuses a basemap change without a flag

Status: DONE — fedbc87b1 01c534215 — the basemap guard (`--accept-basemap`) merged (#658 #674)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1448 | The basemap updates rarely: a release refuses a basemap change without a flag | DONE | fedbc87b1 01c534215 | — |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
Between basemap builds 90% of tiles change even with ids ignored (OSM itself changed), so deltas do not help; each
basemap change is a full ~212 MB download. Update it on a slow cadence instead.

## Plan
The release step refuses a changed basemap unless a flag names why; the release notes say when the basemap changed.

## Acceptance
A release with an unchanged basemap does not re-download it; a changed one needs the flag. Size: S. Depends: none.

## Built
Preflight check `basemap` (`pipeline/release.py` `check_basemap`): the sidecar beside the tiles (`basemap.meta.json`) vs
the live release manifest's `basemap` (id, sha256, bytes). Different: STOP naming old, new and `--accept-basemap <new id>`
(a stale id still stops; not remembered). Unreadable sidecar or live record: STOP naming the cause (W46). A flag never covers a damaged live record. Unchanged: "not downloaded again". Tests in
`pipeline/tests/test_release_command.py`, each mutated to fail. Runbook: `docs/runbooks/release.md`.
"Live" is LATEST (the staging pointer), like every other preflight check, so a change accepted once becomes the next baseline.
On a rerun with a built candidate the check reads the sidecar, not the candidate's manifest (they agree unless the sidecar moved between build and rerun).
