"""T1858 (r25-river-2): the lower end of a river that leaves B.C. for good reads "B.C. border", never "mouth"."""
from __future__ import annotations

import sqlite3

import pytest
from shapely.geometry import LineString, box

from pipeline.common import section_handles
from pipeline.deliver.bundle import spans as SP

BC = box(0, 0, 100_000, 100_000)


class _Edge:
    def __init__(self, a, b):
        self.from_node, self.to_node = a, b


class _Graph:
    def __init__(self, *edges):
        self.edges = [_Edge(*e) for e in edges]


#: sid -> (node, lo_m, the end's token, off_stem, line from its lower end up)
KETTLE, CREEK, INSIDE, ZERO, SIDE, CUT, FLOWS = range(1, 8)
SECTIONS = {
    KETTLE: ("kettle", 53_500, "mouth", 0, LineString([(500, 30), (500, 9_000)])),            # begins at the border
    CREEK: ("creek", 700, "mouth", 0, LineString([(900, -80), (900, 4_000)])),                # drawn on 80 m past it
    INSIDE: ("inside", 1_200, "mouth", 0, LineString([(900, 5_000), (900, 9_000)])),          # begins above 0 at a lake
    ZERO: ("zero", 0, "mouth", 0, LineString([(2_000, 10), (2_000, 9_000)])),                 # its own mouth, by the border
    SIDE: ("side", 300, "mouth", 1, LineString([(3_000, 10), (3_000, 900)])),                 # a side channel
    CUT: ("cut", 800, "the_bridge", 0, LineString([(4_000, 10), (4_000, 900)])),              # a cut stands there
    FLOWS: ("flows", 400, "mouth", 0, LineString([(5_000, 10), (5_000, 900)])),               # its water goes on in B.C.
}


@pytest.fixture
def world(monkeypatch):
    db = sqlite3.connect(":memory:")
    db.executescript("CREATE TABLE span_end (eid INTEGER PRIMARY KEY, token TEXT); CREATE TABLE section_span (sid INTEGER, "
                     "lo_m INTEGER, lo INTEGER, off_stem INTEGER, shape INTEGER); CREATE TABLE item (ord INTEGER, item_id "
                     "TEXT, name TEXT, kind TEXT); CREATE TABLE item_section (ord INTEGER, sid INTEGER);"
                     "INSERT INTO span_end VALUES (1, 'mouth'), (2, 'the_bridge');")
    eid = {"mouth": 1, "the_bridge": 2}
    for sid, (node, lo_m, token, off, _line) in SECTIONS.items():
        db.execute("INSERT INTO section_span VALUES (?,?,?,?,0)", (sid, lo_m, eid[token], off))
        db.execute("INSERT INTO item VALUES (?,?,?,'stream')", (sid, f"gnis:{sid}", node))
        db.execute("INSERT INTO item_section VALUES (?,?)", (sid, sid))
    monkeypatch.setattr(section_handles, "read", lambda _dir: ([], {v[0]: s for s, v in SECTIONS.items()}))
    return db


def _tokens(db):
    return dict(db.execute("SELECT s.sid, e.token FROM section_span s JOIN span_end e ON e.eid = s.lo"))


def test_only_a_river_that_goes_on_outside_bc_ends_at_the_border(world, tmp_path, capsys):
    geoms = {v[0]: v[4] for v in SECTIONS.values()}
    assert SP.write_border_ends(world, _Graph(("flows", "kettle")), tmp_path, geoms, BC) == [KETTLE, CREEK]
    assert _tokens(world) == {KETTLE: "bc_border", CREEK: "bc_border", INSIDE: "mouth", ZERO: "mouth", SIDE: "mouth",
                              CUT: "the_bridge", FLOWS: "mouth"}
    assert "2 lower end(s) read 'B.C. border', the water goes on outside B.C.: creek, kettle" in capsys.readouterr().out


def test_no_outline_stops_the_build(world, tmp_path):
    with pytest.raises(SystemExit, match="no B.C. outline"):
        SP.write_border_ends(world, _Graph(), tmp_path, {}, None)


def test_the_km_a_river_has_below_the_border(world, tmp_path):
    """(T1869) From each stream's LOWEST piece, whatever its end is called: the Peace's ends at a reserve on the Alberta
    line. A stream that begins above 0 at a lake, or whose water goes on in B.C., has its mouth here."""
    geoms = {v[0]: v[4] for v in SECTIONS.values()}
    geoms["cut"] = LineString([(4_000, -900), (4_000, 900)])          # drawn far past the outline
    assert SP.km_outside_bc(world, _Graph(("flows", "kettle")), tmp_path, geoms, BC) == {
        f"gnis:{KETTLE}": 53.5, f"gnis:{CREEK}": 0.7, f"gnis:{CUT}": 0.8}


def test_a_rivers_higher_pieces_do_not_count(world, tmp_path):
    """The Kettle's own lower piece starts at its mouth: the piece that touches the border higher up says nothing."""
    world.execute("INSERT INTO item_section VALUES (?, ?)", (KETTLE, ZERO))
    geoms = {v[0]: v[4] for v in SECTIONS.values()}
    assert f"gnis:{KETTLE}" not in SP.km_outside_bc(world, _Graph(), tmp_path, geoms, BC)


def _stream(db, monkeypatch, sid, node, lo_m, off, *, item):
    """One more section of the stream `item`, its lower end read as `mouth`."""
    db.execute("INSERT INTO section_span VALUES (?,?,1,?,0)", (sid, lo_m, off))
    if item == sid:
        db.execute("INSERT INTO item VALUES (?,?,?,'stream')", (sid, f"gnis:{sid}", node))
    db.execute("INSERT INTO item_section VALUES (?,?)", (item, sid))
    handles = section_handles.read(None)[1] | {node: sid}
    monkeypatch.setattr(section_handles, "read", lambda _dir: ([], handles))


def test_a_rivers_own_side_channel_is_no_water_below_it(world, tmp_path, monkeypatch):
    """The Liard and the Stikine: a side channel leaves the river above the border. Another water below still counts."""
    geoms = {v[0]: v[4] for v in SECTIONS.values()} | {"loop": LineString([(700, 2_000), (500, 3_000)])}
    _stream(world, monkeypatch, 8, "loop", 0, 1, item=KETTLE)
    graph = _Graph(("kettle", "loop"), ("flows", "loop"))
    assert SP.km_outside_bc(world, graph, tmp_path, geoms, BC)[f"gnis:{KETTLE}"] == 53.5
    assert f"gnis:{FLOWS}" not in SP.km_outside_bc(world, graph, tmp_path, geoms, BC)      # not that stream's channel
    assert SP.write_border_ends(world, graph, tmp_path, geoms, BC) == [KETTLE, CREEK]


def test_a_rivers_own_main_line_below_is_water_below_it(world, tmp_path, monkeypatch):
    geoms = {v[0]: v[4] for v in SECTIONS.values()} | {"lower": LineString([(700, 2_000), (500, 3_000)])}
    _stream(world, monkeypatch, 8, "lower", 60_000, 0, item=KETTLE)
    graph = _Graph(("kettle", "lower"), ("flows", "kettle"))
    assert f"gnis:{KETTLE}" not in SP.km_outside_bc(world, graph, tmp_path, geoms, BC)
    assert SP.write_border_ends(world, graph, tmp_path, geoms, BC) == [CREEK]


@pytest.mark.parametrize("gap, at_border", [(252, True), (400, False)])
def test_a_line_that_stops_short_of_the_border(world, tmp_path, monkeypatch, gap, at_border):
    """The Petitot's line stops 252 m inside the outline."""
    geoms = {v[0]: v[4] for v in SECTIONS.values()} | {"petitot": LineString([(6_000, gap), (6_000, 9_000)])}
    _stream(world, monkeypatch, 8, "petitot", 49_507, 0, item=8)
    assert ("gnis:8" in SP.km_outside_bc(world, _Graph(), tmp_path, geoms, BC)) is at_border
    assert (8 in SP.write_border_ends(world, _Graph(), tmp_path, geoms, BC)) is at_border
