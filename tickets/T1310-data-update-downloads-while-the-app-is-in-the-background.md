# T1310 — The data update keeps downloading while the app is in the background
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1310 | The data update keeps downloading while the app is in the background | OPEN | — | next release: reproduce on the emulator, then move the download to the system's downloader |

Owner 2026-11-29, Play Internal build 45 (0.10.0, staging data): "the refresh data for 0.10 is not being downloaded in background when app is minimized. It should still download with system download."
Not yet reproduced by an agent. Work: 1. find how the update's files are fetched today and why they stop when the app is minimized (JS fetch paused with the app, or a system download that is cancelled). 2. the update's files go through the system's background downloader (Android DownloadManager or WorkManager; iOS background URLSession), resume after a kill, and are verified (size, sha256) before the swap as today. 3. the progress shown on return is the real one; a failed download is said, never silent (W46).
Acceptance: start the update, minimize the app for the whole download, return: the update is complete or still progressing, never restarted from zero; pinned by a device-driver flow.
Depends: none. Size: M. Owner: no. Default: n/a.
