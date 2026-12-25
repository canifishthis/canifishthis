# T2003 — The shared picture of a gauge leaves the hours empty that nobody measured

Status: IN PROGRESS — on `fix/T2002-runs-saved-first`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2003 | The shared picture of a gauge leaves the hours empty that nobody measured | IN PROGRESS | — | merge; live with the next feed worker |

Release: this release
Affects: web app

Source: bug hunt r80-twin-2.

## Owner

- [x] 2026-12-25 — isbug-r80-twin-2, on the findings page: "The shared picture follows the same rule as the chart. It goes live with the next change of the feed
  worker." → **"Yes, fix it"**, with the note "I don't want it to not show data tho?"

## What changed
- One rule for the app's chart and the picture (core `readingHoles`): the line breaks where nobody measured for three hours, or for four of the
  station's own usual steps.
- His note: every reading stays in the picture. One reading alone between two holes is a dot. The test counts them.
- `CARD_REV` 5: each picture is drawn once more after the deploy.

## Checked
The test looks for the line in the drawn picture, and one picture was looked at. Not on the live worker.
