# T1652 — The map says when its rules have ended

Status: IN PROGRESS — the map's bar is merged (#1153); the three related items are in review

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1652 | The map says when its rules have ended | IN PROGRESS — the bar merged | 3deb61df0 | merge the three related items; the phone look in the release pass |

Release: this release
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

## The three related items (from the book's own data, or with nothing to go stale)
1. The day picker offered all of 2027 once the book had ended. Now today is the last day it offers, read from the release's last day:
   "You cannot choose later days. These regulations ended on March 31, 2027."
2. The licence price line typed "2025–2027". Now it names no years: "Prices as printed in the B.C. Synopsis, before tax. Today's
   prices: gov.bc.ca/fish-licence". Reading the years from the data was left out: new plumbing for words the note does not need.
3. Tests that fail as the date moves on. The logic and render suites were run with the clock on January 2 and on April 5, 2027.
   Five failed, all the tests' own fault, and each now has its own day: `series-week` (from late December 2026), `visitPage` and
   `Inbox.shell` (from January 1, 2027), `WaterScreen.regs-props` and `partLabel` (from April 1, 2027).
   Not changed: a link to a day outside the picker's range still opens that day, as for any day past the picker's end.

## Owner
- [x] 2026-12-22 — How does the map warn? A: bar under the search (recommended). B: small button beside Today. C: bar at the bottom.
  D: B, and it opens on every start. Answer (tapped on the card, with pictures): "A: Bar under the search".
- [ ] 2026-12-22 — Are the words okay? They were shown in those pictures but not asked by themselves. Default: as built.
- [x] 2026-12-22 — Build the three related items? Answer (thread, verbatim): "In theory we will fix the book so maybe just a general
  note is enough?", then: "If there is a clean way to have it all derive you can do it we just don't want to add to much blaor
  that could break".
