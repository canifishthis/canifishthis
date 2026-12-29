# T2095 — Old in-season changes get a warning near the top of the page

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2095 | Old in-season changes get a warning near the top of the page | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-inseason-old on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
- [x] 2026-12-28 — which look and which words, asked with pictures of three options: "B: one box for both". When both lists are old, the box
  replaces "DFO may have closed this water." on that page.

## What was wrong
- Old in-season changes show no warning box on a water’s page. The phone has had no signal for 14 days. A water’s page looks normal, and
  only a small line at the bottom says “in-season 14d ago, likely out of date”. A closure from last week is missing with no clear word.
  DFO’s closures of the same age do get a warning box.

## Work
- Use the box and the limit of 30 hours that DFO’s closures have. You see the new sentence as a picture first.

## What it does now
- Changes last read more than 30 hours ago (DFO's own limit): a box above the page's answer, on an open and on a closed page.
  "In-season changes last checked Dec 14" / "This page may miss a change or a closure. The app will check again soon." / Try again / Source.
- DFO's closures old too: the same one box, "In-season changes and DFO closures last checked Dec 14", with both source links. Read on
  different days: "In-season changes last checked Dec 14. DFO closures last checked Dec 12." One press asks for both.
- Only DFO's old, or DFO's never read: DFO's own box, as before. Fresh changes: nothing, also with no signal.
- Not on a tidal page or a part outside B.C.: B.C.'s changes are not about them.
- The words and the rule are in core (`inSeasonOldAt`, `inSeasonOldPage`); both boxes are drawn by one part (`regs/OldListsBox.tsx`).

## Acceptance
- A test that fails today and pins this: The page says near the top that a change or a closure may be missing, with the date the changes
  were last read. Done: `WaterScreen.oldInSeason.test.tsx` (3 tests, all failed on the old screens), `inseason.test.ts` "(T2095)" (the limit
  and the whole words) and one in `WaterScreen.outside.test.tsx`.
- Seen in the web build with test data: 390 wide light and dark (the same pixels as the approved picture), 320 wide, and Try again
  with new lists on the server takes the box away.
- Not checked: a real phone, large text, the colour-blind theme.

Size: S.
