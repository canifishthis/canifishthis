# T1708 — The website says why a page did not come: no connection, a failed file, an old browser

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1708 | The website says why a page did not come: no connection, a failed file, an old browser | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row; no notes on them). The yes is that
it is a bug; he agreed to the words below too (## Owner).

| hunt ref | what was wrong | now |
|---|---|---|
| r2-net-4 | with no connection, Facts was an empty page and Conditions a spinner that never ended | both say "Offline. The page loads when you are back online." (the Rules page's own line, already in the app) |
| r2-net-5 | a file that failed showed its web address, on Conditions and Facts with nothing to press | "The app could not load this water" ("the regulations" on Rules) with "Try again"; the address goes in the problem report |
| r5-browsers-2 | a browser too old to read the app's script showed the fish picture for good | "This browser is too old for this site. Update it, or open the site on a newer phone or computer." |
| r3-live-1 | a water page opened from Google first said "Today" about the day the website was built | its own pull request, after PR 1198 |

- A page that failed asks again by itself when the device comes back online. A release that refuses to answer keeps its own reason and has no Try again.
- r5-browsers-2: the pattern old Safari could not read is gone in T1706. This line is for browsers older still.
- Only a script that cannot be read shows the old-browser line (a SyntaxError before the app has drawn anything), never a slow or failed download.

## Owner

- [x] 2026-12-22 — Dawson, 2026-12-22, on the card with the list of small new words: "Use them all". Asked: agree to the words above (asked with pictures on the All findings page).
