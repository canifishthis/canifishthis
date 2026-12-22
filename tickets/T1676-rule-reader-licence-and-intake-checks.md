# T1676 — Rule reader, licence unit, place names and intake checks

Status: IN PROGRESS — built; waits for the review, its PR and the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1676 | Rule reader, licence unit, place names, intake checks | IN PROGRESS | — | review, the PR, an atlas and data build on the Mac |

Release: next release
Affects: data

Source: the bug hunt of 2026-12-22 (`isbug.json` on the findings page). Dawson answered yes to each ref below. All of it runs in
the map and data builds or when a book row is taken in, so nothing changes on a page until the next data build.

| ref | what was wrong | now |
|---|---|---|
| r3-atlas-1 | Limonite Creek and the streams above it carried Class I, unit Zymoetz River A, the stretch above its mouth | Class II, unit Zymoetz River B, the stretch it flows into (RULINGS Li5) |
| reach-2 | where a stream splits, the side branch could decide the licence unit, by the order pieces were asked | the main flow decides, whatever is asked first (pieces that flow into each other in a ring can still depend on it: the comparison below shows if any real water does) |
| bundle-1 | a release that lost to its own row’s quota still emptied the region’s rules, and could leave a fish with none | a beaten release releases nothing (Q24); a dated one stands over the row’s undated quota on its dates (Q12). No answer of today changes |
| r3-words-1 | places named "EXCEPT the outlet stream", "… Thompson River locat" and "… = transmission-line sign" | "falls 2.4 km downstream of Whiteswan Lake", "easterly border of the Skihist Ecological Reserve", "Zymoetz Canyon lower entrance (transmission-line sign)"; the check found a fourth, "boundary signs = QFN" (Big Qualicum River), now "boundary signs at the Qualicum First Nation fence" |
| r3-words-2 | the sturgeon closure’s title ended in "(r4x)" | "every non-tidal water outside the licensed Fraser watershed"; a rule id in a place’s words is refused |
| r5-mutate-3 | "no more than 2 kokanee over 30 cm" alone was taken as the whole quota | refused at intake, saying what to add. Not built: a form for a clause of the region’s own quota (the book prints none today; the message says to ask the owner) |
| r5-mutate-5 | "No Fishing on July 1", "on Fridays", "9 pm to 5 am" with the time left off was taken as closed all year | refused at intake. All 1,515 rows of today pass |

## On the Mac
- The atlas (reach step) and data build. Then `test_phase3_rulings.py` (needs the bundle): Limonite Creek is unit B only.
- Compare `licensing_section.jsonl` and `licensing_carried.jsonl` before and after: only Limonite Creek and the streams above it
  should change unit. Any other stream is reach-2 or a second creek at a unit’s line: look at it before the data goes out.
- Look at Sitkatapa Creek (Region 5): its mouth is the line between units "Burnt Bridge Creek" and "Atnarko/Bella Coola Rivers".
  It must hold one unit. Both are Class II on the same dates, so nobody is misled either way.
- `waterGroup.fixture.test.ts` and `waterNav.test.ts` hold the old Zymoetz name until the stored test release is made again.

## Owner
- [x] 2026-12-22 — Are these bugs? → yes to each on the findings page (2026-12-22)
- [x] 2026-12-22 — r3-atlas-1 → "Okay yes to suggestion" (2026-12-22)
- [ ] 2026-12-22 — The four place names and the sturgeon title are proposals, to see on the page after the data build.
