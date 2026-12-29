# T2101 — The Rules page: answers in the list of parts, a Salmon answer, a plain Back

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2101 | The Rules page: answers in the list of parts, a Salmon answer, a plain Back | IN PROGRESS — built, in its pull request | — | a look on a phone (`T1600-files/cloud-mac-checks.md`, line 52) |

Release: this release
Affects: both apps

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-read-2: Should each river part say if it is open or closed? → "A: Both answers" (2026-12-28)
- [x] 2026-12-28 — ui-read-3: What should the Salmon row say when the salmon differ? → "B: Open to see" (2026-12-28)
- [x] 2026-12-28 — ui-read-11: How should you get to the other parts of a river? → "A: One row" (2026-12-28)
- [x] 2026-12-28 — ui-find-12: What should the back button on a river page say? → "A: Back" (2026-12-28)

## What was wrong
- **The list of river parts does not say which parts are open.** The Fraser has 24 parts, and the list shows only
  place names. To compare two parts you must open each one.
- **The Salmon row has no answer when some salmon are open.** Other fish show an answer at the right, such as “15 a
  day”. The Salmon row is empty. On the Skeena you may keep only pink, and nothing says so.
- **The line to the other parts of a river is easy to miss.** “Other parts of this water have different rules” is 24
  pixels high, and only 4 pixels above the tabs.
- **The back button says “Rules”, but it goes to the big map.** “‹ Rules” stands right above the open tab “Rules”. The
  button leaves the river. It does not show its rules.

## Work
- ui-read-2: Under each name: one answer for game fish and one for salmon.
- ui-read-3: Always says open to see, like the trout row.
- ui-read-11: The part's name and the way to the other parts are one large button.
- ui-find-12: Says Back, the same as on the More page.

## Built
- The list and the page ask one core function (`partAnswers`); `tools/both-answers.test.ts` holds every part's row to its own page, and
  a run over all 1,900 parts of the staging release on 12 days of a year found no difference.
- No words where the page has none (tidal water, water outside B.C.), on open land nobody may enter, and while DFO's closures are not
  known or are too old. "Differs": salmon has more than one answer along the part, or on its two banks. A part the rule book closes on
  one bank alone says "Open", as its page does.
- The Salmon row says "open to see" when the salmon do not all have one answer; it never names a fish.
- Rules page: one row, 48 px or more. The Conditions page keeps its thin line, with the new words.
- "Back" on every page of a river; "Search" stays when the search is open under it. The phone's own back closes the list first.

## Acceptance
- Each part in the list has the same answer as its own page for the day picked.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
