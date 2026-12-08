"""(T1253) A SMALL BUILD (--bbox / --gnis) HAS ONLY WHAT IS INSIDE ITS BOX: the curated files that name a water, area or
lake outside it are not a disagreement. Each check below refuses on the whole-province build and passes a subset one.
The run it came from: `python -m pipeline.atlas.build --bbox 1282000 476000 1305000 508000 --out <dir>` stopped at
`line owners: water gnis:3942 ... is not in the graph`, then `waters/loop_exemptions.json lists blue line(s) the atlas
does not have`, then `registry.outside_area_items: areas.json and this build disagree` (one after another)."""
import pytest

from pipeline.atlas.graph import names as N
from pipeline.atlas.registry import add_lake_parts, outside_area_items
from pipeline.common.models.registry import RegistryItem
from pipeline.tests.test_t1259_line_owners import _graph, _owners


def test_line_owners_keeps_only_the_waters_and_lines_the_box_has():
    g = _graph()
    assert N.owners_in_graph(g, _owners()) == _owners()
    assert N.owners_in_graph(g, _owners(water="gnis:1")) == []          # the water is outside the box
    assert N.owners_in_graph(g, _owners(blks=["999"])) == []            # none of its lines is in it
    # (review) an entry the box edge cuts: only its lines inside are kept, so applying it does not refuse the rest
    cut = N.owners_in_graph(g, _owners(blks=["360222216", "999"], inflows={"blks": ["998"], "words": {}}))
    assert cut[0]["blks"] == ["360222216"] and cut[0]["inflows"]["blks"] == []
    N.apply_line_owners(g, cut)
    with pytest.raises(ValueError, match="is not in the graph"):        # the whole-province build still refuses
        N.apply_line_owners(g, _owners(water="gnis:1"))


def _reg():
    return {"area:national_parks:prnp": RegistryItem(id="area:national_parks:prnp", name="Park", kind="area",
                                                      section_ids=("lake:K", "s1")),
            "wbk:K": RegistryItem(id="wbk:K", name="Kennedy Lake", kind="lake", section_ids=("lake:K",))}


def test_outside_items_of_an_area_the_box_lacks_are_skipped_in_a_subset_build_only():
    for defs in ([{"id": "national_parks", "outside_items": {"gone": ["wbk:K"]}}],            # the area is outside
                 [{"id": "national_parks", "outside_items": {"prnp": ["wbk:X"]}}],            # an item outside
                 [{"id": "national_parks", "outside_items": {"prnp": ["lake:nowhere"]}}]):    # a lake section outside
        with pytest.raises(SystemExit, match="areas.json and this build disagree"):
            outside_area_items(_reg(), defs)
        assert outside_area_items(_reg(), defs, subset=True) == _reg()
    kept = outside_area_items(_reg(), [{"id": "national_parks", "outside_items": {"prnp": ["wbk:K"]}}], subset=True)
    assert kept["area:national_parks:prnp"].section_ids == ("s1",)      # what the box has is still applied


def test_a_lake_part_outside_the_box_is_skipped_in_a_subset_build_only():
    with pytest.raises(SystemExit, match="added_lakes.geojson and this build disagree"):
        add_lake_parts(_reg(), {"-15": "K"})
    assert add_lake_parts(_reg(), {"-15": "K"}, subset=True) == _reg()


def test_the_loop_exemption_check_is_off_for_a_box():
    import inspect
    from pipeline.atlas import build as B
    src = inspect.getsource(B)
    assert "if missing and b.bbox is None:" in src          # the line is read by the whole-province run only
