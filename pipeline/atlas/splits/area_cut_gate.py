"""THE AREA-CUT GATE (T1199, owner 2026-11-26) — asserts, never repairs.

A closure area (`areas.json` `cut: "clean"`: national parks, ecological reserves, the Chilkoot) is cut by
`clean_cut.decide_area`: at the real crossings of its edge, edge water within `EDGE_M` closed with it, no piece under
`MIN_PIECE_M`. This gate checks the BUILT stream pieces against each area's polygon, after the membership pass, and
stops the build on any of:

  G1  a MEMBER piece with more than `MIN_PIECE_M - EDGE_M` of line farther than `EDGE_M` outside the polygon (the floor
      may close at most that much beyond the band; the 1,000 m rejoin rule failed 41 pieces at 25 / 50, up to 1,107 m).
      One exception, by name (T1656, owner 2026-12-28): a piece under two floors long can't be cut without a piece under
      the floor, so when it holds inside water the cutter closes it whole; an accepted `whole` row of
      `waters/area_edge_calls.json` with that piece's own two ends accepts it. Any other piece, a longer one, or one
      with no real inside water stops the build as before, and a `whole` row no such piece needs is stale;
  G2  a piece that is NOT a member with any line deeper than `DEEP_M` inside the polygon (inside water left open);
  G3  a piece shorter than the floor that an area cut made (the cut is the piece's own boundary, not an alias of an
      older one); `AT_CUT_M` of slack for a chain's geometric length against its route measure;
  G4  the naming design's rule, that a cut area's part is wholly in or out: a piece that is NOT a member with an inside
      run of at least `DEEP_M` making a `SHARE` of its length, or a MEMBER piece with no line within `EDGE_M` of the
      polygon (a member the geometry does not confirm). A piece straddling its cutter's inside is the sliver gate's.
  G5  a RUN of member pieces (consecutive on one blue line) holding no run inside the polygon at least `DEEP_M` long
      and no stretch ON THE EDGE (`clean_cut.on_edge`, T1392: the edge drawn on the river, inside whatever side),
      unless the run lies wholly inside (its inside run is its whole length within `RUN_WHOLLY_INSIDE_M`: FWA's own
      1.5-3.8 m lines between lakes in a park): a line that never truly crosses, made inside by the band (review of
      T1199: a 2 m graze once closed 2 km of a creek hugging the edge 20 m out). A mark shorter than the floor seeds no
      band (T1399), so it answers only for a run lying within `MARK_REACH_FLOORS` floors of it; the marks are read on
      the same lines the cutter reads (`_chain_marks`);
  G6  an OPEN run (consecutive non-member pieces on one blue line) lying within the edge band for more than the floor
      (`MIN_PIECE_M`) with `GRAZES_TO_LOOK_AT` or more grazes into the polygon on that stretch: a boundary river DRAWN
      wiggling across the edge, every crossing under the dip, so the cutter leaves it open although the owner's rule is
      "edge water stays closed". The builder does not decide it (AGENTS rule 12); the build stops and names it,
      unless an accepted row of `waters/area_edge_calls.json` covers it (`open`; a `closed` call makes the cutter close
      it). An accepted row matching nothing is STALE and stops the build too (`G6_stale`), as is a `closed` row not
      within the stretch G6 would name without it (to `area_edge_calls.MATCH_M`): the owner may close part of a
      stretch, never water beside it.

Lakes and wetlands are never cut and keep the outline test (`border.mark_inside_areas`); they are not checked here.
Every number is written to `area_cut_gate.json` (pass or fail), so a build's log says what the rule did.

Also a CLI over a built atlas (`python -m pipeline.atlas.splits.area_cut_gate --atlas DIR [--out FILE]`): the same
check, reporting instead of stopping, to measure an atlas the gate did not build.
"""

from __future__ import annotations

import json
from pathlib import Path

from pipeline.atlas.splits import area_edge_calls as _ec
from pipeline.atlas.splits import clean_cut as _cc
from pipeline.common import tolerances as _tol
from pipeline.common.models import NodeKind, StreamGraph

FILENAME = "area_cut_gate.json"
#: G2 / G4: a line this deep inside, or an inside run this long, is real inside water (`tolerances.SLIVER_M`, the
#: cutter's own dip: shorter is positional error).
DEEP_M = _tol.SLIVER_M
#: G4: the share of a non-member piece inside its area that says it is not wholly out (the naming design's
#: `compose2.check`, 2026-11-26).
SHARE = 0.05
#: G3: a piece this close to the floor is at it (a chain's geometric length and its route measure differ by mm).
FLOOR_SLACK_M = _tol.AT_CUT_M
#: G5: two pieces of one line meet when their measures agree this closely (`tolerances.SAME_PLACE_M`), and an inside
#: run this much under `DEEP_M` is that run computed twice (the cutter's measure against the pieces' geometry).
_MEET_M = _tol.SAME_PLACE_M
_RUN_NOISE_M = 1e-3
#: G5: a member run whose longest inside run falls short of its whole length by at most this lies wholly inside
#: (`tolerances.RUN_WHOLLY_INSIDE_M`).
RUN_WHOLLY_INSIDE_M = _tol.RUN_WHOLLY_INSIDE_M
#: G6: this many grazes on one open stretch hugging the edge is a line drawn wiggling across it, not one approach. One
#: graze is a corner or an approach; two say the line runs ON the edge.
GRAZES_TO_LOOK_AT = 2
#: G5: a member run holding only marks shorter than the floor lies within this many floors of them (T1399).
MARK_REACH_FLOORS = 2
#: How many offenders of each check are printed (all are written).
_PRINT = 25


def _parts(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _runs(ns: list) -> list[list]:
    """Consecutive pieces of one blue line (each meeting the next), in measure order."""
    ns = sorted(ns, key=lambda n: n.down_m)
    runs, cur = [], [ns[0]]
    for n in ns[1:]:
        if abs(n.down_m - cur[-1].up_m) <= _MEET_M:
            cur.append(n)
        else:
            runs.append(cur)
            cur = [n]
    runs.append(cur)
    return runs


def _line(run, geoms):
    import shapely
    return shapely.line_merge(shapely.union_all([geoms[n.node_id] for n in run]))


def _chain_marks(chains: list[list], geoms, zone) -> list[tuple[float, float]]:
    """The stretches ON THE EDGE (`clean_cut.on_edge`, T1392) of each chain (consecutive pieces of one blue line meeting
    the band, members or not), as absolute (lo, hi). The same lines the cutter marks: a chain ends where its line leaves
    the band, or at the line's own end or a lake edge, as the cutter's stretch does (T1399), so a mark reaching a
    member run's cut is not read as the line's end, and one running past it is not shortened."""
    if zone is None or not _cc.ON_EDGE_IS_EDGE_WATER:
        return []
    out = []
    for ch in chains:
        line = _line(ch, geoms)
        if line.geom_type == "LineString":
            out += [(ch[0].down_m + a, ch[0].down_m + b) for a, b in _cc.on_edge(line, zone)]
    return out


def _marks_explain(lo: float, hi: float, marks, min_piece_m: float) -> bool:
    """Does water ON THE EDGE make the member run lo..hi inside? A mark of the floor or longer seeds the band, as real
    inside water does; a shorter one seeds none (`clean_cut.A_SHORT_MARK_SEEDS_NO_BAND`, T1399), so the run must lie
    within `MARK_REACH_FLOORS` floors of such marks (the floor grows a mark, the move onto a boundary at most another
    floor). A creek 20 m beside the edge, marked for 6 m once and closed for 2 km, is refused."""
    over = [(a, b) for a, b in marks if a < hi and b > lo]
    if not over:
        return False
    if any(b - a >= min_piece_m for a, b in over) or not _cc.A_SHORT_MARK_SEEDS_NO_BAND:
        return True
    reach = MARK_REACH_FLOORS * min_piece_m
    at = lo
    for a, b in sorted((a - reach, b + reach) for a, b in over):
        if a > at:
            return False
        at = max(at, b)
    return at >= hi


def _uncalled(chain, geoms, poly, band, at_m: float, zone=None) -> tuple[float, float] | None:
    """The stretch G6 would name around route measure `at_m` were no call closing it: on `chain` (consecutive pieces
    of one blue line meeting the band, members or not), the part within the band between real inside runs (`DEEP_M`
    or longer, or ON THE EDGE: `clean_cut.on_edge`, T1392) holding `at_m`, as absolute (lo, hi); None when `at_m`
    lies on inside water or beyond the band."""
    import shapely
    line = _line(chain, geoms)
    if line.geom_type != "LineString":
        return None
    m0 = chain[0].down_m
    stops = []
    for part, keep in ((line.intersection(poly), DEEP_M - _RUN_NOISE_M), (line.difference(band), _RUN_NOISE_M)):
        for p in _parts(shapely.line_merge(part) if part.geom_type == "MultiLineString" else part):
            if p.geom_type == "LineString" and p.length >= keep:
                a, b = sorted(line.project(shapely.Point(xy)) for xy in (p.coords[0], p.coords[-1]))
                stops.append((m0 + a, m0 + b))
    if zone is not None and _cc.ON_EDGE_IS_EDGE_WATER:
        stops += [(m0 + a, m0 + b) for a, b in _cc.on_edge(line, zone)]
    if any(a <= at_m <= b for a, b in stops):
        return None
    return (max([b for _a, b in stops if b < at_m], default=m0),
            min([a for a, _b in stops if a > at_m], default=m0 + line.length))


def measure(graph: StreamGraph, geoms: dict, areas: list[tuple[str, str, object]],
            edge_m: float = _cc.EDGE_M, min_piece_m: float = _cc.MIN_PIECE_M, calls=()) -> dict:
    """The checks over every closure area: `areas` is [(area id, the name its cuts carry, polygon)]. Returns
    {"checks": {G1..G6: [offender, …]}, "areas": {area id: counts}, "worst": {…}}."""
    import shapely
    from shapely.strtree import STRtree

    allowed_beyond = min_piece_m - edge_m
    want = {aid for aid, _, _ in areas}
    member_of: dict[str, list[str]] = {}
    nids, gs = [], []
    for nid, n in graph.nodes.items():
        if n.kind != NodeKind.stream:
            continue
        for a in n.in_areas:
            if a in want:
                member_of.setdefault(a, []).append(nid)
        g = geoms.get(nid)
        if g is not None and not g.is_empty:
            nids.append(nid)
            gs.append(g)
    tree = STRtree(gs) if gs else None
    by_area_cut: dict[str, str] = {f"split:area:{name}": aid for aid, name, _ in areas}
    checks: dict[str, list] = {"G1": [], "G2": [], "G3": [], "G4": [], "G5": [], "G6": [], "G6_stale": []}
    used: set = set()                          # the accepted calls that matched a stretch
    closed_whole: list[dict] = []              # the pieces an accepted `whole` call covers
    stale_why: dict = {}                       # a call that matched but no longer holds: why
    per: dict[str, dict] = {}
    worst = {"G1_beyond_band_m": 0.0, "G2_deep_m": 0.0, "shortest_area_piece_m": None}
    for aid, name, poly in sorted(areas, key=lambda x: x[0]):
        if poly is None or poly.is_empty:
            continue
        shapely.prepare(poly)
        band = _cc.edge_band(poly, edge_m)
        zone = _cc.edge_zone(poly.boundary) if _cc.ON_EDGE_IS_EDGE_WATER else None
        deep = poly.buffer(-DEEP_M)
        shapely.prepare(deep)
        c = per.setdefault(aid, {"members": 0, "member_m": 0.0, "member_beyond_band_m": 0.0, "near_outside": 0})
        members = member_of.get(aid, [])
        for nid in sorted(members):
            n = graph.nodes[nid]
            g = geoms.get(nid)
            c["members"] += 1
            c["member_m"] += n.up_m - n.down_m
            if g is None or g.is_empty:
                checks["G4"].append({"area": aid, "node": nid, "why": "member with no geometry"})
                continue
            beyond = g.difference(band).length
            c["member_beyond_band_m"] += beyond
            called = [k for k in calls if k.call == "whole" and k.is_piece(aid, n.blk, n.down_m, n.up_m)]
            if (called and beyond > allowed_beyond and g.length < 2 * min_piece_m
                    and max(p.length for p in _parts(g.intersection(poly))) >= DEEP_M):
                used.update(called)            # the owner's named short piece, closed whole
                closed_whole.append({"area": aid, "node": nid, "length_m": round(g.length, 1),
                                     "beyond_band_m": round(beyond, 1)})
                continue
            worst["G1_beyond_band_m"] = max(worst["G1_beyond_band_m"], round(beyond, 1))
            if beyond > allowed_beyond:
                checks["G1"].append({"area": aid, "node": nid, "length_m": round(g.length, 1),
                                     "beyond_band_m": round(beyond, 1)})
            if not band.intersects(g):
                checks["G4"].append({"area": aid, "node": nid, "why": "member with no line within the band"})
        # G5: each run of consecutive member pieces on one blue line holds real inside water
        # the pieces of each blue line meeting the band, members or not (a `closed` call's uncalled stretch)
        near_by_blk: dict[str, list] = {}
        for i in (sorted(tree.query(band, predicate="intersects")) if tree is not None else ()):
            near_by_blk.setdefault(graph.nodes[nids[i]].blk, []).append(graph.nodes[nids[i]])
        by_blk: dict[str, list] = {}
        for nid in members:
            n = graph.nodes[nid]
            if geoms.get(nid) is not None:
                by_blk.setdefault(n.blk, []).append(n)
        for blk, ns in sorted(by_blk.items()):
            marks = _chain_marks(_runs(near_by_blk[blk]) if blk in near_by_blk else [], geoms, zone)
            for run in _runs(ns):
                line = _line(run, geoms)
                part = line.intersection(poly)
                part = shapely.line_merge(part) if part.geom_type == "MultiLineString" else part
                longest = max((p.length for p in _parts(part) if not p.is_empty), default=0.0)
                wholly_inside = longest >= line.length - RUN_WHOLLY_INSIDE_M
                # water on the edge is inside water (T1392): the cutter made it a member whichever side it falls
                on_edge = _marks_explain(run[0].down_m, run[-1].up_m, marks, min_piece_m)
                # an accepted `closed` call is APPLIED when this member run holds its whole range (it may have joined
                # the inside beside it), and a run it reaches is the owner's edge water, not a line made inside by error
                called = [c for c in calls if c.call == "closed" and c.area == aid and c.blk == blk
                          and c.from_m < run[-1].up_m and c.to_m > run[0].down_m]
                for call in called:
                    if not (run[0].down_m - _ec.MATCH_M <= call.from_m and call.to_m <= run[-1].up_m + _ec.MATCH_M):
                        continue
                    # still the owner's edge water: the call must lie within the stretch G6 would name without it
                    # (he may close part of it; what it leaves open G6 judges again). A call shifted onto inside
                    # water, past the band, or past the stretch (the line redrawn or re-measured under it) is stale.
                    chain = next((ch for ch in _runs(near_by_blk.get(blk, [])) if run[0] in ch), None)
                    st = _uncalled(chain, geoms, poly, band, (call.from_m + call.to_m) / 2.0, zone) if chain else None
                    if st and st[0] - _ec.MATCH_M <= call.from_m and call.to_m <= st[1] + _ec.MATCH_M:
                        used.add(call)
                    else:
                        stale_why[call] = ("not within the stretch the gate would name without it ("
                                           + (f"{st[0]:.1f}-{st[1]:.1f} m" if st else "none: inside water or past "
                                              f"the {edge_m:g} m band") + ")")
                if longest < DEEP_M - _RUN_NOISE_M and not wholly_inside and not called and not on_edge:
                    checks["G5"].append({"area": aid, "blk": blk, "from_m": round(run[0].down_m, 1),
                                         "to_m": round(run[-1].up_m, 1), "longest_inside_run_m": round(longest, 2)})
        if tree is None:
            continue
        member_set = set(members)
        # G6: an open run hugging the edge for more than the floor with two or more grazes on that stretch
        open_by_blk: dict[str, list] = {}
        for i in sorted(tree.query(band, predicate="intersects")):
            n = graph.nodes[nids[i]]
            if nids[i] not in member_set:
                open_by_blk.setdefault(n.blk, []).append(n)
        for blk, ns in sorted(open_by_blk.items()):
            for run in _runs(ns):
                line = _line(run, geoms)
                if not line.intersects(poly):
                    continue
                for hug in _parts(line.intersection(band)):
                    if hug.is_empty or hug.length <= min_piece_m:
                        continue
                    grazes = [p for p in _parts(hug.intersection(poly)) if not p.is_empty and p.length > _RUN_NOISE_M]
                    if len(grazes) < GRAZES_TO_LOOK_AT:
                        continue
                    ends = [line.project(shapely.Point(xy)) for xy in (hug.coords[0], hug.coords[-1])]
                    lo, hi = run[0].down_m + min(ends), run[0].down_m + max(ends)
                    called = [c for c in calls if c.call == "open" and c.covers(aid, blk, lo, hi)]
                    used.update(called)
                    if not called:
                        checks["G6"].append({"area": aid, "blk": blk, "water": run[0].display_name or "",
                                             "from_m": round(lo, 1), "to_m": round(hi, 1),
                                             "hugging_m": round(hug.length, 1), "grazes": len(grazes),
                                             "longest_graze_m": round(max(p.length for p in grazes), 2)})
        for i in sorted(tree.query(poly, predicate="intersects")):
            nid = nids[i]
            if nid in member_set:
                continue
            g = gs[i]
            c["near_outside"] += 1
            if deep.intersects(g):
                d = g.intersection(deep).length
                if d > 0.0:
                    checks["G2"].append({"area": aid, "node": nid, "length_m": round(g.length, 1),
                                         "deeper_than_m": DEEP_M, "deep_line_m": round(d, 1)})
                    worst["G2_deep_m"] = max(worst["G2_deep_m"], round(d, 1))
            part = g.intersection(poly)
            run = max((p.length for p in _parts(part) if not p.is_empty), default=0.0)
            if run >= DEEP_M and g.length > 0 and part.length / g.length >= SHARE:
                checks["G4"].append({"area": aid, "node": nid, "why": "not a member, but partly inside",
                                     "inside_m": round(part.length, 1), "share": round(part.length / g.length, 3)})
    # G3: a piece under the floor whose own boundary (not an alias) is a closure area's cut
    for nid in sorted(graph.nodes):
        n = graph.nodes[nid]
        if n.kind != NodeKind.stream:
            continue
        ln = n.up_m - n.down_m
        hit = [by_area_cut[str(b.boundary_id)] for b in (n.lower_bound, n.upper_bound)
               if b is not None and str(b.boundary_id) in by_area_cut]
        if not hit:
            continue
        if worst["shortest_area_piece_m"] is None or ln < worst["shortest_area_piece_m"]:
            worst["shortest_area_piece_m"] = round(ln, 2)
        if ln < min_piece_m - FLOOR_SLACK_M:
            checks["G3"].append({"area": sorted(set(hit)), "node": nid, "length_m": round(ln, 2),
                                 "lower": str(getattr(n.lower_bound, "boundary_id", None)),
                                 "upper": str(getattr(n.upper_bound, "boundary_id", None))})
    # an accepted call that matched no stretch is stale: reported, and it stops the build (never silently kept)
    for c in calls:
        if c not in used:
            checks["G6_stale"].append({**c.key(), "why": stale_why.get(
                c, "no stretch of the build matches this accepted call")})
    for aid, c in per.items():
        c["member_m"] = round(c["member_m"], 1)
        c["member_beyond_band_m"] = round(c["member_beyond_band_m"], 1)
    return {"edge_m": edge_m, "min_piece_m": min_piece_m, "allowed_beyond_band_m": allowed_beyond,
            "deep_m": DEEP_M, "share": SHARE, "counts": {k: len(v) for k, v in checks.items()},
            "worst": worst, "checks": checks, "areas": per, "closed_whole": closed_whole, "calls_used": [c.key() for c in sorted(used, key=str)]}


def check(graph: StreamGraph, geoms: dict, areas: list[tuple[str, str, object]], out_dir: Path | None = None,
          edge_m: float = _cc.EDGE_M, min_piece_m: float = _cc.MIN_PIECE_M, calls=()) -> dict:
    """Stop the build if any closure area fails G1-G6; always write `area_cut_gate.json` to `out_dir`."""
    res = measure(graph, geoms, areas, edge_m, min_piece_m, calls)
    if out_dir is not None:
        Path(out_dir).mkdir(parents=True, exist_ok=True)
        (Path(out_dir) / FILENAME).write_text(json.dumps(res, indent=1, sort_keys=True) + "\n")
    n = res["counts"]
    w = res["worst"]
    if not any(n.values()):
        print(f"  area-cut gate: {len(res['areas'])} closure area(s) pass G1-G6 (worst member line beyond the "
              f"{edge_m:g} m band {w['G1_beyond_band_m']} m of {res['allowed_beyond_band_m']:g} allowed; shortest "
              f"piece an area cut made {w['shortest_area_piece_m']} m)")
        for r in res["closed_whole"]:
            print(f"  area-cut gate: closed whole on the owner's call {r}")
        return res
    for k, rows in res["checks"].items():
        for r in rows[:_PRINT]:
            print(f"  AREA-CUT {k} {r}")
    raise SystemExit(f"atlas build: area-cut gate — G1 {n['G1']}, G2 {n['G2']}, G3 {n['G3']}, G4 {n['G4']}, G5 {n['G5']}, G6 {n['G6']}, stale calls {n['G6_stale']} "
                     f"(see {FILENAME}). Fix the cut rule (clean_cut.decide_area); a G6 stretch is the owner's "
                     f"call (waters/area_edge_calls.json: a `proposed` row is no acceptance); the gate never repairs")


def closure_areas(area_defs: list[dict], catalog_polys: dict) -> list[tuple[str, str, object]]:
    """[(area id, name, polygon)] of every clean-cut area def's polygons, as the build holds them."""
    from pipeline.atlas.splits.area_catalog import area_id
    from pipeline.atlas.splits.area_splits import cut_mode
    out = []
    for ad in area_defs:
        if cut_mode(ad) != "clean":
            continue
        for name, poly in sorted((catalog_polys.get(ad["id"]) or {}).items()):
            out.append((area_id(ad.get("kind", ad["id"]), name), name, poly))
    return out


def main(argv: list[str] | None = None) -> None:
    import argparse

    from pipeline.atlas.splits.area_splits import load_area_polys, load_area_split_defs
    from pipeline.common.io.serialize import read_artifact

    ap = argparse.ArgumentParser(description="The area-cut gate over a built atlas (reports, never stops).")
    ap.add_argument("--atlas", required=True, help="a built atlas directory (graph.pkl, geometries.pkl)")
    ap.add_argument("--out", required=True, help="where to write the gate's JSON")
    a = ap.parse_args(argv)
    atlas = Path(a.atlas)
    for f in ("graph.pkl", "geometries.pkl"):
        if not (atlas / f).exists():
            raise SystemExit(f"area_cut_gate: {atlas / f} is missing — build the atlas first "
                             f"(python -m pipeline build --atlas)")
    graph = read_artifact(str(atlas / "graph.pkl"))
    geoms = read_artifact(str(atlas / "geometries.pkl"))
    defs = load_area_split_defs()
    polys = {ad["id"]: load_area_polys(None, ad) for ad in defs if ad.get("cut") == "clean"}
    from pipeline.atlas.splits import area_edge_calls
    res = measure(graph, geoms, closure_areas(defs, polys), calls=area_edge_calls.load())
    Path(a.out).write_text(json.dumps(res, indent=1, sort_keys=True) + "\n")
    print(json.dumps({"counts": res["counts"], "worst": res["worst"]}, indent=1))


if __name__ == "__main__":
    main()
