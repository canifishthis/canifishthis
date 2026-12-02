# T1299 — Conditions forecast arrows mean rising or falling

Status: PARTIAL — left (Claude): the true rising/falling arrows, once the feed carries per-day flow; joins 0.11.0 (owner A, 2026-12-01) and blocks its internal APK; never seen on a device

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1299 | Conditions forecast arrows mean rising or falling | PARTIAL | — | true rising/falling arrows (one = a bit, two = a lot); needs the data below |

Owner 2026-11-29: "The arrows in conditions forecast will actually mean rising or falling and 1 arrow for a bit and 2 for a lot." and "It should be super quick and easy just changing what they mean."
Owner 2026-11-29: "Could we leave it but remove the arrows from the current version so it isn't confusing later when we change meaning of them? That will be easy also anything learned can be mentioned about what is need for it"

Done: the day tiles and the key swatches no longer draw the band arrows (`ui-native/src/shell/ForecastRow.tsx`, icons in `icons.tsx`). A tile is its band colour; the band word and the move from the day before stay in its spoken label.

Owner 2026-12-01 (T1351 chat): "we only want staging website done until t1299 is in then staging could also include internal testing". The 0.11.0 batch APK to Play internal waits on this ticket. Asked whether T1299 then joins 0.11.0 → "A: T1299 joins 0.11.0" (2026-12-01): its PRs land on main, and the release chat cherry-picks them onto release/0.11.0.

## What it needs
- Per-day forecast flow (and level; the feed has no level forecast today) per gauge, in the feed and in the group fold (`data/src/standing.ts` `basinForecastDays`, `core/src/trust.ts` `forecastGroup`, `GroupForecastDay`). That is a feed contract change.
- Percentile movement cannot stand in: a percentile is ranked against that date's seasonal envelope, which moves, so the rank can fall while the flow rises.
- The existing Change measure (`core/src/change.ts` `STEADY_RATIO` 1.25) is one ten-day ratio per station, not per day.
- Owner to rule where "a bit" ends and "a lot" begins (the numbers, up and down).
