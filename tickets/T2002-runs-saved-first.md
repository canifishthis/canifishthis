# T2002 — On a slow line the fish runs show the saved copy after 3 seconds

Status: IN PROGRESS — on `fix/T2002-runs-saved-first`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2002 | On a slow line the fish runs show the saved copy after 3 seconds | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: both apps

Source: bug hunt r80-twin-3.

## Owner

- [x] 2026-12-25 — isbug-r80-twin-3, on the findings page: "The copy shows after 3 seconds. The new one takes its place when it comes. Rules, notices and salmon
  already work this way." → **"Yes, fix it"**

## What changed
- The saved run timing answers 3 seconds after the ask, whichever file is late (the index too), and says that the new one is `coming`. The Runs map and
  "Fish runs here" on Facts then take the new one by themselves.
- While one set is on its way, a second ask gets the same answer: it would only take half of the slow line.
- A saved set of another map version than the phone draws is not shown early: it paints nothing.

## Checked
Tests with a slow line in the source and in the hook. Not on a phone.

## Test on the Mac
Line 41 of `T1600-files/cloud-mac-checks.md`.
