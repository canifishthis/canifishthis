"""ONE WATER KIND, decided in the registry and read everywhere (user rulings 2026-10-03; FREV/sloughs,
dataflow DF-1/DF-2). The corpus half of `test_registry_flowing.py`: against the built atlas, reach
run, bundle, export and tile layers (`UI_EXPORT_BUNDLE`, `UI_EXPORT_REACHES`, `UI_EXPORT_TILES` — the
tile LAYER directory holding `stream.geojsonl` / `lake.geojsonl` / `wetland.geojsonl`).

The grep gate is fast; everything else is `slow`. Each test names the mutation that turns it red.
"""
from __future__ import annotations

import json
import re
import sqlite3
from dataclasses import dataclass
from pathlib import Path

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.tests import under_test
from pipeline.tests.conftest import need, predates, BUNDLE_HINT, TILES_HINT

PIPELINE = REPO_ROOT / "pipeline"
#: The modules allowed to ask whether a NAME flows: the registry pass that decides the kind, the
#: registry build (a river's borrowed name on a lake), and the separate steelhead-list generator.
FLOWS_READERS = {
    "pipeline/common/water_kind.py", "pipeline/atlas/registry/flowing.py",
    "pipeline/atlas/registry/build.py", "pipeline/regs/steelhead/known_waters.py",
}


def test_flows_is_decided_in_the_registry_only():
    """Nothing after the registry recomputes the water kind from a name. MUTATION: re-adding
    `from pipeline.common.water_kind import flows` to the export (or `FLOWING` anywhere) is red."""
    bad = []
    for p in sorted(list(PIPELINE.rglob("*.py")) + list((REPO_ROOT / "tools" / "curation-review").rglob("*.py"))):
        rel = str(p.relative_to(REPO_ROOT))
        if rel.startswith("pipeline/tests/") or "/node_modules/" in rel:
            continue
        text = p.read_text(encoding="utf-8")
        if re.search(r"water_kind import[^\n]*\b(flows|FLOWING|head_noun)\b"
                     r"|\bFLOW_RE\b|flowing_lake_sections|from pipeline.common.water_kind import",
                     text) and rel not in FLOWS_READERS:
            bad.append(rel)
    assert bad == [], bad
    text = "".join(p.read_text() for p in sorted((PIPELINE / "deliver/export").glob("*.py")))
    assert "_flows" not in text and "drawn_as" not in text and "drawn_kind" not in text
    assert "flowing_lake_sections" not in (PIPELINE / "atlas/reach/water_kind.py").read_text()
    assert "FLOW_RE" not in (PIPELINE / "atlas/registry/build.py").read_text()


# --------------------------------------------------------------------------- the built artifacts

def _bundle() -> Path:
    b = under_test.path("bundle")
    need(None, "bundle", b, BUNDLE_HINT)
    db = sqlite3.connect(f"file:{b}?mode=ro", uri=True)
    cols = {r[1] for r in db.execute("PRAGMA table_info(section_span)")}
    db.close()
    if "shape" not in cols:
        predates(f"{b} predates the one water kind (no section_span.shape)")
    return b


@pytest.fixture(scope="module")
def db():
    con = sqlite3.connect(f"file:{_bundle()}?mode=ro", uri=True)
    yield con
    con.close()


@pytest.fixture(scope="module")
def build(db) -> Path:
    from pipeline.common.section_handles import build_of_bundle
    return build_of_bundle(dict(db.execute("SELECT k, v FROM meta")))


@pytest.fixture(scope="module")
def registry(build):
    from pipeline.atlas.registry import load_registry
    return load_registry(build / "registry.json")


@pytest.fixture(scope="module")
def graph(build):
    from pipeline.common.io.serialize import read_artifact
    return read_artifact(str(build / "graph.pkl"))


@pytest.fixture(scope="module")
def handles(build):
    from pipeline.common.section_handles import read as read_handles
    return read_handles(build)[1]


@pytest.fixture(scope="module")
def doc(db):
    from pipeline.deliver.export import model as export_model
    return export_model.build(_bundle())


def _tiles() -> Path:
    d = under_test.path("tile_layers")
    need(None, "tiles", d / "lake.geojsonl", TILES_HINT)
    return d


_SID = re.compile(r'"section_id":(\d+)')
_WATER = re.compile(r'"water":"([a-z]+)"')
_MINZ = re.compile(r'"minzoom":(\d+)')


def _layer(path: Path) -> dict[int, tuple[str | None, int]]:
    """{section_id: (water, minzoom)} for every feature of a tile layer file, read line by line."""
    out: dict[int, tuple[str | None, int]] = {}
    with path.open(encoding="utf-8") as fh:
        for line in fh:
            m = _SID.search(line)
            if not m:
                continue
            w = _WATER.search(line)
            z = _MINZ.search(line)
            out[int(m.group(1))] = (w.group(1) if w else None, int(z.group(1)) if z else -1)
    return out


@pytest.fixture(scope="module")
def tiles():
    d = _tiles()
    out = {name: _layer(d / f"{name}.geojsonl") for name in ("stream", "lake", "wetland")}
    # T166 (owner 2026-10-28): a piece below a tidal boundary is OFF the map, stream or polygon, and the tile export
    # names every one in `undrawn.json` (layer `tidal`). Such a piece is drawn nowhere ON PURPOSE — never in a layer.
    out["tidal"] = set(json.loads((d / "undrawn.json").read_text(encoding="utf-8")).get("tidal") or ())
    assert not out["tidal"] & (set(out["stream"]) | set(out["lake"]) | set(out["wetland"])), "a tidal piece is drawn"
    return out


def _routeless(graph, nid: str) -> bool:
    """A polygon node no line touches: no edge in or out, so no route through it to draw."""
    return not graph.up_adj.get(nid) and not graph.down_adj.get(nid)


def _slough_calls() -> set[str]:
    """The wbks of the owner's confirmed slough / canal calls (T322)."""
    return {str(w["wbk"]) for w in json.loads(
        under_test.curated().waters.slough_calls.read_text(encoding="utf-8"))["waters"]}


def _oxbow_wbks() -> set[str]:
    """The wbks the book's OKANAGAN RIVER OXBOWS override names (the owner's hand match, T637)."""
    rows = [r for r in json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
            if (r.get("criteria") or {}).get("name_verbatim") == "OKANAGAN RIVER OXBOWS"]
    assert len(rows) == 1, rows
    return {str(w) for w in rows[0]["waterbody_keys"]}


def _oxbow_takes() -> set[str]:
    """The oxbow polygons the owner ruled STREAMS of the one Oxbows water (T664, owner 2026-11-11: "They aren't lakes,
    they are considered streams"): the name record's `one_water_takes`, read by the registry's own reader."""
    from pipeline.atlas.registry.one_water import one_water_takes
    nv = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    return {i.split(":", 1)[1] for ids in one_water_takes(nv).values() for i in ids}


def _owner(db) -> dict[int, tuple[str, str]]:
    """{sid: (item_id, kind)} from the bundle."""
    return {s: (i, k) for i, k, s in db.execute(
        "SELECT i.item_id, i.kind, s.sid FROM item i JOIN item_section s ON s.ord = i.ord")}


def _lake_loop_lines(build: Path) -> set[str]:
    """The line sections T753 moved from their river to their lake (`lake_loop_report.json` `moved`, the atlas build's
    own record of `registry.lake_loops`)."""
    rep = json.loads((build / "lake_loop_report.json").read_text(encoding="utf-8"))
    return {s for m in rep["moved"] for s in m["moved_sections"]}


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
@pytest.mark.slow
def test_one_water_kind(db, registry, graph, handles, doc, tiles, build):
    """For EVERY section: the bundle owner's `item.kind` == the reach's `kind_of` == the export's
    `waters[owner].kind` == the tile's kind (the `stream` layer, or a `lake`/`wetland` feature
    with `water: stream` => stream; else its layer). Every lake/wetland feature carries `water`; a
    stream's polygon is in BOTH the `stream` and its polygon layer. MUTATIONS: recompute `flows`
    in the export; drop `water` from the LayerSpec; write a stream's route to `under_lake`.

    ONE KNOWN DRAWING (T931 C, T753): a nameless loop LINE T753 moved to its lake (`lake_loop_report.json` `moved`) is
    the lake's everywhere (bundle, reach, export: `lake`), and the tiles draw it, as T753's rebuild verified ("the tiles
    draw them in the `stream` layer under the lake's name"), as a line in the `stream` layer: its tile reads `stream`.
    Only those lines, and only as lines, pass; any other line a lake owns still fails here. Its flow answer follows the
    lake (`panels.standing_water_lines`)."""
    from pipeline.atlas.reach.water_kind import kind_of
    owner = _owner(db)
    assert [i for i, it in registry.items() if it.kind == "wetland"] == []        # RULINGS K12
    node_of = {s: n for n, s in handles.items()}
    loops = _lake_loop_lines(build)
    tile_kind: dict[int, str] = {}
    for layer in ("lake", "wetland"):
        for sid, (water, _) in tiles[layer].items():
            # RULINGS K12: a named marsh is a `lake` drawn in the `wetland` layer
            assert water in ("stream", layer) or (layer, water) == ("wetland", "lake"), (layer, sid, water)
            tile_kind[sid] = water
    for sid, (water, _) in tiles["stream"].items():
        assert water is None
        if sid in tile_kind:
            assert tile_kind[sid] == "stream", sid          # a polygon in the stream layer is a stream's
        tile_kind.setdefault(sid, "stream")
    bad = []
    for sid, (item, kind) in owner.items():
        reach = kind_of(graph, registry, node_of[sid])
        export = doc["waters"][item]["kind"]
        tile = tile_kind.get(sid)
        if tile == "stream" and kind == "lake" and node_of[sid] in loops and sid not in tiles["lake"] \
                and graph.nodes[node_of[sid]].kind.value == "stream":
            tile = kind                                     # a T753 loop line, drawn as a line (above)
        if not (kind == reach == export) or (tile is not None and tile != kind):
            bad.append((sid, item, kind, reach, export, tile))
    assert bad == [], bad[:20]
    polys = {s for s, (i, k) in owner.items() if k == "stream" and node_of[s].startswith("lake:")
             and s not in tiles["tidal"]                   # T166: a tidal piece is off the map (Williamson Slough's)
             and not graph.nodes[node_of[s]].out_of_bc}    # T1000: so is a piece outside B.C. (Adskwatim Creek's)
    assert polys <= set(tiles["lake"]) | set(tiles["wetland"])
    # every LAKE node of a stream has a route (a wetland node has none: nothing to draw as a line), except a polygon
    # no line touches: an owner-confirmed ISOLATED slough call (T322, owner 10-30: the Okanagan River Oxbows are
    # "general streams, cut off or not") or an oxbow polygon the owner made a stream of the one Oxbows water (T664
    # `one_water_takes`) has no route to draw — only its polygon (T306, 2026-11-06: 10 of them)
    lakes = {s for s in polys if graph.nodes[node_of[s]].kind.value == "lake"}
    routeless = {s for s in lakes if _routeless(graph, node_of[s])}
    assert {node_of[s].split(":", 1)[1] for s in routeless} <= _slough_calls() | _oxbow_takes(), \
        "a routeless stream polygon nobody confirmed"
    routed = lakes - routeless
    assert routed and routed <= set(tiles["stream"]), "a stream's polygon draws its route as stream"


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
@pytest.mark.slow
def test_nothing_outside_bc_is_drawn(db, graph, handles, tiles):
    """T1000: OUTSIDE B.C. IS NOT DRAWN AT ALL — no `out_of_bc` node in any water layer, line or polygon. The tiles of
    2026-11-20 drew Adskwatim Creek's polygon lake:329268440 in `lake` (its route was dropped from `stream`) and 70
    unnamed border-sliver lakes T679 #1's one outside flag had moved outside. Red until the tiles are rebuilt by
    today's `tiles.export` (`test_tile_outside_bc.py` pins the export itself on an invented atlas)."""
    drawn = set(tiles["stream"]) | set(tiles["lake"]) | set(tiles["wetland"])
    outside = sorted(handles[n] for n, node in graph.nodes.items() if node.out_of_bc and n in handles
                     and handles[n] in drawn)
    assert outside == [], f"{len(outside)} section(s) outside B.C. drawn: {outside[:20]}"


@dataclass(frozen=True)
class _Item:
    kind: str
    section_ids: tuple
    aliases: tuple


def alias_problems(registry) -> list[tuple[str, str, str]]:
    """Every absorbed id held by ONE item, never an item itself, and an absorbed polygon (`wbk:N`) with its section
    (`lake:N`) on the item that absorbed it. (item, alias, what is wrong) for each breach."""
    seen: dict[str, str] = {}
    out = []
    for k, v in registry.items():
        for a in v.aliases:
            if a in seen:
                out.append((k, a, f"also held by {seen[a]}"))
            seen[a] = k
            if a in registry:
                out.append((k, a, "is an item itself"))
            if a.startswith("wbk:") and f"lake:{a[4:]}" not in v.section_ids:
                out.append((k, a, f"its polygon lake:{a[4:]} is not on it"))
    return out


def test_the_alias_rule_bites():
    """No-data twin of the registry check: each breach is named."""
    reg = {"gnis:1": _Item("stream", ("1:0", "lake:9"), ("wbk:9", "wbk:8")),
           "gnis:2": _Item("stream", ("2:0",), ("wbk:9", "gnis:1"))}
    assert alias_problems(reg) == [("gnis:1", "wbk:8", "its polygon lake:8 is not on it"),
                                   ("gnis:2", "wbk:9", "also held by gnis:1"),
                                   ("gnis:2", "wbk:9", "its polygon lake:9 is not on it"),
                                   ("gnis:2", "gnis:1", "is an item itself")]


@pytest.mark.needs_bundle
@pytest.mark.slow
def test_flowing_polygons_belong_to_their_water(registry):
    """The merge, pinned on the province (MUTATION: any change to `registry.flowing`'s rules)."""
    from pipeline.common.water_kind import flows
    water = {k: v for k, v in registry.items() if v.kind in ("stream", "lake", "wetland")}
    assert not [k for k, v in water.items() if v.kind != "stream" and flows(v.kind, v.name)]
    secs = lambda i: set(registry[i].section_ids)           # noqa: E731
    # (T667 slice 6, D3) the Rancheria (its 42 polygons on the Little Rancheria), East Gribbell, the Stellako and Six Mile
    # Slough: each a stream holding its polygons AND its line. Their section counts (137 / 13 / 9 / 12 on r-f749475d0962)
    # are no pin: they move with every cut, and the release check prints them (`deliver/release/live_counts.py`).
    for i in ("gnis:11267", "wsc:915-679587-924307", "gnis:7836", "gnis:6438"):
        polys = {s for s in secs(i) if s.startswith("lake:")}
        assert registry[i].kind == "stream" and polys and secs(i) - polys, (i, sorted(secs(i)))
    assert "lake:329148363" in secs("gnis:7836")                                    # Stellako's wide reach
    assert registry["gnis:6438"].name == "Six Mile Slough"
    assert {"lake:328970802", "lake:328970811", "lake:329177996", "lake:329178131"} <= secs("gnis:21105")
    assert "lake:329707189" in secs("gnis:3062") and "wbk:329707189" not in registry   # Vedder Canal
    assert "wbk:329707189" in registry["gnis:3062"].aliases
    assert {"lake:329587077", "lake:329587644"} <= secs("gnis:14431")                # Hansen: its own
    assert registry["gnis:14431"].kind == "stream" and "lake:329587077" not in secs("gnis:26482")
    assert {"lake:329177998", "lake:329178163"} <= secs("gnis:15743")                # Mountain Slough
    assert registry["wbk:329524002"].kind == "stream"                                 # Lewis (Kootenay)
    for name in ("Bear Creek Reservoir", "River Lakes"):
        assert {v.kind for v in water.values() if v.name == name} == {"lake"}, name
    # T322 (owner 2026-10-30): an OKANAGAN RIVER OXBOWS polygon the owner confirmed as a slough call is a stream in
    # place ("general streams, cut off or not"); one not confirmed keeps its kind (2026-11-06: 32 stream, 8 not).
    # Checked PER POLYGON of the book's override (40 wbks), wherever it now lives: since T637 (build 27) the slough
    # fold joins 18 of them to the named oxbow LINE items threading them (aliases there), and T664 will make all of
    # them one water — so no item count is pinned here; every polygon must sit in an oxbows water of the right kind.
    # T664 (owner 2026-11-11): the polygons listed in `one_water_takes` are streams too ("They aren't lakes"), so a
    # polygon is a stream exactly when it is a slough call OR an owner take.
    calls = _slough_calls() | _oxbow_takes()
    book = _oxbow_wbks()
    owner = {s.split(":", 1)[1]: k for k, v in water.items() for s in v.section_ids if s.startswith("lake:")}
    bad = [(w, owner.get(w)) for w in sorted(book)
           if owner.get(w) is None or registry[owner[w]].name.upper() != "OKANAGAN RIVER OXBOWS"
           or (registry[owner[w]].kind == "stream") != (w in calls)]
    assert bad == [], bad
    oxbows = [v for v in water.values() if "OXBOWS" in v.name.upper()]
    # T678 D1: an UNNAMED widening an oxbow channel runs through is folded in as that stream's own polygon
    # (lake:329461947, which T664 left to "the river-widening step"); such a fold is no item and no alias of its own
    absorbed = {a for v in water.values() for a in v.aliases}
    for v in oxbows:                                         # an oxbows water holding NO polygon is a line (T637)
        wbks = {s.split(":", 1)[1] for s in v.section_ids if s.startswith("lake:")}
        widening = {w for w in wbks - book if f"wbk:{w}" not in registry and f"wbk:{w}" not in absorbed}
        assert wbks - widening <= book and (wbks or v.kind == "stream"), (v.name, v.section_ids, v.kind)
        assert not widening or v.kind == "stream", (v.name, widening)       # only a stream folds a widening
    # T664: every id the one Oxbows water absorbed (its line items as well as the book's polygons) aliases it
    folded = {a: k for k, v in water.items() for a in v.aliases
              if a.split(":", 1)[1] in book or v.name.upper() == "OKANAGAN RIVER OXBOWS"}
    assert all(registry[k].name.upper() == "OKANAGAN RIVER OXBOWS" for k in folded.values()), folded
    # (T667 slice 6, D3) the absorbed ids as a RULE, not a count (117 + the oxbows' was pinned; 187 in all on
    # r-f749475d0962, printed by the release check): each held by one item, none an item itself, an absorbed polygon's
    # section on the water that absorbed it. Planted on this atlas: the Stellako without its wide reach is named.
    assert alias_problems(registry) == []
    s = registry["gnis:7836"]
    planted = {**registry, "gnis:7836": _Item(s.kind, tuple(x for x in s.section_ids if x != "lake:329148363"), s.aliases)}
    assert alias_problems(planted) == [("gnis:7836", "wbk:329148363", "its polygon lake:329148363 is not on it")]
    assert "wbk:329505890" in registry["gnis:37767"].aliases    # the owner's Cayoosh Creek polygon (2026-10-25)


@pytest.mark.needs_bundle
@pytest.mark.slow
def test_no_item_has_a_lake_boundary_on_its_own_section_and_no_section_is_owned_twice(registry):
    own: dict[str, str] = {}
    twice, bad = [], []
    for k, v in registry.items():
        if v.kind not in ("stream", "lake", "wetland"):
            continue
        polys = {s.split(":", 1)[1] for s in v.section_ids if s.startswith("lake:")}
        bad += [(k, b.id) for b in v.boundaries if b.kind == "lake" and b.wbk in polys]
        for s in v.section_ids:
            if s in own:
                twice.append((s, own[s], k))
            own[s] = k
    assert bad == [] and twice == []


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
@pytest.mark.slow
def test_a_split_lake_parent_owns_nothing(db, registry, handles, doc, tiles):
    """Kootenay, Williston, Shannon, Babine: no section in the registry or the bundle, listed in the export
    with `divided_into` and its parts' entries, not drawn as a whole in the tiles."""
    parents = {v.part_of for v in registry.values() if v.part_of}
    # (T931 B; T812, owner 2026-11-16 "split babine lake on the line like our other split lakes": Babine Lake
    # wbk:329026676 split on the Gullwing Creek line, shipped with the 2026-11-17 rebuild)
    assert parents == {"wbk:328974235", "wbk:328961697", "wbk:329459193", "wbk:329026676"}
    for p in parents:
        assert registry[p].section_ids == ()
        assert db.execute("SELECT COUNT(*) FROM item i JOIN item_section s ON s.ord = i.ord "
                          "WHERE i.item_id = ?", (p,)).fetchone()[0] == 0
        w = doc["waters"][p]
        assert w["sections"] == 0 and w["parts"] == [] and len(w["divided_into"]) >= 2
        assert set(w["entries"]) >= {e for c in w["divided_into"] for e in doc["waters"][c]["entries"]}
        ghost = handles[f"lake:{p.split(':', 1)[1]}"]
        assert ghost not in tiles["lake"], p
    assert "Kootenay Lake — Main Body" in {doc["waters"][c]["name"] for c in doc["waters"]["wbk:328974235"]["divided_into"]}


@pytest.mark.needs_bundle
@pytest.mark.slow
def test_a_river_polygon_is_inside_its_reach(db, handles):
    """The Stellako's wide reach carries the row's rules its line carries; East Gribbell's six
    polygons, Nicomen Slough's four unnamed ones, the Rancheria's 42 likewise (the walk over
    `rancheria_river_s_tributaries` collects them). MUTATION: `_by_measure` ignoring the window."""
    def rules_on(sid: int) -> set[str]:
        return {f"{e}::{r}" for e, r in db.execute(
            "SELECT r.entry_id, r.rule_id FROM section_ruleset s JOIN ruleset r ON r.set_id = s.set_id "
            "WHERE s.sid = ?", (sid,))}
    stellako = {r for r in rules_on(handles["lake:329148363"]) if r.startswith("r6:stellako_river")}
    assert stellako and stellako == {r for r in rules_on(handles["356362768:2125"])
                                     if r.startswith("r6:stellako_river")}
    for s in ("lake:328970802", "lake:328970811", "lake:329177996", "lake:329178131"):
        assert any(r.startswith("r2:nicomen_slough") for r in rules_on(handles[s])), s
    for s in ("lake:329222284", "lake:329222359", "lake:329222367", "lake:329222376"):
        assert any(r.startswith("r6:east_gribbell_creek") for r in rules_on(handles[s])), s
    assert any(r.startswith("r6:rancheria_river") for r in rules_on(handles["lake:328979188"]))


@pytest.mark.needs_bundle
@pytest.mark.slow
def test_run_through_own_polygon_is_one_run(doc):
    """The Stellako's part holding its polygon is one run across it, with no `lake_*` end naming
    the river itself (a lake still splits runs: `test_part_runs.py`)."""
    w = doc["waters"]["gnis:7836"]
    assert w["kind"] == "stream" and "drawn_as" not in w
    ends = [r[k] for p in w["parts"] for r in p["runs"] for k in ("from", "to")]
    assert not any(e.endswith(":gnis:7836") for e in ends), ends
    assert not any(e == "polygon" for e in ends), "the polygon lies inside a run, not at an end"
    assert max(r["km_from"] for p in w["parts"] for r in p["runs"]) > 7
    # the polygon (km 2.62-3.00 of the stem) lies INSIDE one run — the run is not split by it
    across = [r for p in w["parts"] for r in p["runs"]
              if r["km_from"] is not None and r["km_from"] >= 3.0 and r["km_to"] <= 2.6]
    assert len(across) == 1 and across[0]["km_from"] == 7.95 and across[0]["km_to"] == 2.12
    # a polygon-only stream: one polygon run
    assert doc["waters"]["wbk:329103932"]["parts"][0]["runs"] == [
        {"from": None, "to": None, "km_from": None, "km_to": None, "polygon": "whole"}]


@pytest.mark.needs_bundle
@pytest.mark.slow
def test_absorbed_id_resolves_once(db, doc, registry):
    """No bundle row names an absorbed id; `item_alias` holds every one; the export's `absorbed`
    lists them on the water; the folded polygon's rows reach the river's `entries`."""
    aliases = dict(db.execute("SELECT alias, item_id FROM item_alias"))
    # (T667 slice 6, D3) the bundle carries the registry's absorbed ids exactly (was: 117 counted; the release check
    # prints the count); the oxbow polygons the slough fold joins to an oxbows line (T637; T664 one water) name it
    book = _oxbow_wbks()
    names = dict(db.execute("SELECT item_id, name FROM item"))
    # T664: the one Oxbows water's absorbed LINE items (wsc ids) are its aliases too, counted with the polygons
    folded = {a: i for a, i in aliases.items()
              if a.split(":", 1)[1] in book or names[i].upper() == "OKANAGAN RIVER OXBOWS"}
    assert all(names[i].upper() == "OKANAGAN RIVER OXBOWS" for i in folded.values()), folded
    assert aliases == {a: k for k, v in registry.items() for a in v.aliases}
    assert aliases["wbk:329148363"] == "gnis:7836" and aliases["wbk:329707189"] == "gnis:3062"
    for (matched,) in db.execute("SELECT matched FROM entry"):
        assert not set(json.loads(matched)) & set(aliases)
    assert set(doc["waters"]["gnis:3062"]["absorbed"]) == {"wbk:329707189"}
    assert all(w.get("absorbed") is None or a in aliases
               for w in doc["waters"].values() for a in w.get("absorbed") or [])
    assert any(e.startswith("r2:vedder_river") for e in doc["waters"]["gnis:3062"]["entries"])
    assert doc["about"]["unresolved_references"] == []


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
@pytest.mark.slow
def test_tile_stream_polygon_draws_with_its_river(db, handles, graph, tiles):
    """A stream's polygon never HOLES its water: it is in the `stream` layer no later than its water's drawn pieces on
    BOTH sides of it (FREV/sloughs F4: 65 of 141 used to appear 1-7 zooms later between two drawn stem pieces).
    T678 D1 made the unnamed widenings a river runs through stream polygons of that river; one drawn by its own area
    at the END of a drawn run (the water above it appears later, as any headwater does) is no hole — T493's
    `fill_zooms` fills exactly where the water visibly breaks, and this is the same rule (2026-11-13: 5 such
    widenings, e.g. lake:329680036 on gnis:4074, z11 above a z10 line with z13 water above it)."""
    owner = _owner(db)
    node_of = {s: n for n, s in handles.items()}
    late = []
    for sid, (item, kind) in owner.items():
        nid = node_of[sid]
        if kind != "stream" or not nid.startswith("lake:") or graph.nodes[nid].kind.value != "lake":
            continue                                   # a wetland node has no route to draw
        if _routeless(graph, nid):
            continue                                   # nor has a polygon no line touches (T322 isolated oxbows)
        if sid in tiles["tidal"]:
            continue                                   # nor a piece below a tidal boundary (T166: off the map)
        if graph.nodes[nid].out_of_bc:
            continue                                   # nor a piece outside B.C. (T1000: off the map, polygon too)
        assert sid in tiles["stream"], (item, nid)
        # T493 (2026-11-08, `fill_zooms`): a stream's own polygon counts as drawn from its POLYGON's zoom ("its route
        # need not be"), and the fill lowers the stem pieces beside it to that — so the water shows from the earlier
        # of its route and its polygon
        z = min(tiles["stream"][sid][1], tiles["lake"].get(sid, (None, 99))[1])
        def side(nbrs):
            return [tiles["stream"][handles[n]][1] for n in nbrs
                    if n in handles and handles[n] in tiles["stream"] and owner.get(handles[n], ("",))[0] == item]
        down = side(graph.edges[e].to_node for e in graph.down_adj.get(nid, ()))
        up = side(graph.edges[e].from_node for e in graph.up_adj.get(nid, ()))
        if down and up and z > max(min(down), min(up)):
            late.append((item, nid, z, min(down), min(up)))
    assert late == [], late[:10]
