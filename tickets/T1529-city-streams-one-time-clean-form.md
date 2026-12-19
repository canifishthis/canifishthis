# T1529 — City streams: one-time transformation into a clean form, tributaries as unnamed streams like FWA

Status: OPEN — needs a scoping pass with map pictures first; not 0.12.1 unless the owner says so

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1529 | City streams: one-time transformation into a clean form, tributaries as unnamed streams like FWA | OPEN | — | scoping pass with map pictures (Claude), then the owner picks |

Release: future
Affects: data

Source: T1413 / T790 item 9, owner 2026-12-11, asked about 9 stale or held continuation links between city streams.
His words, verbatim: "can we look on a map we should really figure all the city streams out. maybe we should do a one
time transformation into a good form and we could make the tribs unnamed stream instead? like the fwa.. idk".

## Why
The city streams (Burnaby, Port Moody, Squamish; `data/curated/waters/added_streams.json`) carry minted watershed codes.
Commit 8efa98468 (2026-10-29) regenerated that file and renumbered them, so 5 of the owner's 17 reviewed continuation
links (`data/curated/waters/continuations.json`, keyed by `wsc:` item ids) went stale and 4 new ones wait with no owner
row (`data/generated/bundle/continuations_held.json`). Any later renumbering does it again, unseen.

The 7 links (all Region 2), held, none written (owner 2026-12-11):

| Link (A → B) | State | What changed |
|---|---|---|
| Aliceville Trib.1-1 → Aliceville Trib.1 (Burnaby) | stale, back as held | top code only (900-059194 → 900-059187); same geometry |
| Eagle Trib.4-1 → Eagle Trib.4 (Burnaby) | stale, back as held | Eagle Creek now the FWA line; new codes; same shape |
| Beecher Trib.4 → Beecher Creek (Burnaby) | stale | city line replaced by the FWA line; now a plain tributary |
| Westway Avenue Drainage Ditch → Magnolia Creek Trib 1 (Squamish) | stale | ditch no longer added (drainage-named) |
| Finch Connector (Unnamed) → Logger's Lane Connector (Squamish) | stale | connector no longer added; receiver renumbered |
| Ramsay Trib.1-1 → Ramsay Trib.1 (Burnaby) | held, new | line reversed and lengthened by the 10-29 run |
| Thluk-Way-Tun Trib. 1 → Thluk-Way-Tun Creek (Burnaby) | held, new | geometry unchanged; top code renumbered |

Without a link a stream's lower end reads "the mouth" and has no ▲/▼ step; no rule moves either way.

## Work
1. Scoping: map pictures of the city streams (each city), what a clean form would be (stable ids, tributaries as
   unnamed streams like FWA's, names only where the city names a creek), and what it changes for anglers (search names,
   continuations, Area 28 salmon, T1246's three creeks). Options to the owner as one A-D question.
2. Build the picked form once; re-key or re-ask the continuation links; keep `continuations.json` untouched until then.

Size: M-L (scoping S). Owner: picks the form after the pictures. Default: n/a.
