# T1446 — Stable tile keys for sections, so a rebuild changes only the tiles that changed

Status: OPEN — left (Claude): append-only keys in tiles; bundle unchanged

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1446 | Stable tile keys for sections, so a rebuild changes only the tiles that changed | OPEN | — | append-only keys in tiles; bundle unchanged |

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

## Owner

- [x] 2026-12-08 — ship in 0.12.0 or move to 0.12.1 like the forest (cost: one more full atlas build on top of the
  trims, plus phone proof of the patch update path)? Answer: "Ship in 0.12.0".
