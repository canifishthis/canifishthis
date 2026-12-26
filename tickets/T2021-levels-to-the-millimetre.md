# T2021 — Kootenay Lake's level buttons say three different levels

Status: IN PROGRESS — built and tested, waits for its merge and the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2021 | Kootenay Lake's level buttons say three different levels | IN PROGRESS | — | merge into the data branch; the data build |

Release: this release
Affects: data

Source: isbug-r93-alertform-1, All findings page. In the alert form Kootenay Lake's buttons Middle, High and Very high gave the same level, so
an alert at "very high" came at a middle level.

## Owner
- [x] 2026-12-25 — is it a bug, and shall it go into the one Mac build: "Yes, fix it" (his tap, no note). The card said: "The app keeps the past
  levels with more digits. This needs a new data build, so it should go into the one Mac build for 1.1.0."

## Why
- The levels were rounded in two places. The climatology kept 4 figures (mended by T1686 in the data branch: millimetres). Then the release packs
  each number in two bytes (clim/3), and at 531 m two bytes hold only half metres.
- On the staging release, of 681 gauges with a level, 71 are more than 5 mm off and 33 more than 1 cm; about 20 are 10 to 25 cm off.

## What it does
- `gauge_clim` gets a column `rest`: what packing took off a level, packed the same way. Bands and rest together are within 5 mm.
  Only a level that is more than 5 mm off has one (73 rows, about 43 kB of the packed file); all other rows are as before.
- The app adds the rest to the bands (`packed.ts` `bandsOf`, `shared.ts` `pentadsOf`), on the phone and on the gauge pages of the website.
- Additive: app 1.0.0 reads `bands` by name and shows what it shows today. A release without the column reads as before.
- A rest of other days than its bands is refused, not passed over.

## Proof
- `test_release_packed.py` (the three levels come back), `packed-parity.test.ts` (the app reads the same bytes: 531.798, 531.862, 531.904),
  `gaugeClim.test.ts`.
- Not tried: a real data build. After it: Kootenay Lake at Queens Bay, alert form, by level: the buttons give different levels
  (line 51 of `T1600-files/cloud-mac-checks.md`).
- Beside this: large text cuts digits, the spoken number, the tide words (r93-alertform-2 to -5) belong to the alerts work.
