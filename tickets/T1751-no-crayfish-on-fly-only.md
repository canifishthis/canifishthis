# T1751 — "Fly fishing only" water still said "keep up to 25 crayfish a day"

Status: IN PROGRESS — built; needs the data build on the Mac before it merges

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1751 | No crayfish limit on water that is fly fishing only | IN PROGRESS | — | the Mac's data build, then the PR |

Release: this release
Affects: both apps

Source: the answers audit, question `q-answers-2` on the findings page.

## What was wrong
On about 35 waters of Regions 1 and 2 (Benson River, Vedder River in May, Healy Lake) the page said "Crayfish: 25 a day" and, on the
same day, listed crayfish traps under "Not allowed". A trap is the only way the app names to take crayfish.

## What was built
- `gear.no_crayfish_by`: the "fly fishing only" rule that shuts the traps. The Methods answer reads the same clause, so the two
  cannot disagree.
- The crayfish row says "closed" on that rule's days, and its sheet names the fly-only rule. Other days keep the 25.
- The checker (`engine.py`) knows it too, so the build refuses a page that says the old limit.
- The crayfish sheet on such a day opens with "Crayfish traps are not allowed on fly-fishing-only water." (`SUM_NO_TRAPS`), not with
  the hook sentence "If one bites, carefully release it."
- Not touched: "catch and release" water (RULINGS Q18), "artificial fly only" water, and every other fish.

## The Mac
One data build (with T1675 and T1676). Then look at the Vedder River on May 15 and on Jun 15, and at Benson River: crayfish
"closed" on the first and last, 25 a day on the second. The answers diff should show crayfish on fly-only waters and nothing else.

## Also written down
RULINGS Q34, from the same page (`q-answers-7`): Region 8's 20 brook trout from streams are any size. Nothing changes in the app.

## Owner
- [x] 2026-12-22 — "May you still trap crayfish on such a water?" → "No trapping: The page stops saying “keep up to 25”. It agrees with
  the Gear tab." (option picked on the findings page, 2026-12-22)
- [x] 2026-12-22 — "Do those size limits also count for brook trout?" → "No, any size: Nothing changes." (picked there, 2026-12-22)
- [x] 2026-12-23 — "What should it say?" (the closed crayfish sheet, `q-words-53`) → "“Crayfish traps are not allowed on
  fly-fishing-only water.”" (picked there, 2026-12-23)
