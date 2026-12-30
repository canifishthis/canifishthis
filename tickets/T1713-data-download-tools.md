# T1713 — The download, atlas and gauge tools never take less than they asked for as whole

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1713 | The download, atlas and gauge tools never take less than they asked for as whole | IN PROGRESS — merged, in v1.1.0-rc.2 | 2124cb2b3 | the first real source refresh on the Mac |

Release: this release
Affects: repo only

Twelve bugs the bug hunt found and the owner answered "Yes, a bug" to on the All findings page (2026-12-22). Proofs:
`bug-hunt/proof.md` in the project files, by ref. No source file, curated placing, gauge row or stream changed.

| ref | the bug | now |
|---|---|---|
| common-3 | a stream merge that died half way counted as fetched | merged in a copy that takes the file's place at the end |
| common-4 | a download cut short was kept for good | refused unless it has the size the server promised; the old file stays |
| common-5 | an old zip was used again under the new date | used again only while the server states the same date |
| common-6 | an empty answer re-dated the old layer | a failed fetch |
| gauges-4 | a busy salmon map server was saved as "no salmon area here" | asked 4 times, then the run fails; only "not there" is empty |
| r4-again-6 | a failed stream search wrote an empty list over the last one | an error before anything is written; an empty area is said |
| facts-1 | an atlas made of links, promoted onto its own source, could not be opened | promote copies the linked files in first |
| facts-6 | the README's rebuild dropped two hand-added streams | every source of the current file by default; leaving one out needs `--drop` |
| facts-7 | `--lakes` or `--tributaries-of` died at the end of the build | they turn on `--write-gpkg` |
| r2-curate-2 | a confirmed gauge could move to another water and stay "reviewed" | the promote stops with a list; `--keep-confirmed` keeps their rows |
| r2-curate-6 | a newer chart of one lake took the older sheet off its other lakes too | the sheet keeps its other lakes, draws nothing on the first, and gets it back if the newer chart is withdrawn |
| common-10 | the licence notice named a file that is gone | `cuts.json` |

Checked today: all 207 confirmed gauges are on their water, and none of the 9 sheets over several lakes has a newer chart.

## What the owner will notice
- The next FWA or parcel fetch downloads its zip once more: the zips kept from before have no date beside them.
- A streams fetch needs room for one more copy of the FWA file while it runs.
- Tiles already kept as empty by an old salmon map fetch cannot be told apart. Empty `cu_tiles/` before the next refresh.

- The fixes guard new downloads only. A survey map cut short before today is still kept: delete the folder's broken PDFs
  (or all of them) and fetch `bathymetry_pdfs` again. A streams layer half merged before today: fetch `streams` by name.
- The zip's date and the layer's recorded day are two questions to the server. New parcels published between the two (some
  minutes) would date the old ones by the new day; the next fetch corrects it.

## Not checked
No real download, atlas build or promote was run: they are off limits in the cloud. The tests use small stand-ins.
