# T1519 — the data tier fails on main: KeyError 'closure' for a Thompson stretch end placed by hand

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1519 | data tier red on main: `test_review_closed_areas` KeyError 'closure' for `3:thompson-river:from-kamloops-lake-outlet-downstre~2` | OPEN | — | reproduce, find the cause, fix (Opus lane: an angler's closure) |

Source: T1493 coordinator, 2026-12-10 (found by the previous T1493 chat). On main, the data tier fails in
`pipeline/tests/test_review_closed_areas.py::test_a_stretch_end_placed_by_hand_is_resolved_on_the_water_and_stamped`
with `KeyError: 'closure'` for `3:thompson-river:from-kamloops-lake-outlet-downstre~2`.

What to do:
1. Reproduce on main (data tier, through heavy.sh). Say whether the test, the review mark or the build is wrong.
2. A closure that an angler reads must not lose its row: if the stretch end placed by hand drops the `closure` key,
   that is a data bug, not a test to loosen. Fix at the cause; the test stays as strict.
3. Proof: the test green on main's data; the Thompson stretch shows its closure in the built release.
