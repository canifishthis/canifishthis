# workers/feeds: the feeds Cloudflare Worker

Publishes the live data the app reads besides the release: gauge readings and forecasts (`src/gauges/`), DFO salmon
notices (`src/dfo/`), the province's in-season changes (`src/inseason.ts`), the run-timing source check
(`src/runtiming.ts`), the weekly synopsis check (`src/synopsis.ts`, T1166: it starts `feeds-synopsis.yml`, reads its
result at `private/feeds/synopsis/check.json` daily, `10 11 * * *`, and emails a changed book), plus push wake-ups (`src/push.ts`), crash and bug reports (`src/crashes.ts`, `src/reports.ts`), the
daily backup (`src/backup.ts`), status (`GET /status`, `src/status.ts`) and email notifications (`src/events.ts`; ACTION or FYI in the subject: `src/need.ts`). The
DFO reader has a Python twin it is held to, `pipeline/regs/dfo_salmon/live.py`. The gauge feed had one until T1790: its answers
are saved in `test/fixtures/gauges-golden.json` and `gauges-saved-answers.json`. `scripts/dev-build.sh` runs the gauge job
locally (`parity/gauges/dev-feed.ts`).

- Mapbox usage guard (T1386, `src/mapguard.ts`): `POST /map/start {id}` (the phone's random install id) counts distinct installs
  per UTC month; the hourly cron (`20 * * * *`) tells the owner at 25 / 50 / 75 % of Mapbox's free 25,000; the owner's switch
  needs no release: `curl -sS -X POST -H "Authorization: Bearer $RUN_TOKEN" "<worker>/run/mapguard?step=N"` (0 on, 1 satellite and
  offline saves off, 2 new installs get no map, 3 all phone maps paused; no `step` only reads the count).
- Stocked lakes (T200, `src/stocking.ts`, `30 15 * * *`): GoFishBC's list of stockings to `feeds/stocking/index.json`. OFF until the owner sets
  `STOCKING_LIVE = "on"` (staging's `wrangler.toml` first, `wrangler.prod.toml` later) and deploys. The worker is deployed BEFORE the feed inputs
  (`private/feeds/stocking/lakes.json`) go up: the sync refuses an input that the deployed worker does not list. Then, by hand:
  `POST /run/stocking` (`?whole=1` every year since 2020; `?accept=1` takes a list the job stopped at because too many rows were new or gone).
- RIFFLE, our own river forecast (T2174, `src/riffle.ts`, `12 * * * *`): starts `feeds-riffle.yml` once for each new U.S. weather run, four a day (T2181); the result is at
  `private/feeds/riffle/latest.json`. On in staging's config since 2027-01-02, in production OFF until the owner sets `RIFFLE_RUN = "on"` and deploys (`docs/runbooks/riffle.md`). The gauge run then keeps one
  forecast a day for the scores, and each morning it is held against the river. Published only with `RIFFLE_SHOW = "on"` (T2175, `src/gauges/models.ts`): `feeds/live/models.json`, RIFFLE and
  each of the Centre's forecasts by itself, which the app lists under "Forecast from" (T2169).
- SILT, how clear the rivers are (T2179, `src/gauges/clarity.ts`): `SILT_RUN = "on"` asks RIFFLE's first run of each day for it, `SILT_SHOW = "on"` publishes it as
  `feeds/live/clarity/<hash>.json`, named in the index, and beside it the places of its stretches (T2186). On staging the run is on and nothing is shown; production has both OFF until the owner turns them on (`docs/runbooks/riffle.md`).
- Entry: `src/index.ts` (fetch handler: `POST /run/gauges|dfo|inseason` with the bearer run token; scheduled handler: the
  `[triggers]` crons in `wrangler.toml`). Dev: `pnpm exec wrangler dev -c wrangler.toml` (`package.json` `dev`).
- Reads: R2 (`BUCKET`, the staging or production bucket) for `private/feeds/*` state and `feeds/live/clim.json`; the upstream
  sites (ECCC, DFO, BC in-season pages).
- Writes: R2 `feeds/live/`, `feeds/dfo/`, `feeds/inseason/`, `feeds/stocking/` (published; served by the data worker) and
  `private/feeds/`, `private/reports/` (private).
- Config: `wrangler.toml` (staging) and `wrangler.prod.toml` (production); `test/config.test.ts` holds the two to the
  same bindings and crons. Deploy: `deploy/staging/feeds.sh`; production is `deploy/prod/feeds.sh` (owner only, AGENTS A7).
- Not in the pnpm workspace (no lockfile churn): it resolves typescript and vitest from `app/node_modules`.

## Rules

Never a GitHub schedule: the worker's crons start workflows (`feeds-hydat.yml`, `feeds-runtiming.yml`, `feeds-synopsis.yml`, `feeds-riffle.yml`) or email the
owner. `src/gauges/policy.generated.ts` and `glyphs.generated.ts` are generated (`pipeline.tools.emit.gauge_policy`,
`tools/card_glyphs.py`); never edit them.

## Tests

`pnpm exec vitest run --root workers/feeds` from `app/` (CI: `feeds-worker-ci.yml`, required check `feeds worker ok`).
