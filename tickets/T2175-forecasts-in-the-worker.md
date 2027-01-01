# T2175 — The feeds worker offers RIFFLE and each of the Centre's forecasts by itself

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2175 | The feeds worker offers RIFFLE and each of the Centre's forecasts by itself | IN PROGRESS | | The merge of its pull request; the owner's step 5 in `docs/runbooks/riffle.md` (RIFFLE_SHOW), as soon as 1.1.0 is out |

Release: this release
Affects: repo only

Nothing an angler sees changes: the switch is off in both configs. Turned on, it is the feed's side of T2169 (the app's "Forecast from") for the forecast T2174 makes.

Source: the owner, 2027-01-01: "Also another agent needs to work out how our forecasts will work in the feeds worker".

## Owner
- [x] 2027-01-01 — When may RIFFLE show to everyone in the app: after four weeks hidden and two storms, or as soon as 1.1.0 is out? → "As soon as 1.1.0 is out" (2027-01-01, a card)
- [ ] 2027-01-01 — Turn it on when 1.1.0 is out: step 5 of `docs/runbooks/riffle.md`, on staging first

## What changed
- **`RIFFLE_RUN` on** (T2174's switch): each gauge run reads `private/feeds/riffle/latest.json` and adds the day's forecast to the run archive that the scores read.
- **`RIFFLE_SHOW` on** (new, "off" in both configs): the gauge run writes `feeds/live/models.json`, each of RIFFLE, CLEVER, COFFEE and ELF by itself, worked out by the same functions as
  the joined forecast (`src/gauges/models.ts`); the index names them (`models`); a gauge's file gets `changeBy` and RIFFLE's line in `ownForecasts`. Never in `forecasts`: the 1.0.0 app
  draws every run there, under the Province's credit.
- **The joined forecast does not change**, to the letter, on or off: RIFFLE is never mixed into it. Both are tests.
- **No old forecast is shown as new.** RIFFLE leaves the list 30 hours after it was made, or 72 hours after its day began, if somebody made it by hand for an earlier day. Then the app shows the
  blend by its own name. A file with one wrong number is refused whole. Neither stops the gauges; the feed is then "degraded" with the reason on `/status` and in the alert, and with `RIFFLE_RUN` on the morning look tells the owner.
- In ice RIFFLE shows no days at that gauge (it starts from the reading, which ice lifts).
- **Every day** the newest whole day at every gauge is held against what RIFFLE told for it on the morning before, and against "the river stays as it is" (`private/feeds/riffle/check.json`, 60
  days). Worse at the middle gauge three days in a row: the owner is told. On RIFFLE's own forecasts for 2016 to 2026 that came about 1.4 times a year by chance.
- **Every month** the score's email holds RIFFLE against CLEVER, COFFEE, ELF and no change on the same gauges and days, with days above normal (the top quarter of the record) caught and told for nothing. The Centre's own
  score and its verdict are made without RIFFLE, as before.

## Cost
Measured on the recorded run, every gauge worked out anew: 2.2 ms of processor time more per gauge, about 1 second for 425 gauges (2.7 seconds now). One more file of about 0.5 MB per gauge
run, about 1,300 writes a month; nothing is read from or written for it while both switches are off.

## Checked
- The app's own reader of T2169's branch (`httpFeed`) read this worker's files for 20 recorded gauges under each of the four forecasts, with no refusal and nothing left out.
- An independent review (2027-01-01) found nothing that blocks; its three findings are fixed: days lost at 4 p.m. by a gauge that missed a run, a failed start hidden by an error of the
  river check, and too few tests of runs that reuse.
- Not checked: a run on Cloudflare with the switch on, and a phone. The first is the owner's step 5 on staging.

## Test
`app/workers/feeds/test/gauges.models.test.ts`, `riffle.river.test.ts`; `gauges.golden.test.ts` stays as it was. Nothing for a phone.
