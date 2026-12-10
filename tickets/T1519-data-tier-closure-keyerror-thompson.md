# T1519 — the data tier fails on main: KeyError 'closure' for a Thompson stretch end placed by hand

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1519 | data tier red on main: `test_review_closed_areas` KeyError 'closure' for `3:thompson-river:from-kamloops-lake-outlet-downstre~2` | OPEN | (this PR) | not reproduced on main (alone, file, chunk, whole tier); the test now names the view's status: if it recurs, read that |

Source: T1493 coordinator, 2026-12-10 (found by the previous T1493 chat). On main, the data tier fails in
`pipeline/tests/test_review_closed_areas.py::test_a_stretch_end_placed_by_hand_is_resolved_on_the_water_and_stamped`
with `KeyError: 'closure'` for `3:thompson-river:from-kamloops-lake-outlet-downstre~2`.

What to do:
1. Reproduce on main (data tier, through heavy.sh). Say whether the test, the review mark or the build is wrong.
2. A closure that an angler reads must not lose its row: if the stretch end placed by hand drops the `closure` key,
   that is a data bug, not a test to loosen. Fix at the cause; the test stays as strict.
3. Proof: the test green on main's data; the Thompson stretch shows its closure in the built release.

## Findings (T1493 lane E, 2026-12-10): not reproduced

- 2026-12-10 on main 10d6a638e, each through heavy.sh: the test alone (`--with-data`) passed in 39 s; its file under the
  data-tier markers 3 passed; its chunk (64, 40 files) 54 passed; the whole data tier as the release runs it
  (`release_follows.data_tier_cmd`, 3 at once) all 100 chunks passed in 1563 s (26 min wall). The 0.12.0 candidate's
  tier (`checks/r-5fdc1a49235d/tests/pipeline-data-tier.log`, 12-09) also passed. No log of the failing run was kept.
- What the KeyError can be: `_area` read `.json()["closure"]` blind, so the place's view answered 404 (the place not in
  the places files) or 503 (`app._missing_file`: a missing input, e.g. `dfo_closure_entries.json`, the closed-area
  geometry or the atlas under test). A missing `#closed` entry would have been `closure: null`, another error.
- The angler's closure is whole: `dfo_closure_entries.json` holds `…~2#closed` (3 stretches: Deadman and two more), and
  LATEST's reach run binds all three (`reaches/full/dfo_salmon.jsonl.gz`: `3:thompson-river#closed:*`, mapped, 1
  section each). Nothing in the data or the build is wrong on main.
- Change: `_area` now asserts the 200 and says the status and the app's words, and a `null` entry is its own failure;
  the test is stricter, not looser. A recurrence names its cause; most likely a concurrent writer of the live trees
  during a gate (the #763 kind), which this file cannot fix by itself.
