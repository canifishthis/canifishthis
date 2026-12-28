"""T1656 (owner 2026-11-25, "Yes, cut Creston; others later (Recommended)"): the Creston Valley Wildlife Management Area is cut at
its line, so its no-limit bass and perch and its permit stop there. The other wildlife management areas stay uncut. Pinned on the
curated file, the real cutter's area ids and the lake-loop pass (no atlas)."""
from __future__ import annotations

import json

import pytest

from pipeline.atlas.registry import lake_loops as LL
from pipeline.atlas.splits.area_catalog import area_id, catalog_entries
from pipeline.atlas.splits.area_splits import cut_mode
from pipeline.tests import curated_reader as CR
from pipeline.tests import under_test

NAME = "CRESTON VALLEY WILDLIFE MANAGEMENT AREA"
CRESTON, OTHER = "area:wma:creston_valley_wildlife_management_area", "area:wma:columbia_lake_wildlife_management_area"


def _wma_defs() -> list[dict]:
    areas = json.loads(under_test.curated().waters.area_closures.read_text(encoding="utf-8"))["areas"]
    return [a for a in areas if a["layer" if "layer" in a else "file"] == "wildlife_management_areas"]


def test_creston_alone_is_cut_and_every_wma_is_in_one_def():
    cut, rest = sorted(_wma_defs(), key=lambda a: cut_mode(a) is None)
    assert (cut_mode(cut), cut_mode(rest)) == ("clean", None)
    field = "WILDLIFE_MANAGEMENT_AREA_NAME"
    assert (cut["where"], rest["where"]) == (f"{field} = '{NAME}'", f"{field} <> '{NAME}'")
    assert (cut["tile_layer"], rest["tile_layer"]) == ("wma", None) and rest["not_drawn"]


def test_the_areas_id_is_the_one_its_rules_name():
    """Mutation: drop `kind` from the def -> the id is the def's, and all five extents name an area that does not exist."""
    cut = next(a for a in _wma_defs() if cut_mode(a) == "clean")
    assert area_id(cut.get("kind", cut["id"]), NAME) == CRESTON
    raw = json.dumps([e for k, (e, _) in CR.corpus().items() if "area:wma:" in json.dumps(e)])
    assert raw.count("area:wma:") == raw.count(CRESTON) == 5


def test_a_wma_is_cut_by_its_own_id_never_by_its_kind():
    defs = _wma_defs()
    names = {CRESTON: NAME, OTHER: "COLUMBIA LAKE WILDLIFE MANAGEMENT AREA"}
    polys = {a["id"]: {names[CRESTON if cut_mode(a) else OTHER]: object()} for a in defs}
    cut_ids = LL.cut_area_ids(defs, polys)
    assert cut_ids == {CRESTON}
    assert {e.area_id: e.cut for e in catalog_entries(defs, polys)} == {CRESTON: True, OTHER: False}
    only_member = LL._membership_only(defs, cut_ids)
    assert (only_member(CRESTON), only_member(OTHER)) == (False, True)
    with pytest.raises(ValueError, match="cut_ids"):
        LL._membership_only(defs, None)


def test_a_lake_loop_never_divides_a_lake_at_crestons_line():
    """Mutation: go by the kind's prefix again -> the loop joins and the lake is given two answers."""
    from pipeline.tests.test_lake_loops import R7, _areas, _world
    defs = _wma_defs()

    def run(area):
        g, reg = _world()
        _areas(g, [area, R7], [R7], [R7])
        rep: dict = {}
        return LL.move_lake_loops(reg, g, rep, area_defs=defs, cut_ids=frozenset({CRESTON})), rep
    out, rep = run(CRESTON)
    assert "P:898" not in out["wbk:L"].section_ids
    assert next(r for r in rep["not_moved"] if r["blk"] == "P")["why"] == LL.AREAS_DIFFER
    assert "P:898" in run(OTHER)[0]["wbk:L"].section_ids
