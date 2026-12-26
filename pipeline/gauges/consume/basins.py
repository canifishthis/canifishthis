"""Which station speaks for each watershed group — precomputed, because it changes rarely.

THE CLAIM THIS MAKES, AND ITS LIMIT. A gauge measures the water leaving its catchment. For
the watershed group it stands in, that is a direct measurement of water in that ground. For
a group with no gauge at all it is nothing, and the map draws it as unmeasured — because a
watershed group is 3,600 km2 on average and the group next door is a different river system,
not a bigger version of this one.

NO HIERARCHY, UNLIKE THE NAMED WATERSHEDS. Those nest, so a basin with no gauge could
inherit from the basin containing it. Groups do not nest — they are a flat, complete,
non-overlapping cover of the province — so there is nothing to inherit from and the
question does not arise. That is a simplification the geometry pays for: 246 shapes that
tile British Columbia exactly once.

MOST INFORMATIVE STATION WINS. Where several gauges sit in one group, the one draining the
most country speaks for it: the group is a region, the question is what the region is doing,
and the largest catchment inside it is the closest thing to an answer for the whole.

NOT A PANEL. The donor panel carries a reading BETWEEN catchments of comparable size and
prices the error; this reports what is measured inside one region. They answer different
questions at different zooms, and mixing them would give the field a precision it has not
got.
"""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping

from pipeline.gauges.feed.record import QUANTITIES, Stats, record_years

#: Of a gauge's water, the share that must start in its group for its published land to be the land inside
WHOLE = 0.97
#: how much more than the group a gauge's published land may be and still be inside it (two surveys of one edge)
EDGE = 1.05


def roster(gauged: dict[str, list[tuple[str, float]]], stats: Stats, regulated: Collection[str] = (),
           inside: Mapping[tuple[str, str], float] | None = None) -> dict[str, list[tuple]]:
    """`{basin_id: [(station, area_km2, discharge_years, level_years, regulated, inside_km2), ...]}` — every gauge
    standing in the group.

    A DAM'S GAUGE STEPS BACK (T1857, owner 2026-12-24): `regulated` (HYDAT's mark) and `inside_km2`, its land that lies
    in this group (`land_inside`; the published land where that is not known), are what the app needs to let the other
    gauges speak alone when they measure a fifth of it. Which of them report is known only there (`whoSpeaks`, trust.ts).

    THE RECORD PER QUANTITY (T110), `record_years` of `stats` (clim.json's `stats`): the field's Flow view weights a
    station by its discharge record and its Level view by its level record. It used to be one number per station read
    off `gauge_stats` with whichever row came last — the level one — so the Flow field weighed 08LD001 (115 years of
    discharge) as a 7-year record.

    THIS USED TO ELECT ONE. It returned the largest-catchment station per group, which made
    the group's colour hostage to that station in two ways that both showed as "gauged, but
    blank":

      · it could have no climatology, and then it can never produce a percentile — not now,
        ever. 13 groups elected one, including KISP, which chose SKEENA RIVER AT HAZELTON
        while other Skeena gauges carried full records.
      · it could simply not be transmitting this hour. Chilliwack has six gauges and went
        grey because the single row named the one that was quiet.

    Electing a representative was the mistake, not the choice of representative. The client
    combines the roster instead, so a group stays coloured while ANY of its gauges reports.

    Ordered by catchment, largest first, so a rebuild on the same data writes the same file.
    """
    out: dict[str, list[tuple]] = {}
    for basin, members in gauged.items():
        rows = [(st, area or 0.0, *(record_years(stats, st, q) for q in QUANTITIES), int(st in regulated),
                 (inside or {}).get((basin, st), area or 0.0)) for st, area in members]
        if rows:
            out[basin] = sorted(rows, key=lambda r: (-r[1], r[0]))
    return out


def groups_to_measure(gauged: Mapping[str, list[tuple[str, float]]], regulated: Collection[str]) -> list[str]:
    """The groups where the question is asked at all: a dam's gauge and another one stand in them."""
    return sorted(b for b, ms in gauged.items() if len({st in regulated for st, _a in ms}) == 2)


def land_inside(gauged: Mapping[str, list[tuple[str, float]]], area_km2: Mapping[str, float], group_of: Mapping[str, str],
                above_of: Mapping[str, Iterable[str]], length_m: Mapping[str, float]) -> dict[tuple[str, str], float]:
    """`{(group, station): km²}` — how much of a gauge's land lies in the group it stands in.

    The Columbia at Birchbank drains 87,390 km², nearly all of it outside the Lower Arrow Lake group it stands in. The
    sources give no such number, so it is told from the streams: the share of the group's stream length whose water passes the gauge
    (`above_of`: its section and every one above) times the group's land, and never more than the gauge's published land.
    Where all its water starts in the group, it is the published land."""
    total: dict[str, float] = {}
    for s, b in group_of.items():
        total[b] = total.get(b, 0.0) + length_m.get(s, 0.0)
    out: dict[tuple[str, str], float] = {}
    for basin, members in gauged.items():
        for st, area in members:
            if st not in above_of or not total.get(basin):
                continue                                # not placed on the network: its published land stands
            here = every = 0.0
            for s in above_of[st]:
                m = length_m.get(s, 0.0)
                every += m
                here += m if group_of.get(s) == basin else 0.0
            if not every:
                continue
            if here >= WHOLE * every and area and area <= EDGE * area_km2[basin]:
                out[basin, st] = area
            else:
                land = area_km2[basin] * here / total[basin]
                out[basin, st] = min(area, land) if area else land
    return out


def gauged_groups(stations, frame) -> dict[str, list[tuple[str, float]]]:
    """`{basin_id: [(station, area_km2), ...]}` — the gauges standing in each group.

    Point-in-polygon, because a station carries a coordinate and not a group code. The
    STREAMS carry the code, so a future version could join through the gauge's matched
    section instead and skip the geometry entirely; that is worth doing when the match rate
    is high enough that the two never disagree.
    """
    import geopandas as gpd

    if not stations:
        return {}
    pts = gpd.GeoDataFrame(
        {"station": [s for s, _lon, _lat, _a in stations],
         "area_km2": [a or 0.0 for _s, _lon, _lat, a in stations]},
        geometry=gpd.points_from_xy([lon for _s, lon, _lat, _a in stations],
                                    [lat for _s, _lon, lat, _a in stations]),
        crs=4326).to_crs(frame.crs)
    hit = gpd.sjoin(pts, frame[["basin_id", "geometry"]], how="inner", predicate="within")
    out: dict[str, list[tuple[str, float]]] = {}
    for row in hit.itertuples():
        out.setdefault(row.basin_id, []).append((row.station, row.area_km2))
    return out


def sections_in_groups(graph, geoms, frame) -> tuple[dict[str, str], dict[str, float]]:
    """(`{stream section: the group its middle lies in}` for the groups of `frame`, `{every stream section: its metres}`).
    A section drawn as an area (a lake, a river's own wide water) has no length on a line and counts in neither, and so does a piece that nobody drew: the Chilliwack's top piece
    begins where its line ends, so its shape is a point and its measure is 22 km (`splits/border.py`)."""
    import geopandas as gpd

    from pipeline.atlas.splits.border import midpoint

    length = {s: max(0.0, float(n.length_m or (n.up_m - n.down_m) or 0.0)) for s, n in graph.nodes.items()
              if geoms.get(s) is not None and "Line" in geoms[s].geom_type and geoms[s].length > 0}
    if frame.empty:
        return {}, length
    secs = sorted(length)
    pts = gpd.GeoDataFrame({"sec": secs}, geometry=[midpoint(geoms[s]) for s in secs], crs=3005)
    hit = gpd.sjoin(pts, frame[["basin_id", "geometry"]], how="inner", predicate="within")
    return dict(zip(hit["sec"], hit["basin_id"])), length
