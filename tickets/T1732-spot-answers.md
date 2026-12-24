# T1732 — A spot that was not deleted says so, and Refresh with no signal answers

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1732 | A spot that was not deleted says so, and Refresh with no signal answers | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: r7-phoneui-13 and r7-phoneui-14 of the bug hunt of 2026-12-22. Dawson said yes to both on the All findings page (2026-12-22, no
notes). A yes is "it is a bug", not an agreement to the words.

- r7-phoneui-13: a spot, a visit or a move that failed said "This spot was not saved". Each has its own sentence (`SPOT_NOT_DONE`).
- r7-phoneui-14: Refresh on the Spots list with no signal changed nothing and said nothing. The line beside the button now ends with why
  (`SPOTS_MENU.refreshNone`): no connection, or a connection and nothing came.

## Owner
- [x] 2026-12-22 — Dawson, 2026-12-22, on the card with the list of small new words: "Use them all". Asked: agree to the words: "This spot was not deleted. Try again.", "This visit was not deleted. Try again.", "This spot was not moved. Try again.", "You have no connection now. The app gets it when you are back online.", "The app could not get it now. Try again later."
