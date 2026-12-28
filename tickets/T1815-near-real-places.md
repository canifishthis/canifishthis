# T1815 — A water is never "near Boat Launch"

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1815 | A water is never "near Boat Launch" | IN PROGRESS | — | the pull request, then the next data build |

Release: this release
Affects: both apps, data

Source: r19-outliers-5 of the bug hunt. Dawson's answer on the All findings page, 2026-12-23.

## Owner
- [x] 2026-12-23 — r19-outliers-5, "Search says that a lake is “near Boat Launch”": "yes", no note. The card's suggestion: "A short list of names
  that are never used as “near”: “Boat Launch”, and plateaus as big as a region."

## What it does now
- Fifteen names are never used for "near": five places that tell nobody where a water is (Boat Launch, Cat Lake Dog Beach, Cayoosh Resort Protest
  Camp, Mid Valley Fisheries Enhancement, Squamish Riverside Day Use Area) and ten plateaus and plains as big as a region (Interior, Fraser,
  Nechako, Thompson, Stikine, Teslin, Nisutlin, Dease, Liard Plateau and Liard Plain). The next nearest place names the water.
- The list is in the release's contract (`NEAR_NEVER`) and in the app, held equal by a test. Each is still found by its own name in search.
- Forbidden Plateau stays: people use it as a place.

## Limits
- A release cut before this holds only the winning place of each water. Until the next data build, those waters say their region and unit with no "near".
