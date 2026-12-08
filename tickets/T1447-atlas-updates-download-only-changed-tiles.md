# T1447 — Atlas updates download only the changed tiles (a patch file)

Status: OPEN — left (Claude): patch built beside the old atlas, swapped after a check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1447 | Atlas updates download only the changed tiles (a patch file) | OPEN | — | patch built beside the old atlas, swapped after a check |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Plan (`T1324-files/updates-plan.md`)
A release ships a patch file (changed tiles + the new directory): 1.18 MB / 20.5 MB for the last two builds with
T1446, against 170 / 206 MB today. The phone builds the new atlas beside the old one from old + patch, checks its
sha256, then swaps; any failure falls back to today's full download. Peak space ~414 MB for seconds (old + new).
Fixed-size chunks were measured and dropped (a full re-download at every size); content-defined chunks 18.3 MB at
64 KiB, worse than the patch.

## Acceptance
An update from the previous release downloads the patch, not the atlas; a corrupt patch falls back to a full
download; web keeps loading tiles by range. Size: M. Depends: T1446. Later, only if space is a complaint: base +
overlay archives (~248 MB peak; tile-server change on both platforms).

## Owner

- [x] 2026-12-08 — ship in 0.12.0 or move to 0.12.1 like the forest (cost: one more full atlas build on top of the
  trims, plus phone proof of the patch update path)? Answer: "Ship in 0.12.0".
