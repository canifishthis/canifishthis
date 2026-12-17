# Regs audit, Region 1 (Vancouver Island): what the app shows against the synopsis

Owner, 2026-12-17 (brief for threads 7-15), verbatim: "Compare what the app shows
(https://data-staging.canifishthis.ca/release/manifest.json -> the regs-<R> file) against the synopsis
(data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF directly: never start from the parsed
rows and look for confirmation. Per water: limits, sizes, dates/closures, gear/bait, species, and where the rule starts
and ends. Unsure counts as ✗, never "?". Change nothing under data/."

## State (2026-12-17, done)

- Synopsis side: all 214 Region 1 rows (book pages 14-19, PDF pages 16-21), read from the rendered pages by the first
  cloud session: `p14.md` … `p19.md`. Regional rules (book p.13) below.
- App side: read 2026-12-17 from staging release `r-b533cb47afd5` (manifest → `regs-1`, `water`, `water-shared`). For
  each row: the rule words the app shows (the `rule` and `lic` labels of the row's entry), and the waters and stretches
  each rule lands on (rulesets per part, with their tributary lists). Split points were checked by their km from the
  mouth where the book gives a distance.
- Result: 214 rows, 203 ✓, 11 ✗ (6 sure, 5 unsure; unsure counts as ✗). No row is missing and no extra row is in the
  app: 214 book rows, 214 app entries.
- No ticket: `ledger.mjs --claim-ref` was refused (git 403) in the first session.

## The errors (✗)

Sure:

| row | page | what is wrong |
|---|---|---|
| (Lower) CAMPBELL LAKE'S TRIBUTARIES | p14 | "Tributaries" runs up through Strathcona Dam: the Feb 1-Jul 15 closure lands on 34 waters, among them Buttle Lake and Upper Campbell Lake streams (Elk River, Ralph River, Wolf River, Myra Creek …) and Campbell River above Strathcona Dam. |
| JOHN HART LAKE'S TRIBUTARIES | p16 | The same: the Apr 15-Jul 15 closure lands on the same 34 waters and on Campbell River up through Lower Campbell, Upper Campbell and Buttle lakes. |
| CAMPBELL RIVER | p14 | "John Hart Dam power station" is placed at the dam (km 8.5, John Hart Lake outlet). The power house is below the canyon (about 50.044 N, 125.311 W, beside the app's own power-line mark). So the app closes Elk Falls up to the dam and leaves power house up to Elk Falls open (fly only, boats allowed). Check on a map. |
| PUNTLEDGE RIVER | p18 | "No Fishing tributaries" lands on 36 waters through Comox Lake and up the upper Puntledge (Cumberland, Beech, Boston creeks …). Streams above the diversion dam get both "No fishing" and "Fly fishing only": the app shows them closed; the book says fly fishing only, "including tributaries". |
| MAIN LAKE (Quadra Island) | p17 | The row is also bound to Mine Lake. |
| MINE LAKE | p17 | So Mine Lake gets bait ban and single barbless hook Nov 1-Apr 30, which its own row does not have. |

Unsure (the app may be right):

| row | page | why unsure |
|---|---|---|
| CHEMAINUS RIVER | p14 | Banon Creek (the boundary creek) gets both the downstream and upstream closures, so it shows closed Dec 1-Sep 30. |
| EVE RIVER | p15 | Signs placed at km 12.4 from the mouth; the book says 5.4 km below the Hwy 19 bridge. Not measured. |
| GOLD RIVER | p16 | Ucona River is among the tributaries closed Dec 1-Aug 15; it may enter the estuary, not the river. |
| MAMIN RIVER | p17 | "Third bridge about 10 km above the tidal boundary" is at km 16.7 from the mouth. |
| NANAIMO RIVER | p17 | See below: the book's "Oct 15" is struck through. |

Worth a look, marked ✓: Quatse, Somass, Sproat, Stamp rivers read the row's bait-ban dates as lifting the region's
all-year stream bait ban for the other months. Strathcona Park "no powered boats" also lands on the short Campbell River
narrows between Upper Campbell and Buttle lakes. Small creeks marked ✱ with no named tributary in the app were not
checked further.

## The two questions from the first session

- Hidden older text on PDF p.17: it did not get into the app. No Regan Lake row; Qualicum River shows Aug 15-Oct 15 (not
  Aug 10); Rogers Creek has its row (No fishing Dec 1-Apr 30); St. Mary Lake is MU 1-1; Reginald and Rowbotham say
  "release all".
- Nanaimo River, Cedar Road Bridge to Hwy 19 bridge: the app shows Sep 1-Oct 15. Both copies of the book (2025-11 and the
  2026-08 revision, PDF p.19) print "Sept 1-Oct 15" with a line through the "15", and no other date. Still not clear what
  the line means: ask the Province.

## Regional rules (book p.13, PDF p.15), read from the page

- Summer closure: no fishing in any stream of MU 1-1 to 1-6, July 15-Aug 31 (tables list exceptions).
- Single barbless hook: all streams of Region 1, all year. Bait ban: all streams of Region 1, all year (exceptions in
  the tables); and all streams of MU 6-12 and 6-13, Nov 1-Apr 30.
- Region 1 daily quotas (not Haida Gwaii): trout 4, not more than 1 over 50 cm (2 hatchery steelhead over 50 cm
  allowed), 2 from streams (must be hatchery); release all wild steelhead, all wild trout from streams, all char
  (includes Dolly Varden). No general minimum size for trout in lakes or hatchery trout in streams. Bass unlimited;
  crayfish 25; kokanee 5 (none from streams); white sturgeon catch and release only; yellow perch unlimited.
- Haida Gwaii daily quotas: trout/char 5, not more than 1 over 50 cm, 3 Dolly Varden, 2 from streams; release
  trout/char under 30 cm from streams and all wild steelhead; kokanee 10 (none from streams).
- Possession = 2 daily quotas. Annual: 10 steelhead in B.C. per licence year (hatchery only kept).

## Found while reading the PDF: a hidden older text layer

PDF page 17 (book p.15) carries text that is not drawn on the page: an older copy of the book p.16 rows (Puntledge
to Salmon River). A reader that takes the PDF's text layer, not what is printed, gets rows that are not in the book
(REGAN LAKE 1-6; Qualicum "Aug 10-Oct 15" for "Aug 15-Oct 15"; St. Mary Lake 1-11 for 1-1; no Rogers Creek row).
Checked in the app 2026-12-17: none of it got in (above).
