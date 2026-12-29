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

## What was wrong
- A saved spot can call a day “Best” when you may not fish that day. With the profile “From outside Canada”, the Rules page of the Zymoetz
  River says on some days that you may not fish without a guide. A spot saved there can still call such a day “Best”. The same holds for an
  adult at about 22 lakes for young and disabled anglers, such as Idlewild Lake.
- A saved spot calls days “Closed” or “Best” from rules that have ended. The book ends on March 31, 2027. A saved spot goes on using it for
  days in April and does not say so. The map and the water page do say that the rules are out of date.

## What it does now
- A day on which the book closes the water to this angler (the age and home in the profile) is never "Best". It keeps its score, weather and flow.
  It is not called "Closed": a visitor with a guide, a disabled adult or an adult with a child may still fish.
- The day says why, in the Rules page's own words: "⚠ Closed to some anglers". With rated visits it is on the day's card, over its note. With none
  it is under the tapped day, and over the days when it is so on all of them (Idlewild Lake for an adult). The real Android app showed such
  days as "Very similar" or "Good, 4.0" with nothing about it; the coordinating chat asked for this line, in existing words, on 2026-12-29.
- Where only some of the parts near the spot are closed to this angler, the day is not "Best" and nothing is said, as for a part closed to all.
- A day after the book's last day has no "Closed" and no "Best", only the weather and the flow. A phone with the new book uses the new last day.
- Code: `barsWho` (core `regs/caveats.ts`), `regsLapsedOn` (core `menu/freshness.ts`), `spotRules.ts` and `likeVisit.ts` in `packages/ui`.

## Acceptance
- [x] `spotRules.render.test.tsx` "(T2088)": visitors on the Zymoetz, a youth water for an adult and a child, the last day of the book, the hook.
- [x] `visits.test.ts` "(T2088)": no "Best", no "Closed", the words, with and without rated visits. `caveats.test.ts` "(T2088)": who is barred.
- [x] Seen failing on the old code, then passing.
- [ ] Not checked: the screen itself, and a real youth lake (no test release holds one: the test gives the Zymoetz's rule that lake's `closed_to`).

Size: S.
