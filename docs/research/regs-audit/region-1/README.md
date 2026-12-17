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
- Result: 214 rows, 211 ✓, 3 ✗ (2 sure, 1 unsure). The first pass marked 11 ✗; an independent second review
  (PR #1052, 2026-12-17) found 7 of those are owner rulings and 1 is probably right. Checked against
  `pipeline/docs/RULINGS.md` and `GOTCHAS.md`. No row is missing and no extra row is in the app: 214 book rows,
  214 app entries.
  app: 214 book rows, 214 app entries.
- No ticket: `ledger.mjs --claim-ref` was refused (git 403) in the first session.

## The errors (✗)

| row | page | what is wrong |
|---|---|---|
| CAMPBELL RIVER | p14 | Sure. "John Hart Dam power station" is placed at the dam (km 8.5, John Hart Lake outlet); Elk Falls is at km 7.5. The power house is below the canyon (about 50.044 N, 125.311 W, beside the app's own power-line mark). So the app closes Elk Falls up to the dam and shows power house up to Elk Falls open (fly only, boats allowed). The second review: a cut at the OSM tailrace (5.64 km) is already proposed in `pipeline/regs/review/split_suggest.py` (T623 F2), waiting for the owner's tick. |
| PUNTLEDGE RIVER | p18 | Sure. The row prints "No Fishing tributaries" and "Fly fishing only upstream of the BC Hydro diversion dam …, including tributaries". The app closes the streams above the dam all year (31 named waters, through Comox Lake: Cumberland, Boston, Beech creeks show closed). The row's own "including tributaries" on the fly-only line says those are open. |
| EVE RIVER | p15 | Unsure. The signs are the owner's pin at the Eve River Main crossing, 12.4 km from the mouth; the book says about 5.4 km below the Hwy 19 bridge. Neither point measured. |

## Odd but ruled (the app does what the owner decided)

| row | page | ruling |
|---|---|---|
| (Lower) CAMPBELL LAKE'S TRIBUTARIES | p14 | T19 (RULINGS.md; GOTCHAS §6): a lake's tributary rule climbs through every lake above. The Feb 1-Jul 15 closure reaches Buttle and Upper Campbell lakes' creeks (Elk, Ralph, Wolf rivers, Myra Creek …) and stops at Buttle's "except Thelwood Creek". |
| JOHN HART LAKE'S TRIBUTARIES | p16 | T19, same climb for the Apr 15-Jul 15 closure. |
| CHEMAINUS RIVER | p14 | T9: "Bannon Creek takes both Chemainus closures." |
| MAIN LAKE, MINE LAKE | p17 | O11 (GOTCHAS): FWA names the Mine Lake polygon "Main Lake" (same GNIS id); owner: "keep on both add to gotchas". |
| NANAIMO RIVER | p17 | O17 (GOTCHAS): the struck "15" stays Oct 15; owner: "it is probably a format issue and is okay". |
| MAMIN RIVER | p17 | Owner's pin (T708, 2026-11-13), low confidence: the 3rd road crossing, 16.7 km along the stream, 9.0 km in a straight line from the tidal crossing. |

Probably right: GOLD RIVER (p16). The Ucona joins the Gold below the Muchalat in fresh water (FWA; the Gold's tidal
limit is at its mouth), and the row leaves out only the Muchalat and Heber.

## Open for the owner (not ruled by this audit)

- T19 and the Buttle Lake streams: by T19 the two dated closures above climb into Buttle Lake's creeks (Ralph River
  shows closed on Mar 1), while the book gives "Buttle Lake's tributaries" their own row, "Fly fishing only". Keep the
  climb there, or should Buttle's own row stop it?
- The same question for the Cameron River: Little Qualicum River's "No Fishing - All tributaries" climbs through
  Cameron Lake and closes the Cameron River and its creeks.

Worth a look, marked ✓: Quatse, Somass, Sproat, Stamp rivers read the row's bait-ban dates as lifting the region's
all-year stream bait ban for the other months. Strathcona Park "no powered boats" also lands on the short Campbell River
narrows between Upper Campbell and Buttle lakes. Small creeks marked ✱ with no named tributary in the app were not
checked further.

## The two questions from the first session

- Hidden older text on PDF p.17: it did not get into the app. No Regan Lake row; Qualicum River shows Aug 15-Oct 15 (not
  Aug 10); Rogers Creek has its row (No fishing Dec 1-Apr 30); St. Mary Lake is MU 1-1; Reginald and Rowbotham say
  "release all".
- Nanaimo River, Cedar Road Bridge to Hwy 19 bridge: the app shows Sep 1-Oct 15. Both copies of the book (2025-11 and the
  2026-08 revision, PDF p.19) print "Sept 1-Oct 15" with a line through the "15". Already ruled: O17 keeps Oct 15.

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
