# T1955 — The Runs map loads on a slow line

Status: DONE — merged 2026-12-25 (d6499507a, PR 1360)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1955 | The Runs map loads on a slow line | DONE | d6499507a | — |

Release: this release
Affects: both apps

Source: bug hunt r60-weak-6. The two files of the Runs map (199 and 827 kB) had 30 seconds each for all of it. Below about 275 kbit/s they were cut, asked for
again from the start, and cut again: "The app cannot show run timing. The app could not load the run timing." 1.0.0 has it too.

## Owner

- [x] 2026-12-25 — isbug-r60-weak-6, on the findings page: "The map loads slowly, but it loads." → **"Yes, fix it"**

## What changed
- The two files come as the release files do (`fetchVerifiedResilient`): cut only when nothing comes for 20 seconds, or below 32 kbit/s; up to four tries.
- A phone that holds an older set shows it after 30 seconds, as before. The new one comes behind it and is there the next time the Runs map asks.
- The check of a downloaded file no longer holds the screen (`verifyAsync`), for a phone's first install too.

## Not changed
- Our server sends these files packed and the phone unpacks them on the way, so a line that drops half way starts that file again. A slow line does not drop.
- A slower line than 32 kbit/s can still fail.

## Checked
- Tests with files that come for 60 seconds, that drop half way, and with an older set on the phone.
- In the web app on staging data with the line held to 200 kbit/s: the Runs map came after 62 seconds, each file asked for once. Not on a phone.

## Test on the Mac
None of its own.
