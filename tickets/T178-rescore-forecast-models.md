# T178 — Re-score CLEVER vs COFFEE once the run archive holds enough, and set the weights by the verdict

Status: PARTIAL — c97f30294: the feeds worker scores CLEVER vs COFFEE monthly and reports (deployed with the feeds worker, staging and production 2026-11-18/19); the first full-month verdict is in (November, below) and it moves; the owner keeps the weights equal for now (2026-12-23); eb9cbbaab: the score runs on the 12th, adds months together, counts each day once and compares with "no change"; left (Mac): run it for November on staging before January 1, 2027; left (Claude): bring the weights up again when December is scored (January 12, 2027).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T178 | re-score CLEVER vs COFFEE from the run archive (~6 weeks) and set the weights by the verdict | PARTIAL (worker scores monthly + reports; deployed; weights stay reviewed) | c97f30294, eb9cbbaab, 2487420bb | run the new score for November before January 1; ask about the weights with December's score |

Release: next release
Affects: repo only

Source: T177 (owner Q160 "look into which model is best"). On 2026-10-24 only 5 stations × 1 issue day × lead 1 could be
scored, so the weights stayed equal. Owner 2026-11-04: agreed — the worker scores monthly and reports; applying weights
stays reviewed.

Done (c97f30294): `app/workers/feeds/src/gauges/score.ts` ports skill.py (scores PER LEAD DAY across all stations, not per
water); cron `55 10 1 * *` (the 1st, 02:55 PST; the 12th since eb9cbbaab) scores the archive month that just closed (R2
`bc-fishing-regulations-staging/private/feeds/gauges/runs/`); out: `private/feeds/skill.json`, GET /status ("Forecast
model scores") and /status.json (`skill`), one `skill` event through the outbox (key `skill:<month>`, since December 23 `skill-added:<month>`) saying which lead's
verdict differs and that NOTHING changes by itself. By hand: `POST /run/skill[?month=YYYY-MM]` (Bearer RUN_TOKEN).
Test: `test/gauges.skill.test.ts` against the Python scorer's saved answers (T1790). Cost ~1 s CPU a month.

## November 2026, the first full month (scored on staging 2026-12-22, 23:58, main at 6573efa28)
**69,460 scored cases** (383 stations, 13,009 runs, 24 issue days). The run of December 1 compared 0 cases and still said "no change" (T1699's
defect, fixed in #1202). Production still says 0 until its worker is deployed.

| days ahead | CLEVER: error, right class | COFFEE | both together, as shipped | pairs | verdict: COFFEE's weight beside CLEVER 1 |
|---|---|---|---|---|---|
| 1 | 0.562, 78.0 % | 0.615, 75.7 % | 0.490, 80.4 % | 2,738 | 0.91 |
| 2 | 0.748, 68.9 % | 0.818, 66.4 % | 0.661, 71.0 % | 2,730 | 0.91 |
| 3 | 0.808, 64.4 % | 0.948, 59.3 % | 0.756, 65.6 % | 2,721 | 0.85 |
| 4 | 0.900, 59.5 % | 1.041, 55.9 % | 0.855, 61.1 % | 2,714 | 0.86 |
| 5, 10 | too few pairs (0) | | | 0 | stays equal |

Error: the report's `mae` over the days both models forecast, in powers of two (0.5 = off by a factor of 1.4; smaller is better); right class: its
`hit` (low, normal or high, as measured). CLEVER is better on days 1 to 4, and the
two together beat either one. Nothing changes by itself. One autumn month says little about spring melt.
The worker had told November on December 1 (key `skill:2026-11`), so this result went out in no message.

**Next:** a worker with eb9cbbaab scores December on January 12, 2027, 10:55 UTC, and adds it to November; a worker without it still scores December
alone on January 1 (production compares real cases only if deployed by December 31). Then ask the owner again. Until then `FLOOD_WEIGHTS` stays 1 and 1.

## The score from December 23 on (eb9cbbaab, 2487420bb)
- Runs on the 12th (cron `55 10 12 * *`): every day a run of the month before forecast is over by then. On the 1st, up to ten days were missing.
- Keeps what each issue day came to, `private/feeds/gauges/skill/<YYYY-MM>.json`, and reads the verdict off all kept months (up to 14).
- Each issue day counts once: its gauges are averaged first, and the 2 SE test is over days. The November table above counted every gauge, so its
  error bars were too narrow: read its verdict again off the new score.
- "No change" (the gauge's reading on the issue day, held) is measured beside the forecast as the feed joins it, 1 to 5 and 10 days ahead.
- **Done 2026-12-26, 00:12, once on staging** (`POST /run/skill?month=2026-11`, main at 798ed8b7d): 69,460 cases, months `["2026-11"]`. Mean error, days counted once:

  | day | CLEVER | COFFEE | both | the two models | forecast / "no change" |
  |---|---|---|---|---|---|
  | 1 | 0.565 | 0.618 | 0.492 | neither better | 0.413 / 0.401, no clear difference |
  | 2 | 0.750 | 0.815 | 0.661 | neither better | 0.529 / 0.567, no clear difference |
  | 3 | 0.808 | 0.944 | 0.755 | CLEVER (would be 1 and 0.86) | 0.602 / 0.677, no clear difference |
  | 4 | 0.903 | 1.040 | 0.856 | CLEVER (would be 1 and 0.87) | 0.663 / 0.749, the forecast is better |
  | 5 | - | - | - | - | 0.683 / 0.767, the forecast is better |
  | 10 | - | - | - | - | 1.380 / 1.009, too few days (5, needs 20) |

  The weights stay 1 and 1 (his answer below) until December is scored.

## Work
Read the 2026-12-01 verdict. `skill.verdict`: equal until a lead has ≥ 200 paired cases over ≥ 20 issue days; then equal
within 2 SE, else inverse-error weights. On 11-04: 5 issue days, 115 paired, "too few". If it moves: edit FLOOD_WEIGHTS in
pipeline/gauges/feed/policy.py (one line) and run `python -m pipeline.tools.emit.gauge_policy`,
table in decisions.md, deploy the worker — a reviewed change (owner 2026-11-04). A per-season answer needs a full year —
say so; per-water scoring needs ≥ a season per station. The scoring
command line went with the Python program (T1790); `POST /run/skill` scores any month.
Size: S.

## Owner
- [x] 2026-12-23 — Change how the monthly score works? (Suggested: run it around the 12th, add months together, compare with "no change", and count
  each day's weather once.) → "Yes" (findings page, q-forecast-1)
- [x] 2026-12-23 — Lean a little more on CLEVER on days 1 to 4 (COFFEE's weight 0.85 to 0.91 instead of 1), or stay equal until more months are
  scored? Answer, verbatim: "Yes, keep the forecast weights equal for now. Bring it up again when December is scored too. Write that in T178."
