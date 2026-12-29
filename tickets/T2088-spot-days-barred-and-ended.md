# T2088 — A saved spot's days: no "Best" for a barred angler, nothing after the book ends

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2088 | A saved spot's days: no "Best" for a barred angler, nothing after the book ends | IN PROGRESS | — | the merge |

Release: this release
Affects: mobile app

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-best-barred, hunt-ended-rules on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
  His note on hunt-ended-rules: "it should use new book rules then?" Yes: a phone uses the new book once it has it. This is for a phone that does not.
- [x] 2026-12-28 — "B: warning over the days", on the card "Pick how a spot's days show that a water is closed to some anglers" (A: a short line
  on the day's card, as first built; B: the Rules page's warning over the days; C: its title over the days and a mark on each day).

## What was wrong
- A saved spot can call a day “Best” when you may not fish that day. With the profile “From outside Canada”, the Rules page of the Zymoetz
  River says on some days that you may not fish without a guide. A spot saved there can still call such a day “Best”. The same holds for an
  adult at about 22 lakes for young and disabled anglers, such as Idlewild Lake.
- A saved spot calls days “Closed” or “Best” from rules that have ended. The book ends on March 31, 2027. A saved spot goes on using it for
  days in April and does not say so. The map and the water page do say that the rules are out of date.

## What it does now
- A day on which the book closes the water to this angler (the age and home in the profile) is never "Best". It keeps its score, weather and flow.
  It is not called "Closed": a visitor with a guide, a disabled adult or an adult with a child may still fish.
- The Rules page's own warning stands over the days, with and without rated visits: "⚠ Closed to some anglers" and the rule's sentence, which says
  who may not fish, on which weekdays and dates, and on which part of the river. It is the same component and the same text source. It leaves out
  "(applies today)", and it opens no rule. With Imperial units its distances have miles too, as there. Only the rules that close the water to this angler are listed, each once.
- It is there when at least one of the days shown is such a day. When all are, the line under it ("... looks most like your visit") is not drawn.
- A screen reader hears "Closed to some anglers" on each such day too.
- Where only some of the parts near the spot are closed to this angler, the day is not "Best" and nothing is said, as for a part closed to all.
- A day after the book's last day has no "Closed" and no "Best", only the weather and the flow. A phone with the new book uses the new last day.
- Code: `barredOf` and `oneBarred` (core `regs/caveats.ts`), `regsLapsedOn` (core `menu/freshness.ts`), `spotRules.ts` and `likeVisit.ts` in
  `packages/ui`, `SpotPage.tsx` (`CaveatBlock`).

## Acceptance
- [x] `spotRules.render.test.tsx` "(T2088)": visitors on the Zymoetz, a youth water for an adult and a child, two zones at once,
  the last day of the book, the hook.
- [x] `visits.test.ts` "(T2088)": no "Best", no "Closed", the note, with and without rated visits. `caveats.test.ts` "(T2088)": who is barred.
- [x] `SpotPages.render.test.tsx` "(T2088)": the warning is drawn over the days, has no button, and each such day's label says it.
- [x] Seen failing on the old code, then passing.
- [x] Seen in the web app beside the approved picture: phone 390 light and dark, 320, and 900 wide.
- [ ] Not checked: a phone, large text, and a real youth lake end to end (no test release holds one: the test gives the Zymoetz's rule that
  lake's `closed_to`; the picture has that lake's own sentence).

Size: S.
