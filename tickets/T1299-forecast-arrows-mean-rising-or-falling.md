# T1299 — Conditions forecast arrows mean rising or falling

Status: DONE — cherry-picked onto release/0.11.0 as e781b9fab (T1351), in Play Internal build 47; the owner saw the arrows right on a phone 2026-12-02

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1299 | Conditions forecast arrows mean rising or falling | DONE | 736d0ad83 58df847f1 d68fa1689 cf4731000 8f3246707 e781b9fab | none; production's feeds worker is the owner's with the 0.11.0 release |

Owner 2026-11-29: "The arrows in conditions forecast will actually mean rising or falling and 1 arrow for a bit and 2 for a lot." and "It should be super quick and easy just changing what they mean."
Owner 2026-11-29: "Could we leave it but remove the arrows from the current version so it isn't confusing later when we change meaning of them? That will be easy also anything learned can be mentioned about what is need for it"
Owner 2026-12-01: "please make the decisions without asking questions I trust the opinion for this feature". So the picks below are Claude's, with no question asked.
Owner 2026-12-01 (T1351 chat): "we only want staging website done until t1299 is in then staging could also include internal testing". The 0.11.0 batch APK to Play internal waits on this ticket. Asked whether T1299 then joins 0.11.0 → "A: T1299 joins 0.11.0": it lands on main, and a new chat cherry-picks the merge commit onto release/0.11.0. The feed stays backward compatible: the 0.10.0 production app reads it.

Done (736d0ad83): the day tiles and the key swatches no longer draw the band arrows.

## The decisions (Claude's, 2026-12-01)
- **Thresholds**, a day's flow over the day before, the same size up and down (`core/src/basinDays.ts` `MOVE_A_LITTLE` 1.1, `MOVE_A_LOT` 1.5):
  between /1.1 and x1.1 (about +-10%) is "about the same", a flat line; x1.1 to x1.5 (+10% to +50%) is one arrow up, and /1.1 to /1.5 (-9% to -33%) one arrow down; x1.5 or more (+50%) is two arrows up, and /1.5 or less (-33%) two down. A bound is the bigger move.
- **No move known** (Now, Level, a day no gauge forecasts, a feed from before this): no arrow at all, never a flat line (AGENTS 32). A pale day keeps its arrows.
- **Flow only.** A ratio of stages is not a ratio of water. Never a percentile's move: the rank is against a moving seasonal envelope, so it can fall while the flow rises.
- **Words** (plain, for ESL readers): the tile says "high, flow up a lot from the day before" (or "up a little", "about the same", "down a little", "down a lot"). The key is its own line under the bands: "From the day before: ^v a little, ^^vv a lot, - same". The line's room is held on every Flow row, so the row keeps its height while the map moves.
- **Unlike the gauge page:** its observed "steady" is ±25% over a day (`STEADY_RATIO` 1.25). The arrows use ±10%. At ±25% the Fraser at Hope would get an arrow on under 1% of days, and "a little" (x1.25 to x1.5) would be too narrow to tell an angler anything. The two measure different things: the last 24 h observed against the forecast days.

## Measured
- HYDAT daily flows 2005-2026 (`data/source/hydat.sqlite3`). Share of days that rose more than 10% / 25% / 50%, and fell more than 9% / 20% / 33%, then the median and 90th percentile day-to-day change:
  Fraser at Hope (08MF005): 4.9 / 0.6 / 0.2 up, 2.3 / 0.2 / 0.0 down, median 2.7%, p90 8.3%.
  Vedder (08MH001): 12.0 / 5.8 / 2.8 up, 12.3 / 1.6 / 0.3 down, median 5.2%, p90 18.0%.
  Cowichan near Duncan (08HA011): 9.8 / 4.3 / 1.8 up, 7.5 / 0.5 / 0.2 down, median 4.3%, p90 13.3%.
  Elk above Campbell Lake (08HD018): 19.9 / 12.6 / 7.7 up, 34.0 / 14.1 / 4.7 down, median 10.6%, p90 44.7%.
  Bings Creek (08HA016, 18 km2): 17.6 / 11.9 / 7.9 up, 31.7 / 12.2 / 4.5 down, median 9.0%, p90 46.2%.
- Staging's feed of 2026-12-02T01:05Z, 367 forecast stations, run through the worker's own `dayPicks`. On any one day, 1-13% of stations rise past x1.5 and 1-13% fall past /1.5.
  Model mix: Vedder is CLEVER+COFFEE for days 1-4, then CLEVER alone. COFFEE alone is put on the gauge's scale, so the ratio of two joined days jumps where the mix changes. On day 5, 10% of stations showed a move past x1.5 or /1.5 against 6% taken per model. So the move is per model, then joined.
  Today's mean: 450 of 450 fresh runs held a whole today, so day 1 is over today's mean (never the step at the clock hour, which would break T1278's same-all-day `ahead`).

## Built (branch feat/T1299-forecast-move-arrows)
- Feed: `ahead[N].move`, the day's mean flow over the day before, per model then joined by `combine_day` (`pipeline/gauges/feed/change.py` `day_moves`, the spec; `app/workers/feeds/src/gauges/change.ts` `dayMoves`). Written only beside a ranked flow, and only from the same runs as the day's pick (review). It is an optional key, with the same `gauge-feed/1` format and the same `minAppVersion`: an installed app ignores it and draws no arrows. Parity Python = TS on the 22-station recording; the feed contract (`app/tools/gauge-feed-contract.ts`) knows the key.
- App: `dayMove` reads it (`data/src/panel.ts`). `forecastGroup` folds it as the voting gauges' weighted geometric mean (the vote's own weights), only when the gauges with a move hold half the day's vote (`MOVE_SURE_COVER`, review). `forecastRowVM` gives each tile a `move` and its words. `ForecastRow.tsx` draws Lucide's chevrons-up / chevron-up / minus / chevron-down / chevrons-down, plus the arrows' key.
- Pictures: `app/tools/forecast-arrows-shots.test.ts` (`T1299_SHOTS=1`).
- Merged 2026-12-02 as 8f3246707 (#530). Feeds worker on STAGING the same evening: every one of 2,831 ranked flow days carries a move (78% same, 10% one arrow, 12% two); `gauge-feed/1` and `minAppVersion` 0.0.0 unchanged. Production's worker is the owner's (A7). The cherry-pick: `git cherry-pick -m 1 8f3246707` on release/0.11.0.
- A deploy changes the worker's reuse key (`rev`, io.ts), so the first run after it recomputes every `ahead` and `move` appears at once.
