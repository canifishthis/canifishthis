# T2001 — Escape closes the gauge list, small flows are not 0, and four words and marks that were not true

Status: IN PROGRESS — on `fix/T2001-small-things`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2001 | Escape closes the gauge list, small flows are not 0, and four words and marks that were not true | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: both apps

Source: bug hunt r66-tides-2, r77-choices-5, r79-words-2, -3, -5, r80-twin-1.

## Owner

- [x] 2026-12-25 — isbug-r66-tides-2, on the findings page: "While the list is open, Escape closes the list first." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r77-choices-5: "Feet in the closed line, as in the open rows. Conditions also says “km² of land” where Facts says square miles; that
  changes too." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r79-words-2: "On the phone it says “Online, or saved areas”. The website keeps “Online only”, because it is true there." →
  **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r79-words-3: "One more row in the key and in Help: grey, “No estimate”." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r79-words-5: "Help draws the red line with white dashes. No new words." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r80-twin-1: "A flow under 0.01 gets one figure, such as 0.0004. The chart already does this." → **"Yes, fix it"**

## What changed
- **Escape** (website): the gauge list hears it before Back does (`useEscapeClosesFirst`).
- **Imperial**: the closed "More about this river" and "More about this lake" lines say heights in feet; Conditions says "718 sq mi of land drains to this gauge".
- **Satellite** on More: by platform.
- **The grey**: `NO_ESTIMATE_KEY` is a row of the Conditions key under Flow, Level, Change and Temperature, and of Help.
- **Closed in Help**: the key's own swatch.
- **Small flows**: `figure`, the one way a flow is written: cards, shared pictures, alerts, visits and the public gauge page.

## Checked
Tests per point; typecheck and quick gates. Not on a phone.

## Test on the Mac
Line 40 of `T1600-files/cloud-mac-checks.md`.
