# Rules: reading the regulations

Part of [`AGENTS.md`](../../AGENTS.md), same force. Its one-line form of each rule is a reminder, this page is the rule. A new rule's id goes in both places.
Read whole before touching how an answer is made (`pipeline/regs`, `atlas`, `deliver`, `data/curated`).

## Reading the regulations, and the pipeline that builds the answer

45. **The book's species list (p.80) is closed, and a bull trout IS a Dolly Varden.** 22 fish in
    `catalogue.BOOK_FAMILIES`; any other code is refused. `BT` is refused ("bull trout" is `DV`). Chinook `CH` is
    the one salmon the book names: in SALMON, never a game fish.
46. **"Trout" is `TROUT_CHAR`; it excludes char only by (a) or (b).** (a) the line excludes char in words; (b) the
    same row or zone table gives char a RELATED rule of its own (same aspect, `catalogue.rule_aspects`; same kind
    of water and days, `catalogue.related_rules`). A related rule for ONE char takes only that char out
    (`species_except: [DV]`); all char leave only when the char group as a whole has one (RULINGS C2). A combined
    "trout/char" never excludes char. `TROUT` is refused; `trout_scope_problems` refuses any other set.
47. **A `;` ends a dating run.** "Trout/char catch and release; bait ban, June 15-Oct 31" dates only the bait ban;
    an "and"/comma chain shares the date. The model refuses a `when` that crosses a `;`, and a quote that prints
    dates its rule does not carry.
48. **A pointer is `see`, never a rule.** "See Lonzo Creek" goes in the entry's `see` list; the model refuses an
    `advisory` that is a pointer. A pointer never moves a water into the target's region.
49. **Half of a river is `side`, not a part and not the whole.** It is read beside the other rules and displaces
    none. A lake's half is `undrawn_part`. A DFO place for one bank is read the same way (RULINGS E28): placed, it
    rides its sections' chains in `u`, never `l`; not placed, it is an undrawn place, never widened.
50. **A water's own dates override a dated zone rule on the overlap only, and never a closure.** An undated water
    quota never silences a dated zone release unless it is the exact same statement.
51. **"(any size)" drops every size constraint of the region for that fish** (RULINGS Q5a): the bundle derives the
    lifts (`rules._any_size_lifts`, `exempts[].basis: any_size`).
52. **A zone release limited to a kind of water displaces its own region's table on that water** (same base
    dimension; `read.released_on_water`, `effective_rules` step 4b). Closures, water rows and other regions' rules
    are untouched; a count-free size clause is handled by step 5b (rule 57).
53. **Competition lives in one function:** `pipeline/deliver/bundle/read/ladder.py::effective_rules` is the
    reference reader. The export `guide` restates it and the app must match it; change a ruling in both together.
54. **Steelhead regulations come only from the book; the curated list is a presence indicator**
    (`pipeline/atlas/reach/steelhead.py`).
    - The provincial and zone steelhead rules bind STREAMS of Regions 1, 2, 3, 5 and 6. A steelhead row is one any of
      whose rules or licensing records prints steelhead, the stamp included (`steelhead.prints_steelhead`).
    - BOOK-KNOWN water is a steelhead row's own water plus every stream section its rules bind; a lake only as its
      own row's water (`LAKES_ONLY_BY_OWN_ROW`); no tributary walk. It carries the provincial set through the twins
      (extent op `steelhead_waters`). Never put an item or region extent on a base steelhead rule: it changes its
      competition key.
    - A PACIFIC STREAM is known too (RULINGS S14, `PACIFIC_STREAMS_ARE_STEELHEAD_WATER`): every stream of those regions
      whose FWA basin reaches the Pacific, less what `steelhead_barriers.json` holds out (stays "possible"); lakes out.
    - STEELHEAD RULES APPLY where every rule of the provincial set binds (`Presence.rules_apply`); elsewhere a known
      part carries `steelhead_rules: false` and its rainbow rules answer for every rainbow. An outright stamp waiver
      lifts the steelhead stamp; "unless fishing for steelhead" lifts only the classified-water stamp.
    - The curated list `data/curated/waters/steelhead_waters.json` binds no rule; it only marks presence. It is made
      by `python -m pipeline.regs.steelhead.known_waters`, outside the build, and a human copies it to the curated
      path; never run it to check something (rule 38). `test_steelhead_waters.py` pins both.
55. **A slough is a stream, and the water kind is decided ONCE, in the registry.** `item.kind` is `stream` for every
    flowing water, including a polygon whose name's head noun flows (`pipeline/common/water_kind.py::flows`), else
    `lake`, a named marsh too (RULINGS K12); `pipeline/atlas/registry/flowing.py` folds such a polygon into its river or makes it a stream
    item. Every consumer reads that answer and nothing recomputes it (`test_one_water_kind.py`). The shape a section
    is drawn as is per section, never the water's kind. An absorbed item's id is mapped to its survivor at exactly
    three read points and refused everywhere else; curated files name survivors only. A lake cut into parts owns
    no section of its own.
56. **One data flow: every derived fact is computed once and READ everywhere else** (`test_one_data_flow.py`). The
    atlas and the reach run write sidecars; the bundle reads them and opens no curated waters file beyond the few
    that test lists. A PROMOTED ATLAS IS IMMUTABLE: build to `<build>_next`, promote with `pipeline.atlas.promote`.
    The reader runs once, into `verdicts.sqlite`, and the status index, export and answers look answers up there
    (`test_dataflow_gates.py` refuses a reader call anywhere else).
57. **The competition rulings, as built.** Each is a RULINGS row; the reader is `read.effective_rules`.
    - Classified Waters: one unit per section, the first classified water it flows into
      (`reach.licensing.first_classified_downstream`). A tributary whose own row prints no class counts
      like the river below it, and so does all above it (T1876, RULINGS Li5b); a row that SAYS "not a Classified Water" does not.
      Only a designation that reaches its tributaries claims a walked section above it.
    - A joining water with its own row that signs pull into a cut goes with it only to its first lake
      (`reach.build._stem_to_first_lake`). A water the book puts outside a CUT area (park, reserve) its polygon touches
      is stated once, on the area (`area_closures.json` `outside_items`); a rule's own carve-out is its extent's (13).
    - Strict lift: a zone closure and a water's row both apply (the union of their closed dates). A row beats a zone
      closure only by a printed exemption, or a dated release, opening or quota inside it: those dates, those fish.
      An exemption carries to a neighbouring region only where the water has no entry there (G3; never when
      `own_region_only`); a ✱ row's exemption walks to its tributaries (T13). "Open all year" lifts only full
      blanket closures (G4). A row's dated bait ban replaces its zone's all-year one (G5). What a `row_closure`
      note claims is re-asked of the reader (`closures_combine_problems`, `test_lift_decisions.py`).
    - Reader steps (`test_competition.py`): RU-3 a same-row dated release or closure silences the row's undated
      quota on its dates, its daily and its annual one (Q32); RU-4 a zone release with no water kind empties its table's keepers; RU-5 a water's take-0
      band displaces a zone size clause inside it; RU-6 "ST" with no steelhead rule is answered as "RB" (and S12: a
      size-free rainbow rule speaks for "ST"); RU-7 a full closure displaces the keepers it beats; RU-8 two regions'
      identical statements show once; 5b a zone size-only clause under a release of every origin it keeps is moot;
      4c a water's own full closure silences every keeping rule for its fish (`read.WATER_CLOSURE_DOMINANT`).
    - The steps remove rules only through `lose`, so `trace=True` lists every loser (`test_reader_answers.py`).
      `requirements_in_force` drops a requirement for the other kind of water, and a superior authority's (the
      national park permit) displaces the rest (`test_requirements_g5.py`). Gear rules compete only with the same
      subject (`test_answers_gear.py`). A range printed to Feb 28 runs through Feb 29 (`catalogue.range_days`).
    - The export REFUSES a dated water release under a blanket closure, and a water quota a zone closure silences,
      unless the owner listed it in `data/curated/regulations/under_closure_calls.json`.
58. **The UI export ships ENCODED; the model is `export.model.build()`.** `pipeline/deliver/export/codec.py` `expand` is
    the reference decoder, and the run refuses a pair that does not decode to the model. Every check and every word of
    the guide describes the DECODED model; tests and tools read the files through `export.files.load`. A new SHAPE must
    be taught to the codec, which refuses what it does not know. Neither file names a section.
59. **Boundaries are cut once, at the source; the build only asserts.**
    - The B.C. outline is the exact union of the `wmu` units, never simplified or buffered; every other area is
      clipped to it. How an area is cut is `data/curated/waters/area_closures.json` `cut`: `"clean"` (parks, reserves) or `"first_last"`.
    - A STRADDLER CARRIES BOTH REGIONS' RULES (RULINGS Z4), the stricter per fish. One function answers region
      membership, `registry.regions.region_sections` (`test_one_region_membership.py`); the home region is display only.
    - The sliver gate (`sliver_gate.check`) stops the build on any stream piece under 5 m a cut made. It repairs
      nothing: the fix goes where the cut came from.
60. **The ✱ and own-row rulings.** A row whose name carries the global ✱ includes tributaries for every rule; a row
    without it narrows to the clause printing one. A tributary with its own row gets both its own and its inherited
    rules, and on one competition key its own row speaks (`read.OWN_ROW_BEATS_INHERITED`). Of two ✱ rows on one
    tributary, the nearer water wins (`read.NEARER_ROW_BEATS_FARTHER`, RULINGS T14). Neither ever beats a closure.
    A fish exactly on a printed size bound is legal (`catalogue.EXACT_BOUND_IS_LEGAL`). A record's `verbatim`
    carries no extraction markup (`catalogue.clean_verbatim`). A `between` whose sentence prints signs ends at the
    curated sign split, never a gauge.
61. **A rule held on some weekdays or hours DECIDES at those moments.** The reader is asked at a `calendar.Moment`;
    a day is closed in the status index only when every moment of it is (a night closure closes its hours, never
    the day). Shipped angler text carries no developer instruction (`test_moments.py`).
62. **One rebuild command, one release command, no silent skips.**
    - `python -m pipeline build` runs every stage, each keyed by what it reads and skipped when up to date. A new
      curated read in the atlas build goes into `ATLAS_INPUTS` (`pipeline/atlas/inputs.py`).
    - A test reading generated or fetched data carries a `needs_*` marker and FAILS when the data is missing
      (`test_no_silent_skips.py`). The bundle refuses a reach run made from another corpus or registry.
      `marks.jsonl` is no build input (`build.NOT_BUILD_INPUTS`).
    - `python -m pipeline release --staging` is the one release path (runbook `docs/runbooks/release.md`);
      a binding diff stops it until `--accept-diff`. Anything that must follow a release is a row in
      `pipeline/release_follows.py`, never a hand step. It pushes only with `--push`, only to its release branch.
    - Promote and preflight refusals (a moved boundary, a stale atlas, a lost boundary) are passed only by their
      own `--accept-…` / reason flag, after reading the list.
63. **A tributary walk never enters the entry's own water**
    (`tributaries.THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER`): every non-area item the entry matches is governed by
    the rule's extents, even when FWA codes it as a tributary; a piece on the reach's own watershed code is a side
    channel, not own water. A lake-only reach walks PAST the own stream flowing into its lake, never collecting it (what
    joins it is the lake's: `build.WATER_JOINING_THE_ROWS_OWN_STREAM_ABOVE_ITS_LAKE_IS_THE_LAKES_TRIBUTARY`).
    **Before promoting any split or name change, diff the reach run's per-rule bindings
    against live**; atlas parity cannot see this. A dead end of a water the walk collected wholly goes with that
    water (never on the reach's own code, never past a carve-out) and flows where its water flows, never read as
    the sea (`A_DEAD_END_GOES_WITH_ITS_WATER`, `A_DEAD_END_FLOWS_WHERE_ITS_WATER_FLOWS`).
