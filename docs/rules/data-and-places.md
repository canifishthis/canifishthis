# Rules: data, the data model, where a rule applies, curation review

Part of [`AGENTS.md`](../../AGENTS.md), same force. Its one-line form of each rule is a reminder, this page is the rule. A new rule's id goes in both places.
Read whole before touching `data/`, `pipeline/` or `tools/curation-review/`.

## Data: three kinds, and how to touch them

35. **Three kinds of data; confusing them is the recurring bug in this repo.**

    | kind | example | a rebuild may | losing it costs |
    |---|---|---|---|
    | **authored** | `waters/cuts.json`, `name_variants.json`, `regulations/book_name_links.json` | only READ it | human hours |
    | **reviewed** | `gauges/matches.json`, `added_streams.json` | only READ it | human hours |
    | **generated** | anything under `data/generated/` | rewrite it freely | CPU |

    "Reviewed" is the one people get wrong: a machine produced it, a human checked it, and re-running the generator
    throws that review away.
36. **Read curated paths through `pipeline.common.curated.CURATED`** (`CURATED.waters.cuts`), never as a literal. The tree is
    validated at first access, so a bad key fails by name instead of returning an empty list builds later. All paths come from
    `pipeline.common.curated` (the roots, the FWA GeoPackage name and the atlas build come from `config.yaml`; every other file's
    name is declared on its schema field); CI refuses a literal `"data/..."` path in pipeline code (tests exempt).
36a. **Curated naming.** `*_calls.json` are the owner's per-item decisions, `*_waters.json` a list of waters,
    `*_stations.json` a list of gauges. Every dict-shaped curated JSON has an `_about` (what, who writes, who reads);
    every curated folder has a README. Machine output (proposals, gauge queue) is in `data/generated/`; made by a machine
    then curated by people is curated (T1383). Check waters files: `python -m pipeline.tools.audit.check_curated --waters`.
36b. **One writer for curated data.** A program that changes a curated file calls
    `pipeline.common.curated_write.write` (or `write_any`): it validates, keeps `_about`, backs up, writes
    atomically and logs who wrote what. `test_curated_writer.py` fails on a module that writes curated files any
    other way unless it is classified there. Hand edits follow A2.
37. **A loader for a curated file RAISES on a missing file, never returns `[]`.** Absent curated data is a bug,
    never an empty set. pipeline-ci's curated-path steps keep it from creeping back.
38. **Never regenerate a reviewed artifact to "check something".** `python -m pipeline.tools.audit.check_curated`
    says whether one is stale and prints the command without running it; `ok` means nothing to do. The gauge
    matcher writes `data/generated/gauges/match.json`; only `pipeline.gauges.generate.promote` writes
    `data/curated/gauges/matches.json`, one station at a time with `--only`. A full promote lists every demotion
    and refuses without `--accept-demotions`, the owner's call; it also refuses a confirmed gauge that left its water.
40. **A value on both sides of the Python/TypeScript boundary is generated, never typed twice.** Python is the
    source; an emitter under `pipeline/tools/emit/` writes the TypeScript, and `--check` fails CI on drift
    (`scripts/check-format-pairs.py` refuses a feed format literal anywhere else). Where a rule must run in both
    languages (the feeds worker reading DFO rows), one shared committed fixture is the pin, never a copy per side;
    a Python-backed worker suite FAILS without `.venv`, never skips.
41. **Generated paths come from `pipeline.common.curated.GENERATED`; everything a program writes is under
    `data/generated/`.** A WRITER may create its directory; a READER may not: read a build through
    `GENERATED.require_build()` / `GENERATED.registry()`, which refuse a missing directory and print the command
    that makes it. Never `Path("data/generated/...")`.

## The data model

5. **`item_id` is durable across a rebuild; `section_id` is not.** Anything crossing a version boundary (live feeds,
    deep links, saved pins, bathymetry sheets) binds to `item_id`. **`section_id` and `dense_id` never leave the
    bundle**: not in a URL, a saved preference, a feed or an API contract. A PLACE (FWA stream key + distance along it)
    is durable and links may carry it. The exported section id stays `{blk}:{measure}` (a hash form was measured and
    bought nothing). Reopen only with a re-anchoring build showing more than 2 points of improvement.
6. **A durable id is not a durable answer.** A surviving item's section list can change in a rebuild.
    Never cache a resolved section list across bundle versions; re-resolve.
8. **`rule_id` is unique only WITHIN an entry.** Every table keys on `(entry_id, rule_id)`, never on `rule_id` alone.
9. **`includes_tributaries` is three-valued.** On a rule, `None` inherits the entry's value. Reading only the
    rule's own field misses most tributary rules.

## Resolution: where a rule applies

10. **The resolver never creates a section.** `pipeline/atlas/registry/build.py` filters existing graph nodes by
    route measure; splitting happens upstream in the sectionizer from `data/curated/waters/cuts.json`. If
    resolution could split, editing a regulation would silently change geometry.
11. **Reaches resolve by ROUTE MEASURE on the cut's own blue line, never by a flow walk.** A `between` across two
    blue lines is the intersection of two half-lines. (A flow walk returns nearly the same sections for
    `upstream_of` and `downstream_of` one cut.)
12. **The builder never decides where a regulation applies; it reports and the curator decides.** Silent widening
    is a defect, even in the "safe" direction of over-closing.
    - A DETACHED piece (reaching its water only through a lake, other water or the sea) is placed by its flow path
      (`extent.OFF_LINE_PIECES_FOLLOW_THEIR_FLOW`); what stays unplaced carries a typed reason.
    - A braid across a cut is cut at build (RULINGS E17, `splits.braid_sweep`); a cut severs every line it crosses,
      and a braid piece cut at both ends by a `between`'s own cuts is inside it (E18). Length cuts never take a
      junction a braid spans.
    - The build FAILS on a piece still `straddles_the_cut` (`build.straddle_gate`) and on any unplaced piece the
      owner has not accepted in `data/curated/waters/unplaced_piece_calls.json` (`build.unplaced_gate`; a `proposed`
      row is no acceptance). Promote refuses a curated cut the atlas cannot place.
    - A nameless line that leaves a lake and comes back into it is that lake's (`registry.lake_loops`), unless it
      lies outside the lake's cut areas. A 2300-only ditch with no name is in no river item.
13. **A rule's extents are its own, never inherited from its entry. Never widen a rule that names a place it could
    not bind.** Every rule says where it is (`extents`, or the place in words: `extent_text` /
    `unresolved_locators`, and then it stays UNBOUND); no reader hands a rule its entry's extents.
    - Ingest writes the whole water onto a rule that says nothing about location, so the file states it.
    - A part of the rule's own water that nothing draws is `undrawn_part` beside `[{op: whole}]`: a note on the
      water, never a colour, and it does not walk tributaries.
    - A complement ("all other parts") is op `rest` with its `siblings`; a sibling that does not bind leaves it
      `complement_unknown`, never the whole water. A DFO place's rest may name its own bounds and places left out,
      and answers after them.
    - An area rule with a carve-out no cut expresses stays unbound unless its own `outside_items` subtracts the excepted
      lakes. A `within(area)` holds every lake the polygon touches: check them, take a mostly-outside one out.
    - A licensing record with no extents takes its entry's at placement; what `tributary_excludes` removes goes to
      the excluded water's own designation, and anything unheld is reported, never re-widened.
14. **Every rule ends bound, or unresolved with a typed reason**: never absent, bound-and-empty, or unexplained.
    Enforced in `RuleBinding.__post_init__`.
15. **`tributaries_pending` means the tributary walk could not run, and a pending binding is never complete.**
    "Tributaries" walks streams only (p.80); "watershed" keeps lakes. EVERY INFLOW of a lake a rule binds is its
    tributary, the river on the lake's own line too (a row of its own or not), and the walk climbs through every
    lake above, walking each but never covering it (`tributaries.EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`,
    RULINGS T19); only a printed exception keeps water out (a carve-out, the rule's words; a lake row's carve-out
    also stops every walk through that lake, `build.A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT`). A rule
    bound to its WHOLE water climbs through the lake that water flows out of
    (`tributaries.A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`, RULINGS T18); so does a book row's "upstream of X" (T1665;
    a DFO place's stops there). A stretch that ends at a lake stops there; else a DFO place walks as the rows do.
16. **The review app and the builder share one implementation.** `entry_reaches` calls `pipeline.atlas.reach.classify`
    (pinned by `test_review_reaches.py`). Never give the review app its own resolver: it is where a human signs off,
    so divergence stays invisible until an angler hits it.
43. **Do not build parallelism into the reach builder.** The whole corpus resolves in well under a second.

## Curation review

65. **A reviewer signs off only on ONE VINTAGE.** Whether an entry is built is
    `pipeline.regs.review.vintage.entry_state`, nowhere else: until its digest agrees across reach, bundle and
    release on the served atlas, it reads "awaiting build" and only T and R may be marked (`refuse_unbuilt`).
    "Bundle matches" is per rule, label and section count.
66. **The review app writes one thing: a mark.** There is no fix mode; a fix is a reviewed change to the curated
    files. `test_curation_review_safety` pins the app to `POST /api/marks` and `writes.py` as its only file writer.
    Never add a write route. The one exception is the in-season matches file
    (`data/curated/inseason/notice_waters.json`), written only through `writes.commit` by its two routes; the
    ranges it resolves to are generated, never committed. Verdict, tiers and coverage strip are one function each.
67. **The review queue has one order and one reader of the run.** The order is `tiers.queue_rank`. Entries only: a
    split is checked on the map of each entry whose rules name it, never as a review target. The run reaches the
    review side only through `regs/review/runfacts.py`, and a run without `report.json` is refused, never read as
    "no findings". "Commit marks" is a CLI the screen prints, never a route.
68. **A closed area inside a DFO place is a location of its own, never a precedence rule.** Each live excluded item
    becomes `<water_id>#closed:<key>` with its own rule and wins on its sections because it is narrower. It BINDS
    only when the owner confirmed it for the live words; anything else is CARRIED on its water, never widened,
    never dropped. The feeds worker must emit a piece only while today's row names it, as the pipeline does. A
    rest of a DFO place (rule 13) is a different thing: it leaves out other places of its water.
