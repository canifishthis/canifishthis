# T1937 — Level on a coming day says "No level forecast"

Status: IN PROGRESS — built 2026-12-25

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1937 | Level on a coming day says "No level forecast" | IN PROGRESS | feat(T1937) | Dawson's word on the pictures, then merge |

Release: this release
Affects: both apps

Source: the bug hunt's round 48 (r48-deploy-2). Since T1904 no level is ranked ahead, so under Level a coming day was answered by the flow's rank.
The Skagit River said "Higher than normal" now (its level) and "Far lower than normal" on Saturday (its flow), with nothing forecast to change.

## Owner

- [x] 2026-12-25 — q-words-104, what to show under Level for a coming day → **a** (the findings page): "No level forecast, with a button to Flow"
- [ ] 2026-12-25 — the pictures of A and B with their words (the card promised "You see pictures first")

## What changed
- `donorView` gives `flowOnly` when Level is asked for a coming day and only flow is forecast. The box keeps its place, its heading and the picked day.
- Words (`CONDITIONS_WORDS.noLevelForecast`, proposals): "No level forecast", "The forecast here is for flow, not water level.", "See the flow forecast".
- The button changes Level to Flow and keeps the day. Now, Change and Flow are as before; so is a day with a level forecast.

## Test on the Mac
After merge, with the other phone looks: line 30 of `tickets/T1600-files/cloud-mac-checks.md`.
