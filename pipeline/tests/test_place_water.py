"""(T1839) What a town's list of waters is measured to: fresh water only, and every named water, a lake no line runs
through included. Two answers of the owner, 2026-12-24 (the ticket quotes them)."""
from __future__ import annotations

import json
import pickle
import sqlite3

import pytest
from pyproj import Transformer
from shapely.geometry import LineString, box

from pipeline.deliver.bundle.build import _place_water, _reaches_for

TOWN = {"name": "Tidetown", "lat": 49.1, "lon": -123.1}


class _Cov:
    def filled(self, table, n):
        self.table, self.n = table, n


def _run(tmp_path, items, geoms, polys, tidal=()):
    """{water name: km} of the town's list; shapes are given in metres from the town."""
    from shapely.affinity import translate
    x, y = Transformer.from_crs(4326, 3005, always_xy=True).transform(TOWN["lon"], TOWN["lat"])
    at = lambda shapes: {k: translate(g, x, y) for k, g in shapes.items()}
    (tmp_path / "waterbody_polys.pkl").write_bytes(pickle.dumps(at(polys)))
    (tmp_path / "tidal.jsonl").write_text("".join(json.dumps({"section_id": s, "entry_id": "split:x"}) + "\n" for s in tidal))
    db = sqlite3.connect(":memory:")
    db.executescript("CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, name TEXT);"
                     "CREATE TABLE place_water (place_id INTEGER, ckm INTEGER, ord INTEGER)")
    db.executemany("INSERT INTO item VALUES (?,?,?)", [(n, i["id"], i["name"]) for n, i in enumerate(items)])
    cov = _Cov()
    _place_water(db, tmp_path, [TOWN], items, at(geoms), tmp_path, cov)
    got = {name: ckm / 100 for name, ckm in db.execute("SELECT name, ckm FROM place_water JOIN item USING (ord)")}
    assert (cov.table, cov.n) == ("place_water", len(got))
    return got


def _water(name, *sections, kind="stream"):
    return {"id": f"w:{name}", "name": name, "kind": kind, "section_ids": list(sections)}


def _across(metres):
    return LineString([(metres, -500), (metres, 500)])


def test_a_river_is_as_far_as_its_fresh_water_and_an_all_tidal_water_is_in_no_list(tmp_path):
    items = [_water("Long River", "tide", "fresh"), _water("Salt Slough", "slough"), _water("Far River", "low", "high")]
    geoms = {"tide": _across(1000), "fresh": _across(9000), "slough": _across(2000), "low": _across(3000),
             "high": _across(40_000)}
    assert _run(tmp_path, items, geoms, {}) == {"Long River": 1.0, "Salt Slough": 2.0, "Far River": 3.0}
    # Far River's fresh water is past the 25 km a town's list reaches: it leaves the list with its tidal part
    assert _run(tmp_path, items, geoms, {}, tidal=("tide", "slough", "low")) == {"Long River": 9.0}


def test_a_lake_no_line_runs_through_is_measured_to_its_outline(tmp_path):
    items = [_water("Line Lake", "lake:1", kind="lake"), _water("Round Lake", "lake:2", kind="lake")]
    got = _run(tmp_path, items, {"lake:1": _across(2000)},
               {"lake:1": box(1500, -500, 2500, 500), "lake:2": box(4000, -500, 5000, 500)})
    assert got == {"Line Lake": 2.0, "Round Lake": 4.0}


def test_a_town_beside_or_on_an_outline_lake_is_at_no_distance(tmp_path):
    assert _run(tmp_path, [_water("Park Pond", "lake:3", kind="lake")], {}, {"lake:3": box(-50, -50, 50, 50)}) == {"Park Pond": 0}


def test_a_named_water_with_no_shape_stops_the_build_and_a_piece_without_one_does_not(tmp_path):
    river = _water("Long River", "a", "b")
    assert _run(tmp_path, [river], {"a": _across(1000)}, {}) == {"Long River": 1.0}
    with pytest.raises(SystemExit) as stop:
        _run(tmp_path, [river, _water("Lost Lake", "lake:4", kind="lake")], {"a": _across(1000)}, {})
    assert str(stop.value) == (f"place_water: 1 named water(s) have no line and no outline in {tmp_path}, so no town could "
                               "list them: Lost Lake (w:Lost Lake)")


def test_a_reach_run_that_does_not_say_what_is_tidal_stops_the_build(tmp_path):
    (tmp_path / "waterbody_polys.pkl").write_bytes(pickle.dumps({}))
    with pytest.raises(SystemExit, match="tidal.jsonl is missing"):
        _place_water(sqlite3.connect(":memory:"), tmp_path, [TOWN], [_water("Long River", "a")], {"a": _across(1000)},
                     tmp_path, _Cov())


def test_a_named_reach_run_of_another_atlas_is_refused_and_this_atlas_own_is_taken(tmp_path, monkeypatch):
    from pipeline.common import section_handles
    monkeypatch.setattr(section_handles, "digest_for", lambda b: "this")
    run = tmp_path / "run"
    run.mkdir()
    (run / "report.json").write_text(json.dumps({"handles": "other"}))
    with pytest.raises(SystemExit) as stop:
        _reaches_for(tmp_path / "atlas", run)
    assert str(stop.value) == f"--reaches {run} was resolved against atlas handles 'other', not {tmp_path / 'atlas'}'s"
    (run / "report.json").write_text(json.dumps({"handles": "this"}))
    assert _reaches_for(tmp_path / "atlas", run) == run
