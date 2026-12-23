# T1089 — The build-assets bucket is over R2's 10 GB free tier: store the big source file compressed, and write down how to refresh it

Status: OPEN — the code and the runbook are in review; the files already stored are not compressed yet.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1089 | The build-assets bucket is over R2's 10 GB free tier: store the big source file compressed, and a runbook for refreshing the sources | OPEN — 0.10.1, or the first free lane before it | | the Mac tries one pin and fetch, then pins the big files again; the owner confirms each delete |

Release: next release
Affects: repo only

Source: owner 2026-11-24 (planning chat): the `bc-fishing-build-assets` bucket "has too much data in it puts me
beyond 10gb total free threshold. can we clean it up?" Offered four ways; his answer, verbatim: "yes compress it then
we should have somethign mention hopw to rebuild it to update every so often too."

Measured 2026-11-24 (read-only listing): 12 objects, 11.49 GiB.

| Object | Size | Pinned in `data/source/pins.json`? |
|---|---|---|
| `source/9b35a8a7f394e6c8/bc_fisheries_data.gpkg` (2026-09-15) | 9,746 MB | yes |
| `source/a2c84de258187fb9/hydat.sqlite3` | 1,242 MB | yes |
| `DFO_TIDAL_BOUNDARY.gpkg` (2026-03-10) | 531 MB | no, but `data/fetch_data.py` downloads it |
| `source/6960ed933a82f6f6/basemap.pmtiles` | 215 MB | yes |
| `source/73befc72a74a0877/fish_obstacles.gpkg` | 31 MB | yes |
| `source/…/synopsis_raw_data.json`, `source/…/row_boxes.json` | under 1 MB | yes |
| `parsing/` (4 files, July), `extraction/synopsis_raw_data.json` (July) | 5 MB | no: leftovers |

So the bucket is live build input, not junk; one file is 85% of it.

## Work
1. Compressed pins in `pipeline/tools/source_pins.py`: `pin` uploads a compressed copy (zstd, or what measures
   best), `fetch` downloads and unpacks, and `check` still verifies the sha256 of the UNPACKED file, so a pin stays
   the same bytes the build read. Measure first and write the sizes here: the GeoPackage, `hydat.sqlite3` and
   `DFO_TIDAL_BOUNDARY.gpkg`. Target: the bucket well under 10 GB with room for the next version.
2. Re-pin the three big files compressed; prove a fresh `fetch` + `check` in a clean directory; only then delete the
   uncompressed objects (the owner confirms the delete, or does it). Delete the July `parsing/` and `extraction/`
   leftovers after checking nothing reads them (the pinned copies under `source/` replace them).
3. `DFO_TIDAL_BOUNDARY.gpkg` becomes a pin like the others (today it sits at the bucket root, unversioned).
4. One old version at most stays in the bucket: `pin` lists objects no pin names and says what to delete.
5. A runbook, `docs/runbooks/` (owner: "how to rebuild it to update every so often"): how to refresh
   each source from upstream (`data/fetch_data.py`, the HYDAT release, the tidal boundary scripts), how to tell it
   changed, pin it again, what must be rebuilt afterwards (atlas, tiles, gauges) and which checks prove the new
   version, and how often (a suggested cadence per source; HYDAT is quarterly). A line in the release runbook points
   at it.

## Acceptance
The bucket's size before and after is in the ticket and is under 10 GB; a fresh clone's `fetch` + `check` passes; the
runbook exists and the docs guard reads its paths; `bc.pmtiles` (pinned at 4,158 MB with a production-bucket URL,
not in this bucket) is noted as counted against the same account total.

Depends: none. Severity: low to medium (a few cents a month over the free tier today; it grows with each new pinned
version). Release: 0.9.2, or the first free lane before it. Model: Opus (pins are what builds trust), Sonnet for the
runbook. Size: S–M. Owner: yes (confirms the delete of the old objects).

## 2026-11-26 00:14: the owner adds combining and reducing R2 storage
Owner, verbatim: "but we can upload compressed all together then it is more simple? i think this is a future ticket.
lets sdd a ticket to combine and reduce the sotrage usage on r2". Folded in here (no new ticket): put the pinned build
sources in one compressed, hash-named upload (or compress each: a gpkg shrinks well); list every bucket by prefix and
size (build sources, old releases, tiles, old-site leftovers, the release history) with a keep / prune policy. The
trade-off to state: one bundle is simpler, but any changed input re-uploads all of it. Nothing in R2 is deleted
without his confirmation.

## 2026-12-22: the code and the runbook (cloud), and what changed since the measurement
Dawson, 2026-12-22, on building the small tickets of the release after 1.1.0: "yes you can do those 3 items."
- Items 1, 4 and 5 are built: `source_pins pin` compresses (zstd) where it saves 5 % or more, `fetch` unpacks and
  checks the unpacked sha256, `check` is unchanged, `pin --dry-run` measures, `unpinned` lists what no pin names and
  deletes nothing. Runbook: `docs/runbooks/refresh-sources.md`. The cadences in it are proposals.
- Since 2026-11-24 the one big file was split (T1333) and more was pinned. `pins.json` now adds up to **25.4 GB** in
  3,225 files, the 4.4 GB basemap included. About 7.2 GB of that is packed already (`.pmtiles`, zips, PDFs) and will
  hardly shrink. The other 18.2 GB would have to shrink to about 15 % for the bucket to be under 10 GB, so
  **compression alone will probably not reach the 10 GB target**. The owner's later words make it a soft target
  (OWNER-RULINGS, "R2 storage is a soft target").
- Not measured: the real files. The cloud has none of them; the Mac's `--dry-run` gives the sizes for item 1.
- Item 3: the tidal line is a pin already (`dfo/tidal_boundary.gpkg`). `data/fetch_data.py` still downloads the old
  `DFO_TIDAL_BOUNDARY.gpkg` at the bucket's root, so that copy stays until the fetch no longer reads it.
- Left: item 2 on the Mac (pin again, prove a clean fetch), the sizes before and after, then the owner's deletes.

## Owner

- [ ] 2026-11-24 — Once the compressed pins are proven, confirm the delete of the old uncompressed objects in the build-assets bucket.
- [x] 2026-11-24 — Bucket over R2's 10 GB free tier → "yes compress it then we should have somethign mention hopw to rebuild it to update every so often too." (2026-11-24).

## 2026-12-22: tried on the Mac, before merge
| File | Raw | zstd 19 (the default) | zstd 10 |
|---|---|---|---|
| `fwa/coast.gpkg` (dry run) | 586.2 MB | 234.2 MB (40 %), 20 s | 253.6 MB (43 %), 2 s |
| `bc/national_parks.gpkg` (pinned for real) | 3.6 MB | 2.3 MB | not run |

The real pin moved only `url` and the new `stored` in `pins.json`. With the file taken away, `fetch` brought it back
byte-identical (`cmp`) and `check` ended "3225 ok, 0 off". 43 pin tests pass. The other big files are not pinned again yet.
