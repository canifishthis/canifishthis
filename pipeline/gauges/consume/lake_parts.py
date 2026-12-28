"""A GAUGE ON A LAKE THAT WAS CUT INTO PARTS STANDS ON ONE PART (T1858, r30-trips-2).

A lake the book writes as several waters (`added_lakes.geojson` `part_of`: Kootenay, Williston, Babine, Shannon) keeps its own
item and its own node, but owns no section: its parts tile it (`registry.build.add_lake_parts`). The match file names a lake
station by the FWA waterbody key, which is the whole lake's, so its node was in no water, and five working gauges were lost
without a word: "Kootenay Lake" said it had no gauge, and the page of the gauge at Queens Bay said it was linked to no water.

`on_parts` moves such a station to the part it stands in (the nearest polygon to its coordinate). `serve_parts` says which OTHER
parts read it: a cut in a lake is a line in the book, not a dam, so a part with no gauge of its own reads its lake's, unless it
is authored as holding a level of its own (`own_level_parts.json`, each row with its reason and its source).
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Mapping

from pipeline.common.curated import CURATED


def own_level_path() -> Path:
    return CURATED.gauges.own_level_parts


def load_own_level(path: Path | None = None) -> dict[str, dict]:
    """`{part item id: {name, why, source}}`. RAISES on a missing file (AGENTS 37) and on a row that does not carry all three."""
    path = path or own_level_path()
    parts = json.loads(Path(path).read_text(encoding="utf-8"))["parts"]
    for part, row in parts.items():
        if set(row) != {"name", "why", "source"} or not all(isinstance(v, str) and v.strip() for v in row.values()):
            raise ValueError(f"own level: {part} must carry exactly name / why / source ({path})")
    return parts


def parts_by_lake(items: list[dict]) -> dict[str, list[str]]:
    """{the cut lake's node: [its parts' nodes]}, from the registry's own `part_of`."""
    out: dict[str, list[str]] = {}
    for i in items:
        if i.get("part_of"):
            nodes = [s for s in i.get("section_ids", []) if s.startswith("lake:")]
            if len(nodes) != 1:
                raise SystemExit(f"lake parts: {i['id']} owns {len(nodes)} lake sections, expected one")
            out.setdefault("lake:" + i["part_of"].removeprefix("wbk:"), []).append(nodes[0])
    return {k: sorted(v) for k, v in out.items()}


def part_outlines(build_dir: Path, lakes: Mapping[str, list[str]]) -> dict:
    """`{part node: its outline}` from the atlas's `waterbody_polys.pkl`. NOT `geometries.pkl`: that holds the stream lines
    inside a lake, so a part no line runs through (a bay of Williston) has none there and the build stopped. RAISES on no file."""
    import pickle

    with (Path(build_dir) / "waterbody_polys.pkl").open("rb") as fh:
        polys = pickle.load(fh)
    return {p: polys[p] for parts in lakes.values() for p in parts if p in polys}


def on_parts(placed: Mapping[str, str], at: Mapping[str, tuple[float, float]], lakes: Mapping[str, list[str]],
             outlines: Mapping) -> dict[str, str]:
    """`{station: part node}` for every station of `placed` on a cut lake. `at` is each station's coordinate (lon, lat);
    `outlines` each part's polygon (`part_outlines`)."""
    import geopandas as gpd
    from shapely.geometry import Point

    todo = sorted(st for st, node in placed.items() if node in lakes)
    if not todo:
        return {}
    pts = gpd.GeoSeries([Point(*at[st]) for st in todo], crs=4326).to_crs(3005)
    out = {}
    for st, pt in zip(todo, pts):
        parts = lakes[placed[st]]
        lost = [p for p in parts if outlines.get(p) is None]
        if lost:
            raise SystemExit(f"lake parts: no shape for {', '.join(lost)}, so {st} cannot be placed on a part of its lake")
        out[st] = min(parts, key=lambda p: (outlines[p].distance(pt), p))
    return out


def serve_parts(links: list[tuple[str, str]], lakes: Mapping[str, list[str]], owner: Mapping[str, str],
                own_level: Mapping[str, dict]) -> list[tuple[str, str]]:
    """The further `(part node, station)` links: a part with no gauge of its own reads every gauge of its lake's other parts
    whose level it shares. A part authored with a level of its own neither takes nor gives one."""
    here = {}
    for node, st in links:
        here.setdefault(node, []).append(st)
    out = []
    for parts in lakes.values():
        same = [p for p in parts if owner.get(p) not in own_level]
        for p in same:
            if p not in here:
                out += [(p, st) for q in same for st in here.get(q, ())]
    return sorted(out)
