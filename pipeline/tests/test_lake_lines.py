"""T1848: a construction line drawn through a lake is the lake's, whatever waterbody key it carries (`atlas/graph/lake_lines.py`)."""
from shapely.geometry import LineString, Polygon, box

from pipeline.atlas.graph.blk_chains import FidRow
from pipeline.atlas.graph.graph import _assign_owners
from pipeline.atlas.graph.lake_lines import give_to_their_lake

LAKE, POND = box(0, 0, 1000, 1000), box(5000, 0, 5100, 100)


def _fid(fid, blk, down, up, pts, edge, wbk=""):
    return FidRow(fid=fid, blk=blk, wsc="w", edge_type=edge, wbk=wbk, gnis_id="", gnis_name="", stream_order=1, stream_magnitude=1,
                  down_m=down, up_m=up, geometry=LineString(pts), down_node="", up_node="")


def test_a_line_through_a_lake_takes_the_lakes_key_and_no_other_line_does():
    fids = [
        _fid("old bed", "A", 0, 500, [(500, 500), (500, 1000)], "1450", "river"),          # the flooded river's key (Lake Revelstoke)
        _fid("no key", "B", 0, 400, [(100, 500), (500, 500)], "1200"),                     # none at all (Big Horn Reservoir)
        _fid("its own", "C", 0, 500, [(500, 0), (500, 500)], "1450", "lake"),              # right already
        _fid("half out", "D", 0, 200, [(500, 900), (500, 1100)], "1450", "river"),         # a river's crossing that only starts in the lake
        _fid("a bank", "E", 0, 200, [(200, 200), (400, 200)], "1000"),                     # an ordinary stream line: never taken
        _fid("elsewhere", "F", 0, 200, [(3000, 0), (3200, 0)], "1450", "river"),
        _fid("other lake", "G", 0, 100, [(5000, 50), (5100, 50)], "1450", "river"),
    ]
    given = give_to_their_lake(fids, {"lake": "lake", "pond": "manmade"}, lambda wbks: {w: {"lake": LAKE, "pond": POND}[w] for w in wbks})
    assert {f.fid: f.wbk for f in fids} == {"old bed": "lake", "no key": "lake", "its own": "lake", "half out": "river", "a bank": "",
                                            "elsewhere": "river", "other lake": "pond"}
    assert dict(given) == {"lake": 2, "pond": 1}


def test_the_creek_then_ends_at_the_shore():
    creek = [_fid("in", "A", 0, 500, [(500, 500), (500, 1000)], "1450", "river"), _fid("up", "A", 500, 900, [(500, 1000), (500, 1400)], "1000")]
    give_to_their_lake(creek, {"lake": "lake"}, lambda _w: {"lake": LAKE})
    owner, pieces, _lakes = _assign_owners(creek, {"lake": "lake"})
    assert owner == {"in": "lake:lake", "up": "A:500"} and list(pieces) == ["A:500"]


def test_no_such_line_reads_no_polygon():
    def polys(_w):
        raise AssertionError("the polygons are read only when a line needs them")
    assert not give_to_their_lake([_fid("x", "A", 0, 1, [(0, 0), (1, 0)], "1000")], {"lake": "lake"}, polys)


def test_an_outline_that_crosses_itself_and_a_line_of_no_length_do_not_stop_the_build(capsys):
    bow = Polygon([(0, 0), (1000, 1000), (1000, 0), (0, 1000)])
    fids = [_fid("in", "A", 0, 100, [(900, 400), (900, 600)], "1450", "river"), _fid("out", "A", 0, 100, [(500, 800), (500, 900)], "1450"),
            _fid("dot", "B", 0, 0, [(900, 500), (900, 500)], "1450")]
    assert dict(give_to_their_lake(fids, {"lake": "lake"}, lambda _w: {"lake": bow})) == {"lake": 1}
    assert [f.wbk for f in fids] == ["lake", "", ""]
    assert capsys.readouterr().out == "  (T1848) 1 lake outline(s) cross themselves, mended for this check: lake\n"
