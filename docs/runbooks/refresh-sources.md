# Runbook: refresh the build's source files, and keep their storage small (T1089)

The build reads files we did not make: the map of B.C.'s waters, the Province's layers, the river gauge history and
more. The big ones are not in git. Copies are in the `bc-fishing-build-assets` bucket on R2, and
`data/source/pins.json` names each one by its sha256, so every machine builds from the same bytes. The words here:

- **fetch**: download the pinned copies (`source_pins fetch`). A fresh machine does this (`fresh-machine.md`).
- **refresh**: get a newer version from the publisher (`data/fetch_data.py`).
- **pin**: upload a file and write it into `pins.json` (`source_pins pin`). It needs the `r2:` login, so it runs on the
  Mac. It is the owner's step.

All commands run from the repo root on the Mac. `PINS` stands for `.venv/bin/python -m pipeline.tools.source_pins`.

## How a file is stored

`pin` compresses each file with zstd and stores it compressed when that saves 5 % or more (`<name>.zst`, and the pin
gets a `stored` line). A zip, a PDF and a `.pmtiles` are packed already, so they usually go up as they are. The sha256
in the pin is always the unpacked file's. `fetch` downloads, unpacks and checks that sha256 before the file gets its
name; a damaged copy fails the run and is deleted, and never gets the real name (an older version that was there
stays, and `check` still lists it). Files stored before
compression have no `stored` line and work as they always did.

A compressed file needs room for both copies while it unpacks (up to about 9 GB plus the download for `fwa/fwa.gpkg`).

## When to refresh (proposed, not yet agreed by the owner)

| source | how often | command | how you know it is new |
|---|---|---|---|
| HYDAT (`eccc/hydat.sqlite3`) | when the feed says a newer one is out (about every 3 months) | `scripts/update-hydat.sh` (AGENTS 64; it builds too), then pin it (step 4) | the feed's notice. Run it only then: with ours the newest it still rebuilds the gauge numbers, for nothing |
| the Province's layers in `bc/`, and `parcelmap/` | twice a year, before a data release | `fetch_data.py --layers <name>` | live services: every fetch can differ, read the row counts `pin` prints |
| OpenStreetMap layers in `osm/` | twice a year, with the Province's | `fetch_data.py --layers <name>` | the day in the file's `.source.json` |
| the basemap (`protomaps/basemap.pmtiles`) | once a year | move the old file away, then `fetch_data.py --layers basemap` | `basemap.source.json` names the build |
| the Freshwater Atlas (`fwa/fwa.gpkg`, `fwa/coast.gpkg`) | only when the Province publishes a new one (ours is 2024-03-26) | `fetch_data.py --layers streams lakes …` (every layer of the file) | the day in `fwa.source.json` moves |
| habitat model, thermalscapes, depth charts, steelhead records | only when the publisher says so | `fetch_data.py --layers <name>` where it has one | the file's sha256. `habitat_access`, `thermalscapes` and the depth charts are NOT fetched while the file is there: move the old one away first |
| DFO's tidal line (`dfo/tidal_boundary.gpkg`) | when DFO moves its areas | `python -m data.build_tidal_boundary --skip-upload`, then pin the file. Without `--skip-upload` it writes over the bucket's only `DFO_TIDAL_BOUNDARY.gpkg` | DFO's pages |

`PYTHONPATH=. .venv/bin/python data/fetch_data.py --help` shows the flags; an unknown layer name prints every name.

## Refresh one source

1. **Fetch it.** `PYTHONPATH=. .venv/bin/python data/fetch_data.py --layers lake_surveys`
2. **See whether it changed.** `PINS check` lists every file that is not the pinned one. If yours is not listed, the
   file on disk is still the pinned one: nothing new came (or it was not fetched: see the table), stop here.
3. **See its stored size (uploads nothing).** `PINS pin --dry-run data/source/bc/lake_surveys.gpkg`
4. **Pin it (the owner's step).** `PINS pin data/source/bc/lake_surveys.gpkg --upstream "<where and when>"`. It prints
   the rows of each layer against the last pin and refuses a layer that lost more than 10 %. Look at the fetch first;
   `--accept-drop` is only for a source that really shrank.
5. **See what must be rebuilt.** `.venv/bin/python -m pipeline build --status` says whether the atlas needs a rebuild,
   and `.venv/bin/python -m pipeline build --dry-run` names each stage that will run and why. As the code is today:
   the FWA files, the management units, DFO's areas and every layer `area_closures.json` names move the atlas; HYDAT
   moves `clim` and `deliver`; the tidal line moves `tiles`; the fish, falls, dam, park and access layers move `facts`,
   `tiles` or both. The basemap is built on its own
   (`fresh-machine.md` section 6).
6. **Prove it.** Build beside the live atlas, never over it (AGENTS 17), then release to staging (`release.md`): its
   binding diff and answers diff show every water whose rules moved. Read them before anything is accepted.
7. **Commit** `pins.json` and the file's `.source.json` together, by PR.
   `pipeline/tests/test_source_pins_match_the_files.py` fails when they disagree.

## Store the files that are already pinned compressed (once)

The bytes do not change, so nothing is rebuilt. Only the stored copy and its line in `pins.json` move.

1. `PINS check` must end with `0 off`: only the pinned bytes may be stored again.
2. Measure: `PINS pin --dry-run data/source/fwa/coast.gpkg` and the same with `--level 10`. Level 19 (the default) is
   the smallest and slowest. Write both sizes and times into T1089, and use level 10 for the rest if 19 saves little.
3. Pin the big ones again. Each is written to `pins.json` as soon as it is up, so a run that stops loses nothing done. Leave out the zips, the PDFs and the `.pmtiles`:

   ```bash
   .venv/bin/python -m pipeline.tools.source_pins pin data/source/fwa/fwa.gpkg data/source/fwa/coast.gpkg \
     data/source/bc/habitat_access.gpkg data/source/eccc/hydat.sqlite3 \
     data/source/parcelmap/parcels_by_owner_type.gpkg data/source/bc/fish_observations.gpkg
   ```

   Pinning `bc/steelhead_observations.json` or `protomaps/basemap.pmtiles` again moves it to its new name: take its line
   out of `UPLOADED_AS` in `test_source_pins_match_the_files.py` in the same change.
4. `git diff data/source/pins.json`: only `url` and the new `stored` may differ. A changed `sha256` means the file on
   disk was not the pinned one: stop.
5. Prove a clean fetch in a new worktree with no `data/source` links: `PINS fetch`, then `PINS check` ends `0 off`.
6. Open the PR with `pins.json`. The old copies stay in the bucket until the step below.

## What is in the bucket that nothing names

`PINS unpinned` (read only; `pin` prints the same list at its end) shows the bucket's size and every file no pin of
this checkout names. `keep` marks a file that is still needed, with why. It exits 1 if a pinned file is not there or has
the wrong size.
**It deletes nothing.**

## Deleting old copies (the owner's decision, each time)

Deleting cannot be undone, and an old version may no longer exist at its publisher. Claude never does it without the
owner's yes for the named files. Before he is asked, all of these hold:

1. The compressed pins are merged to `main`, and a clean `fetch` and `check` passed from there.
2. No branch or tag still in use needs the old copy. Name each one, after `git fetch origin --tags`:
   `PINS unpinned --ref origin/release/1.1.0 --ref <the live data tag>`. What they need reads `keep`; only a `?` file may
   go. A branch or tag you did not name can no longer fetch what is deleted. Say so when asking.
3. The list he gets has each file's name and size, and the total.

After his yes, one file at a time, by its full name: `rclone deletefile r2:bc-fishing-build-assets/<the listed name>`.
Then `PINS unpinned` again: the file is gone from the list and it exits 0. One old version of a source may stay, for a
way back.
