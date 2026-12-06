# T1448 — The basemap updates rarely: a release refuses a basemap change without a flag

Status: OPEN — left (Claude): release guard

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1448 | The basemap updates rarely: a release refuses a basemap change without a flag | OPEN | — | release guard |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.txt`, speed `T1324-files/speed-a-b.md`.

## Why
Between basemap builds 90% of tiles change even with ids ignored (OSM itself changed), so deltas do not help; each
basemap change is a full ~212 MB download. Update it on a slow cadence instead.

## Plan
The release step refuses a changed basemap unless a flag names why; the release notes say when the basemap changed.

## Acceptance
A release with an unchanged basemap does not re-download it; a changed one needs the flag. Size: S. Depends: none.
