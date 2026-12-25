# T1988 — The text for Google says that some parts are closed, and who may open a national park's water

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1988 | The text for Google says that some parts are closed, and who may open a national park's water | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: bug hunt round 87, cards isbug-r87-outside-2 and q-words-128 of the All findings page. Related: T1985 (closed to most adults), T1812
(some parts have no public access), T623 (the red warning on the page).

## What was wrong
- Dinosaur Lake's text for search engines was "Open all year", and its page says in red "Part of this lake is closed today". 42 lakes had this:
  in 12 a part is closed all year, in 30 for a season.
- 159 waters in national parks said "Closed all year". Their page says "Closed unless opened by Parks Canada".

## Owner
- [x] 2026-12-25 — "yes" on isbug-r87-outside-2: "The text for Google says that a part is closed." The card showed: "“Open all year. Some parts
  are closed.” It is like the words that you chose for land: “Some parts have no public access.”"
- [x] 2026-12-25 — q-words-128, "What should the text for Google say?" → "Closed unless opened by Parks Canada"

## What it does now
- After the open days: "Some parts are closed." It is there exactly when the page of the water warns that a part is closed, on any day of the year.
- A water that a closure of Parks Canada shuts all year says "Closed unless opened by Parks Canada". The words are the closure's own.
- A river with one part in the park, and other parts not, says no days, as before.
- The build stops on a text that leaves either out (`descriptionProblem`).
- No data build is needed.

## Checked
The texts of all 295 waters of the staging release r-82fc4a03690c that have such a closure, made with the site's own code: 42 say "Some parts
are closed.", 159 say "Closed unless opened by Parks Canada", and none is refused. Not checked: Google itself, which takes the new text on its
next visit.
