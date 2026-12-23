"""Curated non-FWA lake polygons (pipeline/atlas/waters/added_lakes).

The mechanism is one field. `graph.graph._assign_owners` hands a fid whose `wbk` is a known lake key
to that lake node and BREAKS the stream run there — so re-stamping the fids inside a polygon is what
cuts the stream, and nothing in the graph code has to change to add a lake.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.atlas.graph.blk_chains import FidRow
from pipeline.atlas.graph.graph import _assign_owners, _lake_name_pairs
from pipeline.atlas.waters.added_lakes import ingest
from pipeline.tests import under_test
from pipeline.tests.conftest import need, ATLAS_HINT

ROOT = Path(__file__).resolve().parents[1]


def _fid(fid, down, up, geom, wbk="riverpoly"):
    return FidRow(fid=fid, blk="B", wsc="w", edge_type="", wbk=wbk, gnis_id="", gnis_name="",
                  stream_order=1, stream_magnitude=1, down_m=down, up_m=up, geometry=geom,
                  down_node="", up_node="")


def test_the_curated_file_is_loadable_and_every_id_is_negative():
    """Both synthetic ids must be negative: a positive one could collide with a real FWA key and
    silently re-home its fids, which is the one failure this whole package could cause."""
    lakes = ingest.load(under_test.curated().waters.added_lakes)
    assert lakes, "expected at least one curated lake"
    for lk in lakes:
        assert lk["wbk"].startswith("-"), lk["wbk"]
        assert lk["gnis_id"].startswith("-"), lk["gnis_id"]
        # ...and the gnis is out of range in MAGNITUDE too (real ids run 1,642..8,000,027), so it
        # cannot be mistaken for a real one even if a sign is lost downstream.
        assert abs(int(lk["gnis_id"])) > 8_000_027, lk["gnis_id"]
    assert len({lk["wbk"] for lk in lakes}) == len(lakes), "duplicate wbk"


def test_both_keys_are_derived_from_the_one_authored_id():
    """The file authors a single positive `id`. Both negative keys come from it, so they cannot
    drift apart — the failure that authoring them separately invites."""
    for lk in ingest.load(under_test.curated().waters.added_lakes):
        assert isinstance(lk["id"], int) and lk["id"] >= 1, lk["id"]
        assert lk["wbk"] == f"-{lk['id']}"
        assert lk["gnis_id"] == f"-{9_000_000 + lk['id']}"
        assert ingest.wbk_for(lk["id"]) == lk["wbk"]
        assert ingest.gnis_for(lk["id"]) == lk["gnis_id"]


def test_the_curated_file_authors_id_only():
    """Guarding the data, not just the loader: a leftover `wbk`/`gnis_id` in the file is the stale
    pair the derivation exists to rule out, so it must not be reintroduced by hand."""
    fc = json.loads(under_test.curated().waters.added_lakes.read_text(encoding="utf-8"))
    for f in fc["features"]:
        props = f["properties"]
        assert "id" in props, props
        assert "wbk" not in props and "gnis_id" not in props, props


@pytest.mark.parametrize("bad, msg", [
    # the derived keys must never be authored — a stale pair that disagrees with `id` is the exact
    # silent mismatch this shape exists to prevent
    ({"id": 1, "wbk": "-1"}, "must not be authored"),
    ({"id": 1, "gnis_id": "-9000001"}, "must not be authored"),
    ({}, "no `id`"),
    # authored POSITIVE and negated on derivation: a negative here yields wbk '--1' and
    # gnis '-8999999', and the second is a plausible REAL id
    ({"id": -1}, "POSITIVE"),
    ({"id": 0}, "POSITIVE"),
    ({"id": "1"}, "JSON integer"),
    ({"id": 1.5}, "JSON integer"),
])
def test_a_malformed_id_is_refused(tmp_path, bad, msg):
    p = tmp_path / "added_lakes.geojson"
    p.write_text(json.dumps({"features": [{"type": "Feature", "properties": bad,
                                           "geometry": {"type": "Polygon", "coordinates": [
                                               [[0, 0], [0, 1], [1, 1], [0, 0]]]}}]}))
    with pytest.raises(ValueError, match=msg):
        ingest.load(p)


def test_a_missing_file_is_refused(tmp_path):
    """AGENTS 37: a loader for a curated file RAISES on a missing file. Returning [] left the
    bundle's `item.part_of` silently empty."""
    with pytest.raises(FileNotFoundError, match="missing"):
        ingest.load(tmp_path / "nope.geojson")


def test_a_duplicate_id_is_refused(tmp_path):
    """One id is one lake; two features sharing it would have one silently re-stamp the other."""
    feat = {"type": "Feature", "properties": {"id": 7},
            "geometry": {"type": "Polygon", "coordinates": [[[0, 0], [0, 1], [1, 1], [0, 0]]]}}
    p = tmp_path / "added_lakes.geojson"
    p.write_text(json.dumps({"features": [feat, feat]}))
    with pytest.raises(ValueError, match="duplicate"):
        ingest.load(p)


def test_the_polygon_cuts_the_stream_it_covers():
    """The point of the package: fids inside the polygon change owner, and the stream becomes TWO
    pieces. A fid merely clipped by the polygon's edge must NOT be claimed, or the cut would drift
    out into the river."""
    import geopandas as gpd
    from shapely.geometry import LineString, shape

    lakes = ingest.load(under_test.curated().waters.added_lakes)
    poly = gpd.GeoSeries([shape(lakes[0]["geometry"])], crs=4326).to_crs(3005)[0]
    c = poly.centroid

    def line(x0, x1):
        return LineString([(c.x + x0, c.y), (c.x + x1, c.y)])

    below, through, above = _fid("f1", 0, 100, line(-900, -800)), \
        _fid("f2", 100, 200, line(-20, 20)), _fid("f3", 200, 300, line(800, 900))
    fids = [below, through, above]
    lake_kind, lake_names, polys = {w: "lake" for w in ingest.outlines(lakes).values()}, {}, {}
    rep = ingest.merge(fids, lake_kind, lake_names, polys, under_test.curated().waters.added_lakes)

    assert rep["claimed"] == {lakes[0]["wbk"]: ["f2"]}, "only the fid INSIDE is claimed"
    assert through.wbk == lakes[0]["wbk"] and below.wbk == "riverpoly" and above.wbk == "riverpoly"
    assert lake_kind[lakes[0]["wbk"]] == "lake"
    # THIS PASSED WHILE THE LAKES WERE INVISIBLE. It checks that `merge` fills the dict it
    # is handed, and `merge` always did. The build then merged that dict into a LOCAL
    # variable for the area and MU passes and pickled the tile geometry from a different one,
    # so the curated lakes got their MUs and never drew. The half this test names — display —
    # was the half that was broken, and no unit test on `merge` can see it: the wiring lives
    # in `pipeline/atlas/build.py`, where `wb_polys` now carries them from the point it is
    # loaded, so there is one source rather than two that agree by hand.
    assert polys[lakes[0]["wbk"]] is not None, "the polygon must reach wbk_polys (display + MUs)"

    # lake_names must be (name, gnis) PAIRS — a bare string names the lake but leaves it with no
    # gnis, so a gnis-keyed name_variants entry or override could never resolve onto it.
    assert _lake_name_pairs(lake_names[lakes[0]["wbk"]]) == ((lakes[0]["name"], lakes[0]["gnis_id"]),)

    _owner, pieces, lake_fids = _assign_owners(fids, lake_kind)
    assert len(pieces) == 2, f"the lake must cut the stream in two, got {sorted(pieces)}"
    assert lake_fids == {f"lake:{lakes[0]['wbk']}": [through]}


@pytest.mark.needs_atlas
def test_a_double_space_name_tuple_does_not_claim_the_names_inside_it():
    """Treston Lake carries the FWA tuple 'TRESTON LAKE  REDSAND LAKE', which LOOKS like it has
    swallowed Redsand's name. It has not: a name indexes under its whole normalised string, so
    Treston answers to 'treston lake redsand lake' and never to 'redsand lake'.

    Written down because the opposite was assumed and nearly "fixed" — the belief came from a
    SUBSTRING grep, which is not how the matcher works. 110 registry names contain a double space and
    they are not one convention: several lakes ('ELINOR L.  NARAMATA L.'), a qualifier ('LOON LAKE
    NEAR AINSWORTH'), a typo ('Waller  Creek'). Redsand needed a polygon, not a name rescue.
    """
    from pipeline.regs.matching.matcher import _norm, build_name_index
    from pipeline.atlas.registry import load_registry

    reg = need(None, "atlas", under_test.atlas() / "registry.json", ATLAS_HINT)
    TRESTON = "wbk:329241963"
    idx = build_name_index(load_registry(reg))
    assert TRESTON in (idx.get(_norm("TRESTON LAKE  REDSAND LAKE")) or []), \
        "expected Treston to carry the combined FWA tuple"
    assert TRESTON not in (idx.get(_norm("Redsand Lake")) or []), \
        "Treston must never answer to the bare name 'Redsand Lake'"

    nv = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    by_wbk = {w: e for e in nv for w in (e.get("target") or {}).get("wbks", [])}
    redsand = by_wbk["-1"]["names"][0]
    assert redsand["name"] == "Redsand Lake" and redsand["display"] is True, \
        "nothing named this water at all, so the curated name is the label"
    # Treston's own entry is PRE-EXISTING and legitimate: bathymetry-sourced names, one of which is
    # the combined sheet label. It must be left exactly as it is — nothing here should "fix" it.
    treston = by_wbk["329241963"]["names"]
    assert {n["source"] for n in treston} == {"bathymetry"}
    assert not any(n.get("display") for n in treston), "no display pin should have been added"


def test_a_wsc_target_can_be_confined_to_streams():
    """A LAKE carries the wsc of the river threading it, so a wsc-targeted name lands on both.

    That renamed Long Lake to "Docee River" in a real build: the Docee's wsc target caught the lake
    the Docee drains. `blks` is stream-only by construction; `wscs` was not. The `kinds` filter makes
    the intent expressible, and every DFO wsc entry now carries `kinds: ["stream"]`.
    """
    from pipeline.atlas.graph.names import _node_matches
    from pipeline.common.models import NodeKind, StreamNode

    stream = StreamNode(node_id="s", kind=NodeKind.stream, blk="B", wsc="910-020688",
                        down_m=0, up_m=1, length_m=1)
    lake = StreamNode(node_id="lake:9", kind=NodeKind.lake, wbk="9", wsc="910-020688",
                      down_m=0, up_m=0, length_m=0)

    loose = {"wscs": ["910-020688"]}
    assert _node_matches(stream, loose, None) and _node_matches(lake, loose, None), \
        "unfiltered, a wsc target names the threaded lake too — the bug"

    confined = {"wscs": ["910-020688"], "kinds": ["stream"]}
    assert _node_matches(stream, confined, None)
    assert not _node_matches(lake, confined, None), "kinds must keep the name off the lake"


def test_every_dfo_wsc_name_variant_is_confined_to_streams():
    """Guarding the data, not just the mechanism: one un-confined entry silently renames a lake."""
    nv = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    bad = [e["target"]["wscs"] for e in nv
           if (e.get("target") or {}).get("wscs")
           and any((n.get("source") or "") == "dfo" for n in e["names"])
           and "stream" not in {str(k).lower() for k in (e["target"].get("kinds") or [])}]
    assert not bad, f"DFO wsc variants missing kinds=['stream']: {bad}"


def test_no_added_lake_is_named_like_a_flowing_water():
    """T812 (merge, 2026-11-17): the registry's flowing-polygon fold reads a polygon's kind off its name's head noun
    (`common.water_kind.flows`), so "Babine Lake — East of Gullwing Creek" was folded as a STREAM and took the creek
    rules (stream quotas, the steelhead stream closure, the Skeena winter closure) instead of the lake's. A curated lake
    or lake part must read as still water."""
    from pipeline.common.water_kind import flows
    named = [lk["name"] for lk in ingest.load(under_test.curated().waters.added_lakes) if lk.get("name")]
    assert named
    assert [n for n in named if flows("lake", n)] == []
    assert flows("lake", "Babine Lake — East of Gullwing Creek")      # the name that was folded as a stream


def test_seven_mile_reservoir_is_the_river_from_its_dam_to_the_salmo():
    """(T1754, owner 2026-12-23, RULINGS K13) The atlas draws the reservoir as the Pend-d'Oreille River's polygon. Two pieces
    of the river's line: above Seven Mile Dam is the lake's, below it is not; and every row of the
    book that names the reservoir names this lake."""
    import geopandas as gpd
    from shapely.geometry import LineString, shape

    lake = next(x for x in ingest.load(under_test.curated().waters.added_lakes) if x["name"] == "Seven Mile Reservoir")
    lines = gpd.GeoSeries([LineString([(-117.4977, 49.0335), (-117.4968, 49.0338)]),
                           LineString([(-117.5098, 49.0266), (-117.5092, 49.0270)])], crs=4326).to_crs(3005)
    above, below = (_fid(n, 0, 1, g) for n, g in zip(("above", "below"), lines))
    assert ingest.apply_to_fids([above, below], [lake]) == {lake["wbk"]: ["above"]}
    assert below.wbk == "riverpoly"
    west, _, east, _ = shape(lake["geometry"]).bounds
    assert (round(west, 2), round(east, 2)) == (-117.50, -117.38)

    rows = {e["entry_id"]: e.get("matched") or [] for e in json.loads(
        (under_test.curated().regulations.synopsis / "region-4.json").read_text(encoding="utf-8"))["entries"]}
    wid = f"wbk:{lake['wbk']}"
    assert sorted(k for k, m in rows.items() if wid in m) == [
        "r4:pend_d_oreille_river_includes_the_reservoirs_behind_waneta_d@4-8",
        "r4:pend_d_oreille_river_s_tributaries_except_salmo_river_includ@4-8", "r4:seven_mile_reservoir@4-8"]


def _river(*spans):
    """Pieces of the Pend-d'Oreille's line, each from two (lon, lat) points."""
    import geopandas as gpd
    from shapely.geometry import LineString
    return [_fid(str(n), n, n + 1, g) for n, g in enumerate(gpd.GeoSeries([LineString(s) for s in spans], crs=4326).to_crs(3005))]


def test_an_outline_of_an_fwa_lake_gives_that_lake_the_water_and_keeps_its_name(tmp_path):
    """(T1754, owner 2026-12-23, RULINGS K13) FWA draws Waneta Reservoir as its lowest 0.8 km. The authored outline runs up
    to Seven Mile Dam: the water inside is the FWA lake's own, under its own key, and no second lake is minted."""
    fc = json.loads(under_test.curated().waters.added_lakes.read_text(encoding="utf-8"))
    waneta = next(f for f in fc["features"] if f["properties"].get("outline_of"))
    fwa = waneta["properties"]["outline_of"]["wbk"]
    p = tmp_path / "added_lakes.geojson"
    p.write_text(json.dumps({**fc, "features": [waneta]}), encoding="utf-8")
    below_the_dam, above_seven_mile = [(-117.5098, 49.0266), (-117.5092, 49.0270)], [(-117.4977, 49.0335), (-117.4968, 49.0338)]
    fids = _river(below_the_dam, above_seven_mile)
    kind, names, polys = {fwa: "manmade"}, {fwa: (("Waneta Reservoir", ""),)}, {}
    rep = ingest.merge(fids, kind, names, polys, p)
    assert [f.wbk for f in fids] == [fwa, "riverpoly"] and rep["claimed"] == {fwa: ["0"]}
    assert kind == {fwa: "manmade"} and names == {fwa: (("Waneta Reservoir", ""),)} and list(polys) == [fwa]
    with pytest.raises(SystemExit, match="outline_of names no FWA lake of this build"):
        ingest.merge(_river(below_the_dam), {}, {}, {}, p)
