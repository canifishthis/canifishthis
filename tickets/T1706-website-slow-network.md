# T1706 — The website's slow-line, storage and old-browser bugs

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1706 | The website's slow-line, storage and old-browser bugs | IN PROGRESS | — | the pull request; the words for browsers still too old (T1707) |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row; no notes on them).

| hunt ref | what was wrong | now |
|---|---|---|
| r3-loader-1 | after one slow spell "Slow connection" stayed for the whole visit | a fast download counts at once, and a measured speed is forgotten after a minute |
| data-release-10 | while a new release was being fetched, a page could be handed its file | a download is known by its address, which names the release |
| data-release-11 | a file that failed to download counted as fetched; the Offline page counted files the browser refused to keep | neither does |
| data-release-12 | the browser kept every old release's files | they go once the new release has opened |
| r6-long-3 | each DFO salmon update stayed in memory until the app closed | the older ones are dropped |
| r5-browsers-2 | on Safari older than 16.4 the website never opened | the one pattern it could not read is gone, and a test keeps it out |

- A tab still open on an older release downloads again what it needs after another tab opened the new one.
- r5-browsers-2 also asks for a message when the app's script cannot start. That is new words: T1707.
- Not tried on a real older Safari: none here. The pattern was the only one of its kind in the live site's scripts (bug hunt).
