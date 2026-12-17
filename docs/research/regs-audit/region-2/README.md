# Regs audit, Region 2 (Lower Mainland): what the app shows against the synopsis

Owner, 2026-12-17 (brief for threads 7-15), verbatim: "Compare what the app shows
(https://data-staging.canifishthis.ca/release/manifest.json -> the regs-<R> file) against the synopsis
(data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF directly: never start from the parsed
rows and look for confirmation. Per water: limits, sizes, dates/closures, gear/bait, species, and where the rule starts
and ends. Unsure counts as ✗, never "?". Change nothing under data/."

## Result (2026-12-17, cloud thread "Audit Region 2 regulations")

Marks in the tables: ✱ includes tributaries, fish = stocked lake.

186 book rows checked (book p.22-26, PDF p.24-28), plus the regional page (p.21). 179 ✓ (2 of them odd but ruled by the owner), 5 ✗, 2 pointer rows whose
rules live on another row. Nothing under `data/` was changed. Findings, in book order: `p22.md` … `p26.md`, then `regional-and-other.md`.

| # | water | what is wrong | kind |
|---|---|---|---|
| 1 | Alouette River | the all-year "upstream of the signs" closure climbs through Alouette Lake and closes Gold, Moyer, Viking and Evans creeks and the river above the lake (T19 climbs, T18 says a stretch rule does not; no ruling names this case); "no powered boats on mainstem" also reaches the river above the lake | where (unsure) |
| 2 | Fraser River above Mission | the side channels split the row's lines: Maria Slough lacks the night closure; Herrling and Seabird North lack the sturgeon bait and boat lines | where (unsure) |
| 3 | Chapman Creek | the words put the falls "below the power line"; the book says 550 m upstream. The place is the owner's choice; not yet in BOOK-ERRORS | words |
| 4 | Campbell River (2-4) | the signs are placed by a guessed 200 m offset, and the words say "(200 m upstream)" | words, maybe where |
| 5 | Stave River | the Northrop channel's "including its tributaries containing the fishway" is dropped | words |

Odd but ruled (owner, not errors): Tamihi Creek's falls (BOOK-ERRORS 9, O15) and McLennan Creek's two creeks
(BOOK-ERRORS 21). Moved from ✗ after the second review on PR #1053, checked against those pages.

No limit, size, date, gear or species was found wrong on any row. Every ✗ is about where a rule applies or the
words shown.

## How the app side was read

- Release `r-b533cb47afd5` (manifest on staging, 2026-12-17). The water, every `regs-<region>` and `regs-sid` file
  were fetched, checked against the manifest's SHA-256, and put back into the regs store with
  `pipeline.deliver.store.release.province_store` (it checks the store digest). `Store.export_subset()` gives every
  rule the app's answers are built from: the label the app shows, the fields (fish, numbers, sizes, dates, gear),
  and the waters, parts and tributaries each rule is bound to.
- For each of the 187 Region 2 entries: the rule labels and fields, the stretches each rule is on (named cuts and
  km), and the tributaries it walks to. A whole-water rule was also checked for parts of its water it misses (none
  but the tidal parts).
- Where a reading looked odd, `pipeline/docs/RULINGS.md` and `BOOK-ERRORS-FOR-THE-PROVINCE.md` were read; a row the
  owner has ruled on is ✓ with the ruling named.

## How the book side was read

The pages were rendered to images (200 dpi) and read from the picture, including the marks (✱, stocked fish), not
from the PDF's text layer: Region 1 found a hidden older text layer.

## Not checked

- The day-by-day decided answer (which rule wins when an own row and a walked tributary rule meet). This audit
  checks the rules and where they are bound, not the ladder's verdict per day.
- Unnamed tributaries (blue lines with no name) are not listed per rule; named ones are.
- Undrawn parts ("in swimming areas", "at the south end") are shown as words; their place on the water was not checked.
