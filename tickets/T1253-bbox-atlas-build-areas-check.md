# T1253 — A bbox (small-area) atlas build fails at "areas.json and this build disagree"

Status: DONE (b012/5a): reproduced and scoped (see Reproduction); proof `pipeline/tests/test_small_build_checks_t1253.py` (fails with the change reverted) and the bbox build below running to the end (rc 0). The scratch harness was not found in the repo: nothing to retire. NOTE: the change is in `pipeline/atlas/` code, so the atlas's recorded code changes: `atlas.inputs.CHECK` may say the atlas wants a rebuild before the release (the full build's behaviour is unchanged).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1253 | A bbox (small-area) atlas build fails at "areas.json and this build disagree" | OPEN | — | reproduce on main; say whether the areas check should be scoped to the bbox; after 0.10.0 (hardening) |

Source: the data and release chat, 2026-11-27, while building T1246. A bbox atlas build fails at "areas.json and this
build disagree" on that day's main, so lanes needed a scratch harness for small side builds.

## Known / not known
- Known: only the report above. **Not verified** by this lane.
- Not known: which check raises it, whether a bbox build should be exempt or the check should compare only the areas
  inside the bbox, and whether the scratch harness hides other gaps.

## Work (proposal)
1. Reproduce with a small bbox build on current main; record the command and the message.
2. Say whether the areas check should be scoped to the bbox; if yes, scope it with a test; if no, say why and what a
   small build should do instead. Retire the scratch harness if it is no longer needed.

Target: after 0.10.0 (hardening). Depends: none. Size: S. Owner: no.

Acceptance: the bbox build command and its message are recorded here; then either the areas check is scoped to the bbox, with a test, or the reason it should not be and what a small build does instead.

## Reproduction (b012/5a, 2026-12-07)
Command (heavy.sh, then direct, about 1.5 min each): `scripts/heavy.sh t1253-bbox 20 -- .venv/bin/python -m
pipeline.atlas.build --bbox 1282000 476000 1305000 508000 --out <scratch>/chehalis` (the worktree needs the gitignored
`data/source` files linked from the main checkout). On main it did NOT stop at the areas message first; the curated
checks that name something outside the box stopped it one after another:
1. `line owners: water gnis:3942 (Kitsumkalum River) is not in the graph` (`graph/names.py apply_line_owners`)
2. `waters/loop_exemptions.json lists blue line(s) the atlas does not have: [...]` (`build.py`, the creek-less loop pass)
3. `registry.outside_area_items: areas.json and this build disagree: area:national_parks:... is not an area of this build`
   (the ticket's message; `part_of` has the same shape, `registry.add_lake_parts`)
The loop message printed at the TOP of the log under the rest of the output (stderr before block-buffered stdout): the
T1226 effect, seen again.
Answer: yes, scope them. A box build has only what is inside it, so an entry about something outside is not a
disagreement. Fixed for the four: `owners_in_graph` filters the owners, the loop check is off for a box, `outside_area_items` and
`add_lake_parts` take `subset=` (a box build passes it). The whole-province build refuses as before (tested).
