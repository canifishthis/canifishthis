# T1652 — The map says when its rules have ended

Status: IN PROGRESS — option A, the owner's pick, is built; the pull request is open

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1652 | The map says when its rules have ended | IN PROGRESS — built as A | — | merge; the phone look in the release pass |

Release: next release
Affects: both apps

Source: the plan for the 2027-2029 book (project thread, 2026-12-22). It recommended that the map warns after March 31, 2027, in the
small release after 1.1.0. Owner 2026-12-22, verbatim: "All 3 items sounds good".

## Seen
The web app with its clock on April 5, 2027: the Rules map draws the old book's open and closed waters and says nothing. Only a
water's Rules page and More say the rules are out of date.

## Work
- A bar in the map's notices (T1314's strip under the search bar): "Out of date: these rules were valid to Mar 31, 2027." and
  "Check the Province's rules ↗", which opens the Province's fishing-regulations page.
- It follows the one lapse rule (`regsLapsed`), so it comes by itself on April 1 and goes when the new data is in use. Offline too.
- Shown while the map draws the rules (Game fish and Salmon). Not on Conditions or Facts, which draw no rules. It has no close.
- A water's own map draws the same colours, so it has the same bar as a row on top (found by the second-agent review, 2026-12-22).

## Acceptance
- The words are pinned whole (`menu.test.ts`); the bar's place, link and when it is absent (`MapNotices.test.tsx`);
  the release's own date through the whole Shell, on the Rules map, Conditions and a water's map (`MapDay.shell.test.tsx`).
- Web pictures on April 5, 2027 at 320, 360, 390, 900 and 1280 px, light and dark; none on March 31, 2027.
- Release pass: seen on a phone with its date set past March 31, 2027.

## Proposed, not agreed (found beside it; build none without the owner's yes)
1. The day picker offers all of 2027 once the book has ended (core `dayPicker.ts` `dayRange`). Before that it stops at March 31.
2. The licence price line types "2025–2027" in the app (core `regs/words.ts` `PRICE_NOTE`): under new prices it would be wrong.
3. One app test was reported to fail once the date passes March 31, 2027 (`WaterScreen.regs-props.test.tsx`). Not checked here.

## Owner
- [x] 2026-12-22 — How does the map warn? A: bar under the search (recommended). B: small button beside Today. C: bar at the bottom.
  D: B, and it opens on every start. Answer (tapped on the card, with pictures): "A: Bar under the search".
- [ ] 2026-12-22 — Are the words okay? They were shown in those pictures but not asked by themselves. Default: as built.
