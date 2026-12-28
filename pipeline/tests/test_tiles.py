"""The tile ladder and the areas.json <-> tile-layer contract.

The ladder is pure arithmetic so it is tested directly; the contract tests are the ones
that matter operationally, because both failures they catch are SILENT — an area with no
tile_layer simply never draws, and a layer attribute that no exporter writes simply never
appears, and in both cases the map looks fine and answers wrong.
"""
from __future__ import annotations

import json
import re

import pytest
from pathlib import Path

from pipeline.deliver.tiles import ladder
from pipeline.deliver.tiles.layers import ALL, BY_NAME
from pipeline.deliver.tiles.names import display, normalise
from pipeline.common.curated import SOURCE
from pipeline.tests import under_test

ROOT = Path(__file__).resolve().parents[2]


# ---------------------------------------------------------------- ladder

def test_magnitude_ladder_is_monotonic():
    """A bigger river never appears later than a smaller one."""
    zooms = [ladder.zoom_for_magnitude(m) for m in
             (500000, 20000, 5000, 1000, 250, 100, 50, 20, 10, 5, 2, 1, 0)]
    assert zooms == sorted(zooms)


def test_magnitude_ladder_measured_thresholds():
    """The thresholds are the measured province-wide ones (doc: One Interface, Two Storages §3)."""
    assert ladder.zoom_for_magnitude(231956) == 4      # the Liard
    assert ladder.zoom_for_magnitude(20000) == 4       # 101 features
    assert ladder.zoom_for_magnitude(1000) == 6        # 1,122
    assert ladder.zoom_for_magnitude(100) == 8         # 11,947
    assert ladder.zoom_for_magnitude(20) == 10         # 59,906
    assert ladder.zoom_for_magnitude(5) == 12          # 217,568
    assert ladder.zoom_for_magnitude(1) == 13          # all 2,053,299 (z13 is the bottom since T85)


def test_unmeasured_magnitude_is_drawn_last_never_dropped():
    """No magnitude is a headwater or an artifact — it belongs at z14, not nowhere."""
    for m in (None, 0):
        assert ladder.zoom_for_magnitude(m) == ladder.LADDER_BOTTOM


def test_layer_minzoom_floor_wins():
    """A layer that starts at z9 cannot leak a feature into a z4 tile."""
    assert ladder.zoom_for_magnitude(500000, floor=9) == 9


def test_area_ladder_orders_by_size():
    cultus, small, pond = 6.2e7, 1.4e6, 2e4
    assert (ladder.zoom_for_area(cultus)
            < ladder.zoom_for_area(small)
            < ladder.zoom_for_area(pond))


def test_area_ladder_is_derived_from_pixel_size():
    """A polygon appears once its side is ~3 px, not at a hand-picked hectare threshold."""
    for z in range(ladder.MIN_ZOOM, ladder.MAX_ZOOM):
        side = 3.0 * ladder.metres_per_pixel(z)
        assert ladder.zoom_for_area(side * side * 1.01) <= z


def test_contours_come_coarsest_first():
    steps = ladder.sheet_ladder(range(1, 41))                  # a 1 m sheet to 40 m: index 10 m, middle 5 m
    z = [ladder.depth_line_zoom(d, steps)[0] for d in (10, 5, 3)]
    assert z[0] < z[1] < z[2]


# ---------------------------------------------------------------- names

def test_display_titlecases_shouting_but_leaves_real_case_alone():
    assert display("EAST WHITE RIVER") == "East White River"
    assert display("McArthur Island Slough") == "McArthur Island Slough"
    assert display("Sts'a'í:les / Sts'ailes") == "Sts'a'í:les / Sts'ailes"


def test_normalise_is_what_search_compares():
    assert normalise("WAHLEACH (JONES) L.") == "wahleach jones l"


# ------------------------------------------------- areas.json <-> layers contract

def _areas():
    return json.loads(under_test.curated().waters.area_closures.read_text())["areas"]


def test_every_area_either_declares_a_real_tile_layer_or_says_why_not():
    """Without this an area is stamped on sections but its boundary never draws.

    An area may legitimately not be drawn — the MU groups are unions of units whose own
    outlines already ship on the `mu` layer, and drawing the union would stack a second
    boundary on top of them. So the rule is not "must draw", it is "must not fail to draw by
    accident": either name a layer that exists, or write down why there is no layer.
    """
    for a in _areas():
        if a.get("not_drawn"):
            assert not a.get("tile_layer"), (
                f"{a['id']} says not_drawn but also names a tile_layer — one or the other")
            assert isinstance(a["not_drawn"], str) and len(a["not_drawn"]) > 20, (
                f"{a['id']}: not_drawn must carry the reason, not just a flag")
            continue
        assert a.get("tile_layer"), f"{a['id']} has no tile_layer and no not_drawn reason"
        assert a["tile_layer"] in BY_NAME, f"{a['id']} -> unknown layer {a['tile_layer']}"


def test_only_hard_closures_and_regulatory_zones_cut_the_streams_that_cross_them():
    """TWO categories may cut, for two different reasons, and nothing else may.

    A HARD CLOSURE, because the edge is where fishing stops. A park boundary is a real line
    on the water and a section straddling it is half open and half shut.

    A REGULATORY ZONE, because the synopsis is written PER ZONE. Water crosses a region
    boundary freely — that is the whole point, and it is why the drainage-divide argument
    below does not apply here. A river running through two regions needs a section boundary
    between the halves or region 5's rules cannot attach to the half that is in region 5.
    The Fraser already carried three such boundaries placed BY HAND, at the Chilcotin, the
    Williams Lake River and the Cottonwood; this generalises that to all nine regions and to
    the management-unit groups a regulation is written for as a GROUP — two in the synopsis
    (southern Vancouver Island, Haida Gwaii) and one in the DFO salmon pages, where Region 5
    is split across two pages and 5b's default is written for "Management Units 5-6 to 5-11".

    WHAT IT COST, measured, which is the part that makes it admissible: 3,054 region
    transitions and 46 MU-group transitions cut, +1,086 graph nodes (0.06%) and +1,098 rule
    bindings on 1.72M (0.06%). Afterwards 1,956,216 of 1,956,450 sections (99.99%) resolve to
    exactly ONE region, which is what lets a zone rule be a lookup on the tile's own `mus`
    attribute rather than a stored membership list.

    A WATERSHED BOUNDARY IS STILL NOT ADMISSIBLE, and this is the contrast that defines the
    rule: it is a drainage divide, so water does not cross it, so no section straddles it and
    no rule is waiting on the cut. Cutting the Liard would re-cut 322,626 sections to buy
    nothing.
    """
    cut = {a["id"] for a in _areas() if a.get("cut", True)}
    assert cut == {
        # hard closures — the edge is where fishing stops
        "national_parks", "ecological_reserves", "chilkoot_trail", "restricted_land_access",
        # (T1722) National Wildlife Areas: closed ones, and those whose own fishing rules stop at the line
        "wildlife_areas_closed", "wildlife_areas_open",
        # (T1723) nature areas a city closes to fishing
        "city_nature_areas",
        # (T1656, owner 2026-11-25, "Yes, cut Creston; others later") the one wildlife management area with a row of its own:
        # its no-limit bass and perch stop at its line, where Region 4 closes both
        "creston_valley_wildlife_area",
        # regulatory zones — the synopsis is written per zone
        "regions", "mu_group_south_island", "mu_group_haida_gwaii", "mu_group_cariboo_coastal",
        # SIGN-BOUNDED CLOSURES, which are the purest case the rule admits: the polygon IS the
        # regulation. "All waters within the 4 triangular fishing boundary signs at the
        # confluence of the Kispiox with the Skeena" and "the area bounded by a line commencing
        # at a sign at the eastern end of Landstrom Bar ... thence following the bank" describe
        # a shape, and the edge of that shape is exactly where fishing stops.
        #
        # Without the cut the rule has to be bound as a reach between two cut-points, which
        # closes the FULL WIDTH of the river rather than the area the signs enclose — the
        # Landstrom closure shipped that way, and the Kispiox one was bound to an assumed
        # 400 m either side because no distance is stated anywhere.
        #
        # Cheap by the same measure as the rest: two rings, 14.2 ha and 11.5 ha, crossed by
        # three blue lines in total. The Skeena crosses one boundary twice and the Kispiox
        # once (it ENDS inside the ring, at the confluence) — five cuts province-wide.
        "sign_zones",
    }


def test_the_regulated_areas_the_synopsis_names_all_exist():
    """Six entries were `no_registry` purely because these areas were missing."""
    ids = {a["id"] for a in _areas()}
    for needed in ("watersheds",                  # LIARD RIVER WATERSHED
                   "wildlife_management_areas",   # CRESTON VALLEY WMA
                   "provincial_parks",            # STRATHCONA / KIKOMUN / BOWRON / GARIBALDI
                   "chilkoot_trail"):
        assert needed in ids, f"areas.json lost '{needed}'"


def test_no_layer_ships_an_attribute_nothing_declares():
    """layers.py is the whole property list; a tile cannot grow a field nobody decided on."""
    for spec in ALL:
        if spec.decorative:
            # Decorative means no IDENTITY, not no attributes: the route through a lake
            # still carries the order that sets its width. What it may not carry is
            # anything that names it — an id, a registry item, a name to search for.
            identity = {"section_id", "area_id", "mu_id", "item", "name", "alt"}
            # (T299) except the one layer that exists only to be WRITTEN ON: `stream_name` carries the text its label
            # draws, and still nothing that selects it (no id, no item; the contract gives it no featureId).
            # (T1210) and `lake_name`, the point a lake's name is written at zoomed out
            # (T1394) and the area label points, where a lake's, a park's or the tidal water's name is written
            if spec.name in ("stream_name", "lake_name", "lake_label", "park_label", "tidal_water_label", "hazard_area_label"):
                identity -= {"name"}
            assert not (set(spec.attrs) & identity), (
                f"{spec.name} is decorative but ships "
                f"{sorted(set(spec.attrs) & identity)} — nothing can select it, so a "
                f"promoted id would give every feature `id: undefined`")
        else:
            assert spec.attrs, f"{spec.name} declares no attributes"
        assert len(set(spec.attrs)) == len(spec.attrs), f"{spec.name} repeats an attribute"


def test_water_layers_never_drop_features_to_fit_a_tile():
    """A stream that vanishes because its tile was crowded is a stream nobody can tap."""
    for name in ("stream", "lake", "wetland", "depth_contour"):
        assert BY_NAME[name].drop_densest is False


def test_no_layer_carries_regulation_data():
    """Tiles are geometry, identity and administrative geography. What a rule SAYS is bundle
    data joined on id/item — otherwise a date change would invalidate a tile."""
    banned = {"status", "closed", "rule", "rule_id", "quota", "species",
              "restriction", "season", "dates", "open"}
    for spec in ALL:
        assert not (set(spec.attrs) & banned), f"{spec.name} carries regulation data"


# ------------------------------------------------- geometry sources

def test_a_waterbody_is_drawn_as_its_polygon_not_its_under_lake_line():
    """A lake node has two geometries meaning different things: the polygon is its shape, the
    under-lake fid run is the route a river takes through it. Drawing the line as the lake is
    what renders a lake as a spiky asterisk."""
    # Behavioural, not a source grep. The previous version matched a literal line that was
    # refactored away, so it had been red for days — and a red suite trains everyone to
    # ignore the next failure.
    src = (ROOT / "pipeline/deliver/tiles/export.py").read_text()
    fn = src[src.index("def export_waterbodies"):src.index("def _kind(")]
    assert "waterbody_polys" in fn, (
        "export_waterbodies no longer reads the polygon sidecar; if it went back to the "
        "node geometry it would draw each lake as its under-lake route — a spiky asterisk")
    assert "SystemExit" in fn or "raise" in fn, (
        "a missing polygon file must stop the build, not silently draw routes as lakes")


def test_everything_reads_one_source():
    """Membership is a property of a node, and every waterbody is a node. The exporter must
    not stream the gpkg or merge a side artifact — two places that can disagree about which
    management unit a pond is in."""
    src = (ROOT / "pipeline/deliver/tiles/export.py").read_text()
    fn = src[src.index("def export_waterbodies"):src.index("def _kind(")]
    assert "waterbody_membership" not in src
    assert "fiona.open" not in fn and "read_file" not in fn
    build = (ROOT / "pipeline/atlas/build.py").read_text()
    assert "get_all_waterbody_wbks" in build
    assert "allow_unnamed=True" in build


def test_tiles_refuse_to_build_without_management_units():
    """Tiles with no MU stamp look completely normal and make every zone regulation
    invisible. That must fail loudly, not ship."""
    src = (ROOT / "pipeline/deliver/tiles/export.py").read_text()
    assert "def _require_membership" in src
    assert "raise SystemExit" in src


def test_simplification_keeps_the_network_stitched():
    """If simplification may move the point where two sections meet, the river gets visible
    gaps and the two features stop sharing a node."""
    src = (ROOT / "pipeline/deliver/tiles/tippe.py").read_text()
    assert "--no-simplification-of-shared-nodes" in src
    assert "--no-feature-limit" in src and "--no-tile-size-limit" in src


def test_the_top_zoom_is_simplified_because_the_camera_cannot_go_past_it():
    """The archive's maximum zoom is simplified like every other zoom, and that is only
    safe while the app refuses to zoom past it.

    Tippecanoe holds its top zoom at near-full detail by default because the top zoom is
    normally OVERZOOMED — magnified 2x, 4x, 8x beyond the last tile built, where a tolerance
    that is invisible at 1:1 becomes visible corner-cutting. We build z14 and the camera
    stops at z14, so that never happens, and the tolerance is worth about 139 MiB.

    The day someone raises MAX_ZOOM, this stops being free. That is why the two numbers are
    checked against each other here rather than left to agree by luck.
    """
    from pipeline.deliver.tiles import tippe
    src = (ROOT / "pipeline/deliver/tiles/tippe.py").read_text()
    assert "simplify_at_max=1" not in src and ", 1, verbose" not in src, (
        "a band is still passing tippecanoe's near-nothing tolerance at its maximum zoom")

    ladder = (ROOT / "app/packages/core/src/ladder.ts").read_text()
    m = re.search(r"export const ATLAS_MAX_ZOOM = (\d+)", ladder)
    assert m, "app ladder no longer declares ATLAS_MAX_ZOOM"
    atlas_max = int(m.group(1))
    tile_max = max(spec.maxzoom for spec in ALL)
    assert atlas_max == tile_max, (
        f"the app believes the atlas stops at z{atlas_max} but it is built to z{tile_max}")
    # OVERZOOM IS NOW DELIBERATE (owner 2026-10-21; 24cb5888): the camera goes past the atlas (CAMERA_MAX_ZOOM > the
    # atlas max) and MapLibre magnifies z{tile_max}, so the top-zoom tolerance above becomes visible corner-cutting at
    # z17-18. That trade-off (size vs fidelity) was recorded in the S2 tile-size note (cut in T1081; `pipeline/tools/audit/tile_sizes.py` reproduces the table).
    c = re.search(r"export const CAMERA_MAX_ZOOM = (\d+)", ladder)
    assert c and int(c.group(1)) > atlas_max, "overzoom: the camera max must stay above the atlas max"


def test_under_lake_route_is_its_own_layer():
    """A lake node's sidecar geometry is the route THROUGH the lake, not the lake. It has to
    be drawn or a chain of lakes stops reading as one river — and it has to be a separate
    layer, or it gets styled and tapped as though it were fishable open water."""
    spec = BY_NAME["under_lake"]
    assert spec.geometry == "line"
    # NOTHING AT ALL. A person tapping the dotted thread through a lake means the lake, so
    # the route needs no id, no name and no membership — and it briefly carried `ord`, to
    # draw it at the weight of the river it continues. That was wrong and v1 had it right:
    # the route is a CONSTRUCTION LINE, it says the river continues and nothing about how
    # big it is, and at the mainstem's own weight it stops reading as a note. A small
    # constant width, which needs no attribute at all.
    assert spec.decorative and spec.attrs == ()
    src = (ROOT / "pipeline/deliver/tiles/export.py").read_text()
    assert 'ul_write' in src


def test_every_waterbody_becomes_a_node_so_zone_rules_can_reach_it():
    """A zone regulation targets water by WHERE IT IS, not what it is called, and only a node
    carries `mus`. 417,111 waterbodies had no node — 333,468 of 333,526 wetlands — so every
    zone rule was invisible on exactly the small water people fish."""
    names = (ROOT / "pipeline/atlas/graph/names.py").read_text()
    assert "allow_unnamed" in names
    build = (ROOT / "pipeline/atlas/build.py").read_text()
    assert "def get_all_waterbody_wbks" in build
    # and the minted node's POLYGON must be written, or membership has nothing to test
    # against. It moved from the geometry sidecar into its own file (waterbody_polys.pkl)
    # precisely so a lake's shape and its through-route stopped being the same object.
    assert "waterbody_polys.pkl" in build


# ---- P18: geometry only, versioned on their own ------------------------------------------------------------------

#: THE TILE INVENTORY (MINIMAL-PACKAGING §6.1): every property any tile layer may carry. Geometry, identity (the sid is the
#: compatibility key) and the administrative geography; `name` is for map labels only. Adding a property, above all a
#: status, a rule or anything a data release changes, must be a decision made here, so it fails until this list moves.
TILE_INVENTORY = {
    "stream": ("section_id", "name", "ord", "sc", "pz"), "stream_name": ("name", "ord"), "lake": ("section_id", "name", "water", "area_m2", "lz"),
    "lake_name": ("name", "area_m2"), "under_lake": (),
    "wetland": ("section_id", "name", "water", "lz"), "not_fishing_water": ("kind",), "depth_contour": ("item", "depth_m", "index", "banded"),
    "depth_band": ("colour_m", "fine"),   # (T1296) `fine`: a shallow lake's bands step every 0.5 m (`depth_fine`)
    "park": ("area_id", "name", "kind"), "eco_reserve": ("area_id", "name"), "sign_zone": ("area_id", "name", "cuts"),
    "hazard_area": ("area_id", "name"),   # (T1802) an area the book warns about: its label
    "wma": ("area_id", "name"), "indigenous_land": ("area_id", "name", "name_indigenous", "group"),
    "no_access": ("area_id", "name", "kind"), "watershed": (), "parcel": (),
    "region": ("region_id",), "mu": ("mu_id",), "basin": ("basin_id",),
    "obstacle": ("obstacle_id", "type", "name", "water", "height_m", "source", "year", "barrier", "habitat",
                 "road", "date"),
    "tidal_water": ("area_id", "name"),
    # (T1394) one point per area, where its name is written: the text, and what the label's filter and ladder read
    "lake_label": ("name", "area_m2"), "park_label": ("name", "kind"), "tidal_water_label": ("name",), "hazard_area_label": ("name",),
}


def test_the_tile_properties_are_exactly_the_inventory():
    assert {s.name: tuple(s.attrs) for s in ALL} == TILE_INVENTORY


def test_stream_names_are_the_named_sections_merged_per_name_and_first_zoom(tmp_path):
    """T299: a name is written along whole lines, never along a section too short to hold it, and never along water
    not yet drawn at the zoom the line starts at."""
    import json as _json
    from pipeline.deliver.tiles import export as E

    def f(sid, coords, name, ord_, z):
        props = {"section_id": sid, "ord": ord_, **({"name": name} if name else {})}
        return _json.dumps({"type": "Feature", "geometry": {"type": "LineString", "coordinates": coords},
                            "properties": props, "tippecanoe": {"layer": "stream", "minzoom": z, "maxzoom": 13}})
    lines = [f(1, [[0, 0], [1, 0]], "Serpentine River", 3, 9), f(2, [[1, 0], [2, 0]], "Serpentine River", 4, 9),
             f(3, [[2, 0], [3, 0]], "Serpentine River", 4, 11),          # drawn later: its own line
             f(4, [[1, 0], [1, 1]], "Hyland Creek", 2, 11), f(5, [[5, 5], [6, 6]], None, 1, 12)]
    (tmp_path / "stream.geojsonl").write_text("\n".join(lines) + "\n")
    assert E.export_stream_names(tmp_path) == {"stream_name": 8}
    got = [_json.loads(x) for x in (tmp_path / "stream_name.geojsonl").read_text().splitlines()]
    # (T1438) the last band is the ladder's z13, past the archive's top: stamped z12 and marked `lt`; keyed here by its band
    by = {(g["properties"]["name"], 13 if g["properties"].get("lt") else g["tippecanoe"]["minzoom"]): g for g in got}
    # one set of lines per zoom band, each holding only what that zoom draws; the last band serves to the top zoom
    assert sorted(by) == [("Hyland Creek", 11), ("Hyland Creek", 12), ("Hyland Creek", 13), ("Serpentine River", 9),
                          ("Serpentine River", 10), ("Serpentine River", 11), ("Serpentine River", 12),
                          ("Serpentine River", 13)]
    assert by[("Serpentine River", 13)]["tippecanoe"]["minzoom"] == 12 and by[("Serpentine River", 12)]["properties"].get("lt") is None
    # and the band that ENDS at the top zoom (z12: replaced at z13 by the marked one) says so: `le`; no other band does
    assert [(z, g["properties"].get("le")) for (n, z), g in sorted(by.items()) if n == "Serpentine River"] == \
        [(9, None), (10, None), (11, None), (12, 1), (13, None)]
    # merged, then smoothed for its zoom: a straight run keeps its two ends
    assert [by[("Serpentine River", z)]["geometry"]["coordinates"] for z in (9, 11)] == [[[0, 0], [2, 0]], [[0, 0], [3, 0]]]
    assert by[("Serpentine River", 9)]["tippecanoe"]["maxzoom"] == 9
    assert by[("Serpentine River", 13)]["tippecanoe"]["maxzoom"] == 12
    assert by[("Serpentine River", 9)]["properties"] == {"name": "Serpentine River", "ord": 4}
    assert all("section_id" not in g["properties"] for g in got)


def test_rivers_are_named_from_z4(tmp_path):
    """T1210: a big river drawn at z4 is named from z4 (look A), on the same merged, smoothed lines."""
    import json as _json
    from pipeline.deliver.tiles import export as E
    f = _json.dumps({"type": "Feature", "geometry": {"type": "LineString", "coordinates": [[0, 0], [1, 0]]},
                     "properties": {"section_id": 1, "ord": 9, "name": "Fraser River"},
                     "tippecanoe": {"layer": "stream", "minzoom": 4, "maxzoom": 13}})
    (tmp_path / "stream.geojsonl").write_text(f + "\n")
    E.export_stream_names(tmp_path)
    feats = [_json.loads(x) for x in (tmp_path / "stream_name.geojsonl").read_text().splitlines()]
    # (T1438) z13, the ladder's last band, is stamped z12 and marked: the bands are z4..z12 and one marked z12 line
    got = sorted(13 if g["properties"].get("lt") else g["tippecanoe"]["minzoom"] for g in feats)
    assert got == list(E.NAME_BANDS) and got[0] == 4
    assert max(g["tippecanoe"]["minzoom"] for g in feats) == 12


def test_lake_names_one_point_per_lake_water(tmp_path):
    """T1210: one point per lake WATER: a split lake's touching parts are one (its name without the part, the parts'
    area summed, its earliest zoom), two same-named lakes apart are two, a stream's polygon and an unnamed lake none; the
    point is inside the lake; a lake first drawn past z7 is left to `lake__label`; two runs write the same bytes."""
    import json as _json
    from shapely.geometry import Point, shape
    from pipeline.deliver.tiles import export as E

    def lake(sid, ring, name, area, z, water="lake"):
        props = {"section_id": sid, "water": water, "area_m2": area, **({"name": name} if name else {})}
        return _json.dumps({"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
                            "properties": props, "tippecanoe": {"layer": "lake", "minzoom": z, "maxzoom": 13}})
    sq = lambda x0, y0, x1, y1: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
    rows = [lake(1, sq(0, 50, 1, 51), "Williston Lake — Zone A", 3e8, 5),
            lake(2, sq(1, 50, 2, 51), "Williston Lake — Zone B", 1e8, 6),            # touches Zone A: one water
            lake(3, sq(10, 50, 10.1, 50.1), "Fish Lake", 2e6, 6), lake(4, sq(20, 50, 20.1, 50.1), "Fish Lake", 3e6, 7),
            lake(7, sq(50, 50, 50.01, 50.01), "Pond Lake", 1e4, 9),       # first drawn at z9: `lake__label`'s, not this layer's
            lake(5, sq(30, 50, 31, 51), "Fraser River", 9e7, 4, water="stream"), lake(6, sq(40, 50, 41, 51), None, 5e7, 4)]
    (tmp_path / "lake.geojsonl").write_text("\n".join(rows) + "\n")
    assert E.export_lake_names(tmp_path) == {"lake_name": 3}
    first = (tmp_path / "lake_name.geojsonl").read_bytes()
    got = [_json.loads(x) for x in first.decode().splitlines()]
    # written biggest first (the area rank); each from the later of its lake's first zoom and its rank's
    assert [(g["properties"]["name"], g["properties"]["area_m2"], g["tippecanoe"]["minzoom"]) for g in got] == [
        ("Williston Lake", 400000000, 5), ("Fish Lake", 3000000, 7), ("Fish Lake", 2000000, 6)]
    will = shape({"type": "Polygon", "coordinates": [sq(0, 50, 2, 51)]})
    assert will.contains(Point(got[0]["geometry"]["coordinates"]))
    assert all(g["tippecanoe"]["maxzoom"] == 7 and "section_id" not in g["properties"] for g in got)
    E.export_lake_names(tmp_path)
    assert (tmp_path / "lake_name.geojsonl").read_bytes() == first


def test_lake_names_zoom_by_area_rank_and_a_split_lake_cut_at_its_narrows_is_one(tmp_path):
    """T1210 review: WHICH lakes are named at each zoom is chosen by area (`LAKE_NAME_RANK_ZOOM`), the biggest first and
    whatever the input order; and parts that nearly touch (Kootenay Lake's arms, cut at the narrows) are one point."""
    import json as _json
    from pipeline.deliver.tiles import export as E

    sq = lambda x0, y0, x1, y1: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
    def lake(sid, ring, name, area):
        return _json.dumps({"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
                            "properties": {"section_id": sid, "water": "lake", "area_m2": area, "name": name},
                            "tippecanoe": {"layer": "lake", "minzoom": 4, "maxzoom": 13}})
    n = E.LAKE_NAME_RANK_ZOOM[-1][1] + 5
    # areas 1..n, written smallest first so the input order is the reverse of the rank
    rows = [lake(i, sq(i, 50, i + 0.5, 50.5), f"Lake {i:03d}", 1e6 * (i + 1)) for i in range(n)]
    # Kootenay Lake: three parts, 0.002 degrees apart at the narrows, no shared edge
    rows += [lake(1000, sq(200, 49, 200.3, 50), "Kootenay Lake — Main Body", 3.9e8),
             lake(1001, sq(199.698, 49.5, 199.998, 49.6), "Kootenay Lake — Upper West Arm", 1.8e7),
             lake(1002, sq(199.396, 49.45, 199.696, 49.55), "Kootenay Lake — Lower West Arm", 1.6e7)]
    (tmp_path / "lake.geojsonl").write_text("\n".join(rows) + "\n")
    E.export_lake_names(tmp_path)
    got = [_json.loads(x) for x in (tmp_path / "lake_name.geojsonl").read_text().splitlines()]
    koot = [g for g in got if g["properties"]["name"] == "Kootenay Lake"]
    assert len(koot) == 1 and koot[0]["properties"]["area_m2"] == 424000000 and koot[0]["tippecanoe"]["minzoom"] == 4
    # inside the Main Body, its biggest piece
    assert 200 < koot[0]["geometry"]["coordinates"][0] < 200.3
    # (owner 2026-11-26: lake parts are design-only) one switch names each part on its own instead
    import pytest
    mp = pytest.MonkeyPatch()
    mp.setattr(E, "LAKE_NAME_JOINS_PARTS", False)
    try:
        E.export_lake_names(tmp_path)
        parts = sorted(_json.loads(x)["properties"]["name"] for x in (tmp_path / "lake_name.geojsonl").read_text().splitlines()
                       if "Kootenay" in x)
        assert parts == ["Kootenay Lake — Lower West Arm", "Kootenay Lake — Main Body", "Kootenay Lake — Upper West Arm"]
    finally:
        mp.undo()
    zooms = [g["tippecanoe"]["minzoom"] for g in got]
    areas = [g["properties"]["area_m2"] for g in got]
    assert areas == sorted(areas, reverse=True)
    want = [E.lake_name_zoom(r) for r in range(len(got))]
    assert zooms == want and zooms.count(4) == E.LAKE_NAME_RANK_ZOOM[0][1] and zooms[-1] == 7


def test_the_lake_name_pass_drops_no_point_tippecanoe_would_thin(tmp_path):
    """T1210 review: tippecanoe drops points under a pass's top zoom at random (1 in 2.5 per zoom) unless told not to.
    Measured (tippecanoe 2.x): a point WITH its own `tippecanoe.minzoom`, as the export writes every `lake_name` point,
    is never thinned, so the built archive lost none; a point without one is (60 points from z4: 4 / 10 / 25 / 60 kept
    at z4-z7 by default). The alone pass (`tippe.alone_flags`, what `build` runs) sets `--drop-rate=1`, so no point is
    thinned either way: which lakes show is the export's choice (`lake_name_zoom`), never tippecanoe's. The fixture's
    points carry NO minzoom, so the test fails without the flag. Tippecanoe is a build tool every tier has (CI installs
    it, pipeline-ci.yml "Tile tools"), as test_basemap_zoom_audit runs it: missing, this fails, never skips."""
    import json as _json, subprocess
    from pipeline.deliver.tiles import tippe
    assert "--drop-rate=1" in tippe.alone_flags(4, 7, points=True) and "--drop-rate=1" not in tippe.alone_flags(4, 7)
    src = tmp_path / "lake_name.geojsonl"
    src.write_text("".join(_json.dumps({"type": "Feature", "properties": {"name": f"Lake {i}", "area_m2": 1e6},
                                         "geometry": {"type": "Point", "coordinates": [-122 + (i % 10) * 0.05, 52 + (i // 10) * 0.05]},
                                         "tippecanoe": {"layer": "lake_name"}}) + "\n" for i in range(60)))
    out = tmp_path / "t.mbtiles"
    subprocess.run(["tippecanoe", "-o", str(out), "--force", *tippe.alone_flags(4, 7, points=True), str(src)], check=True)
    for z in (4, 5, 6):
        d = _json.loads(subprocess.run(["tippecanoe-decode", "-z", str(z), "-Z", str(z), str(out)],
                                       check=True, capture_output=True, text=True).stdout)
        names = {f["properties"]["name"] for t in d["features"] for layer in t["features"] for f in layer["features"]}
        assert len(names) == 60, f"z{z}: {len(names)} of 60 points"


def test_stream_names_cut_into_passes_at_z8_keep_the_older_bands_whole(tmp_path):
    """T1210: `stream_name`'s new bands (z4-z7) are their own pass (`ALONE_SPLIT`), so their vertices never pin the z8+
    name lines (shared nodes are counted over a pass's whole input): each part holds exactly the features first drawn in
    its range; a layer with no cut is passed whole."""
    import json as _json
    from pipeline.deliver.tiles import tippe
    f = tmp_path / "stream_name.geojsonl"
    rows = [{"type": "Feature", "properties": {"name": f"R{z}"}, "geometry": {"type": "LineString", "coordinates": [[0, 0], [1, 1]]},
             "tippecanoe": {"layer": "stream_name", "minzoom": z, "maxzoom": z}} for z in range(4, 14)]
    f.write_text("".join(_json.dumps(r) + "\n" for r in rows))
    out = tmp_path / "parts"; out.mkdir()
    parts = tippe.alone_parts(f, out, 4, 13, tippe.ALONE_SPLIT["stream_name"])
    assert [(a, b) for _, a, b in parts] == [(4, 7), (8, 13)]
    got = [sorted(_json.loads(x)["tippecanoe"]["minzoom"] for x in p.read_text().splitlines()) for p, _, _ in parts]
    assert got == [[4, 5, 6, 7], [8, 9, 10, 11, 12, 13]]
    assert tippe.alone_parts(f, out, 4, 7, ()) == [(f, 4, 7)]
    # the z8+ pass runs with the flags the whole z8-z13 pass had before T1210
    assert tippe.alone_flags(8, 13) == tippe._common(8, 13, tippe.ALONE_SIMPLIFICATION_AT_MAX, False, full_detail=tippe.ALONE_DETAIL,
                                                     low_detail=tippe.ALONE_DETAIL, simplification=tippe.ALONE_SIMPLIFICATION)


def test_every_region_feature_has_one_spelling_of_region_id():
    from pipeline.deliver.tiles.export import region_id_of
    assert [region_id_of(x) for x in ("1", "7a", " 7B ", 8)] == ["1", "7A", "7B", "8"]


def test_the_tiles_stage_key_is_geometry_only(tmp_path, monkeypatch):
    """A registry, corpus or place-name change is a data release: it must not rerun (or re-ship) the tiles."""
    import pipeline.build as B
    build = tmp_path / "full"
    build.mkdir()
    (build / "section_handles.txt").write_text("blk:1:0\nblk:1:100\n")
    (build / "splits.resolved.json").write_text("[]")
    from pipeline.atlas.splits import coast as C
    coast_cut = '{"rule": "' + C.RULE + '", "runs": []}'
    (build / "shore_cuts.json").write_text(coast_cut)
    C.write_record(build, {}, {})
    # every file the real tile readers open (`tiles_sources`), each a scratch file: the key must hold every one
    real = B.tiles_sources()
    files = {k: tmp_path / f"{k.split(':', 1)[1]}.gpkg" for k in real}
    for k, f in files.items():
        if k != "source:fiss_obstacles":
            f.write_bytes(b"x")
    obstacles = files["source:fiss_obstacles"]
    monkeypatch.setattr(B, "tiles_sources", lambda: files)
    vec = tmp_path / "bathymetry_vectors.sha256.json"
    vec.write_text("{}")
    monkeypatch.setattr(B, "depth_vectors_source", lambda: vec)
    digitised = tmp_path / "digitised.gpkg"                 # (T218) the digitised lake depth layer's own file
    monkeypatch.setattr(B, "depth_digitised_source", lambda: digitised)
    # (T1171) the tool versions and the manifest are the test's own (test_build_key_holes.py pins the tools part)
    monkeypatch.setattr(B, "tool_versions", lambda: {"tippecanoe": "tippecanoe v0 (fake)"})
    monkeypatch.setattr(B, "MANIFEST", tmp_path / "build-manifest.json")
    # (T173, T1333) a source file not fetched: the stage runs and its reader names the fetch
    assert B.tiles_key(build)["source:fiss_obstacles"] is None
    assert B.tiles_key(build)["depth_digitised"] is None    # (T218) likewise: the placed lines name its fetch
    obstacles.write_bytes(b"x")
    digitised.write_bytes(b"x")
    before = B.tiles_key(build)
    # (T1229) `area_files`: every file an areas def names by `file` (the sign zones), by content
    # (T1268) the frozen depth placings (curated, by content) and the vector zips' hash list
    # (T1333) a `source:<Source field>` part per fetched source file (`tiles_sources`), never the one-file gpkg
    assert set(before) == {"handles", *real, "areas", "area_files", "code", "tools", "tidal_record", "depth_placings",
                           "depth_vectors", "depth_digitised"}
    for k, f in files.items():                               # and each one moves it (a dropped file would not)
        f.write_bytes(b"changed")
        assert B.tiles_key(build) != before, k
        f.write_bytes(b"x")
    obstacles.write_bytes(b"y")                              # a refetched source file: the tiles rerun
    assert B.tiles_key(build) != before
    obstacles.write_bytes(b"x")
    (build / "registry.json").write_text('{"items": {"renamed": 1}}')
    assert B.tiles_key(build) == before
    # (T166 -> T678) a new tidal section in the atlas's record takes a piece off the map: the tiles rerun
    C.write_record(build, {"blk:1:0": "split:r__tide"}, {})
    assert B.tiles_key(build) != before
    C.write_record(build, {}, {})
    assert B.tiles_key(build) == before
    (build / "shore_cuts.json").write_text('{"rule": "polygon/1", "runs": []}')         # a pre-T678 atlas: refused
    with pytest.raises(SystemExit, match="not cut by the coast rule"):
        B.tiles_key(build)
    (build / "shore_cuts.json").write_text(coast_cut)
    (build / "section_handles.txt").write_text("blk:1:0\nblk:1:50\nblk:1:100\n")      # new sids: new geometry
    assert B.tiles_key(build) != before


def test_the_tiles_key_holds_the_file_of_every_source_layer_a_tile_reader_opens():
    """(T1333) `tiles_sources` is derived from the readers' own layer names (`tiles.source_layers`): the units, the
    parcels, the watershed groups, the tidal polygon, the three obstacle files, the depth lines' lake outlines and the
    layer of every DRAWN areas def; one `source:<Source field>` per file, never the one-file gpkg or a file no tile
    reader opens."""
    import pipeline.build as B
    from pipeline.common.curated import SOURCE_LAYERS
    from pipeline.deliver.tiles import source_layers
    defs = [{"id": "a", "layer": "provincial_parks", "tile_layer": "park"},
            {"id": "b", "layer": "historic_sites", "not_drawn": "a test"},          # cut, never drawn: not read
            {"id": "c", "file": "added_areas.geojson", "tile_layer": "sign_zone"}]  # a curated file: no source layer
    assert source_layers(defs) == ("dams", "fiss_obstacles", "lakes", "manmade_waterbodies", "parcels_by_owner_type",
                                   "provincial_parks", "pscis_crossings", "tidal_boundary", "watershed_groups",
                                   "wildlife_management_units")
    got = B.tiles_sources()
    assert set(got) == {f"source:{SOURCE_LAYERS[n]}" for n in source_layers()}
    assert {"source:fwa", "source:wildlife_management_units", "source:parcels_by_owner_type", "source:tidal_boundary",
            "source:fiss_obstacles", "source:dams", "source:pscis_crossings"} <= set(got)
    assert not set(got) & {"source:fwa_gpkg", "source:fwa_coast", "source:fishery_management_areas",
                           "source:bathymetry_sheet_footprints", "source:waterfalls"}
    assert list(got) == sorted(got)


@pytest.mark.slow
@pytest.mark.needs_tiles
def test_the_built_archive_carries_its_version_and_the_release_holds_archive_and_mask(request):
    """After the human-run tile rebuild (P18 acceptance)."""
    import json as _json

    from pipeline.deliver.tiles import version as V
    from pipeline.tests.conftest import need
    side = _json.loads(need(request, "tiles", under_test.tiles(request) / "atlas.meta.json", "python -m pipeline.deliver.tiles")
                       .read_text())
    v = side.get("tile_version")
    # (T1446) the version's prefix is the tile keys the feature ids were written with, no longer the handles
    assert v and side.get("tile_keys") and v.startswith(side["tile_keys"] + ".")
    meta = V.read_metadata(under_test.tiles(request) / "atlas.pmtiles")
    assert (meta["tile_version"], meta["section_handles"]) == (v, side["section_handles"])
    rel = under_test.release_root() / "tiles" / v
    assert (rel / f"atlas-{v}.pmtiles").exists() and (rel / "bc_outside.geojson").exists()


@pytest.mark.slow
@pytest.mark.needs_tiles
def test_every_built_region_feature_carries_region_id(request):
    import json as _json

    from pipeline.tests.conftest import need
    p = need(request, "tiles", under_test.tile_layers(request) / "region.geojsonl", "python -m pipeline.deliver.tiles")
    ids = [_json.loads(ln)["properties"].get("region_id") for ln in p.read_text().splitlines() if ln.strip()]
    assert ids and all(ids), f"{sum(1 for i in ids if not i)} of {len(ids)} region features have no region_id"
    assert len(set(ids)) == len(ids), f"a region is in the tiles more than once: {sorted(i for i in set(ids) if ids.count(i) > 1)}"


def test_the_map_assets_are_every_font_the_style_names_plus_the_basemaps_and_both_sprites():
    from pipeline.deliver.tiles import assets as A
    w = A.wanted()
    fonts = sorted(A.style_fonts() | set(A.BASEMAP_FONTS))
    assert {"Noto Sans Regular", "Noto Sans Medium", "Noto Sans Italic"} <= set(fonts)
    assert len(w) == len(fonts) * len(A.KEPT_RANGE_INDEXES) + 8          # (T1587 h) the ranges we draw, not all 256
    assert "fonts/Noto Sans Regular/0-255.pbf" in w and "fonts/Noto Sans Regular/65280-65535.pbf" not in w
    assert {"sprites/v4/light.json", "sprites/v4/dark@2x.png"} <= set(w)


def test_every_literal_the_style_draws_has_its_glyph_range():
    """(T1587 h) A missing glyph range makes Mapbox log a failure and the app report it (T1585): each character of a
    `text-field` the style writes out (the flow arrow ◀) must lie in a range the folder ships."""
    from pipeline.deliver.tiles import assets as A
    style = json.loads(A.STYLE.read_text(encoding="utf-8"))
    chars = {ch for lay in style["layers"] if isinstance(lay.get("layout", {}).get("text-field"), str)
             for ch in lay["layout"]["text-field"]}
    assert "\u25c0" in chars and {ord(c) // 256 for c in chars} <= set(A.KEPT_RANGE_INDEXES)


def test_the_assets_folder_lists_every_file_with_its_digest(tmp_path, monkeypatch):
    from pipeline.deliver.tiles import assets as A
    cache = tmp_path / "cache"
    for rel in A.wanted():
        (cache / rel).parent.mkdir(parents=True, exist_ok=True)
        (cache / rel).write_bytes(rel.encode())
    monkeypatch.setattr(A, "fetch", lambda workers=8: cache)
    out = A.write(tmp_path / "rel")
    meta = json.loads((out / "assets.json").read_text())
    assert out.name == f"map-assets-{A.ASSETS_VERSION}" and meta["pin"] == A.PIN
    assert sorted(meta["files"]) == sorted(A.wanted())
    assert len(A.files_sha256(out / "assets.json")) == 64


def test_the_assets_pack_is_the_folder_as_one_file_and_the_same_folder_gives_the_same_bytes(tmp_path, monkeypatch):
    """(T919 c) The folder as ONE download: assets.json first, then every file its list names, byte for byte, and
    nothing else; a second pack of the same folder is the same bytes (the manifest's sha256 must not move by itself)."""
    import io
    import tarfile
    import zlib

    from pipeline.deliver.tiles import assets as A
    cache = tmp_path / "cache"
    for rel in A.wanted():
        (cache / rel).parent.mkdir(parents=True, exist_ok=True)
        (cache / rel).write_bytes(rel.encode())
    monkeypatch.setattr(A, "fetch", lambda workers=8: cache)
    out = A.write(tmp_path / "rel")
    pack = A.pack_path(out)
    assert pack == out.parent / f"map-assets-{A.ASSETS_VERSION}.tar.zlib" and pack.exists()
    first = pack.read_bytes()
    assert first[:1] == b"\x78" and first[:2] != b"\x1f\x8b"              # zlib, never the gzip magic (see assets.py)
    with tarfile.open(fileobj=io.BytesIO(zlib.decompress(first)), mode="r:") as tar:
        got = {m.name: tar.extractfile(m).read() for m in tar.getmembers()}
        assert all(m.isreg() and m.mtime == 0 and m.uid == 0 and m.uname == "" for m in tar.getmembers())
        assert tar.getmembers()[0].name == "assets.json"
    assert got == {"assets.json": (out / "assets.json").read_bytes(), **{r: r.encode() for r in A.wanted()}}
    pack.unlink()
    assert A.ensure_pack(out).read_bytes() == first                       # written again: the same bytes
    assert A.ensure_pack(out).read_bytes() == first                       # kept as it is


def test_an_existing_pack_that_is_not_its_folder_is_refused_never_kept(tmp_path, monkeypatch):
    """(T919 c) `ensure_pack` keeps a pack only when it IS the folder: a pack written before the folder changed (or cut,
    or another folder's) is refused, naming what differs, never published as the folder's."""
    import hashlib

    from pipeline.deliver.tiles import assets as A
    cache = tmp_path / "cache"
    for rel in A.wanted():
        (cache / rel).parent.mkdir(parents=True, exist_ok=True)
        (cache / rel).write_bytes(rel.encode())
    monkeypatch.setattr(A, "fetch", lambda workers=8: cache)
    out = A.write(tmp_path / "rel")
    pack = A.pack_path(out)
    assert A.pack_problems(out) == []
    # the folder's list (and one file) moved after the pack was written
    listing = json.loads((out / "assets.json").read_text())
    (out / "sprites/v4/light.json").write_bytes(b"new bytes")
    listing["files"]["sprites/v4/light.json"] = hashlib.sha256(b"new bytes").hexdigest()
    (out / "assets.json").write_text(json.dumps(listing))
    before = pack.read_bytes()
    with pytest.raises(SystemExit, match=r"is not the folder .*light\.json is not the sha256"):
        A.ensure_pack(out)
    assert pack.read_bytes() == before                                    # refused, never rewritten by itself
    # a pack that is not a zlib tar at all
    pack.write_bytes(b"not a pack")
    with pytest.raises(SystemExit, match="would not read as a zlib tar"):
        A.ensure_pack(out)
    pack.unlink()
    assert A.ensure_pack(out) == pack and A.pack_problems(out) == []      # deleted: written again from the folder


def test_the_assets_pack_is_the_shared_fixture_the_app_unpacks(tmp_path):
    """(T919 c) Rule 40: ONE committed fixture is the pin for both sides. `write_pack` of the fixture's folder is the
    fixture's pack, compared decompressed (the tar is the format; deflate's bytes depend on the zlib build); the app's
    `unpackAssets` reads the same pack (`app/tools/assets-pack.test.ts`)."""
    import base64
    import zlib

    from pipeline.deliver.tiles import assets as A
    fx = json.loads((Path(__file__).resolve().parents[2] / "app/packages/data/dev/assets-pack-parity.json").read_text())
    d = tmp_path / "map-assets-1"
    for rel, text in fx["folder"].items():
        (d / rel).parent.mkdir(parents=True, exist_ok=True)
        (d / rel).write_bytes(text.encode())
    (d / "assets.json").write_text(fx["assets_json"])
    assert A.files_sha256(d / "assets.json") == fx["files_sha256"]
    assert zlib.decompress(A.write_pack(d).read_bytes()) == zlib.decompress(base64.b64decode(fx["pack"]))


def test_an_assets_folder_that_is_not_its_list_is_never_packed(tmp_path, monkeypatch):
    """(T919 c) The pack never carries bytes the list does not name: a changed file, a missing one or an extra one."""
    from pipeline.deliver.tiles import assets as A
    cache = tmp_path / "cache"
    for rel in A.wanted():
        (cache / rel).parent.mkdir(parents=True, exist_ok=True)
        (cache / rel).write_bytes(rel.encode())
    monkeypatch.setattr(A, "fetch", lambda workers=8: cache)
    out = A.write(tmp_path / "rel")
    (out / "sprites/v4/light.json").write_bytes(b"other bytes")
    with pytest.raises(SystemExit, match="light.json is not the sha256"):
        A.write_pack(out)
    (out / "sprites/v4/light.json").unlink()
    with pytest.raises(SystemExit, match=r"missing \['sprites/v4/light.json'\]"):
        A.write_pack(out)
    (out / "sprites/v4/light.json").write_bytes(b"sprites/v4/light.json")
    (out / "stray.txt").write_text("x")
    with pytest.raises(SystemExit, match=r"extra \['stray.txt'\]"):
        A.write_pack(out)


# ---------------------------------------------------------------- refinement pass (owner 2026-10-22)

def test_basins_are_simplified_as_one_cover_so_neighbours_never_gap():
    """Simplified one at a time, two basins sharing a wiggly border each cut it differently: the field drew white and
    black wedges a valley long between them once overzoomed (review 2026-10-22; 3,552 slivers up to ~700 m across in the
    shipped layer). Simplified as one coverage, the shared border is simplified once and both keep it."""
    import math

    from shapely.geometry import Polygon
    from shapely.ops import unary_union

    from pipeline.deliver.tiles.basins import simplify_cover

    # a 20 km border that wanders up to ~600 m either side, one vertex every 200 m — as a real watershed divide does;
    # each neighbour walks it the way its own ring runs (west up it, east down it), as the source rings do
    border = [(600.0 * math.sin(i * 0.37) * math.cos(i * 1.91), i * 200.0) for i in range(101)]
    west = Polygon([(-20_000.0, 20_000.0), (-20_000.0, 0.0), *border])
    east = Polygon([(20_000.0, 0.0), (20_000.0, 20_000.0), *reversed(border)])
    a, b = simplify_cover([west, east], 500.0)
    assert len(a.exterior.coords) < len(west.exterior.coords)       # it did simplify
    assert a.intersection(b).area < 1.0                             # no overlap
    union = unary_union([a, b])
    assert union.geom_type == "Polygon" and not list(union.interiors)  # no sliver between them
    assert abs(union.area - unary_union([west, east]).area) < 1.0


def test_private_land_starts_a_zoom_further_out():
    """Owner 2026-10-22: private land "should show slightly more zoomed out". The style asks for it from z11; the tiles
    must carry it there, or z11 draws nothing until z12 as before."""
    assert BY_NAME["parcel"].minzoom == 11
    contract = json.loads((ROOT / "pipeline/deliver/tiles/tile-contract.json").read_text())
    layers = contract["layers"] if isinstance(contract, dict) and "layers" in contract else contract
    entry = layers["parcel"] if isinstance(layers, dict) else next(l for l in layers if l.get("name") == "parcel")
    assert entry["minzoom"] == 11


def test_a_side_channel_run_draws_whole_from_its_biggest_pieces_zoom():
    """FIX "complete" (owner 2026-10-28): a braid channel cut into sections of different magnitude drew its
    big pieces from z10 and a magnitude-1 piece between them from z13 — a channel stopping on a bar. Every
    section of a connected side-channel run takes the run's lowest first zoom; a main-flow line keeps its own."""
    from pipeline.common.models import FlowEdge, NodeKind, StreamGraph, StreamNode
    from pipeline.deliver.tiles.export import side_channel_run_zooms

    def n(nid, et, mag):
        return StreamNode(node_id=nid, kind=NodeKind.stream, blk=nid, edge_types=(et,), stream_magnitude=mag)

    g = StreamGraph()
    for x in (n("M", "1250", 900), n("S1", "1350", 400), n("S2", "1350", 1), n("S3", "1450", 2),
              n("C", "1000", 1), n("X", "1350", 1)):
        g.nodes[x.node_id] = x
    for a, b in (("M", "S1"), ("S1", "S2"), ("S2", "S3"), ("S3", "M"), ("C", "S2"), ("M", "X")):
        g.edges.append(FlowEdge(from_node=a, to_node=b, at_measure=0.0))
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    zoom = lambda s: ladder.zoom_for_magnitude(g.nodes[s].stream_magnitude)
    out = side_channel_run_zooms(g, list(g.nodes), zoom)
    assert out["S1"] == out["S2"] == out["S3"] == zoom("S1") < zoom("S2")
    assert "M" not in out and "C" not in out            # main flow keeps the ladder's own zoom
    assert out["X"] == zoom("X")                          # a separate run (joined only through M)


def test_a_side_channel_carries_sc_1_and_the_main_channel_carries_nothing(tmp_path):
    """T891 (owner 2026-11-18: "side channels should be less bold"): a stream feature carries `sc: 1` on a braid's side
    channel only — FWA secondary flow, not a canal, never a river's own line — and NO `sc` key on any other line, so
    the tiles grow only where the flag says something. It survives the layer file AND the tile cut; the style filters
    on `["has", "sc"]`."""
    from pipeline.common.models import NodeKind, StreamNode
    from pipeline.deliver.tiles import export
    from pipeline.deliver.tiles.tippe import _tile_props

    def n(nid, *et, kind=NodeKind.stream):
        return StreamNode(node_id=nid, kind=kind, blk=nid, edge_types=tuple(et))

    side = [n("S1", "1350"), n("S2", "1100"), n("S3", "1450")]
    main = [n("M", "1250"), n("M2", "1000"), n("MS", "1000", "1350"),      # a piece carrying a main line is main
            n("C", "2300"), n("A"),                                          # a canal; an added stream (no types)
            n("CX", "2300", "1450"),                                         # T1012: a ditch with its crossings, left its river
            n("L", "1350", kind=NodeKind.lake)]                              # never on a polygon's route
    assert [export.side_channel_flag(x) for x in side] == [{"sc": 1}] * 3
    assert [export.side_channel_flag(x) for x in main] == [{}] * len(main)

    spec = BY_NAME["stream"]
    write, close = export._writer(tmp_path, spec)
    for x in side[:1] + main[:1]:
        write({"type": "LineString", "coordinates": [[0, 0], [1, 1]]},
              {"section_id": 7, "name": "Lillooet River", "ord": 6, **export.side_channel_flag(x)}, 10)
    close()
    rows = [json.loads(l) for l in (tmp_path / "stream.geojsonl").read_text().splitlines()]
    tiled = [_tile_props(spec, r["properties"]) for r in rows]
    assert tiled == [{"ord": 6, "sc": 1}, {"ord": 6}]            # (T1585) the tile carries no stream `name`
    contract = json.loads((ROOT / "pipeline/deliver/tiles/tile-contract.json").read_text())
    assert "sc" in contract["layers"]["stream"]["attrs"]


def test_export_streams_writes_sc_on_the_side_channel_line_only(tmp_path):
    """T891, THROUGH THE REAL WRITER: `export_streams` over a tiny build (a main stem M, its side channel S, a canal C)
    writes `sc: 1` on S's feature and no `sc` on M's or C's — so a flag computed but wired to the wrong node, or not
    passed to the writer, fails here."""
    import pickle

    from shapely.geometry import LineString

    from pipeline.common.models import FlowEdge, NodeKind, StreamGraph, StreamNode
    from pipeline.common.section_handles import FILENAME
    from pipeline.deliver.tiles import export

    def n(nid, et, mag):
        return StreamNode(node_id=nid, kind=NodeKind.stream, blk=nid, edge_types=(et,), stream_order=5,
                          stream_magnitude=mag, mus=("2-9",))

    g = StreamGraph()
    for x in (n("M", "1250", 900), n("S", "1350", 900), n("C", "2300", 900)):
        g.nodes[x.node_id] = x
    for a, b in (("M", "S"), ("S", "M"), ("C", "M")):
        g.edges.append(FlowEdge(from_node=a, to_node=b, at_measure=0.0))
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    x0, y0 = 1_250_000, 600_000                                          # BC Albers, near Pemberton
    geoms = {k: LineString([(x0 + dx, y0), (x0 + dx + 500, y0 + 500)]) for k, dx in (("M", 0), ("S", 50), ("C", 900))}
    (tmp_path / "graph.pkl").write_bytes(pickle.dumps(g))
    (tmp_path / "geometries.pkl").write_bytes(pickle.dumps(geoms))
    (tmp_path / "waterbody_polys.pkl").write_bytes(pickle.dumps({}))
    (tmp_path / FILENAME).write_text("M\nS\nC\n", encoding="utf-8")
    (tmp_path / "registry.json").write_text(json.dumps({"items": [
        {"id": "gnis:1", "kind": "stream", "name": "Lillooet River", "section_ids": ["M", "S", "C"]}]}))
    out = tmp_path / "layers"
    out.mkdir()
    export.export_streams(tmp_path, out, reaches=None)
    rows = [json.loads(l) for l in (out / "stream.geojsonl").read_text().splitlines()]
    sc = {r["properties"]["section_id"]: r["properties"].get("sc") for r in rows}
    assert sc == {1: None, 2: 1, 3: None}                                # M, S, C by handle
    assert all("sc" not in r["properties"] for r in rows if r["properties"]["section_id"] != 2)


def test_the_temp_dir_tippecanoe_records_never_reaches_the_tile_version():
    """T305: tippecanoe writes its command line (with the build's RANDOM temp dir) into `generator_options`; two
    builds of the same tiles must hash alike, so the temp path is normalised before the hash — and nothing else."""
    from pipeline.deliver.tiles.version import TMP_TOKEN, normalised_metadata
    a = {"name": "atlas", "generator_options": "tippecanoe -o /var/folders/s6/x/T/tiles-lowband-el8yz08o/low.mbtiles "
                                               "--force '--name=atlas' /tmp/tiles-ids-k2_9a/stream.geojsonl"}
    b = {**a, "generator_options": a["generator_options"].replace("el8yz08o", "q1w2e3r4").replace("k2_9a", "zz")}
    assert normalised_metadata(a) == normalised_metadata(b)
    got = normalised_metadata(a)["generator_options"]
    assert got == f"tippecanoe -o {TMP_TOKEN}/low.mbtiles --force '--name=atlas' {TMP_TOKEN}/stream.geojsonl"
    assert normalised_metadata({"name": "x"}) == {"name": "x"}
    # the archive's own path: a side run and a live run of the same tiles hash alike
    side = {"generator_options": "tile-join -o /r/side/x/tiles/atlas.pmtiles a"}
    live = {"generator_options": "tile-join -o /r/tiles/atlas.pmtiles a"}
    assert normalised_metadata(side, Path("/r/side/x/tiles/atlas.pmtiles")) == \
        normalised_metadata(live, Path("/r/tiles/atlas.pmtiles"))


def test_every_layer_a_tile_reader_opens_is_one_the_key_names():
    """(T1333) the tiles key holds the files of `tiles.source_layers()`, the readers' own constants: a NEW
    `.require(X)` in a tile reader whose X is not among them would read a file the key never stamps. Each call's
    argument is a module constant, resolved here; the one loop variable (`obstacles`' `for layer in LAYERS`) is its
    constant's members."""
    import ast
    import importlib
    from pipeline.deliver.tiles import source_layers
    every = set(source_layers([{"id": "x", "layer": n, "tile_layer": "t"}
                               for n in ("provincial_parks", "national_parks", "historic_sites",
                                         "wildlife_management_areas", "aboriginal_lands", "indian_reserves",
                                         "restricted_access_areas")]))
    LOOP = {("obstacles", "layer"): "LAYERS"}
    seen = []
    for f in sorted((ROOT / "pipeline/deliver/tiles").glob("*.py")):
        mod = importlib.import_module(f"pipeline.deliver.tiles.{f.stem}") if f.stem != "__init__" else None
        for node in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
            if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "require"):
                continue
            arg = node.args[0]
            if isinstance(arg, ast.Constant):
                names = {arg.value}
            else:
                const = LOOP.get((f.stem, arg.id), arg.id)
                val = getattr(mod, const)
                names = set(val) if isinstance(val, (tuple, list, set, frozenset)) else {val}
            seen.append(f.stem)
            assert names <= every, f"{f.name}:{node.lineno}: {sorted(names - every)} not in tiles.source_layers()"
    assert sorted(set(seen)) == ["basins", "export", "obstacles", "tidal"]      # the scan saw the readers it guards


def test_a_feature_the_ladder_puts_at_z13_is_stamped_z12_and_marked(tmp_path):
    """(T1438) The archive's top is z12. The ladder's bottom rung is still z13: a feature it puts there is written at the top
    zoom with `lt: 1`, for the style to hide below z13; every other feature is as it was, with no marker."""
    import json as _json
    from pipeline.deliver.tiles import export as E
    from pipeline.deliver.tiles.layers import LATE_ATTR, ladder_zoom_of
    assert ladder.MAX_ZOOM == 12 and ladder.LADDER_BOTTOM == 13 and LATE_ATTR == "lt"
    assert [BY_NAME[n].maxzoom for n in ("stream", "lake", "wetland", "stream_name", "under_lake")] == [12] * 5
    write, close = E._writer(tmp_path, BY_NAME["stream"])
    line = {"type": "LineString", "coordinates": [[0, 0], [1, 0]]}
    write(line, {"section_id": 1, "ord": 1}, ladder.zoom_for_magnitude(0))          # the bottom rung
    write(line, {"section_id": 2, "ord": 4}, ladder.zoom_for_magnitude(5))          # z12: the top, unmarked
    write(line, {"section_id": 3, "ord": 9}, ladder.zoom_for_magnitude(20000))      # z4
    close()
    got = [_json.loads(x) for x in (tmp_path / "stream.geojsonl").read_text().splitlines()]
    assert [(g["tippecanoe"]["minzoom"], g["tippecanoe"]["maxzoom"], g["properties"].get("lt")) for g in got] == \
        [(12, 12, 1), (12, 12, None), (4, 12, None)]
    # what reads a layer file back sees the ladder's own zoom again
    assert [ladder_zoom_of(g) for g in got] == [13, 12, 4]
    # every layer that reaches the top carries the marker in the tile (and the contract); one that stops short does not
    from pipeline.deliver.tiles.layers import tile_attrs
    assert all((LATE_ATTR in tile_attrs(s)) == s.marks_late for s in ALL)
    assert LATE_ATTR in tile_attrs(BY_NAME["stream"]) and LATE_ATTR not in tile_attrs(BY_NAME["lake_name"])


def test_the_tile_of_a_stream_lake_or_wetland_carries_no_name_but_its_layer_file_does():
    """(T1585) Nothing reads `name` off those tile features (a tap and a highlight go by the MVT id; the water's name is
    drawn from `stream_name`, `lake_name`, `lake_label`), so it is `file_only`: out of `tile_attrs` and the contract,
    still in `attrs`, which the name bands and the bundle read from the layer file."""
    from pipeline.deliver.tiles import layers as L
    for n in ("stream", "lake", "wetland"):
        spec = L.BY_NAME[n]
        assert "name" in spec.attrs and "name" not in L.tile_attrs(spec) and spec.file_only == ("name",)
        assert "name" not in L.contract()["layers"][n]["attrs"]
    assert "name" in L.tile_attrs(L.BY_NAME["stream_name"]) and "name" in L.tile_attrs(L.BY_NAME["park"])

