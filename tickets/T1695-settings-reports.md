# T1695 — Settings kept, reports kept, and an honest changes page

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1695 | Settings kept, reports kept, and an honest changes page | IN PROGRESS | — | the pull request |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| web-use-9 | the Colours choice in Settings (Dark, Colour-blind) was forgotten at every start | it is kept on the device; with nothing chosen the app follows the phone, as before; a link's colours still last for that visit only |
| phone-3 | a new or restored Android phone went back to metric and never asked again | the Units, Zoom buttons and Colours choices are in Android's backup |
| r3-live-2 | the public page of changed rules compared with an internal test release: 2 waters listed where 48 had changed | a production build takes `--production` and compares with the release the public site is on; it stops when that release's record is not kept |
| r3-loader-2 | a problem report saved offline was lost when a second tab saved one too | each tab reads the list again before it writes, and adds or removes only its own report |
