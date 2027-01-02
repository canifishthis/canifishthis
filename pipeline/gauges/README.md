# pipeline/gauges: which water can be told its flow, and how honestly

Three halves, split by what each needs: `generate/` (needs the atlas; runs a few times a year by hand; writes candidates a
human promotes), `consume/` (needs only the frozen matches and the flow graph; feeds the bundle's gauge tables) and
`feed/` (needs only station ids; the climatology and the live feed's policy numbers).

- Entry: `feed/climatology.py` (the `clim` build stage: HYDAT to `clim.json`, the gauge envelope), `feed/policy.py` (the
  live feed's thresholds and model weights; the feed itself is published by `app/workers/feeds/src/gauges/` alone), `generate/match.py` + `generate/promote.py` (matching), and
  `scripts/dev-build.sh` / `scripts/update-hydat.sh` for the feeds.
- Reads: HYDAT and the station roster under `data/source/`, the accepted datum changes
  (`gauges/datum_change_stations.json`, `feed/datum.py`), the atlas (generate only).
- Writes: `data/generated/gauges/feeds/clim.json`, the bundle's gauge tables (via `consume/`).
- The frozen match is ONE file, `data/curated/gauges/matches.json` (coordinates + wsc/wbk); the build and the bundle both read it,
  neither matches. Promote station by station: a rerun of match + promote demoted 25 stations once (AGENTS 38).
- Representativeness (whether a gauge may speak for a water) is policy, `consume/` and `app/packages/core/src/gauge-policy.generated.ts`
  (written by `pipeline.tools.emit.gauge_policy`).

- `riffle/` is our own river forecast (T2174): one daily run from open data to one private file, started by the feeds worker, off until the owner
  turns it on. Entry `riffle/run.py`; what it learned is a bundle on R2, not in git ([runbook](../../docs/runbooks/riffle.md)).
- `silt/` is how clear the rivers are (T2177): the steps after RIFFLE's in the same job, from the files it leaves ([runbook](../../docs/runbooks/silt.md)).

Datum changes (a gauge's zero moved): [`pipeline/docs/GAUGE-DATUM-CHANGES.md`](../docs/GAUGE-DATUM-CHANGES.md).

## Tests

`pipeline/tests/test_gauge*.py`, `test_clim*.py`, `test_feed_*.py`, `test_riffle.py`, `test_silt.py`; the live feed's in `app/workers/feeds/test/gauges.*.test.ts`.
