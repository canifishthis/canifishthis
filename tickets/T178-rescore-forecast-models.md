# T178 — Re-score CLEVER vs COFFEE once the run archive holds enough, and set the weights by the verdict

Status: PARTIAL — c97f30294: the feeds worker scores CLEVER vs COFFEE monthly and reports (deployed with the feeds worker, staging and production 2026-11-18/19); the first full-month verdict is in (November, below) and it moves; the owner keeps the weights equal for now (2026-12-23); left (Claude): bring the question up again when December is scored (January 1, 2027).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T178 | re-score CLEVER vs COFFEE from the run archive (~6 weeks) and set the weights by the verdict | PARTIAL (worker scores monthly + reports; deployed; weights stay reviewed) | c97f30294 | November's verdict is in, weights stay equal; ask again with December's score |

Release: next release
Affects: repo only

Source: T177 (owner Q160 "look into which model is best"). On 2026-10-24 only 5 stations × 1 issue day × lead 1 could be
scored, so the weights stayed equal. Owner 2026-11-04: agreed — the worker scores monthly and reports; applying weights
stays reviewed.

Done (c97f30294): `app/workers/feeds/src/gauges/score.ts` ports skill.py (scores PER LEAD DAY across all stations, not per
water); cron `55 10 1 * *` (the 1st, 02:55 PST) scores the archive month that just closed (R2
`bc-fishing-regulations-staging/private/feeds/gauges/runs/`); out: `private/feeds/skill.json`, GET /status ("Forecast
model scores") and /status.json (`skill`), one `skill` event through the outbox (key `skill:<month>`) saying which lead's
verdict differs and that NOTHING changes by itself. By hand: `POST /run/skill[?month=YYYY-MM]` (Bearer RUN_TOKEN).
Parity: `test/gauges.skill.test.ts` vs `parity/gauges/skill_harness.py`. Cost ~1 s CPU a month.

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
The worker had told November on December 1 (key `skill:2026-11`), so this result went out in no message. The next is January 1, for December.

**Next:** December is scored on January 1, 2027, 10:55 UTC. Production's score compares real cases only if its worker is deployed by December 31.
Then lay both months side by side and ask the owner again. Until then `FLOOD_WEIGHTS` stays 1 and 1.

## Work
Read the 2026-12-01 verdict. `skill.verdict`: equal until a lead has ≥ 200 paired cases over ≥ 20 issue days; then equal
within 2 SE, else inverse-error weights. On 11-04: 5 issue days, 115 paired, "too few". If it moves: edit FLOOD_WEIGHTS in
BOTH app/workers/feeds/src/gauges/change.ts and pipeline/gauges/feed/change.py (one line, pinned by the policy test),
table in decisions.md, deploy the worker — a reviewed change (owner 2026-11-04). A per-season answer needs a full year —
say so; per-water scoring needs ≥ a season per station. By CLI instead: `rclone copy` the R2 runs, concatenate the open
month (`<YYYY-MM>/<day>.jsonl` + `<YYYY-MM>/<day>/<HHMMSS>.jsonl` parts, key order) into `<feed>.runs/<YYYY-MM>.jsonl`,
run `python -m pipeline.gauges.feed.skill --feed <feed>` (the local `data/generated/gauges/feeds.runs/` stopped on 10-24).
Size: S.

## Owner
- [x] 2026-12-23 — Lean a little more on CLEVER on days 1 to 4 (COFFEE's weight 0.85 to 0.91 instead of 1), or stay equal until more months are
  scored? Answer, verbatim: "Yes, keep the forecast weights equal for now. Bring it up again when December is scored too. Write that in T178."
