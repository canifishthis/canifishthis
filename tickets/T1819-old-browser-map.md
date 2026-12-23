# T1819 — The website's map draws its water in older browsers

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1819 | The website's map draws its water in older browsers | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: live-3 on the All findings page (one error report from the live website: "t.signal.throwIfAborted is not a function").

## Owner
- [x] 2026-12-23 — live-3, "In some browsers, the website’s map draws no water": "yes", no note. The card's suggestion: "Add the missing
  command for old browsers, together with the fix for old iPhones and Macs."

## What it does now
- **Browsers of about 2021** (Chrome 87 to 99, Safari 15.0 to 15.3) lack `throwIfAborted`, which the map file reader
  calls on every tile, and `Object.hasOwn` and `.at()`, which the map library calls. `app/apps/mobile/oldBrowser.js` gives them these.
- **Safari 15 to 16.3** (the iPhone 7 and the first SE stop at iOS 15) could not read the map library's worker file at all: it holds a
  `static {}` block. `gl-worker.js` writes the copy down for those browsers. T1706 made the website itself open there.
- The worker's folder has a new name (`-old1`), because browsers keep these files for a year by name. The export check
  (`web-shell.mjs`) compares the file with the installed library's, written the same way, still byte for byte.

## Limits
- Not tried in a real old browser. Checked in today's Chromium with the commands taken away, and by the worker file holding no `static {}`.
- Firefox before 114 cannot start the map library's kind of worker. There, and in a browser older than these, the map still says it could not load.
