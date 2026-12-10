# T1494 — The water's Rules page: the tab row on one line, no small group headers in Species and limits

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1494 | Rules page: the four tabs on one line and looking good; drop the small headers in Species and limits | OPEN | — | proposal pictures, owner pick, build |

Source: owner 2026-12-09, on a phone screenshot of Chehalis River (Rules tab, 0.12.0 Play internal, versionCode 52),
verbatim: "Add ticket for 0.12.1 that removes the little headers in the specieis table in image here and also fixes
the tab appearance it used to be one line and look better we can revise it to actually look good."

What the screenshot shows (Android, phone width):
- The tab row "What you can keep / Gear / Methods / Licence" wraps: Licence sits alone on a second line. Each tab is
  a boxed button; the picked one has a purple border and a check. It used to fit on one line.
- "Species and limits" has a small header per group: a fish icon + "SALMON", and a fish icon + "GAME FISH", each
  above the rows (Salmon; Trout and char, 2 a day). The owner wants these little headers gone.

What to do:
1. Drop the group headers in Species and limits (`app/packages/ui-native/src/regs/KeepBlocks.tsx` and its web twin).
   The rows keep their own fish picture and name; check nothing else reads the group (tests, the DFO / B.C. marks).
2. The tab row on one line at the narrowest phone we support (360 dp) and on the web, in the large-text setting too
   (AGENTS: ESL readers, bad eyes): a revised look, not the old one back. Load the ui-change skill (AGENTS 34c).
3. Pictures before building: web first (owner 12-05), 2-3 looks as whole options A-D, then the phone after his pick.
   Both engines' screens (web and phone) get the change.
