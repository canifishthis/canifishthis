# T1924 — Two dead DFO links, and the empty Spots page says where Add is

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1924 | Two dead DFO links, and the empty Spots page says where Add is | IN PROGRESS | — | the pull request; the Google Play listing's own text needs the new address |

Release: this release
Affects: both apps

Source: bug hunt round 55, cards isbug-r55-screens-1 and isbug-r55-screens-3 of the All findings page.

## Owner
- [x] 2026-12-24 — "yes" on isbug-r55-screens-1: both Fisheries and Oceans Canada links on "Sources and licences" are dead.
- [x] 2026-12-24 — "yes" on isbug-r55-screens-3, whose card showed the new words: "Tap Add at the top, or press and hold the map."

## What was wrong
- The licence link opened DFO's "Error 404" page. The salmon rules link opened DFO's front page, because DFO took that page away.
- The empty Spots page said "Add one below, or press and hold the map." The Add button is at the top.

## What it does now
- Licence: https://www.dfo-mpo.gc.ca/terms-avis/terms-conditions-avis-eng.htm (opened 2026-12-25: "Terms and conditions").
- Salmon rules: https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/index-eng.html (opened 2026-12-25: "Recreational fishing in British Columbia").
- Both live in `pipeline/common/sources.py`; `sources.generated.ts` and `NOTICE` are written from it.
- `app/store-listing/full-description.txt` had the same dead salmon link. The file is right now; the text on Google Play is changed by hand.
- The region pages the salmon feed reads (`.../fresh-douce/region6-eng.html`) still work and are not touched.
