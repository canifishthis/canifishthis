# T2135 — A salmon survey of the upper river stays above the lake

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2135 | A salmon survey of the upper river stays above the lake | IN PROGRESS | — | the Mac: make the run-timing files again; merge |

Release: this release
Affects: data

Source: the second bug hunt of 1.1.0 (h8-2). Owner 2026-12-29, on the findings page: yes.

DFO's "Pitt River - Upper" was also shown on the tidal river below Pitt Lake ("Seen in this stream", with DFO's counts). A survey whose name
says Upper, Lower, Above or Below keeps nothing past the lake on its other side: Upper and Above nothing downstream of it, Lower and Below nothing upstream (`bind.own_stretch`). If the point is
more than 5 km from the river, nothing changes.

Counted on the river base of 2026-12-28: 14 surveys lose sections, most the Kitsumkalum's lower one, which stood on the river above the lake (228
sections). Where one leaves, the nearest other survey of that river takes its place ("Adams River" below Adams Lake).

## For the Mac
Make the run-timing files again and read the diff report. Runs map: the Pitt River at Pitt Meadows no longer lists "Pitt River - Upper".
