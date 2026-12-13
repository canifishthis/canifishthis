"""T1474: cut the BOUNDARY WATERS FIXTURE — the owner's named waters on a region line, from the real geometry.

    .venv/bin/python -m pipeline.tools.audit.boundary_waters_fixture --atlas <the atlas build dir> \
        --out pipeline/tests/fixtures/t1474_boundary_waters.json

Each case is one or more stream pieces (blue line + measure range, as the atlas cut them) drawn from the FWA source by
measure, mouth first; the region polygons the atlas built (`area_catalog.gpkg`) clipped 3 km around them; each blue
line's mouth water crossing (`coast.edge1450_tops`); and the regions the owner expects (T1474, maps in
`tickets/T1474-files/`). `pipeline/tests/test_t1474_boundary_waters.py` runs `border.mark_inside_areas` on it. A
frozen fixture: re-cut it only on purpose, and say why in the commit.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from types import SimpleNamespace

#: (case, [(blk, lo, hi, wsc)], [(from piece, to piece)], {piece: regions expected}); a piece is "blk:lo"
#: (case, [(blk, lo, hi, wsc)], [(from piece, to piece)], {piece: units expected}); a piece is "blk:lo". A unit is a
#: region ("6") or an MU group ("mu_group:…"). A piece the straddle cut splits expects {"along": units, "rest": units}.
_WR = [355994437, 355994461, 355995972, 355996308, 355997755, 355998388, 355998475, 356000627]
CASES = [
    ("Cheslatta River: its mouth crossing runs 110 m along the 6 / 7A line; wholly in Region 6",
     [(356358538, 0, 146, "ches")], [], {"356358538:0": ["6"]}),
    ("Rainbow River: the 7A line touches it for 7 m; its two channels; Region 7B",
     [(359572713, 22089, 44403, "rain"), (359003332, 0, 209, "rain"), (359021264, 0, 189, "rain")],
     [("359572713:22089", "359003332:0"), ("359003332:0", "359572713:22089"),
      ("359572713:22089", "359021264:0"), ("359021264:0", "359572713:22089")],
     {"359572713:22089": ["7b"], "359003332:0": ["7b"], "359021264:0": ["7b"]}),
    ("Liard River: the 6 / 7B line runs 687 m along its top, then crosses; the straddle is in both, the rest and its "
     "channels 3-9 km from the line in 7B (owner 2026-12-13)",
     [(359573055, 783551, 797041, "liard"), (359006373, 0, 1004, "liard"), (359017764, 0, 633, "liard")],
     [("359573055:783551", "359006373:0"), ("359006373:0", "359573055:783551"),
      ("359573055:783551", "359017764:0"), ("359017764:0", "359573055:783551")],
     {"359573055:783551": {"along": ["6", "7b"], "rest": ["7b"]}, "359006373:0": ["7b"], "359017764:0": ["7b"]}),
    ("Contact Creek: its 86 m mouth crossing lies on the 6 / 7B line (mm inside 6); the creek is in 7B",
     [(359554864, 0, 86, "contact"), (359554864, 86, 619, "contact")], [("359554864:86", "359554864:0")],
     {"359554864:0": ["7b"], "359554864:86": ["7b"]}),
    ("An unnamed Region 2 tributary (FWA 100-139764): its 119 m mouth crossing on the 2 / 3 line; Region 2",
     [(356288048, 0, 10482, "trib")], [], {"356288048:0": ["2"]}),
    ("West Road (Blackwater) River: the 5 / 7A line runs along the lower 2.5 km of this 24 km piece; the straddle in "
     "both, the rest and its 8 channels (joining outside it) in Region 5 (owner 2026-12-13)",
     [(356364550, 28285, 52689, "wr")] + [(b, 0, 1e9, "wr") for b in _WR],
     [e for b in _WR for e in (("356364550:28285", f"{b}:0"), (f"{b}:0", "356364550:28285"))],
     {"356364550:28285": {"along": ["5", "7a"], "rest": ["5"]}, **{f"{b}:0": ["5"] for b in _WR}}),
    ("West Road (Blackwater) River on the 5 / 6 line: the line runs along the top 0.5 km of this 2.7 km piece",
     [(356364550, 207601, 210334, "wr2")], [], {"356364550:207601": {"along": ["5", "6"], "rest": ["5"]}}),
    ("Wolverine River: the 5 / 7A line runs along the top 377 m of the lower piece and all of the upper; the lower "
     "piece's channel joins below the straddle: Region 5",
     [(356351325, 652, 3495, "wolv"), (356351325, 3495, 8510, "wolv"), (355998886, 0, 1e9, "wolv")],
     [("356351325:652", "355998886:0"), ("355998886:0", "356351325:652")],
     {"356351325:652": {"along": ["5", "7a"], "rest": ["5"]}, "356351325:3495": ["5", "7a"], "355998886:0": ["5"]}),
    ("Campbell River: the MU 1-6 / 1-10 line runs along 48.6 km of it; the 331 m channel below Ladore Dam joins "
     "within it: both in Management Units 1-1 to 1-6 (owner 2026-11-25)",
     [(354154635, 0, 56962, "camp"), (354088287, 0, 1e9, "camp")],
     [("354154635:0", "354088287:0"), ("354088287:0", "354154635:0")],
     {"354154635:0": {"along": ["1", "mu_group:management_units_1_1_to_1_6"], "rest": None},
      "354088287:0": ["1", "mu_group:management_units_1_1_to_1_6"]}),
]


def _r(g):
    import shapely
    return shapely.set_precision(g, 0.001).wkt


def main(argv=None) -> None:
    import pyogrio
    import shapely
    from shapely.ops import linemerge, substring

    from pipeline.atlas.splits.coast import edge1450_tops

    ap = argparse.ArgumentParser()
    ap.add_argument("--atlas", type=Path, required=True)
    ap.add_argument("--fwa", type=Path, default=None, help="the FWA gpkg (default: SOURCE.fwa)")
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args(argv)
    if a.fwa is None:
        from pipeline.common.curated import SOURCE
        a.fwa = Path(SOURCE.fwa)
    areas = pyogrio.read_dataframe(str(a.atlas / "area_catalog.gpkg"), layer="areas",
                                   where="area_id LIKE 'area:region:%' OR area_id LIKE 'area:mu_group:%'")
    regions = {r.area_id: r.geometry for r in areas.itertuples()}
    out = {"_about": __doc__.strip().splitlines()[0] + " Cut by `python -m pipeline.tools.audit.boundary_waters_fixture`"
                     f" from {a.atlas.name} and the FWA source.", "cases": []}
    for title, pieces, edges, expect in CASES:
        nodes, crossings = [], {}
        for blk, lo, hi, wsc in pieces:
            rows = pyogrio.read_dataframe(str(a.fwa), layer="streams", where=f"BLUE_LINE_KEY={blk}")
            crossings.update(edge1450_tops([SimpleNamespace(blk=str(blk), edge_type=str(r.EDGE_TYPE),
                                                            down_m=r.DOWNSTREAM_ROUTE_MEASURE,
                                                            up_m=r.UPSTREAM_ROUTE_MEASURE) for r in rows.itertuples()]))
            hi = min(hi, float(rows.UPSTREAM_ROUTE_MEASURE.max()))
            rows = rows[(rows.DOWNSTREAM_ROUTE_MEASURE < hi) & (rows.UPSTREAM_ROUTE_MEASURE > lo)]
            parts, types = [], set()
            for r in rows.sort_values("DOWNSTREAM_ROUTE_MEASURE").itertuples():
                seg = linemerge(shapely.force_2d(r.geometry))
                d, u = r.DOWNSTREAM_ROUTE_MEASURE, r.UPSTREAM_ROUTE_MEASURE
                parts.append(substring(seg, max(0.0, (lo - d) / (u - d)), min(1.0, (hi - d) / (u - d)), normalized=True))
                types.add(str(r.EDGE_TYPE))
            xy: list = []
            for p in parts:                                  # end to end, mouth first (FWA draws them so)
                if p.geom_type != "LineString" or p.is_empty:
                    raise SystemExit(f"{blk}:{lo}: a segment is not one line ({p.geom_type})")
                c = list(p.coords)
                if xy and shapely.Point(xy[-1]).distance(shapely.Point(c[0])) > 0.01:
                    raise SystemExit(f"{blk}:{lo}: segments do not join end to end at {c[0]}")
                xy += c[1:] if xy else c
            g = shapely.LineString(xy)
            nodes.append({"blk": str(blk), "lo": lo, "hi": hi, "wsc": wsc, "edge_types": sorted(types), "wkt": _r(g)})
        around = shapely.box(*shapely.union_all([shapely.from_wkt(n["wkt"]) for n in nodes]).bounds).buffer(3000)
        polys = {k: _r(p.intersection(around)) for k, p in sorted(regions.items()) if p.intersects(around)}
        out["cases"].append({"case": title, "nodes": nodes, "edges": [list(e) for e in edges],
                             "crossings": {k: crossings[k] for k in sorted(crossings)}, "regions": polys,
                             "expect": expect})
    a.out.write_text(json.dumps(out, indent=0, sort_keys=True) + "\n", encoding="utf-8")
    print(f"{a.out}: {len(out['cases'])} case(s), {a.out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
