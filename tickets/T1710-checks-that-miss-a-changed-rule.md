# T1710 — Our own checks no longer miss a changed rule or a lost river cut

Status: OPEN — built and reviewed, waits to merge.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1710 | Our own checks no longer miss a changed rule or a lost river cut | OPEN | — | the pull request; then the first atlas build and release after it (below) |

Release: this release
Affects: data

Eight bugs the bug hunt found and the owner answered "Yes, a bug" to on the All findings page (2026-12-22). Each one let a
wrong or lost rule pass a check that said all was well. Proofs: `bug-hunt/proof.md` in the project files, by ref.

| ref | what passed | now |
|---|---|---|
| common-7 | the answers diff skipped a whole section once one change in it was explained | only the explained fields are taken out; the rest is compared |
| reach-1 | the binding diff never read the steelhead, "may need" and licence-placement lists | it reads all three, and names a list it could not compare |
| atlas-3 | a cut that could not be made was recorded as made | only a cut on the river is recorded; the others reach promote's "not placed" refusal |
| atlas-4 | a cut with a typing mistake was skipped with a warning | the build stops and names each one |
| common-9 | build_parity said IDENTICAL when a cut lost an alias or changed its label | the whole item is compared (`MAY_DIFFER` lists exceptions; it is empty) |
| facts-8 | promote read a crashed parity report as "nothing lost" | promote refuses a report that did not finish |
| parsing-4 | `remap_boundaries` moved one river's cut to another river at the same lake | a cut is matched by its water and its place; one still at its place is left alone; one that is gone, or whose id names another place now, is moved or named |
| r4-pipe-2 | the slice check looked only at waters that still had rows | every water of every slice is checked, every water with an answer must be in a slice, and a release with no slices fails |

## What the next builds will show
- The first release after this merges says `NOT COMPARED` for the three lists of reach-1, once: the saved baseline of the
  last release does not have them. It keeps them from then on.
- The first atlas build may refuse to promote a cut it used to call made (atlas-3). That is the point: look at each one,
  fix its place, or pass `--accept-unplaced` after reading the list.
- build_parity lists more items as changed than before, each with the fields that changed.

## The list of cuts that could not be made (2026-12-31)
The list held seven cuts, and five of them stand on the map. `record_missed` ran before the build's list of placed cuts was
filled, so a cut with one failed point read as standing nowhere. The owner accepted the seven for that build, and then:
"Should clean up before any build happens again".
- The record now names every failed point and why it failed, measured on the graph, and says if the cut stands elsewhere.
- Promote refuses a cut that stands nowhere, and any failed point no `accepted` row of `waters/missed_point_calls.json`
  names with that same reason. A row that fits no failed point any more refuses too.
- 33 points are `accepted` there: 29 of the Atnarko's Tweedsmuir cut, 3 of Pitt / Garibaldi and 1 of Wood / Hamber. Each
  was read one by one from the staging map (r-320ad7c78d1a) and the Freshwater Atlas. The owner accepted
  them on 2026-12-31 from a map of each (decision card, "Accept all 33").
- Burton Creek and Pennask Lake failed at the creek's mouth, the lake's other edge, which their rules never meant. Their
  anchors now say `"edge": "inlet"`, so only the cut at 378 m and 1,447 m is asked for, as it stands today.
- The two cuts that stood nowhere are gone from `cuts.json`; no rule names either (owner 2026-12-31, on a card: "Remove
  both splits").
  - `dutch_creek__dutch_creek_into_columbia_river`, [-115.86053, 50.29318]: inside Columbia Lake, where no river can be
    cut. This reverses his answer of 2026-12-24 (T1805, "Leave it as lake"). The catch and release (p.36) still runs from
    Ben Abel Creek to the lake. The photo of 2023 and OpenStreetMap (way 373901944) run the creek on to the lake's outlet
    channel, 322 m away (-115.85661, 50.29455); the Freshwater Atlas and the name record end it in the lake.
  - `okanagan_river_oxbows__459615_foot_of_east_slope`, [-119.51926, 49.08505], 1,967 m up line 356529638 (T637): the map's
    line ends at about 1,636 m, so nothing above it can take the oxbows' rules. The evidence is in `name_variants.json`.
- No rule was found wrong at any of the seven.
- `python tickets/T1710-files/probe.py <promoted atlas dir>` (read only) compares the 33 rows with a finished graph. On the
  Mac at eb45bac72, against the promoted atlas: 33 of 33 ok (2026-12-31). It always exits 0, so read its output.
- Merging: the owner's "Yes merge those 2" (2027-01-01, this and PR 1577), for the 1.1.0 build with a full map data build.
- Open: that atlas build (the `cuts.json` change needs one; no binding should move).
- No release can be built from this until that atlas is built and promoted: the atlas key holds every cut's anchor.
- Seen, not changed: `burton_creek.r1`'s `review_reason` (region-4.json) says the bridge cut sits at 0 m; it stands at 378 m.

## Not checked
No atlas, reach run or release was built (cloud). The answers diff was run on two real releases, r-b533cb47afd5 and
r-82fc4a03690c: the old and new code print the same. The slice check passes on r-82fc4a03690c.
