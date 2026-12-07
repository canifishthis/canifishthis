# T1066 — Two hidden failures in the feeds code: the HYDAT release check and the DFO cache readers

Status: IN PROGRESS (lane wt-T1066-feeds, branch fix/T1066-feeds-hidden-failures; built, PR open).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1066 | Two hidden failures in the feeds code: the HYDAT release check and the DFO cache readers | IN PROGRESS — wt-T1066-feeds | | merge the PR |

Source: the 0.9.1 chat's finds on T1021 (its restart page of 2026-11-24, in git history). Owner rule `no-silent-fallbacks`.

## Work
1. `pipeline/gauges/feed/publish.py` hides a failed HYDAT release check (`except Exception: latest = None`): report it.
2. The DFO cache readers never refuse a missing directory: refuse with the path.

## Acceptance
a test per case that fails with the swallow put back.

Severity: medium. Release: 0.9.2. Model: Opus. Size: S. Owner: no.

## Built
- HYDAT check: `data/fetch_data.hydat_listing_release()` raises with the cause (GET failed, or no release named);
  `hydat_latest_release()` stays the `None` wrapper for `fetch_hydat` and `update-hydat.sh`. `publish.check_hydat_release()`
  returns `(latest, None)` or `(None, cause)`. Chosen: the run CARRIES ON (a 30-minute feed must not stop on one listing
  GET; `maintenance_notices` already keeps a standing HYDAT notice) and reports through the existing channel: a stderr
  line, `index.json` `hydat.checkError`, the summary's `latestError`. No new notice kind or worker change.
- DFO cache readers: `fetch.require_cache_dir` (path + `.venv/bin/python -m pipeline.regs.dfo_salmon.fetch`) now guards
  `load_cached`, `review.dfo.wordings`, `splitwork._pages`. `wording.saved_pages` is left as is: its docstring and the tests read "the cache where present" (the cache is gitignored; tracked fixtures stand alone). A present folder reads as before. The
  feeds worker reads R2, not this cache: nothing to change there.
- Tests: `pipeline/tests/test_t1066_hidden_failures.py`; 5 of 8 fail with the swallows put back.
