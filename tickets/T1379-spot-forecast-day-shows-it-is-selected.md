# T1379 — On a spot's page, the tapped forecast day does not show it is selected

Status: OPEN — 0.12.0 (UI)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1379 | A spot's tapped forecast day shows it is selected | OPEN — 0.12.0 | — | mark the selected day as the Conditions day picker does (aria-selected too) |

Source: staging report 89103ae9bb4ca2c3 (2026-12-02 20:44 UTC), first half: "For a spot viewing next days by clicking on
them has no indication that it is selected." (The second half, satellite on the spot picker, is T1378.) The spot page is
T1317's.

## Work
Give the spot page's day row the same selected look as the other day pickers (one shared component if there is one), with
`aria-selected` for the screen reader (rule 34).

## Acceptance
The tapped day is visibly and audibly selected; a component test pins the state. Size: S. Owner: no.

## Owner (2026-12-07)
- [x] Look (pictures `T1411-files/step5-a/T1379-*.png`, `step5-proposals-a.md`) → "A: ring follows tap": the tapped day gets the ink ring and bold name (as the Conditions picker); before a tap the ring is on the best day; aria-selected too.
