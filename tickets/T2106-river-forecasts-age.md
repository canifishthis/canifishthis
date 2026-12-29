# T2106 — More says the age of the oldest river forecast in use

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2106 | More says the age of the oldest river forecast in use | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: the checks of 1.1.0-rc.2 on the real phones, 2026-12-28.

## Owner
- [x] 2026-12-28 — "Yes, all six" (card "Fix the six new small bugs for 1.1.0").

## What was wrong
- More said "River forecasts: Issued 10h ago" from the newest run of any model, while COFFEE and ELF were from four days before
  (December 24). It went on saying "Up to date" after COFFEE had expired.

## What it does now
- The row says the age of the oldest model in use, each model by its own newest run. "Up to date" or "Likely out of date" goes by that same
  run. No new words.
- A model with no run is out of season and does not count. CLEVER and COFFEE also stop counting 14 days after their last run, the limit
  T1932 already uses. ELF counts for as long as the Centre lists a run. If no model is left, the newest run is said.
- The feed's index did not hold each model's time, so the feeds worker writes one new key, `forecastOldestAt`. `forecastIssuedAt` stays the
  newest run: the share cards are drawn again by it, and older apps read it.
- With a feed from before the key, the app says the newest run, as before.
- Code: `oldestForecastIssue` in `app/workers/feeds/src/gauges/publish.ts`; `forecastOf` in `app/packages/ui/src/sync.ts`.

## Acceptance
- [x] `gauges.robust.test.ts` "(T2106)": the oldest model, one with no run, one out of season; and in the index of a whole run.
- [x] `sync.render.test.tsx` "(T2106)": the app takes the new key, and the newest run where a feed lacks it.
- [x] Seen failing on the old code, then passing. The saved run (`gauges-golden.json`) gained the new key alone.
- [ ] Not checked: the real app, or a live feed with the key.

Size: S.
