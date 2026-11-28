"""T1241: a side channel bound like its river is first drawn at z12 (`tiles/calm.py`), and the bundle proves each one
answers like its river (`bundle/calm.py`).

Built data: a tiny atlas (graph, geometries, registry, handles, region homes) and a tiny reach run written by the reach
run's own writer, through the real tile writer (`export.export_streams`); a bundle from the real schema."""
from __future__ import annotations

import gzip
import json
import pickle
import sqlite3

import pytest

from pipeline.atlas.reach.io import write_rule_sections
from pipeline.common.models import FlowEdge, NodeKind, StreamGraph, StreamNode
from pipeline.common.section_handles import FILENAME
from pipeline.deliver.bundle import calm as BC
from pipeline.deliver.bundle.build import SCHEMA
from pipeline.deliver.tiles import calm as C
from pipeline.deliver.tiles import export

#: the tiny world, mouth to source: M1 -> M2 -> M3 the river (main flow 1250); four side-channel loops beside it
#:   S   1350, the river's own code and rules            -> calm
#:   SX  1350, the river's code, one rule of its own     -> kept (bound otherwise)
#:   N   1350, the river's code, its own named water     -> kept (its own name)
#:   W   1350, ANOTHER code (no river of its own code)   -> kept (no river to answer like)
#:   SD  1350 + SE 1100, one run; SE bound with its DFO place, SD without -> the whole run kept
LOOPS = {"S": ("M1", "M2"), "SX": ("M2", "M3"), "N": ("M1", "M2"), "W": ("M2", "M3"), "SD": ("M1", "SE"),
         "SE": ("SD", "M3")}
RIVER = ("M1", "M2", "M3")


def _world(tmp_path, *, extra: dict | None = None, areas: dict | None = None):
    build, reach = tmp_path / "atlas", tmp_path / "reach"
    build.mkdir()
    reach.mkdir()

    def n(nid, et, wsc="100-1"):
        return StreamNode(node_id=nid, kind=NodeKind.stream, blk=nid, edge_types=(et,), stream_order=6,
                          stream_magnitude=40, mus=("6-9",), wsc=wsc,       # magnitude 40: first drawn at z10
                          in_areas=(areas or {}).get(nid, ()))

    g = StreamGraph()
    nodes = [n(x, "1250") for x in RIVER] + [n("S", "1350"), n("SX", "1350"), n("N", "1350"), n("W", "1350", "200-2"),
                                            n("SD", "1350"), n("SE", "1100")]
    for x in nodes:
        g.nodes[x.node_id] = x
    pairs = [("M1", "M2"), ("M2", "M3")]
    for c, (a, b) in LOOPS.items():
        pairs += [(a, c), (c, b)]
    for a, b in pairs:
        g.edges.append(FlowEdge(from_node=a, to_node=b, at_measure=0.0))
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    from shapely.geometry import LineString
    x0, y0 = 1_250_000, 600_000
    order = list(g.nodes)
    geoms = {k: LineString([(x0 + 40 * i, y0), (x0 + 40 * i + 500, y0 + 500)]) for i, k in enumerate(order)}
    (build / "graph.pkl").write_bytes(pickle.dumps(g))
    (build / "geometries.pkl").write_bytes(pickle.dumps(geoms))
    (build / "waterbody_polys.pkl").write_bytes(pickle.dumps({}))
    (build / FILENAME).write_text("\n".join(order) + "\n", encoding="utf-8")
    (build / "region_home.json").write_text("{}\n", encoding="utf-8")
    river = [x for x in order if x != "N"]
    (build / "registry.json").write_text(json.dumps({"items": [
        {"id": "gnis:1", "kind": "stream", "name": "Skeena River", "section_ids": river},
        {"id": "gnis:2", "kind": "stream", "name": "Lorne Channel", "section_ids": ["N"]}]}))
    rows = [("z6:streams", "r1", s, "reach") for s in order] + [("r6:skeena", "r1", s, "reach") for s in order]
    rows += [("r6:skeena", "r9", "SX", "reach")]
    for k, v in (extra or {}).items():
        rows += [(k[0], k[1], s, "reach") for s in v]
    write_rule_sections(reach / "rule_section.jsonl.gz", sorted(rows))
    for t in ("licensing_section", "licensing_carried", "steelhead_presence", "tidal", "outside_bc"):
        (reach / f"{t}.jsonl").write_text("", encoding="utf-8")
    with gzip.open(reach / "dfo_salmon.jsonl.gz", "wt", encoding="utf-8") as fh:
        fh.write(json.dumps({"location_id": "4:skeena:whole", "outcome": "bound",
                             "sections": list(RIVER) + ["S", "SX", "N", "SE"]}) + "\n")
    (reach / "report.json").write_text(json.dumps({"digest": "0123456789abcdef"}), encoding="utf-8")
    return build, reach, order


def _status(tmp_path, build, order, closed=(), handles=None):
    """A status index of the tiny atlas (the real encoder): the pieces in `closed` closed Apr 1-Jun 30, the rest base."""
    from pipeline.common.section_handles import digest_for
    from pipeline.deliver.status_index import BASE, CLOSED, encode
    shut = tuple(CLOSED if 91 <= d <= 181 else BASE for d in range(1, 367))
    sections = {i + 1: 0 for i, s in enumerate(order) if s in closed}
    p = tmp_path / "status_index.bin"
    p.write_bytes(encode({"handles": handles or digest_for(build), "reach_digest": "0123456789abcdef",
                          "profiles": [shut], "sections": sections, "items": {}}))
    return p


def _export(tmp_path, build, reach, closed=(), status="write"):
    out = tmp_path / "layers"
    out.mkdir()
    order = (build / FILENAME).read_text().split()
    si = _status(tmp_path, build, order, closed) if status == "write" else status
    export.export_streams(build, out, reaches=reach, status_index=si)
    zoom = {}
    for line in (out / "stream.geojsonl").read_text().splitlines():
        f = json.loads(line)
        zoom[f["properties"]["section_id"]] = f["tippecanoe"]["minzoom"]
    return out, zoom


def test_the_constant_is_z12():
    """The owner's zoom (water option C: "not drawn until z12"); a mutation of it fails here."""
    assert C.CALM_FROM_ZOOM == 12


def test_a_channel_bound_like_its_river_draws_from_z12_and_every_other_one_keeps_its_zoom(tmp_path):
    build, reach, order = _world(tmp_path)
    out, zoom = _export(tmp_path, build, reach)
    h = {s: i + 1 for i, s in enumerate(order)}                      # handles: line numbers
    assert {s: zoom[h[s]] for s in order} == {"M1": 10, "M2": 10, "M3": 10, "S": 12, "SX": 10, "N": 10, "W": 10,
                                               "SD": 10, "SE": 10}
    got = json.loads((out / C.CALM_FILE).read_text())
    assert got["from_zoom"] == 12 and got["reach_digest"] == "0123456789abcdef"
    assert got["pieces"] == [[h["S"], h["M1"], 10]]                    # S, the river piece it answers like, its zoom


def test_one_rule_more_on_the_river_keeps_the_channel(tmp_path):
    """A rule on the river and not on its channel (an area the channel lies outside, a stretch end placed differently
    on the braid): the channel keeps its zoom."""
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "r4"): ["M1", "M2", "M3", "SX", "N", "W", "SD", "SE"]})
    out, zoom = _export(tmp_path, build, reach)
    assert json.loads((out / C.CALM_FILE).read_text())["pieces"] == []
    assert zoom[order.index("S") + 1] == 10


def test_a_run_with_a_river_on_both_sides_is_kept_unless_every_river_piece_is_bound_alike(tmp_path):
    """A loop leaving above a cut and rejoining below it touches two river pieces bound differently: kept."""
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "r5"): ["M2", "M3", "SX"]})
    out, zoom = _export(tmp_path, build, reach)
    assert json.loads((out / C.CALM_FILE).read_text())["pieces"] == []      # S joins M1 (no r5) and M2 (r5)


@pytest.mark.parametrize("area, calm", [
    ("area:park:kitselas_canyon_park", True),                       # a park reaches the answer only by its rules
    ("area:restricted_land_access:dnd_range", False),               # no-access land: the map's fourth colour
    ("area:national_parks:pacific_rim", False),                     # a province-wide requirement stops there
    ("Hamber Prov. Park boundary", False),                          # a split's own label: cannot be told apart
])
def test_an_area_only_the_channel_lies_in_keeps_it_when_it_reaches_the_answer_without_a_rule(tmp_path, area, calm):
    build, reach, order = _world(tmp_path, areas={"S": (area,)})
    out, zoom = _export(tmp_path, build, reach)
    assert bool(json.loads((out / C.CALM_FILE).read_text())["pieces"]) is calm
    assert zoom[order.index("S") + 1] == (12 if calm else 10)


def test_the_closed_rule_is_on():
    """The ticket's acceptance ("No closed ... channel is ever hidden"); a mutation of the switch fails here."""
    assert C.KEEP_CLOSED_CHANNELS is True


def test_a_channel_closed_on_some_day_is_drawn_at_every_zoom(tmp_path):
    """S is bound like its river, but the status index closes it Apr 1-Jun 30 (with its river): it keeps its zoom and is
    listed as kept because closed."""
    build, reach, order = _world(tmp_path)
    out, zoom = _export(tmp_path, build, reach, closed={"S", "M1", "M2"})
    got = json.loads((out / C.CALM_FILE).read_text())
    h = {s: i + 1 for i, s in enumerate(order)}
    assert got["pieces"] == [] and got["kept_closed"] == [[h["S"], 10]] and got["held"] is None
    assert got["status_index"]["reach_digest"] == "0123456789abcdef"
    assert zoom[h["S"]] == 10


def test_with_the_switch_off_a_channel_closed_with_its_river_hides(tmp_path, monkeypatch):
    monkeypatch.setattr(C, "KEEP_CLOSED_CHANNELS", False)
    build, reach, order = _world(tmp_path)
    out, zoom = _export(tmp_path, build, reach, closed={"S", "M1", "M2"})
    assert [p[0] for p in json.loads((out / C.CALM_FILE).read_text())["pieces"]] == [order.index("S") + 1]


@pytest.mark.parametrize("status", ["missing", "another atlas"])
def test_with_no_status_index_of_this_atlas_nothing_is_hidden_and_it_says_why(tmp_path, status):
    """A first build has no status index yet: no side channel is hidden (never a guess at what is closed), and the list
    says why and how to cut the tiles again."""
    build, reach, order = _world(tmp_path)
    si = tmp_path / "none.bin" if status == "missing" else _status(tmp_path, build, order, handles="ffffffffffffffff")
    out, zoom = _export(tmp_path, build, reach, status=si)
    got = json.loads((out / C.CALM_FILE).read_text())
    assert got["pieces"] == [] and "pipeline build --force tiles" in got["held"]
    assert zoom[order.index("S") + 1] == 10


def test_a_reach_run_needs_a_status_index(tmp_path):
    build, reach, order = _world(tmp_path)
    (tmp_path / "layers").mkdir()
    with pytest.raises(ValueError, match="without a status index"):
        export.export_streams(build, tmp_path / "layers", reaches=reach)


def test_no_reach_run_raises_nothing_and_writes_no_list(tmp_path):
    build, reach, order = _world(tmp_path)
    out = tmp_path / "layers"
    out.mkdir()
    export.export_streams(build, out, reaches=None)
    assert not (out / C.CALM_FILE).exists()


def test_a_reach_run_with_no_report_is_refused(tmp_path):
    build, reach, order = _world(tmp_path)
    (reach / "report.json").unlink()
    out = tmp_path / "layers"
    out.mkdir()
    with pytest.raises(SystemExit, match="report.json is missing"):
        export.export_streams(build, out, reaches=reach, status_index=_status(tmp_path, build, order))


# ----------------------------------------------------------------------------------------------------- the bundle side

def _bundle(tmp_path):
    db = sqlite3.connect(tmp_path / "bundle.sqlite")
    db.executescript(SCHEMA.read_text())
    return db


def _two(db, *, chain_b=7, part_b=0, key_b=None, noaccess_b=None):
    """Sections 1 (a side channel) and 2 (its river), one water: what the bundle wrote for each."""
    db.execute("INSERT INTO item (ord, item_id, name, kind) VALUES (1, 'gnis:1', 'Skeena River', 'stream')")
    db.execute("INSERT INTO rule_key (key_ix, set_id, steelhead_water, steelhead_rules, kind, sections, rep_sid) "
               "VALUES (0, 5, 0, 0, 'stream', 2, 1), (1, 6, 0, 0, 'stream', 1, 2)")
    for ix in (0, 1):
        db.execute("INSERT INTO part (ord, part_ix, set_id, key_ix, province_except, steelhead_water, steelhead_rules, "
                   "home_regions, tidal, sections, rep_sid) VALUES (1, ?, 5, 0, '', 0, 0, '', 0, 1, ?)", (ix, ix + 1))
    db.execute("INSERT INTO part_section (ord, sid, part_ix) VALUES (1, 1, 0), (1, 2, ?)", (part_b,))
    db.execute("INSERT INTO section_ruleset (sid, set_id, key_ix) VALUES (1, 5, 0), (2, ?, ?)",
               (5 if key_b is None else 6, 0 if key_b is None else key_b))
    db.execute("INSERT INTO salmon_section (sid, chain) VALUES (1, 7), (2, ?)", (chain_b,))
    if noaccess_b is not None:
        db.execute("INSERT INTO section_no_access (sid, permille) VALUES (2, ?)", (noaccess_b,))


def test_the_bundle_passes_a_channel_answering_like_its_river(tmp_path):
    db = _bundle(tmp_path)
    _two(db)
    assert BC.problems(db, [(1, 2, 10)]) == []


@pytest.mark.parametrize("kw, field", [
    (dict(chain_b=8), "DFO chain"),                  # the salmon chain differs
    (dict(part_b=1), "part"),                        # another part of the water
    (dict(key_b=1), "reader key"),                   # another reader key (every fish, day and gear answered apart)
    (dict(noaccess_b=900), "no access"),             # the river mostly inside no-access land, the channel not
])
def test_the_bundle_refuses_a_channel_answering_otherwise(tmp_path, kw, field):
    db = _bundle(tmp_path)
    _two(db, **kw)
    bad = BC.problems(db, [(1, 2, 10)])
    assert len(bad) == 1 and field in bad[0], bad


def test_the_bundle_refuses_a_piece_it_does_not_hold(tmp_path):
    db = _bundle(tmp_path)
    _two(db)
    assert "different atlases" in BC.problems(db, [(1, 99, 10)])[0]


def test_tiles_that_say_they_raised_pieces_must_carry_the_list(tmp_path):
    (tmp_path / "layers").mkdir()
    (tmp_path / "atlas.meta.json").write_text(json.dumps({"calm": 3}))
    with pytest.raises(SystemExit, match="calm.json is missing"):
        BC.load(tmp_path)
    (tmp_path / "atlas.meta.json").write_text(json.dumps({}))
    assert BC.load(tmp_path) == ([], None)                             # tiles from before T1241 raised nothing


def test_the_release_refuses_tiles_hiding_a_channel_closed_on_some_day(tmp_path):
    from pipeline.deliver.status_index import BASE, CLOSED, encode
    shut = tuple(CLOSED if d == 200 else BASE for d in range(1, 367))
    si = tmp_path / "status_index.bin"
    si.write_bytes(encode({"handles": "0" * 16, "reach_digest": "0" * 16, "profiles": [shut], "sections": {1: 0},
                           "items": {}}))
    (tmp_path / "layers").mkdir()
    (tmp_path / "atlas.meta.json").write_text(json.dumps({"calm": 2}))
    (tmp_path / "layers" / C.CALM_FILE).write_text(json.dumps({"pieces": [[1, 5, 10], [2, 5, 10]]}))
    assert BC.closed_problems(si.read_bytes(), [(2, 5, 10)]) == []
    with pytest.raises(SystemExit, match="section 1 is closed on 1 day"):
        BC.check_closed(si, tmp_path)


def test_the_check_names_the_fix(tmp_path):
    db = _bundle(tmp_path)
    _two(db, chain_b=8)
    (tmp_path / "layers").mkdir()
    (tmp_path / "atlas.meta.json").write_text(json.dumps({"calm": 1}))
    (tmp_path / "layers" / C.CALM_FILE).write_text(json.dumps({"from_zoom": 12, "reach_digest": "a", "pieces": [[1, 2, 10]]}))
    with pytest.raises(SystemExit, match="python -m pipeline build --force tiles"):
        BC.check(db, tmp_path, reach_digest="b")


# ------------------------------------------------------------------------------------------------- over the built data

def _built(request):
    from pipeline.tests import under_test
    tiles = under_test.tile_layers(request).parent         # the tile set whose layers are under test (UI_EXPORT_TILES)
    meta = json.loads((tiles / "atlas.meta.json").read_text(encoding="utf-8"))
    if "calm" not in meta:
        pytest.fail(f"the tiles under test ({tiles}) predate T1241 (no `calm` in atlas.meta.json) — rebuild them: "
                    "python -m pipeline build --force tiles", pytrace=False)
    pieces, cut_from = BC.load(tiles)
    return tiles, pieces, cut_from


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
def test_no_side_channel_the_tiles_hide_below_z12_answers_otherwise_than_its_river(request):
    """THE ACCEPTANCE, OVER THE BUNDLE: every piece the tiles first draw at z12 carries its river piece's whole answer
    key in the bundle under test (`bundle.calm.problems`: part, reader key, licensing, DFO chain, province exceptions,
    tidal, outside, no access, note, home)."""
    from pipeline.tests import under_test
    _, pieces, _ = _built(request)
    assert pieces, "the tiles raised no piece: the calm rule found nothing to hide (it hid 3,827 lines on 2026-11-25)"
    db = sqlite3.connect(f"file:{under_test.bundle(request)}?mode=ro", uri=True)
    assert BC.problems(db, pieces) == []


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
def test_no_hidden_side_channel_is_ever_closed_or_reads_otherwise_than_its_river(request):
    """THE SAME OVER THE VERDICTS' OWN PROJECTION (the status index the map colours by, every day of the year): a hidden
    piece is closed on NO day (`KEEP_CLOSED_CHANNELS`), and reads its river piece's status on every day."""
    from pipeline.deliver.status_index import CLOSED, Index
    from pipeline.tests import under_test
    _, pieces, _ = _built(request)
    idx = Index(under_test.status_index(request).read_bytes())
    prof = lambda s: idx.profiles[idx.sections[s]] if s in idx.sections else None     # noqa: E731 (None: base all year)
    closed = [s for s, _r, _z in pieces if prof(s) is not None and CLOSED in prof(s)]
    assert closed == [], f"{len(closed)} hidden piece(s) are closed on some day, e.g. {closed[:5]}"
    bad = [(s, r) for s, r, _z in pieces if prof(s) != prof(r)]
    assert bad == [], f"{len(bad)} hidden piece(s) answer otherwise than their river on some day, e.g. {bad[:5]}"


@pytest.mark.needs_tiles
def test_every_listed_piece_was_drawn_before_z12_and_now_is_not(request):
    """The list is what the raise did: each piece's zoom before was under z12 (else nothing was hidden)."""
    _, pieces, _ = _built(request)
    assert all(z < C.CALM_FROM_ZOOM for _s, _r, z in pieces)
    assert len({s for s, _r, _z in pieces}) == len(pieces)
