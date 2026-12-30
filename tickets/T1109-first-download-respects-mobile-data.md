# T1109 — The first download respects mobile data: ask before downloading on data, and ask again if Wi-Fi drops

Status: OPEN — in T1606, beside T1549 (owner 2026-12-17: "Those three plus T1109"); owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1109 | The first download respects mobile data: ask before downloading on data, and ask again if Wi-Fi drops | OPEN — 0.10.1 (proposed); owner picks the words | | owner 2026-11-25, a tester's feedback |

Release: this release
Affects: mobile app

Source: owner 2026-11-25 ~00:50 (planning chat), feedback from one tester, relayed: "we need to make sure the initial
app download respects mobile data and if the user loses wifi or is on data it should ask the user if it is okay to
download etc" and "this was feedback from one user". Related: T756 (a "Wait for Wi-Fi" queue exists for the big
files), T760 (a paused system download waits without a word).

## Work
1. Evidence first: what the first install does today on each connection (Wi-Fi, mobile data, metered Wi-Fi, a
   hotspot), on Android, iPhone and web: which files start at once, how many MB, where "Wait for Wi-Fi" is offered
   and what its default is. Say the size of the first download in the words the reader sees.
2. On mobile data (or a connection the system marks metered): before any large file starts, one question with the
   size: "Download 000 MB now on mobile data, or wait for Wi-Fi?" The small files the app cannot open without may
   go first only if the question says so. Never a silent start on data.
3. Wi-Fi lost mid-download: the download pauses, says so, and asks the same question; nothing carries on over data
   on its own. Back on Wi-Fi it resumes by itself. The answer is remembered and can be changed in Settings.
4. The same rule for later data releases and offline map packs (one rule, every download path;
   `one-load-path-per-screen`).
5. Tests per platform for: start on data, Wi-Fi → data mid-way, data → Wi-Fi, the remembered answer; emulator check
   with the network switched during a first install. Pictures of the question, light and dark, to the owner.

## Acceptance
A fresh install on mobile data downloads nothing large before the reader says yes; switching Wi-Fi off mid-download
pauses and asks; the tests fail without the change.

Severity: medium–high (a first install can spend a tester's mobile data without asking). Release: 0.9.2 (the
planning chat's proposal; the owner did not name a release). Model: Opus (download queue, three platforms). Size: M.
Owner: yes (the words of the question).

## Owner

- [ ] 2026-11-25 — Pick the words of the question that asks before the first download uses mobile data (and again if Wi-Fi drops), from pictures. Proposed for 0.10.1.
- [x] 2026-12-25 — isbug-r64-two-1, a new install that waits for Wi-Fi said "Downloading" after a moment without signal: "The app stops waiting only
  when the phone has Wi-Fi. No new words." Yes. Done in the pull request of T1968 (`meteredNext`, netInfoConnectivity.ts); the rest is open.
- [x] 2026-12-29 — "Can we make the download more transparent" (a download stood still at 305 of 317 MB on 1.0.0). From pictures of three
  options, his pick: C, in rc 4 ("No do c"): how much is left, why it stopped, "Try again now", a file that began again is named and the bar
  goes back with it, and the four parts in a list that opens. Its words are in core `DOWNLOAD_WORDS`. Built in its own pull request; the
  Android test is on the Mac. Work item 3 is part done by it: Wi-Fi lost during a Wi-Fi-only download is said, with "Download now".
- [x] 2026-12-29 — "Fix it in rc 4" (his pick on a card): on Android, clearing the app's storage while the first download runs leaves the
  system's downloads with no file, and the app kept them (up to 10 minutes still, or from zero at the end). They are queued again at the start.
- [x] 2026-12-29 — "Fix in 1.1.0" (his answer about the start screen that says "Showing saved data" with nothing saved, slow line and no signal):
  only words the app has: "The connection is slow.", the website's "Offline. The page loads when you are back online.", else no line.
