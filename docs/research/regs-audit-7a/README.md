# Region 7A (Omineca) regs audit, 2026-12-17

Owner's brief (Dawson, 2026-12-17, verbatim): "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the regs-<R> file) against
the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF directly: never start
from the parsed rows and look for confirmation. Per water: limits, sizes, dates/closures, gear/bait, species, and
where the rule starts and ends. Unsure counts as ✗, never "?". Change nothing under data/."

Read only: nothing under `data/` changed.

## How it was checked

- The book first: Region 7A is book pages 58-61 (PDF pages 64-67; PDF page = book page + 6). Each table page was
  read as text and as a picture (for the tributary, stocked, CW and Youth/Disabled marks).
- "App says": **the staging file.** `https://data-staging.canifishthis.ca/release/manifest.json` (data release
  `r-b533cb47afd5`) -> `regs-7a-2d46fb228cf8.sqlite.gz` (sha256 checked), with `water`, the other `regs-*` files and
  `regs-sid` it needs, read through the Python reference decoder:
  `pipeline.deliver.store.release.province_store(<release dir>).export_subset()`. Per row: every rule the file holds for
  the row's entry, and the waters and parts it lands on (part runs and each part's regional zone checked too).
- An earlier pass of this audit (same branch) read the curated rows instead, because that session could not reach
  staging. This pass redid the app side of every water from the staging file.
- Each "✓ (ruling …)" leans on `pipeline/docs/RULINGS.md`, which wins over my own reading.
- **Not checked from this file:** which lake polygon is which on the map (for example that "Morfee Lakes" is the south
  lake), the words the screens build from these rules, the stocked marks (they come from stocking data, not this file), and
  that the "Williston Lake — Zone A" shape takes in the strip 500 m east/upstream of the Causeway Road.
- A second, independent review on the PR (2026-12-17) found all 7 ✗ hold, no ✓ wrong and no missed error.

## Result

123 waters (every row of pages 59-61) and the Zone A page (58). **7 ✗**, all in "where", none in a limit, size,
date or gear number. Pages: [59](p59.md) (3 ✗), [60](p60.md) (2 ✗), [61](p61.md) (2 ✗).

Zone A page 58 (spring stream closure, single barbless and bait ban in streams, set lining, quotas, bull trout and
lake trout release rules, kokanee, burbot, whitefish, sturgeon, possession): all ✓ in the staging file, each bound to
every Zone A water of its kind (979 streams, 966 lakes, 1,961 waters in all).

The worst three:

1. Nation Arm (Williston), row 77: closed Apr 1-June 30 west of the sign line below the Nation River Bridge, and
   bull trout C&R there. The app holds both only as an "in part" note; the map shows the place open.
2. Endako River, row 36: the 7-12 row has no rules in the app. The whole river is one Region 6 part with Region 6's
   rules. The closure dates match, but any 7-12 stretch misses Zone A's stream rules (bait ban, single barbless,
   trout/char 2 from streams). Needs a look at where the region line crosses the river.
3. Nulki Lake, row 81: closed Apr 1-May 31 west of the signs near Corkscrew Creek. Only an "in part" note; not drawn.

The rest: Davis Bay's 500 m closed circle (row 25) and the Williston Causeway Road bait-ban zone (row 119) are notes,
not drawn; the sign spots on Chichouyenily (row 17) and Weston (row 115) creeks are put at 400 m above Williston Lake,
a guess with no ruling.

Changed from the earlier (curated) pass: Endako is now ✗ (the staging file binds no 7A rules to it); McMillan (69)
and Mugaha (73) are now ✓ (the stray "Stocked" symbol in the curated rows does not reach the regs-7a file).

Side note (not ✗): Chuchi, Indata, Tchentlo and Tsayta lakes are four separate waters in the app, but all four are
named "Nation Lakes", while each has its own rules (Chuchi: lake trout 2 a day; the others: possession 2).
