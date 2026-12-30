# T2152 — Three wrong words on river gauge pages

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2152 | Three wrong words on river gauge pages | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the Mac's short test of 1.1.0-rc.3, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on the findings page (`hunt4-gauge-words`), with the words below.

## What it does
- **Flow (Liard River):** the page said "The app cannot show the water level here" under Flow, because the level was tried after the flow. Under Flow
  it says "the flow" now. Under Level it goes on saying "water level".
- **Change, at one gauge (Garbage Creek):** "The app cannot tell from this gauge's forecast if the water will rise or fall now." The answer at the
  top can rest on another gauge.
- **Change, of a whole river or lake (Crest Lake):** "The app cannot tell from the forecast if the water will rise or fall now." Not "the river".

## Acceptance
- [x] Tests in `ui/src/change.test.ts` and `core/src/change.test.ts`.
