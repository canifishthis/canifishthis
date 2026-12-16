# T1605 — The full test tier is red on rc.6's code and data (three items, none from 1.0.0)

Status: IN PROGRESS — 1.0.1; item 1 fixed (fixtures own the manifest and source-hash cache); items 2 and 3 built per the owner's picks, to be proven by the full tier

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1605 | The full test tier is red on rc.6's code and data (three items, none from 1.0.0) | IN PROGRESS — 1.0.1 | 1d09157, 9070613 | owner: ship 1.0.0 over it or not; then fix the three on main |

Found 2026-12-16 (T1603): `scripts/heavy.sh test-full-1.0.0 30 -- bash scripts/test-full.sh` on release/1.0.0 (af0b3cbdc,
v1.0.0 = rc.1 d37b00946, data r-b533cb47afd5) ended `FAILED: pytest fast (chunked) release parity + perf` (1h43m).
Every other step passed, `pytest -m slow` and the release placeable / tributary-line checks included. 1.0.0 differs
from rc.6 only in app.json, package.json, the changelogs and app_reads.json; no failing test reads them, so all three
are on rc.6 too. CI is green: it runs the no-data tier, where (1) does not arise, and never (2) or (3).

## The three
1. **Test isolation under `--with-data`** (~125 tests: all of `test_atlas_inputs.py` but one, most of
   `test_release_command.py`). `machine_state._offence` refuses an unmarked test that opens an untracked generated
   path; with `--with-data` these open the real `data/generated/source-hashes.json` / `build-manifest.json`. Plain
   `pytest pipeline/tests/test_atlas_inputs.py`: 35 passed; with `--with-data`: 24 failed. Not on main either
   (no commit to these files since rc.6). Fix: the tests build their own record, or the path resolves to the sandbox
   under `--with-data` as it does without.
2. **ITEM parity, one water**: `wbk:329178406` is `"Moss Pothole" Lakes` in the release, `"MOSS POTHOLE" LAKES` in the
   bundle (`app/tools/release-perf.test.ts`). The release, which the app reads, has the readable name; the bundle's
   casing (quotes in the name) differs. Find which side's casing rule is meant and make them agree.
3. **Search p95** (A5): 10.5 ms against the owner's accepted 8 ms (KNOWN_OVER, 2026-10-20), measured twice, the second
   on a quiet Mac. The app debounces search (one query per burst). Measure on r-cfb8e97ccdb7 to see if the data grew it.

Depends: none. Size: S. Owner: yes (ship 1.0.0 over it).

## Owner
- [x] 2026-12-16 — the full tier is red on three items above, all on rc.6 as well, none from 1.0.0: ship 1.0.0 over them (fix in 1.0.1), or hold production until they are fixed (a new rc) → "wht is issue? seems to not be important?" (2026-12-16); Claude's note: explained that none reaches an angler; 1.0.0 ships, fixed in 1.0.1
- [x] 2026-12-16 — item 2 (ITEM parity casing): apply the release's re-casing in the test, or compare names case-insensitively, or change the release → "Apply T941 in test (Rec.)": the test runs `case_core_names` on the bundle side and still compares names exactly
- [x] 2026-12-16 — item 3 (A5 search p95 10.5-11.2 ms against 8 ms): keep 8 and tune the search, or raise the ceiling → "Raise to 12 ms": the A5 ceiling is 12 ms

## 1.0.1 progress (2026-12-16)
- Item 1 FIXED: `test_atlas_inputs.py` and `test_release_command.py` get their own source-hash cache / build manifest (autouse fixtures); both files pass under `--with-data`.
- Item 2 cause: the release cases all-caps item names on purpose (`case_core_names`, T941) while the bundle keeps the source spelling, so `ITEM` parity in `release-perf.test.ts` fails on every all-caps name. OWNER CALL (the guard stays as is until he decides).
- Item 3: A5 p95 11.2 ms on r-b533cb47afd5 against the 8 ms ceiling. OWNER CALL.
