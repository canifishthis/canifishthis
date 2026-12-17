# Regs audit, all regions (2026-12-17): one summary

Nine cloud threads read the 2025-2027 synopsis (the PDF page pictures, not the parsed rows) and compared each row
with what the staging app shows (release `r-b533cb47afd5`, read through `province_store`). Each region then had a
second, independent review on its own PR; the pages here follow those reviews. Read only: nothing under `data/`
changed, nothing was fixed.

Owner's brief, 2026-12-17, verbatim: "Per water: limits, sizes, dates/closures, gear/bait, species, and where the
rule starts and ends. Unsure counts as ✗, never "?". Change nothing under data/."
Owner, 2026-12-17, verbatim: "dont fix stuff in regulation audit only audit and make a report".

The nine audits came as PRs #1050-#1058 (and the early Region 1 draft #1048); this one PR holds them all. Each region
keeps its own ticket (T1616-T1624) for the follow-up work: fix, rule or drop each ✗.

## Per region

| region | page | rows | ✗ that hold | odd but ruled | ticket |
|---|---|---|---|---|---|
| 1 Vancouver Island | [region-1](region-1/README.md) | 214 | 3 | 6 | T1618 |
| 2 Lower Mainland | [region-2](region-2/README.md) | 186 | 5 | 2 | T1619 |
| 3 Thompson-Nicola | [region-3](region-3.md) | 173 | 14 | 8 | T1621 |
| 4 Kootenay | [region-4](region-4.md) | 224 | 12 | 8 | T1622 |
| 5 Cariboo | [region-5](region-5.md) | 183 | 6 (+5 lakes, map gap) | 7 name links, L28, P3 | T1623 |
| 6 Skeena | [6 part A](region-6-a.md), [6 part B](region-6-b.md) | 123 | 19 | 2 already known | T1616 |
| 7A Omineca | [region-7a](region-7a/README.md) | 123 | 7 | Stellako (Li5) | T1620 |
| 7B Peace | [region-7b](region-7b.md) | 58 | 4 | Cameron lakes (name link) | T1624 |
| 8 Okanagan | [region-8](region-8.md) | 107 | 6 (+10 points not checked) | 4 | T1617 |
| **all** | | **1,391** | **76** | | |

Almost no ✗ is in a number. The only wrong limit found: Little Rancheria River (Region 6), whitefish 15 where the
book says 5, and no 1-over-35 cm grayling cap (already T1279). Nearly every other ✗ is about where a rule applies.

## The ✗ fall into six kinds

1. **A closure on part of a lake is a note only, so the answer reads open** (about 30 rows; ruling E2, T10, T372:
   `undrawn_part` is "not yet mapped" by design). Region 3: Adams, Leighton, Loon, Mahood, Shumway, Shuswap, White.
   Region 5: Canim, Dragon, Green, Mitchell, Quesnel. Region 6: Babine (Pinkut), Buckinghorse, Klahowya, François,
   Helene, Kitimat west half, Silverthorne, Takysie. Region 7A: Nation Arm, Nulki, Davis Bay, Williston causeway.
   Region 7B: Dinosaur, Letain, Rainbow, Wolverine. Region 8: Mabel, Christina (and Mara, Rosemond: boats only).
   One gap in the reader and the map, not 30 data errors; the worst rows are listed below.
2. **A tributary gets the wrong rules from its main water (✱)**. Region 1 Puntledge (closed above the dam, the row's
   own "including tributaries" says fly only); Region 2 Alouette (a stretch closure climbs through the lake);
   Region 4 Bighorn Creek (keep 2 with bait, the book sends it to Wigwam: release, bait ban) and Irishman Creek's
   tributaries; Region 5 South Atnarko (open all year up to Tenas Lake, and char "keep 1" where the book says release);
   Region 6 Nass (closure stops at the Meziadin, not the signs below).
3. **Youth/Disabled waters read open to adults** (Region 3: Hamilton, Isobel, Rose, Tulip lakes, Paul Creek). The
   rule is listed but no tap frame closes the water to anglers 16 and over.
4. **A start or end point is a guess or the wrong place**. Region 1 Campbell (power house placed at the dam; a fix
   waits for the owner's tick in `split_suggest.py`), Eve; Region 2 Fraser side channels, Campbell (2-4); Region 3
   Adams River "200 m", Clearwater bridge; Region 4 Asher, Columbia, Creston WMA; Region 6 Cranberry, Diana Creek,
   Hays, Prudhomme; Region 7A Chichouyenily and Weston signs; Region 8: 10 points not checked on a map.
5. **A row binds no water, or the wrong one**. Region 5 Frog, Redfern, Squirrel; Region 6 Squirrel (both
   BOOK-ERRORS 22); Region 7A Endako (no 7A rules on any stretch); Region 8 Vaseux lagoons, Shannon netted part;
   Region 4 Peckhams Lake.
6. **Words only, no answer changes**. Region 2 Chapman, Stave; Region 4 Whiteswan part names, Wigwam km 42; Region 5
   the EXCEPT part names, Chuckwalla, "Wentworth Lake*".

## The worst ten (an angler is told they may fish or keep where the book says no)

1. Region 5, South Atnarko River up to Tenas Lake: open all year in the app; the book closes it all year.
2. Region 4, Bighorn (Ram) Creek: keep 2 with bait; the book says catch and release and bait ban (Wigwam ✱).
3. Region 6, François Lake outlet: in winter the map shows "keep 5"; the book closes it Nov 15-May 31.
4. Region 3, Shumway Lake: almost the whole lake is closed Apr 1-Oct 31; the app says keep 5.
5. Region 7B, Dinosaur Lake: two closed stretches read "keep 5" every day.
6. Region 7A, Nation Arm (Williston): closed Apr 1-June 30 west of the sign line; reads open.
7. Region 3, Youth/Disabled waters (5): open to every adult.
8. Region 1, Campbell River: the stretch from the power house up to Elk Falls reads open; it is closed.
9. Region 6, Little Rancheria River: whitefish 15, the book says 5 (T1279).
10. Region 8, Mabel and Christina lakes: the closed ends read open in spring.

## Open questions for Dawson (from the reports; answers dated under each)

1. Region 1: by T19 the Lower Campbell and John Hart closures climb into Buttle Lake's creeks, but Buttle Lake's
   tributaries have their own row ("fly fishing only"). Keep the climb, or does Buttle's row stop it? The same for
   the Cameron River above Cameron Lake (Little Qualicum's "No Fishing - All tributaries").
2. Region 2: Alouette River's "upstream of the signs" closure climbs through Alouette Lake (T19) though T18 says a
   stretch rule does not. Which wins?
3. Region 4: Whiteswan Lake's outlet below the falls: open only Jun 15-Jul 31 (today), or Apr 1-Jul 31?
   Also the open BOOK-QUESTIONS entry on Trout Lake's tributaries (Glenn, Wilkie, Asher).
4. Region 5: Hotnarko River reads closed all year (T8), but T8's own example in RULINGS says the Atnarko closure does
   not close the Hotnarko. Which is right, the app or the example?
   Filed as T1625. Owner, 2026-12-17, verbatim: "App is right (Rec.)"; RULINGS T8's example corrected (T1625).
5. Region 8: Shannon Lake's netted-off part: do the lake's bass 8 and perch 20 hold there too?
6. Across regions: the "in part" closures (kind 1) stay a note by design. Should the answer at least say "closed in
   part" until the parts are drawn?
   Owner, 2026-12-17, verbatim: "Keep it a note only" (the "in part" closures stay a note).

## What is not checked anywhere

The day-by-day answer was sampled, not walked for every day; unnamed tributaries were not listed per rule; the
stocked marks come from stocking data and were not checked; Region 8's 10 boundary points need a map.
