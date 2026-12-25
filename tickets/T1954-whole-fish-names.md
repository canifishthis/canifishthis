# T1954 — A fish's name in Fish runs here is never cut in two

Status: DONE — merged 2026-12-25 (bbf6792bd, PR 1358)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1954 | A fish's name in Fish runs here is never cut in two | DONE | bbf6792bd | — |

Release: this release
Affects: both apps

Source: isbug-facts-runs-1. Campbell River, Facts, a phone 320 px wide: "Steelhe / ad" beside "Coming in from the sea".

## Owner

- [x] 2026-12-25 — isbug-facts-runs-1, on the findings page: "The name stays whole." → **"Yes, fix it"**

## What changed
- The row uses the shared `NameValue` (T1946): with no room for the name's longest word beside the note, the note goes under the name.

## Checked
- In the web app on staging data at 320 and 390 px.

## Test on the Mac
None: the same part as T1946's rows.
