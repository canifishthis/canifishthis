"""Reach builder: totality, the policy decisions, and determinism.

The builder's whole job is that no rule can go missing and no failure can be silent, so
these tests are mostly about the boring guarantees rather than clever geometry — the
geometry is `test_review_reaches.py`'s job.
"""

from __future__ import annotations

import pytest

from pipeline.atlas.reach.classify import classify
from pipeline.atlas.reach.models import Diagnostic, Outcome, Reason, RuleBinding


class _Item:
    def __init__(self, sections=(), boundaries=()):
        self.section_ids = tuple(sections)
        self.boundaries = tuple(boundaries)


class _B:
    def __init__(self, bid, aliases=()):
        self.id = bid
        self.aliases = tuple(aliases)


def _rule(rid="r1", *, kind="retention_limit", extents=None, locators=None):
    return {"rule_id": rid, "type": kind,
            "extents": extents if extents is not None else [{"op": "whole", "splits": []}],
            "unresolved_locators": locators or []}


def _reach(sections=(), unclassified=(), ambiguous=()):
    return {"sections": list(sections), "unclassified": list(unclassified),
            "ambiguous_cut": list(ambiguous), "waters": []}


REG = {"i1": _Item(["s1", "s2"], [_B("cut_a")])}


# --------------------------------------------------------------------------- #
# The invariants that make the output trustworthy
# --------------------------------------------------------------------------- #

def test_a_bound_rule_can_never_have_zero_sections():
    with pytest.raises(ValueError):
        RuleBinding("e", "r", Outcome.bound, ())


def test_an_unresolved_rule_can_never_lack_a_reason():
    with pytest.raises(ValueError):
        RuleBinding("e", "r", Outcome.unresolved, ())


def test_every_rule_gets_exactly_one_outcome():
    b, _ = classify("e", _rule(), [_reach(["s1"])], registry=REG, covered_ids=["i1"],
                    scope_clipped=False, entry_has_registry=True)
    assert b.outcome is Outcome.bound and b.reason is None


# --------------------------------------------------------------------------- #
# Policy: straddlers (doc 10 ㊴) — 40 rules / 46 pieces in the live corpus
# --------------------------------------------------------------------------- #

def test_an_unclassified_piece_is_NEVER_auto_included():
    """Measured: all 45 unclassified pieces in the live corpus are DETACHED, not straddling.
    Auto-including them for closures attached a 380 m stub hanging off Cowichan Lake to
    "No fishing, Cowichan Lake outlet to Greendale Trestle". The builder reports; the
    curator decides."""
    for kind in ("retention_limit", "bait_restriction", "tackle_restriction", "vessel_rule"):
        b, diags = classify("e", _rule(kind=kind), [_reach(["s1"], unclassified=["s9"])],
                            registry=REG, covered_ids=["i1"], scope_clipped=False,
                            entry_has_registry=True)
        assert "s9" not in b.sections, kind
        assert any(d.kind == "unclassified" for d in diags), kind


def test_an_ambiguous_cut_is_surfaced_not_swallowed():
    """One landmark at two measures has two honest readings; the resolver takes the lower.
    The Mitchell bug proved the lower can be wrong, so it must always be visible."""
    _, diags = classify("e", _rule(), [_reach(["s1"], ambiguous=[{"split_id": "x", "used": 1.0,
                                                                 "also_at": [9.0]}])],
                        registry=REG, covered_ids=["i1"], scope_clipped=False,
                        entry_has_registry=True)
    amb = [d for d in diags if d.kind == "ambiguous_cut"]
    assert amb and amb[0].payload["also_at"] == [9.0]


# --------------------------------------------------------------------------- #
# Policy: why a rule failed — the reason must be specific, never a bare None
# --------------------------------------------------------------------------- #

def test_no_extents_on_a_matched_entry_is_NOT_defaulted_to_whole():
    """The 12 real cases are 500 m bands and sign lines with no boundary to bind to.
    Defaulting to `whole` would apply a 500 m closure to an entire lake arm."""
    b, _ = classify("e", _rule(extents=[], locators=["500 m upstream of Causeway Road"]),
                    [], registry=REG, covered_ids=["i1"], scope_clipped=False,
                    entry_has_registry=True)
    assert b.outcome is Outcome.unresolved
    assert b.reason is Reason.no_extents
    assert b.sections == ()
    assert "Causeway" in b.detail


def test_an_area_rule_with_a_carve_out_it_cannot_draw_stays_unbound():
    """"Bass: 20, excluding Mill Lake": the rule states Region 2 and a carve-out no cut-point
    expresses. Binding the extents would put the quota on the lake the book excludes."""
    region = [{"op": "within", "area_id": "area:region:2"}]
    b, _ = classify("e", _rule(extents=region, locators=["Mill Lake"]), [_reach(["s1"])],
                    registry=REG, covered_ids=["i1"], scope_clipped=False,
                    entry_has_registry=True)
    assert b.outcome is Outcome.unresolved and b.reason is Reason.locators_unresolved
    assert b.sections == () and "Mill Lake" in b.detail


def test_a_water_rule_with_a_locator_keeps_the_reach_it_drew():
    """"plus Tenas Lake" beside a bound Tweedsmuir Park reach: the drawn part stays bound (and the
    rule's review_reason says what is missing). Unbinding it would drop a reach that IS drawn."""
    b, _ = classify("e", _rule(locators=["plus Tenas Lake"]), [_reach(["s1"])], registry=REG,
                    covered_ids=["i1"], scope_clipped=False, entry_has_registry=True)
    assert b.outcome is Outcome.bound and b.sections == ("s1",)


def test_no_extents_with_no_registry_is_reported_as_no_registry():
    b, _ = classify("e", _rule(extents=[]), [], registry=REG, covered_ids=[],
                    scope_clipped=False, entry_has_registry=False)
    assert b.reason is Reason.no_registry


def test_zero_section_item_gets_its_own_reason():
    reg = {"i0": _Item([])}
    why = [[("no_sections_for_items", "every scoped item has zero sections: ['i0']")]]
    b, _ = classify("e", _rule(), [None], registry=reg, covered_ids=["i0"],
                    scope_clipped=False, entry_has_registry=True, reasons=why)
    assert (b.reason, b.detail) == (Reason.no_sections_for_items,
                                    "every scoped item has zero sections: ['i0']")


def test_the_resolver_says_why_and_classify_reads_it():
    """T125 item 4: the reason is the RESOLVER's (`resolve_extent(reasons=)`), never re-derived by
    `classify` from the extent and the registry. A rule over items with no sections — the 22
    unbound rules of the live run — gets the same reason and words as before."""
    from pipeline.atlas.reach.extent import resolve_extent
    for reg, covered, want in (({}, [], "no scoped item is in the registry: []"),
                               ({"i0": _Item([])}, ["i0"], "every scoped item has zero sections: ['i0']")):
        why: list = []
        assert resolve_extent(reg, None, covered, {"op": "whole"}, reasons=why) is None
        assert why == [("no_sections_for_items", want)]
        b, _ = classify("e", _rule(), [None], registry=reg, covered_ids=covered,
                        scope_clipped=False, entry_has_registry=True, reasons=[why])
        assert (b.reason, b.detail) == (Reason.no_sections_for_items, want)


@pytest.mark.parametrize("code,reason", [
    ("cut_not_on_this_water", Reason.cut_not_found),
    ("between_cuts_collapsed", Reason.cuts_collapsed),
    ("between_selects_nothing", Reason.cuts_collapsed),
    ("between_cuts_not_ordered", Reason.parallel_branches),
    ("within_without_area_id", Reason.area_scope),
    ("area_does_not_meet_this_water", Reason.area_scope),
    ("area_id_not_in_registry", Reason.area_id_dangling),
    ("selects_nothing", Reason.no_sections),
])
def test_each_resolver_code_is_one_reason(code, reason):
    b, _ = classify("e", _rule(), [None], registry=REG, covered_ids=["i1"], scope_clipped=False,
                    entry_has_registry=True, reasons=[[(code, "said")]])
    assert (b.reason, b.detail) == (reason, "said")


def test_an_unmapped_code_is_unknown_and_named_and_the_first_explained_extent_wins():
    b, _ = classify("e", _rule(extents=[{"op": "whole"}, {"op": "whole"}]), [None, None],
                    registry=REG, covered_ids=["i1"], scope_clipped=False, entry_has_registry=True,
                    reasons=[[("outside_item_not_in_registry", "gnis:9")],
                             [("cut_not_on_this_water", "x")]])
    assert (b.reason, b.detail) == (Reason.unknown, "outside_item_not_in_registry: gnis:9")
    b, _ = classify("e", _rule(extents=[{"op": "whole"}, {"op": "whole"}]), [None, None],
                    registry=REG, covered_ids=["i1"], scope_clipped=False, entry_has_registry=True,
                    reasons=[[], [("cut_not_on_this_water", "x")]])
    assert b.reason is Reason.cut_not_found


def test_classify_never_re_derives_a_reason():
    """Mutation pin: the extent-and-registry re-derivation (`_cut_exists`, the scope test) is gone —
    with no reasons, a rule whose cut is missing from the registry is `unknown`, not `cut_not_found`."""
    import inspect
    from pipeline.atlas.reach import classify as C
    b, _ = classify("e", _rule(extents=[{"op": "upstream_of", "splits": ["ghost"]}]),
                    [None], registry=REG, covered_ids=["i1"], scope_clipped=False,
                    entry_has_registry=True)
    assert b.reason is Reason.unknown
    src = inspect.getsource(C._why)
    assert "registry" not in src and "extents" not in src and not hasattr(C, "_cut_exists")


def test_empty_after_the_row_scope_is_its_own_reason():
    """The Peace case: the rule resolves, then the row's own scope removes it all.
    That is a curation inconsistency, not an unresolvable extent."""
    b, _ = classify("e", _rule(), [_reach([])], registry=REG, covered_ids=["i1"],
                    scope_clipped=True, entry_has_registry=True)
    assert b.reason is Reason.empty_after_scope


# --------------------------------------------------------------------------- #
# Policy: several extents
# --------------------------------------------------------------------------- #

def test_several_extents_are_unioned():
    b, _ = classify("e", _rule(extents=[{"op": "whole"}, {"op": "whole"}]),
                    [_reach(["s1"]), _reach(["s2"])], registry=REG, covered_ids=["i1"],
                    scope_clipped=False, entry_has_registry=True)
    assert set(b.sections) == {"s1", "s2"}


def test_a_partly_resolved_rule_binds_what_resolved_and_says_so():
    """Dropping the whole rule would under-apply a regulation that is partly known."""
    b, diags = classify("e", _rule(extents=[{"op": "whole"}, {"op": "whole"}]),
                        [_reach(["s1"]), None], registry=REG, covered_ids=["i1"],
                        scope_clipped=False, entry_has_registry=True)
    assert b.outcome is Outcome.bound and set(b.sections) == {"s1"}
    assert any(d.kind == "partial_extents" for d in diags)


def test_sections_are_sorted_so_output_is_deterministic():
    b, _ = classify("e", _rule(), [_reach(["s9", "s1", "s5"])], registry=REG,
                    covered_ids=["i1"], scope_clipped=False, entry_has_registry=True)
    assert list(b.sections) == sorted(b.sections)


# --------------------------------------------------------------------------- #
# IO + diff: determinism, and "did my confirmed work change?"
# --------------------------------------------------------------------------- #

def _result(rows):
    """rows: [(entry_id, rule_id, sections|None, reason)] -> a ReachResult-alike."""
    from pipeline.atlas.reach.build import ReachResult
    from pipeline.atlas.reach.models import BuildReport
    bindings = []
    for eid, rid, secs, reason in rows:
        if secs:
            bindings.append(RuleBinding(eid, rid, Outcome.bound, tuple(secs)))
        else:
            bindings.append(RuleBinding(eid, rid, Outcome.unresolved, (), reason))
    rep = BuildReport(n_rules=len(bindings))
    for b in bindings:
        rep.outcomes[b.outcome.value] = rep.outcomes.get(b.outcome.value, 0) + 1
    return ReachResult(bindings, [], rep)


def test_a_run_is_byte_identical_when_written_twice(tmp_path):
    from pipeline.atlas.reach.io import write_run
    res = _result([("e1", "r1", ["s2", "s1"], None), ("e2", "r1", None, Reason.no_registry)])
    write_run(tmp_path / "a", res, [])
    write_run(tmp_path / "b", res, [])
    for name in ("rule_section.jsonl.gz", "rule_unresolved.jsonl", "rule_extent.jsonl",
                 "rule_diagnostic.jsonl"):
        a = (tmp_path / "a" / name).read_bytes()
        b = (tmp_path / "b" / name).read_bytes()
        assert a == b, name


def test_the_digest_ignores_timing_but_tracks_sections(tmp_path):
    from pipeline.atlas.reach.io import digest
    base = _result([("e1", "r1", ["s1"], None)])
    same = _result([("e1", "r1", ["s1"], None)])
    moved = _result([("e1", "r1", ["s2"], None)])
    base.report.seconds = 9.9        # timing must not affect the digest
    assert digest(base) == digest(same)
    assert digest(base) != digest(moved)


def test_diff_reports_gained_and_lost_sections(tmp_path):
    from pipeline.atlas.reach.diff import diff_runs
    from pipeline.atlas.reach.io import write_run
    write_run(tmp_path / "before", _result([("e1", "r1", ["s1", "s2"], None)]), [])
    rep = diff_runs(tmp_path / "before", _result([("e1", "r1", ["s2", "s3"], None)]))
    assert len(rep.changes) == 1
    c = rep.changes[0]
    assert c.added == ("s3",) and c.removed == ("s1",) and c.kind == "rebound"


def test_diff_ranks_changes_by_blast_radius(tmp_path):
    """The biggest change is listed first. (It used to put a change inside a `locked` entry first;
    catalogue entries have no `locked`, so that ranking read a field no entry carries.)"""
    from pipeline.atlas.reach.diff import diff_runs
    from pipeline.atlas.reach.io import write_run
    before = _result([("small_e", "r1", ["s1"], None), ("big_e", "r1", ["a"], None)])
    after = _result([("small_e", "r1", ["s1", "s2"], None),
                     ("big_e", "r1", ["a", "b", "c", "d", "e", "f"], None)])
    write_run(tmp_path / "before", before, [])
    rep = diff_runs(tmp_path / "before", after)
    assert [c.entry_id for c in rep.changes] == ["big_e", "small_e"]
    assert "CONFIRMED" not in rep.summary()


def test_diff_notices_an_outcome_flip_not_just_section_churn(tmp_path):
    from pipeline.atlas.reach.diff import diff_runs
    from pipeline.atlas.reach.io import write_run
    write_run(tmp_path / "before", _result([("e1", "r1", ["s1"], None)]), [])
    rep = diff_runs(tmp_path / "before",
                    _result([("e1", "r1", None, Reason.cut_not_found)]))
    assert rep.changes[0].kind == "outcome"
    assert "cut_not_found" in rep.changes[0].after


def test_the_unused_reach_cache_is_gone():
    """T561: `ReachCache` / `entry_key` had no caller and could not see the corpus-wide inputs an answer depends on
    (`rowed_waters`, policy 14 and 35); only the policy version and its changelog stay."""
    from pipeline.atlas.reach import cache
    assert not hasattr(cache, "ReachCache") and not hasattr(cache, "entry_key")
    assert int(cache.POLICY_VERSION) >= 36


def test_tributaries_only_with_no_tributaries_is_unresolved_not_an_empty_bind():
    """A 'tributaries only' rule whose reach has no tributaries selects NOTHING. Shipping
    that as a bound rule covering zero water is a silent drop."""
    b, _ = classify("e", _rule(), [_reach(["s1"])], registry=REG, covered_ids=["i1"],
                    scope_clipped=False, entry_has_registry=True,
                    tributaries=True, tributaries_only=True,
                    expand_tributaries=lambda reach, only=False: set())
    assert b.outcome is Outcome.unresolved and b.reason is Reason.no_tributaries


def test_a_tributary_rule_binds_the_expanded_set_and_reports_the_growth():
    b, diags = classify("e", _rule(), [_reach(["s1"])], registry=REG, covered_ids=["i1"],
                        scope_clipped=False, entry_has_registry=True, tributaries=True,
                        expand_tributaries=lambda reach, only=False: set(reach) | {"t1", "t2"})
    assert set(b.sections) == {"s1", "t1", "t2"}
    assert not b.tributaries_pending, "expanded rules are complete, not pending"
    d = [x for x in diags if x.kind == "tributaries"][0]
    assert d.payload["direct"] == 1 and d.payload["added"] == 2


def test_without_an_expander_a_tributary_rule_is_flagged_INCOMPLETE():
    """554 rules extend to tributaries. Binding only their direct sections and looking
    identical to a fully-resolved rule is silent under-application."""
    b, diags = classify("e", _rule(), [_reach(["s1"])], registry=REG, covered_ids=["i1"],
                        scope_clipped=False, entry_has_registry=True, tributaries=True)
    assert b.tributaries_pending is True
    assert any(d.kind == "tributaries_pending" for d in diags)


def test_policy_version_is_bumped_when_classify_changes():
    """POLICY_VERSION is the classifier's changelog (other code cites "POLICY_VERSION n"). This pins the classifier's
    observable policy so a changed outcome cannot land without its line."""
    from pipeline.atlas.reach import cache, classify
    policy = {
        "straddlers_included_for": sorted(classify.STRADDLERS_INCLUDED_FOR),
        "ambiguous_cut_is_fatal": classify.AMBIGUOUS_CUT_IS_FATAL,
        "partial_extents_bind": classify.PARTIAL_EXTENTS_BIND,
        "area_carve_outs_unbind": classify.AREA_CARVE_OUTS_UNBIND,
        "feature_types_after_walk": classify.FEATURE_TYPES_AFTER_WALK,
        "outside_bc_subtracted": classify.OUTSIDE_BC_SUBTRACTED,
        "not_fishing_water_subtracted": classify.NOT_FISHING_WATER_SUBTRACTED,
        "walk_before_area": classify.WALK_BEFORE_AREA,
        "complement_unknown_if_a_sibling_does_not_bind":
            classify.COMPLEMENT_UNKNOWN_IF_A_SIBLING_DOES_NOT_BIND,
        "complement_withholds_straddlers": classify.COMPLEMENT_WITHHOLDS_STRADDLERS,
    }
    expected = {"straddlers_included_for": [], "ambiguous_cut_is_fatal": False,
                "partial_extents_bind": True, "area_carve_outs_unbind": True,
                "feature_types_after_walk": True, "outside_bc_subtracted": True,
                "not_fishing_water_subtracted": True,
                "walk_before_area": True,
                "complement_unknown_if_a_sibling_does_not_bind": True,
                "complement_withholds_straddlers": True}
    from pipeline.atlas.graph import tributaries
    from pipeline.atlas.reach import extent, licensing, outside, steelhead
    from pipeline.atlas.reach import build as reach_build
    from pipeline.atlas.registry import lake_loops, regions
    from pipeline.atlas.splits import anchors
    policy.update({
        "confluence_cut_excludes_the_joining_water":
            tributaries.CONFLUENCE_CUT_EXCLUDES_THE_JOINING_WATER,
        "confluence_water_without_a_row_goes_with_the_cut":
            tributaries.CONFLUENCE_WATER_WITHOUT_A_ROW_GOES_WITH_THE_CUT,
        "water_row_walks_cross_regions": outside.WATER_ROW_WALKS_CROSS_REGIONS,
        "code_lakes_placed_by_position": extent.CODE_LAKES_PLACED_BY_POSITION,
        "designations_stop_at_national_parks": licensing.DESIGNATIONS_STOP_AT_NATIONAL_PARKS,
        "order_zero_is_unknown": tributaries.ORDER_ZERO_IS_UNKNOWN,
        "off_line_pieces_follow_their_flow": extent.OFF_LINE_PIECES_FOLLOW_THEIR_FLOW,
        "a_cut_severs_every_line_it_crosses": extent.A_CUT_SEVERS_EVERY_LINE_IT_CROSSES,
        "a_piece_between_the_windows_cuts_is_inside": extent.A_PIECE_BETWEEN_THE_WINDOWS_CUTS_IS_INSIDE,
        "ambiguous_cut_nearest_the_other_end": extent.AMBIGUOUS_CUT_NEAREST_THE_OTHER_END,
        "mouth_seeds_only_at_the_cut": tributaries.MOUTH_SEEDS_ONLY_AT_THE_CUT,
        "the_walk_never_enters_a_parent": tributaries.THE_WALK_NEVER_ENTERS_A_PARENT,
        "every_cut_reaches_the_walk": tributaries.EVERY_CUT_REACHES_THE_WALK,
        "straddlers_in_every_region": regions.STRADDLERS_IN_EVERY_REGION,
        "unnamed_lakes_on_the_river_are_the_river": extent.UNNAMED_LAKES_ON_THE_RIVER_ARE_THE_RIVER,
        "a_steelhead_rivers_widening_is_anadromous": steelhead.A_STEELHEAD_RIVERS_WIDENING_IS_ANADROMOUS,
        # (T1177) pinned at 52: replaces T468's "a_lake_rows_unrowed_through_river_is_a_tributary"
        "every_inflow_of_a_rules_lake_is_its_tributary": tributaries.EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY,
        "a_lakes_printed_exception_stops_every_walk_through_it":
            reach_build.A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT,
        "a_lake_at_a_stretchs_top_is_no_lake_the_rule_binds":
            reach_build.A_LAKE_AT_A_STRETCHS_TOP_IS_NO_LAKE_THE_RULE_BINDS,
        "a_stop_holds_through_its_lake": tributaries.A_STOP_HOLDS_THROUGH_ITS_LAKE,
        # (T1177, Whiteswan and Upper Arrow) pinned at 54
        "water_joining_the_rows_own_stream_above_its_lake_is_the_lakes_tributary":
            reach_build.WATER_JOINING_THE_ROWS_OWN_STREAM_ABOVE_ITS_LAKE_IS_THE_LAKES_TRIBUTARY,
        "a_river_stretch_in_a_lake_row_is_the_lakes_own_upper_end":
            reach_build.A_RIVER_STRETCH_IN_A_LAKE_ROW_IS_THE_LAKES_OWN_UPPER_END,
        "a_failed_scope_unbinds_the_row": reach_build.A_FAILED_SCOPE_UNBINDS_THE_ROW,
        "dfo_joining_water_stays_out": reach_build.DFO_JOINING_WATER_STAYS_OUT,
        # (T1177) pinned at 54: replaces T743's "dfo_through_river_stays_out"
        "one_tributary_logic_for_dfo_places": reach_build.ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES,
        "verbatim_reads_are_guarded": reach_build.A_WORD_READ_THAT_STOPS_MATCHING_STOPS_THE_RUN,
        "lake_loops_leave_river_items": lake_loops.LAKE_LOOPS_LEAVE_RIVER_ITEMS,
        "lake_loops_join_their_lake": lake_loops.LAKE_LOOPS_JOIN_THEIR_LAKE,
        "loops_never_divide_a_lake": lake_loops.LOOPS_NEVER_DIVIDE_A_LAKE,
        "a_tributary_is_its_line_that_meets_the_parent": anchors.A_TRIBUTARY_IS_ITS_LINE_THAT_MEETS_THE_PARENT,
        "a_dead_end_goes_with_its_water": tributaries.A_DEAD_END_GOES_WITH_ITS_WATER,
        "dfo_rest_has_its_own_bounds": reach_build.DFO_REST_HAS_ITS_OWN_BOUNDS,
        "dfo_rest_skips_a_listed_place_that_does_not_bind": reach_build.DFO_REST_SKIPS_A_LISTED_PLACE_THAT_DOES_NOT_BIND,
        "a_piece_into_the_cut_lake_is_just_above_its_cut": extent.A_PIECE_INTO_THE_CUT_LAKE_IS_JUST_ABOVE_ITS_CUT,
        "a_walked_past_exception_is_no_stop": licensing.A_WALKED_PAST_EXCEPTION_IS_NO_STOP,
        "a_cut_on_a_line_end_is_across_only_at_its_point": extent.A_CUT_ON_A_LINE_END_IS_ACROSS_ONLY_AT_ITS_POINT,
        "the_water_at_a_confluence_cut_brings_its_named_water":
            reach_build.THE_WATER_AT_A_CONFLUENCE_CUT_IS_THE_ONE_THAT_BRINGS_ITS_NAMED_WATER,
        "a_through_river_stays_out_with_its_side_channels": reach_build.A_THROUGH_RIVER_STAYS_OUT_WITH_ITS_SIDE_CHANNELS,
        "a_dead_end_flows_where_its_water_flows": tributaries.A_DEAD_END_FLOWS_WHERE_ITS_WATER_FLOWS,
        # (T944 review, LF) pinned at 49: the live reach run is unchanged by it (rules and licensing digests)
        "a_mouth_never_flows_back_up": tributaries.A_MOUTH_NEVER_FLOWS_BACK_UP,
        "a_row_silent_on_class_counts_like_its_river": licensing.A_ROW_SILENT_ON_CLASS_COUNTS_LIKE_ITS_RIVER,
        "a_rowed_no_unit_water_carries_the_unit": licensing.A_ROWED_NO_UNIT_WATER_CARRIES_THE_UNIT,
        "only_a_unit_on_its_tributaries_claims_them": licensing.ONLY_A_UNIT_ON_ITS_TRIBUTARIES_CLAIMS_THEM,
        # (T1053) pinned at 50
        "a_whole_waters_walk_climbs_its_head_lake": tributaries.A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE,
        # (T1752) True since 61: the Classified Waters licence climbs as the fishing rules do (P2)
        "licensing_climbs_head_lakes": reach_build.LICENSING_CLIMBS_HEAD_LAKES,
        # (T1665) pinned at 63
        "an_open_topped_stretch_climbs_its_head_lake": reach_build.AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE,
        # (T1752) pinned at 61: P5
        "a_creek_named_only_as_a_rules_end_stays_out": tributaries.A_CREEK_NAMED_ONLY_AS_A_RULES_END_STAYS_OUT,
        # (T1146) pinned at 51
        "a_side_channel_goes_with_its_water": tributaries.A_SIDE_CHANNEL_GOES_WITH_ITS_WATER,
        # (T1240) pinned at 57
        "a_canal_piece_of_a_river_goes_with_its_river": tributaries.A_CANAL_PIECE_OF_A_RIVER_GOES_WITH_ITS_RIVER,
        # (T1240, Snehumption) pinned at 57, the same bump
        "a_stream_joining_its_river_past_the_border_is_its_tributary":
            tributaries.A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY,
        # (T1164 item 2) pinned at 59
        "a_side_channel_into_another_basin_stays_out": tributaries.A_SIDE_CHANNEL_INTO_ANOTHER_BASIN_STAYS_OUT,
    })
    expected.update({"confluence_cut_excludes_the_joining_water": True,
                     "confluence_water_without_a_row_goes_with_the_cut": True,
                     "water_row_walks_cross_regions": True,
                     "code_lakes_placed_by_position": True,
                     "designations_stop_at_national_parks": True,
                     "order_zero_is_unknown": True,
                     "off_line_pieces_follow_their_flow": True,
                     "a_cut_severs_every_line_it_crosses": True,
                     "a_piece_between_the_windows_cuts_is_inside": True,
                     "ambiguous_cut_nearest_the_other_end": True,
                     "mouth_seeds_only_at_the_cut": True,
                     "the_walk_never_enters_a_parent": True,
                     "every_cut_reaches_the_walk": True,
                     "straddlers_in_every_region": True,
                     "unnamed_lakes_on_the_river_are_the_river": True,
                     "a_steelhead_rivers_widening_is_anadromous": True,
                     "every_inflow_of_a_rules_lake_is_its_tributary": True,
                     "a_lakes_printed_exception_stops_every_walk_through_it": True,
                     "a_lake_at_a_stretchs_top_is_no_lake_the_rule_binds": True,
                     "a_stop_holds_through_its_lake": True,
                     "water_joining_the_rows_own_stream_above_its_lake_is_the_lakes_tributary": True,
                     "a_river_stretch_in_a_lake_row_is_the_lakes_own_upper_end": True,
                     "a_failed_scope_unbinds_the_row": True,
                     "dfo_joining_water_stays_out": True,
                     "one_tributary_logic_for_dfo_places": True,
                     "verbatim_reads_are_guarded": True,
                     "lake_loops_leave_river_items": True,
                     "lake_loops_join_their_lake": True,
                     "loops_never_divide_a_lake": True,
                     "a_tributary_is_its_line_that_meets_the_parent": True,
                     "a_dead_end_goes_with_its_water": True,
                     "dfo_rest_has_its_own_bounds": True,
                     "dfo_rest_skips_a_listed_place_that_does_not_bind": True,
                     "a_piece_into_the_cut_lake_is_just_above_its_cut": True,
                     "a_walked_past_exception_is_no_stop": True,
                     "a_cut_on_a_line_end_is_across_only_at_its_point": True,
                     "the_water_at_a_confluence_cut_brings_its_named_water": True,
                     "a_through_river_stays_out_with_its_side_channels": True,
                     "a_dead_end_flows_where_its_water_flows": True,
                     "a_mouth_never_flows_back_up": True,
                     "a_row_silent_on_class_counts_like_its_river": True,
                     "a_rowed_no_unit_water_carries_the_unit": True,
                     "only_a_unit_on_its_tributaries_claims_them": True,
                     "a_whole_waters_walk_climbs_its_head_lake": True,
                     "licensing_climbs_head_lakes": True,
                     "an_open_topped_stretch_climbs_its_head_lake": True,
                     "a_creek_named_only_as_a_rules_end_stays_out": True,
                     "a_side_channel_goes_with_its_water": True,
                     "a_canal_piece_of_a_river_goes_with_its_river": True,
                     "a_stream_joining_its_river_past_the_border_is_its_tributary": True,
                     "a_side_channel_into_another_basin_stays_out": True})
    assert cache.POLICY_VERSION == "64", "update this pin with the version it was taken at"
    assert policy == expected, (
        f"classify.py policy changed to {policy} — bump cache.POLICY_VERSION "
        f"(currently {cache.POLICY_VERSION!r}) and update this test together")


# ------------------------------------------------------------------ scope provenance

def _bound(sections, *, expand=None, only=False):
    """classify() with this file's own fixtures — see `_rule`, `_reach`, `REG`."""
    return classify("e", _rule(), [_reach(sections)],
                    registry=REG, covered_ids=["i1"], scope_clipped=False,
                    entry_has_registry=True,
                    tributaries=expand is not None, tributaries_only=only,
                    expand_tributaries=expand)[0]


def test_a_rule_that_does_not_expand_marks_nothing_as_tributary():
    """The common case — 2,395 of 2,962 rules — and it must not pay for the exception."""
    b = _bound(["a", "b"])
    assert b.sections == ("a", "b")
    assert b.via_tributary == ()


def test_the_sections_the_walk_added_are_the_ones_marked():
    """WHY a rule reaches a section is the difference between "no fishing here" and "no
    fishing here, because this creek joins a closed stretch of the Skeena"."""
    b = _bound(["a"], expand=lambda direct, only: {"a", "trib1", "trib2"})
    assert b.sections == ("a", "trib1", "trib2")
    assert b.via_tributary == ("trib1", "trib2")


def test_tributaries_only_marks_every_section_as_tributary():
    """`only` excludes the reach itself, so every section IS a tributary one — and the set
    difference says so without a special case. Getting this backwards bundles
    "tributaries only" as "reach + tributaries", which closes a river that is open."""
    b = _bound(["reach"], expand=lambda direct, only: {"t1", "t2"}, only=True)
    assert b.sections == ("t1", "t2")
    assert b.via_tributary == ("t1", "t2")


def test_the_provenance_never_names_a_section_the_rule_does_not_cover():
    """It is a label ON `sections`, not a second list — a `via_tributary` naming water
    outside `sections` would be unjoinable and would read as coverage that is not there."""
    b = _bound(["a"], expand=lambda direct, only: {"a", "t1"})
    assert set(b.via_tributary) <= set(b.sections)


# ---- `matched` is authoritative -------------------------------------------------------------

def test_empty_matched_covers_nothing_even_when_the_name_would_match():
    """There is no live re-match by name any more: an entry with an empty `matched` binds
    nothing through its water, however plainly its name is in the registry. A fallback is a
    second, unreviewed answer to "which water is this rule about"."""
    import inspect

    from pipeline.atlas.reach.build import build_reach
    from pipeline.atlas.reach.covered import covered_ids

    reg = {"gnis:1": object(), "gnis:2": object()}
    assert covered_ids({"entry_id": "e", "name": "Chilliwack River", "matched": []}, reg) == []
    assert covered_ids({"entry_id": "e", "name": "Chilliwack River"}, reg) == []
    # Filtered to this build, order kept, primary first.
    assert covered_ids({"matched": ["gnis:2", "gnis:9", "gnis:1"]}, reg) == ["gnis:2", "gnis:1"]
    # No way left to hand either function a matcher.
    assert "match" not in inspect.signature(covered_ids).parameters
    assert "match" not in inspect.signature(build_reach).parameters


def test_an_unbound_dfo_location_stays_unbound():
    """A DFO location with no water record hands the builder an empty `matched`, and must come
    back unresolved (`no_registry`) — not re-matched by name to whatever answers to it."""
    from pipeline.atlas.reach.build import build_reach
    from types import SimpleNamespace

    from pipeline.regs.dfo_salmon.entries import Binding, to_reach_input

    # The shape `to_reach_input` reads — Sheldens Creek's, the one real case (2026-09-23).
    loc = SimpleNamespace(location_id="6:sheldens-creek:upstream", binding=Binding(), source_text={})
    entry, rules = to_reach_input(loc, [{"species": None}], None)
    assert entry["matched"] == []
    b, _ = build_reach(entry, rules[0], {"gnis:1": object()}, graph=None)
    assert b.outcome.value == "unresolved" and not b.sections
    assert b.reason.value == "no_registry"
