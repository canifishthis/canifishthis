"""The decision table: one rule's resolved extents → an outcome and, if it failed, WHY.

EVERY policy decision the reach builder makes lives in this file. That is deliberate —
scattered across the pass they become invisible, and each one is a judgement about
whether a regulation applies somewhere it might not.

`resolve_extent` returns a bare ``None`` for many distinct failures and SAYS WHICH through its
`reasons=` list (a typed code per failure); `_why` reads those codes (`UNBOUND_REASON`) and never
re-derives a reason from the extent and the registry (T125 item 4).
"""

from __future__ import annotations

from pipeline.atlas.reach.models import Diagnostic, Outcome, Reason, RuleBinding
from pipeline.atlas.reach.water_kind import sorted_set

# --------------------------------------------------------------------------- #
# Policy — the decisions pipeline/docs/REACH-BUILDER.md §"Policy" lists
# --------------------------------------------------------------------------- #

#: NEVER auto-include an `unclassified` piece. Surface it; let a human decide.
#:
#: An earlier version of this file included them for closures, reasoning that
#: over-closing is the safe direction. Measuring the live corpus killed that idea: all
#: **45** unclassified pieces are DETACHED — they have no neighbour inside the item at
#: all — and none is a genuine straddler. Auto-including them added disconnected stubs
#: to closures. On `cowichan_river.r3` ("No fishing, Cowichan Lake outlet to Greendale
#: Trestle") it silently attached a 380 m piece whose only neighbour is Cowichan Lake.
#:
#: That is precisely the silent widening this project treats as a defect (㉗). The
#: builder does not get to decide where a regulation applies; it reports and the curator
#: decides. Doc 10 ㊴ asks for a column, not a policy.
STRADDLERS_INCLUDED_FOR = frozenset()

#: A split id landing at more than one measure on the same blue line has two honest
#: readings. The resolver takes the one nearest the rule's other end (owner 2026-10-22,
#: `extent.AMBIGUOUS_CUT_NEAREST_THE_OTHER_END`) and ALWAYS emits a diagnostic naming every
#: candidate and the one taken, which the bundle carries (`rule_ambiguous_cut`; a licensing
#: record's in `licensing_ambiguous_cut`). 93 rule extents (86 rules) and 4 licensing records in
#: the 2026-10-22 run.
AMBIGUOUS_CUT_IS_FATAL = False

#: A rule may carry several extents; the sections are unioned. If SOME resolve and some
#: do not, we bind what resolved and record a diagnostic — dropping the whole rule would
#: under-apply a regulation that is partly known. 9 rules; 0 currently partial.
PARTIAL_EXTENTS_BIND = True

#: AN AREA RULE WITH A CARVE-OUT NOTHING CAN DRAW stays UNBOUND. "Bass: 20, excluding Mill Lake"
#: is `within area:region:2` + `unresolved_locators: ["Mill Lake"]`: its extents say whose rule it
#: is, and binding them would put the quota on the very lake the book excludes (AGENTS 13). A rule
#: never inherits its entry's extents, so this is how a region table with a carve-out keeps its
#: region without being placed on it.
#:
#: ONLY AREA RULES — every extent a `within`. On a rule that names a WATER, a locator is a part the
#: extents leave out ("plus Tenas Lake" beside a drawn reach); unbinding those would drop reaches
#: that are drawn, so they keep binding. A rule whose ONLY extent is the bare whole water and whose
#: place is a part ("in 5 signed swimming areas") is refused by the model instead — it keeps its
#: words and no extents (`CatalogueRule`: `whole` + `extent_text`).
AREA_CARVE_OUTS_UNBIND = True

#: `feature_types` limits a rule's WHOLE reach, after the tributary walk — "lakes of the Fraser
#: watershed" is every lake the walk finds, not the lakes on the Fraser. It was read only on a
#: `within` area's members, so the seven zone rules that carry it on a watershed ignored it.
FEATURE_TYPES_AFTER_WALK = True

#: A WATERSHED LIMITED TO AN AREA IS WALKED FIRST AND CLIPPED AFTER. "Any stream in the Fraser
#: River watershed in Region 6" names a watershed and an area; the area is applied to what the
#: walk from the WHOLE named water finds (`extent.resolve_extent` hands over `seed`). Clipping the
#: seed first left nothing to walk from where the named river never enters the area — Region 6
#: holds no Fraser mainstem — so the rule bound nothing. The user's ruling (2026-09-24).
WALK_BEFORE_AREA = True

#: Water outside British Columbia is subtracted from every binding (`reach.outside`). The book
#: does not govern it; 181 sections past the border carried a rule set with no provincial rule.
OUTSIDE_BC_SUBTRACTED = True

#: NOT FISHING WATER is subtracted from every binding too (T152, `pipeline.common.fishing_water`):
#: a sewage settling basin, mine tailing pond or dump is no water any rule speaks of — 12 Fort Nelson
#: sewage basins carried the "Liard River watershed" area rule.
NOT_FISHING_WATER_SUBTRACTED = True


#: "OTHER PARTS" IS THE REST OF THE WATER AFTER ITS SIBLINGS (`Extent` op `rest`, resolved in
#: `build.build_reach`). If any named sibling does not bind — unresolved, pending its walk — the
#: rest is UNKNOWN and the rule is unresolved (`Reason.complement_unknown`): the rest of an
#: unknown reach is not the whole water, and guessing so is the silent widening of AGENTS 12.
COMPLEMENT_UNKNOWN_IF_A_SIBLING_DOES_NOT_BIND = True

#: A piece a sibling's reach reports as STRADDLING its end (`unclassified`) is withheld from the
#: rest as well, and reported: it is partly the sibling's, and handing it to "other parts" would
#: decide for the curator which rule it answers to (AGENTS 12).
COMPLEMENT_WITHHOLDS_STRADDLERS = True


#: An `undrawn_part` rule never walks tributaries (`wants_tributaries`).
UNDRAWN_PART_DOES_NOT_WALK = True


def wants_tributaries(rule: dict, entry: dict) -> bool:
    """Does this rule extend to tributaries?

    Three-valued: `None` on the rule INHERITS `entry.includes_tributaries` (AGENTS 9). Reading
    only the rule's own field undercounts badly — 132 rules set it explicitly, but 554 across
    264 entries are actually in scope once inheritance is applied.
    """
    if UNDRAWN_PART_DOES_NOT_WALK and str(rule.get("undrawn_part") or "").strip():
        # A RULE HELD AS A NOTE OVER AN UNDRAWN PART is bound to the whole water only so it can be
        # shown; walking from there put it on the tributaries of the WHOLE water (Dinosaur Lake's
        # "No Fishing … between the anti-vortex dyke and Peace Canyon Dam✱": 1,109 km). The
        # tributaries of an undrawn part are themselves undrawn: the export's gotcha
        # `undrawn_part_tributaries` names them (user ruling 2026-10-07).
        return False
    own = rule.get("includes_tributaries")
    if own is None:
        own = entry.get("includes_tributaries")
    return bool(own) or bool(rule.get("tributaries_only"))



def classify(
    entry_id: str,
    rule: dict,
    per_extent: list[dict | None],
    *,
    registry,
    covered_ids: list[str],
    scope_clipped: bool,
    entry_has_registry: bool,
    tributaries: bool = False,
    tributaries_only: bool = False,
    expand_tributaries=None,
    kind_of=None,
    outside: frozenset | set | None = None,
    reasons: list[list[tuple[str, str]]] | None = None,
    not_fishing: frozenset | set | None = None,
) -> tuple[RuleBinding, list[Diagnostic]]:
    """Turn one rule's per-extent resolutions into a binding plus its diagnostics.

    `per_extent` is positional against ``rule["extents"]``; ``None`` means that extent
    could not be resolved at all. `scope_clipped` says the entry's own scope removed
    sections that the extent had resolved — which is a different failure from resolving
    to nothing in the first place.

    `kind_of(section) -> "stream" | "lake" | "wetland"` applies `feature_types` after the walk;
    `outside` is the set of sections outside B.C., subtracted from every binding
    (`pipeline.atlas.reach.outside.outside_bc`). Both are optional so a caller with no graph
    (the unit tests) can still classify; the builder always passes them.

    `reasons` is positional against `per_extent` too: what `resolve_extent(reasons=)` said about
    each extent (`(code, detail)` pairs). An unbound rule's reason is read from it (`_why`).
    """
    rid = rule["rule_id"]
    extents = rule.get("extents") or []
    diags: list[Diagnostic] = []

    def unresolved(reason: Reason, detail: str = "") -> tuple[RuleBinding, list[Diagnostic]]:
        return RuleBinding(entry_id, rid, Outcome.unresolved, (), reason, detail,
                           tributaries_pending=tributaries), diags

    # --- nothing was authored -------------------------------------------------
    if not extents:
        if not entry_has_registry:
            return unresolved(Reason.no_registry, "entry has no matched registry item")

        # ⚠️ Do NOT default to `whole` when the rule DESCRIBES A PLACE it could not bind.
        # "500 m upstream and downstream of Causeway Road" with no boundary to bind to is a
        # real, specific location, and widening it to the whole lake arm applies a 500 m
        # closure to kilometres of water.
        #
        # The signal is a LOCATION the rule states and could not resolve — `extent_text` or
        # `unresolved_locators` — and NOT merely the absence of extents. That distinction is
        # new because the corpus is: the prose parser emitted an extent on every rule, so
        # all 12 rules that reached here were the dangerous kind. The catalogue parser puts
        # the reach on the ENTRY and leaves a rule bare when it covers the whole of it, and
        # 1,752 of 1,957 bare rules say nothing about location at all — "Lake trout daily
        # quota = 3" on Atlin Lake. Refusing those binds 73% of the corpus to nothing.
        #
        # The parse prompt states the same default in the other direction: "Every rule needs
        # `extents`. The default is the whole water."
        # NOT defaulted here. `ingest_catalogue` writes `[{"op": "whole"}]` onto a rule that
        # says nothing about location, so the corpus states its own reach and this resolver
        # has one less way to disagree with it. A rule that reaches here now is one that
        # DESCRIBED a place and could not bind it, which is exactly the dangerous kind.
        locs = rule.get("unresolved_locators") or []
        return unresolved(
            Reason.no_extents,
            f"no extent authored; unresolved locators: {locs}" if locs else "no extent authored",
        )

    # --- a stated scope with a boundary nothing can draw ---------------------------
    locs = rule.get("unresolved_locators") or []
    if locs and AREA_CARVE_OUTS_UNBIND and all(ex.get("op") == "within" for ex in extents):
        return unresolved(Reason.locators_unresolved,
                          f"an area rule with a carve-out no cut-point expresses: {locs}")

    # --- collect what resolved -------------------------------------------------
    sections: set[str] = set()
    #: WHAT THE TRIBUTARY WALK STARTS FROM: each extent's `seed` when it has one (a named water
    #: limited by `within_area` — the walk runs from the whole water and the area is applied to
    #: what it finds, `WALK_BEFORE_AREA`), else its sections.
    seeds: set[str] = set()
    #: A WATERSHED PART (`Extent.watershed`) is kept apart: it already holds its tributaries,
    #: lakes and streams, cut by FWA code, so it is never walked — a walk from the part below a cut
    #: would climb into the part above it — and is joined after the walk.
    ws_sections: set[str] = set()
    ws_river: set[str] = set()
    resolved_any = False
    for i, got in enumerate(per_extent):
        if got is None:
            continue
        resolved_any = True
        if got.get("watershed"):
            ws_sections |= set(got.get("sections") or ())
            ws_river |= set(got.get("river") or ())
            diags.append(Diagnostic(entry_id, rid, "watershed", {
                "extent": i, "river_code": got.get("river_code"),
                "sections": len(got.get("sections") or ()),
                "at_cut": list(got.get("at_cut") or ()),
                "unplaced": len(got.get("unplaced") or ()),
                "unplaced_sample": list(got.get("unplaced") or ())[:20],
                "why": "placed by FWA code position; a tributary AT the cut is on neither side, "
                       "and a water coded to the river itself that touches nothing placed stays "
                       "unplaced — reported, never guessed",
            }))
            if got.get("unclassified"):
                diags.append(Diagnostic(entry_id, rid, "unclassified", {
                    "extent": i, "pieces": sorted(got["unclassified"]), "included": False,
                    "why": "reported for curation; the builder never places these itself",
                    "reasons": dict(got.get("unclassified_why") or {}),
                }))
            for amb in got.get("ambiguous_cut") or []:
                diags.append(Diagnostic(entry_id, rid, "ambiguous_cut", dict(amb, extent=i)))
            continue
        sections |= set(got.get("sections") or ())
        seeds |= set(got.get("seed") if (WALK_BEFORE_AREA and "seed" in got)
                     else (got.get("sections") or ()))

        straddling = got.get("unclassified") or []
        if straddling:
            include = rule.get("type") in STRADDLERS_INCLUDED_FOR
            if include:
                sections |= set(straddling)
            diags.append(Diagnostic(entry_id, rid, "unclassified", {
                "extent": i, "pieces": sorted(straddling), "included": include,
                "why": "reported for curation; the builder never places these itself",
                "reasons": dict(got.get("unclassified_why") or {}),
            }))

        for amb in got.get("ambiguous_cut") or []:
            diags.append(Diagnostic(entry_id, rid, "ambiguous_cut", dict(amb, extent=i)))

    if not resolved_any:
        return unresolved(*_why(reasons))

    if len(per_extent) > 1 and any(g is None for g in per_extent):
        diags.append(Diagnostic(entry_id, rid, "partial_extents", {
            "resolved": sum(1 for g in per_extent if g is not None), "total": len(per_extent),
        }))
        if not PARTIAL_EXTENTS_BIND:
            return unresolved(Reason.unknown, "some extents unresolved and partial binding is off")

    # --- resolved, but selects nothing ----------------------------------------
    # A walk whose seed lies wholly outside its area still selects something: its tributaries
    # inside the area ("the Fraser River watershed in Region 6"). The area decides after the walk.
    if not sections and not ws_sections \
            and not (tributaries and seeds and expand_tributaries is not None):
        if scope_clipped:
            # The Peace case: the rule describes a reach OUTSIDE the row it sits in.
            # The resolver is right; the curation is inconsistent. A real signal.
            return unresolved(Reason.empty_after_scope,
                              "resolved, then the entry scope removed every section")
        return unresolved(*_why(reasons))

    via_trib: tuple[str, ...] = ()
    direct = set(sections) | ws_river
    if tributaries and (seeds or not ws_sections):
        if expand_tributaries is None:
            # No graph available (unit tests, or a caller that only wants direct extents).
            # Flag structurally so this can never be mistaken for a complete answer.
            diags.append(Diagnostic(entry_id, rid, "tributaries_pending", {
                "direct_sections": len(sections),
                "why": "rule extends to tributaries but no expander was supplied",
            }))
            return RuleBinding(entry_id, rid, Outcome.bound,
                               tuple(sorted(sections | ws_sections)),
                               tributaries_pending=True), diags

        sections = set(expand_tributaries(seeds, only=tributaries_only))
        # THE INTERSECTION IS APPLIED HERE, after the walk, because the walk is what leaves the
        # area. "Any stream in the Fraser River Watershed OF REGION 5" is a watershed limited to an
        # administrative polygon, and filtering the seed instead would do nothing at all — the seed
        # is already inside the region; it is the tributaries that wander out of it.
        limit: set[str] = set()
        for got in per_extent:
            if got and got.get("within_area") and not got.get("watershed"):
                limit |= set(got["within_area"])
        if limit:
            before = len(sections)
            sections &= limit
            diags.append(Diagnostic(entry_id, rid, "within_area", {
                "before": before, "after": len(sections), "removed": before - len(sections),
            }))
            if not sections:
                return unresolved(Reason.no_sections,
                                  "within_area removed every section the walk found — the "
                                  "watershed and the area do not meet")
        # The provenance, taken HERE because this is the only line where the two sets are
        # still apart. `sections - direct` is right for both states: with `only`, the reach
        # is not in `sections` at all, so every section is a tributary one.
        via_trib = tuple(sorted_set(sections - direct))
        diags.append(Diagnostic(entry_id, rid, "tributaries", {
            "direct": len(direct), "total": len(sections),
            "added": len(sections - direct), "only": tributaries_only,
        }))
    # THE WATERSHED PARTS JOIN HERE, after the walk and never through it. "Tributaries only" on
    # one is the part without the river itself ("any stream in the watershed of the Skeena
    # upstream of Cedarvale" with the mainstem exempt).
    if ws_sections:
        sections |= (ws_sections - ws_river) if tributaries_only else ws_sections
    if tributaries:
        if tributaries_only and not sections:
            # "tributaries only" that finds no tributary selects NOTHING. Shipping that as
            # a bound rule covering zero water would be a silent drop.
            return unresolved(Reason.no_tributaries,
                              f"tributaries_only, but the reach has no tributaries "
                              f"({len(direct)} direct sections)")

    # FEATURE TYPES LIMIT THE WHOLE REACH, AFTER THE WALK — the way `within_area` does and for the
    # same reason: "lakes of the Fraser watershed" names every lake the walk from the Fraser
    # reaches, and filtering the seed would leave only lakes ON the Fraser. The model says the
    # kinds on every extent or on none (`CatalogueRule`), so one filter is the rule's.
    kinds = feature_kinds(per_extent)
    # OUTSIDE BRITISH COLUMBIA IS SUBTRACTED LAST, from everything a rule reaches. The book does
    # not govern water past the border ("BC regs simply don't apply there" — `border.py`), and
    # the rules reached it two ways: `whole` on an item that crosses the line (the Kootenay, the
    # Kettle, the Flathead), and tributary walks down into Idaho, Montana, Alberta and the Yukon.
    # REPORTED, never silent: the count is a diagnostic, and a rule left with nothing is
    # unresolved for that reason rather than bound to no water. (Both limits: `apply_limits`.)
    sections, steps = apply_limits(sections, kinds=kinds, kind_of=kind_of, outside=outside,
                                   not_fishing=not_fishing)
    via_trib = tuple(s for s in via_trib if s in sections)
    for limit, before, after in steps:
        if limit == "feature_types":
            if before != after:
                diags.append(Diagnostic(entry_id, rid, "feature_types", {
                    "kinds": sorted(kinds), "before": before, "after": after}))
            if not after:
                return unresolved(Reason.no_sections,
                                  f"feature_types {sorted(kinds)} removed every section")
        elif limit == "outside_bc" and before != after:
            diags.append(Diagnostic(entry_id, rid, "outside_bc", {
                "removed": before - after, "kept": after}))
            if not after:
                return unresolved(Reason.outside_bc,
                                  f"every section it selects ({before - after}) is outside B.C.")
        elif limit == "not_fishing_water" and before != after:
            diags.append(Diagnostic(entry_id, rid, "not_fishing_water", {
                "removed": before - after, "kept": after}))
            if not after:
                return unresolved(Reason.no_sections,
                                  f"every section it selects ({before - after}) is not fishing water "
                                  "(a sewage basin, tailing pond or dump)")

    # (T1530) `sorted_set`: the same sort, once per set of sections while the reach holds its graph frozen
    return RuleBinding(entry_id, rid, Outcome.bound, tuple(sorted_set(sections)),
                       via_tributary=via_trib), diags


def apply_limits(sections, *, kinds=frozenset(), kind_of=None, outside=None,
                 tidal=None, not_fishing=None) -> tuple[set[str], list[tuple[str, int, int]]]:
    """THE GLOBAL LIMITS EVERY BINDING TAKES, in their one order (T125 item 5): the rule's feature
    kinds (`feature_types`, after the walk — `FEATURE_TYPES_AFTER_WALK`), water outside B.C.
    (`OUTSIDE_BC_SUBTRACTED`), then tidal water (the corpus's `outside.tidal_sections`, taken out
    of every row not itself marked tidal), then NOT FISHING WATER (T152: a sewage basin, tailing
    pond or dump, `fishing_water.not_fishing_sections`) out of every binding. Returns the kept sections and, for each limit that
    applies (is given), `(limit, before, after)` — the caller reports and decides an emptied
    binding's reason. `classify` asks it for the first two, `build._without_tidal` for the third,
    and the steelhead twins (`build._bind_steelhead_waters`) for all three, so a twin can never
    hold water a rule cannot."""
    kept = set(sections)
    steps: list[tuple[str, int, int]] = []
    for limit, on, drop in (
            ("feature_types", bool(kinds) and kind_of is not None and FEATURE_TYPES_AFTER_WALK, None),
            ("outside_bc", bool(outside) and OUTSIDE_BC_SUBTRACTED, outside),
            ("tidal", bool(tidal), tidal),
            ("not_fishing_water", bool(not_fishing) and NOT_FISHING_WATER_SUBTRACTED, not_fishing)):
        if on:
            before = len(kept)
            if drop is None:
                kept = {s for s in kept if kind_of(s) in kinds}
            elif isinstance(drop, (set, frozenset, dict)):
                kept = kept.difference(drop)        # `s not in drop`, in C (T1493 s13)
            else:
                kept = {s for s in kept if s not in drop}
            steps.append((limit, before, len(kept)))
    return kept, steps


def feature_kinds(per_extent: list[dict | None]) -> frozenset[str]:
    """The feature kinds a rule's reach is limited to — the union of its resolved extents'
    `feature_types`, or empty when none carries any."""
    return frozenset(k for got in per_extent if got for k in (got.get("feature_types") or ()))


#: WHY AN EXTENT DID NOT BIND, as the resolver says it (`extent.resolve_extent(reasons=)`): its
#: code -> the binding's `Reason`. A code not listed here is `unknown`, its code named in the detail
#: — a new resolver failure is surfaced, never mapped to a guess (T125 item 4: `_why` used to
#: re-derive the reason from the extent and the registry, a second reading of the resolver).
UNBOUND_REASON: dict[str, Reason] = {
    "no_sections_for_items": Reason.no_sections_for_items,
    "within_without_area_id": Reason.area_scope,
    "area_kind_matches_nothing": Reason.area_scope,
    "area_has_no_features_of_type": Reason.area_scope,
    "area_does_not_meet_this_water": Reason.area_scope,
    "area_id_not_in_registry": Reason.area_id_dangling,
    "cut_not_on_this_water": Reason.cut_not_found,
    "between_cuts_collapsed": Reason.cuts_collapsed,
    "between_cuts_not_ordered": Reason.parallel_branches,
    "between_selects_nothing": Reason.cuts_collapsed,
    "selects_nothing": Reason.no_sections,
}


def _why(reasons: list[list[tuple[str, str]]] | None) -> tuple[Reason, str]:
    """The reason the resolver gave for the FIRST extent (in order) that it explained — read, never
    re-derived. `unknown` when it explained none (a caller that did not collect `reasons`)."""
    for got in reasons or ():
        for code, detail in got or ():
            reason = UNBOUND_REASON.get(code, Reason.unknown)
            return reason, (detail if reason is not Reason.unknown else f"{code}: {detail}")
    return Reason.unknown, "the resolver gave no reason for any extent"
