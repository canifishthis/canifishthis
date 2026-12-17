# Region 7A (Omineca) regs audit, 2026-12-17

Owner's brief (Dawson, 2026-12-17, verbatim): "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the regs-<R> file) against
the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF directly: never start
from the parsed rows and look for confirmation. Per water: limits, sizes, dates/closures, gear/bait, species, and
where the rule starts and ends. Unsure counts as ✗, never "?". Change nothing under data/."

Read only: nothing under `data/` changed.

## How it was checked

- The book first: Region 7A is book pages 58-61 (PDF pages 64-67; PDF page = book page + 6). Each table page was
  read as text and as a picture (for the tributary, stocked, CW and Youth/Disabled marks).
- "App says": **not the staging file.** This cloud session's network does not allow `data-staging.canifishthis.ca`
  (the proxy refused it; the session started on the Default environment, not CanIFishThis, and cannot be moved).
  The manifest was read in a browser (data release `r-b533cb47afd5`, `regs-7a-2d46fb228cf8.sqlite.gz`), but the
  sqlite file could not be loaded. So the app side is the curated rows that build it:
  `data/curated/regulations/synopsis/region-7a.json` (Zone A) and the page 59-61 rows of `region-7.json`. Last
  change to `region-7a.json` on main: 2026-12-15 (#910), the day staging was published. **Not checked:** what the
  build did to these rows (the lifts, the cut points on the map, the words on screen). A Mac or CanIFishThis-env
  session should repeat the ✗ rows against the regs-7a file.
- Each "✓ (ruling …)" leans on `pipeline/docs/RULINGS.md`, which wins over my own reading.

## Result

123 waters (every row of pages 59-61) and the Zone A page (58). **8 ✗**, all in "where", none in a limit, size,
date or gear number. Pages: [59](p59.md) (2 ✗), [60](p60.md) (4 ✗), [61](p61.md) (2 ✗).

Zone A page 58 (spring stream closure, single barbless and bait ban in streams, set lining, quotas, bull trout and
lake trout release rules, kokanee, burbot, whitefish, sturgeon, possession): all ✓.

The worst three (a closed place that the map colours open; only a note says closed):

1. Nation Arm (Williston), row 77: closed Apr 1-June 30 west of the sign line below the Nation River Bridge, and
   bull trout C&R there. Not drawn.
2. Nulki Lake, row 81: closed Apr 1-May 31 west of the signs near Corkscrew Creek. Not drawn.
3. Davis Bay (Williston), row 25: closed all year within 500 m of the Davis FSR bridge. Not drawn.

The rest: the Williston Causeway Road bait-ban zone is not drawn (row 119); the 400 m sign spots on Chichouyenily
(row 17) and Weston (row 115) creeks are guesses with no ruling; McMillan (69) and Mugaha (73) creeks carry a
"stocked" mark the book does not print.

Side note (not ✗): Chuchi, Indata, Tchentlo and Tsayta lakes are all named "Nation Lakes" in the app, while each has
its own rules (Chuchi: lake trout 2 a day; the others: possession 2).
