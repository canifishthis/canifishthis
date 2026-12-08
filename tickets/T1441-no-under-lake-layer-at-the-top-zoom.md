# T1441 — No under_lake layer at the top zoom

Status: IN PROGRESS (b012/4) — trim built; left: the rebuild's numbers

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1441 | No under_lake layer at the top zoom | IN PROGRESS (b012/4) | — | the rebuild's numbers |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
`under_lake` at the top zoom costs 5.0 MB on the z12 build (5.9 today). Check against T493 why it exists first.

## Acceptance
Nothing T493 needs is lost (read T493, test what it asked for); size measured. Size: S. Depends: T1438.
