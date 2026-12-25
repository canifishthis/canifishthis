# T1953 — Under Level the box is on the day that was pressed

Status: DONE — merged 2026-12-25 (bbf6792bd, PR 1358)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1953 | Under Level the box is on the day that was pressed | DONE | bbf6792bd | — |

Release: this release
Affects: both apps

Source: bug hunt r59-late-2. Under Level a coming day was pressed, the page answered for that day ("No level forecast"), and the purple box stayed on "Now".

## Owner

- [x] 2026-12-25 — isbug-r59-late-2, on the findings page: "The box is on the day that you pressed." → **"Yes, fix it"**

## What changed
- `horizonChips` lights the day the panel answers for, whatever is ranked. It no longer takes a quantity.

## Not changed
- The big map has no forecast of level, so it paints Now there and its row says Now (T1189).

## Checked
- Tests with an answer and without. In the web app on staging data.

## Test on the Mac
None: the same part on phone and web.
