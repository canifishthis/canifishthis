# T1066 — Two hidden failures in the feeds code: the HYDAT release check and the DFO cache readers

Status: DONE — 67e8cc5df (#681). Not proven: the workflow edits in a live Actions run. (tidy 2026-12-08: merged, ticket left open)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1066 | Two hidden failures in the feeds code: the HYDAT release check and the DFO cache readers | DONE | 67e8cc5df | — |

Source: the 0.9.1 chat's finds on T1021 (its restart page of 2026-11-24, in git history). Owner rule `no-silent-fallbacks`.

## Work
1. `pipeline/gauges/feed/publish.py` hides a failed HYDAT release check (`except Exception: latest = None`): report it.
2. The DFO cache readers never refuse a missing directory: refuse with the path.

## Acceptance
a test per case that fails with the swallow put back.

Severity: medium. Release: 0.9.2. Model: Opus. Size: S. Owner: no.

## Built
- HYDAT check, Python spec: `data/fetch_data.hydat_listing_release()` raises with the cause (`HTTP <code>`, the network error, or "named no Hydat_sqlite3_<date>.zip release");
  `hydat_latest_release()` stays the `None` wrapper. `fetch_hydat` and `scripts/update-hydat.sh` call the raising one, so their
  message names the cause; `.github/workflows/feeds-hydat.yml` lost its `|| true` and fails naming curl's error.
  `publish.check_hydat_release()` returns `(latest, None)` or `(None, cause)`; "no newer HYDAT" stays `latest == release`.
- HYDAT check, worker (the 30-minute feed is the TS worker): `hydatListing()` in `app/workers/feeds/src/gauges/publish.ts` does the same;
  a failed check is logged, reported, and NOT cached in `hydat.check.json` (the next run asks again), where `get()` used to
  return null and cache "no release" for a day.
- Chosen: the run CARRIES ON (a 30-minute feed must not stop on one listing GET) and reports through the existing channel:
  a `hydat-check` maintenance notice (current = the release held, `cause`, `since` carried while it lasts, `latest` "failed <day>"
  so the told-once key is one per failure) on both sides, told once through FEED_NOTIFY_URL (`notify.py` / `notify.ts` words;
  `gaugeEvents` maps it to one event), plus `index.json` `hydat.checkError`, the summary's `latestError` and a stderr/log line.
- AGENTS 40: one shared fixture, `app/workers/feeds/test/fixtures/hydat-check-cases.json` (listing cases + notice cases), read
  by `pipeline/tests/test_t1066_hidden_failures.py` and `app/workers/feeds/test/gauges.hydat-check.test.ts`.
- DFO cache readers: `fetch.require_cache_dir` (path + `.venv/bin/python -m pipeline.regs.dfo_salmon.fetch`) guards `load_cached`,
  `review.dfo.wordings`, `splitwork._pages`, `entries.seed_from_history`, `validate.validate_history`. A present folder reads as before.
  `wording.saved_pages` stays tolerant (its tests read "the cache where present"; the cache is gitignored) and prints one stderr
  line when the cache is absent. The feeds worker reads R2, not this cache.
- Tests: mutation proof on the final tests, Python 16 of 80 fail with the swallows put back, worker 8 of 13.
