# T2083 — A DFO page that could not be read is told, and one new row holds no region

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2083 | A DFO page that could not be read is told, and one new row holds no region | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-dfo-held, hunt-dfo-small on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- No “last checked” warning when a DFO page opens but the app cannot read it. When DFO rebuilds a region’s salmon page and the app cannot
  follow it, the app keeps the old rules but still marks the page as checked today. In a test, a full closure posted on October 29 was still
  missing on November 20, and the map and the water page gave no warning. Only small words on the Salmon card said that the region could not
  be read.
- One new or reworded DFO row can stop salmon updates for a whole small region. If the number of places on a DFO page changes by more than a
  fifth, or more than a quarter are unknown, the app stops taking that region’s changes. Regions 4, 5A, 7 and 8 list only one to three
  places, so one added row is enough. DFO did reword the places of Regions 5A and 7 in August 2025.

## Work
- Keep the time of the last page that was really used, and let the map, the water page, the Salmon card and More all show that time. Tell
  you again each day while a region is held.
- Stop a region only when several places change, not one or two. Keep the stop for a page that really looks broken.

## What it does now
- The feed gives each region a second time, `used`: when the page whose rows are the answers was last read. A page that opens but cannot
  be used moves only `checked`. The page date (`asof`) stays with the rows too.
- The map's bar, the water page's box, the Salmon card and the DFO line in More all count from `used`. After 30 hours the known warning
  shows, as when DFO's site is down. More shows the oldest region's time. No word on screen is new.
- An older app reads the new feed and ignores `used`; a newer app on an older feed uses `checked`, as before.
- The owner is told once a day while a region is held, also on a day when DFO's page does not open. The phones are not woken for it.
- A region is held as before: its number of waters moves by more than a fifth, more than a quarter of its places are new or reworded, or
  its section list changes. One exception: one or two added or reworded places hold no region, however few it lists, while every place we
  have is still on the page, itself or plainly reworded.
- Plainly reworded (`same_place`): only words that name no place differ ("that portion of", the two ends told the other way round), and
  the side is the same. A landmark swapped, added or gone, or a changed distance, is no rewording: "Cottonwood Island Bridge" for
  "Foothills Boulevard Bridge" reads 0.9 alike, and the closure would go with it. In doubt the region is held.
- So a page that lost a place, a page with several reworded places and a page with nothing we know are held just as before the fix. The
  first build of this ticket read them; the review found that closures went with the lost rows (Long Lake and Wannock in Region 5B).

## What the recorded pages say
115 readings: each recorded page of 2017 to 2026 against the curated places, and against the page before it. 8 were held before, 6 are held
now. These two are now read:
- Region 7, page of 2025-08-21: its one place told from the other end, the same words.
- Region 5A, page of 2025-08-21: both places reworded, "that portion of" and "British Columbia" added.

Still held: Region 6's 2020 rebuild, its pages of 2017 and 2018 against today's places, Region 2's two changes of 2023, and Region 3 from
the page of 2025-04-01 to the one of 2026-08-14: one place reworded, and "Mainstem waters of the Fraser River" gone for one stretch of it.
Region 1 to 8 each still hold with their table emptied, or with only made-up places in it. Regions 1, 2, 3, 5B, 6 and 8 hold with their
place texts shortened or with words put in front; Regions 3, 5B and 8 hold with places dropped.
As before this ticket, a loss under both limits is read, and the owner is told of each lost place at once (`dfo-gone`).

## Acceptance
Tests: the feeds worker's `dfo.t2083.test.ts`; five cases in the shared vectors and the list `same_place`
(`small_region_new_row`, `small_region_reworded`,
`small_region_rows_lost`, `small_region_place_swapped`, `small_region_three_reworded`);
`test_dfo_salmon.py`, `test_dfo_live.py` and `test_dfo_vectors.py` (`t2083`); in the app `dfoClosures.test.ts` and
`dfoCheckedAt.render.test.tsx`. Each failed on the old code, except those that say a broken page still holds.
- [x] A test that fails today and pins this: The “DFO closures last checked” warning counts from the last day the rules were really read.
- [x] A test that fails today and pins this: One new or reworded row is read as in the big regions: known places stay up to date, and the new
  place is listed as not on the map yet.

Not checked: the live feed and the app on a phone. The fix needs a deploy of the feeds worker; until then the app reads `checked`.

Size: S.
