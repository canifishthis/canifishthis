# T1731 — A tap keeps a half-typed new spot, and a long folder list scrolls

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1731 | A tap keeps a half-typed new spot, and a long folder list scrolls | IN PROGRESS | — | the pull request; one phone check in the release pass |

Release: next release
Affects: mobile app

Source: r9-saves-1 and r7-phoneui-11 of the bug hunt of 2026-12-22. Dawson said yes to both on the All findings page (2026-12-22, no notes).

## r9-saves-1
A flow alert or a link tapped while a new spot or visit was half filled in opened its water at once: the notes were gone and the photos
stayed on the phone with no spot. T1709 fixed the same for a saved spot's edit; the add page now uses the same gate.
- Something typed: the add page asks the question its Cancel asks. Keep editing drops the tap; Discard deletes the added photos and opens
  what was tapped. On a map of the page, the map closes as Cancel does, so the question is seen.
- Tapped while the spot is being saved: the save ends, then what was tapped opens. If the save fails, the question is there.
- Nothing typed: it opens at once, as before.

## r7-phoneui-11
"Move to folder" with many folders ran off the screen, with the last folders and Cancel out of reach. The list scrolls inside its box, as
the folder's own "add spots" list does.

No new words.
