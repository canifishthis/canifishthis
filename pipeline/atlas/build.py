"""Build + validate the stream graph. Run with the project venv:

    .venv/bin/python -m pipeline.atlas.build --gnis "Adams River" --out data/generated/atlas/adams
    .venv/bin/python -m pipeline.atlas.build --bbox 1282000 476000 1305000 508000 --out data/generated/atlas/chehalis
    .venv/bin/python -m pipeline.atlas.build --full --out data/generated/atlas/full   # whole province (heavy)

Produces (under --out): graph.pkl, graph.gpkg (streams / confluences / anchors layers for QGIS), and
summary.txt. The blue-line chains are built and used in memory only (P21: their 2.57 GB pickle had no reader).
"""

from __future__ import annotations

# (T1171) THE RECORDER FIRST, before any import below reads a file (importing `pipeline.common.curated` reads
# config.yaml): the atlas's code record (`graph.pkl.meta.json` `code`, `atlas.inputs.
# record_code`) is what this process imported, read and took from config.yaml. `_trace` is the standard library only.
if __name__ == "__main__":
    from pipeline import _trace as _rec
    _CODE_TRACE: tuple[str, bool] | None = _rec.start_own("atlas-code-", __file__)
    if _CODE_TRACE[1]:              # its own trace is scratch: removed at exit (a SIGKILL leaves it in $TMPDIR)
        import atexit as _atexit
        import shutil as _sh
        _atexit.register(_sh.rmtree, _CODE_TRACE[0], True)
else:
    _CODE_TRACE = None              # imported, not run: `main` records no code (it says so; the release refuses it)
from pipeline.common.utils import wsc as _wsc

import argparse
import json
from collections import Counter
from pathlib import Path

from pipeline.atlas.fwa import FWADataAccessor, get_area_polys, get_lake_wbk_kind, get_waterbody_polys, source_tree

from pipeline.atlas.graph.blk_chains import build_blk_chains, load_stream_fids
from pipeline.common.io.export_gpkg import export_graph_gpkg, export_lake_io, export_tributaries
from pipeline.atlas.graph.graph import build_section_geometries, build_stream_graph
from pipeline.atlas.graph.names import plain_name, resolve_names
from pipeline.atlas.graph.prune import SMALL_LOOP_TRIAL_M
from pipeline.common.io.serialize import write_artifact
from pipeline.atlas.splits.splits import load_split_defs
from pipeline.common.curated import CURATED, GENERATED, SOURCE


def get_wetland_wbks(fwa: FWADataAccessor, bbox=None) -> set[str]:
    """Every wetland WATERBODY_KEY, named or not. `get_wetland_names` returns only the GAZETTED ones,
    but curation names wetlands the gazetteer does not: Cheam Lake and Minnekhada Marsh are wetland
    polygons with all three GNIS_NAME fields null, named only by a `name_variants` entry. Minting was
    gated on the lake/manmade key set, so those never became nodes and their registry items resolved
    to nothing — the exact failure minting exists to prevent."""
    out: set[str] = set()
    if fwa.has_layer("wetlands"):
        # ATTRIBUTES ONLY. `columns=` narrows the attributes and says nothing about the
        # shapes, so this used to deserialise all 375,178 wetland polygons to read one key.
        gdf = fwa.get_layer("wetlands", columns=["WATERBODY_KEY"], bbox=bbox, geometry=False)
        out = {str(w) for w in gdf["WATERBODY_KEY"] if w}
    return out


def get_not_fishing_codes(fwa: FWADataAccessor, bbox=None) -> dict[str, str]:
    """{wbk: FEATURE_CODE} for every `manmade_waterbodies` polygon that is NOT FISHING WATER (T152,
    `fishing_water.NOT_FISHING_WATER`). Attributes only."""
    from pipeline.common.fishing_water import is_not_fishing
    if not fwa.has_layer("manmade_waterbodies"):
        return {}
    gdf = fwa.get_layer("manmade_waterbodies", columns=["WATERBODY_KEY", "FEATURE_CODE"], bbox=bbox, geometry=False)
    return {str(w): str(c).strip().upper() for w, c in zip(gdf["WATERBODY_KEY"], gdf["FEATURE_CODE"])
            if w and is_not_fishing(str(c or ""))}


def stamp_not_fishing(graph, codes: dict[str, str]) -> dict[str, int]:
    """Stamp `StreamNode.not_fishing` on each `lake:{wbk}` node `codes` names; returns {code: n}.
    Sorted, so the graph does not depend on the hash seed."""
    from dataclasses import replace
    got: dict[str, int] = {}
    for wbk in sorted(codes):
        nid = f"lake:{wbk}"
        node = graph.nodes.get(nid)
        if node is None:
            continue
        graph.nodes[nid] = replace(node, not_fishing=codes[wbk])
        got[codes[wbk]] = got.get(codes[wbk], 0) + 1
    return got


def get_all_waterbody_wbks(fwa: FWADataAccessor, bbox=None) -> set[str]:
    """Every WATERBODY_KEY in the province, across all three waterbody layers.

    Named or not, noded or not. A waterbody becomes a node when a stream is routed through it,
    and a wetland only when something names it — so 417,111 of them have no node, and a node is
    the only thing that carries `mus`. A zone regulation targets water by where it is, so those
    417,111 would be invisible to every zone rule. This is the set that has to be minted.
    """
    out: set[str] = set()
    for layer in ("lakes", "manmade_waterbodies", "wetlands"):
        if not fwa.has_layer(layer):
            continue
        gdf = fwa.get_layer(layer, columns=["WATERBODY_KEY"], bbox=bbox, geometry=False)
        out |= {str(w) for w in gdf["WATERBODY_KEY"] if w}
    return out




def get_lake_wsc(fwa: FWADataAccessor, bbox=None) -> dict[str, str]:
    """wbk -> the trimmed FWA_WATERSHED_CODE of the lake's OWN polygon (lakes + manmade).

    A lake's code is where FWA puts the lake, and it is not always the code of the streams routed
    through it: Seven Mile Lake is South Hawks Creek's (`100-394295-295494`) though a side channel of
    Dewar Lake's (`100-382626-…-061403`) is routed into it. `999-…` (FWA's "not on the network") is
    left out, so a lake with no code of its own falls back to its fids (`build_stream_graph`) or, if
    it has none, to its containing watershed (`basin_wsc`). A wbk spanning several polygon rows takes
    the code of the largest row that has one (2 of the 9 multi-row lakes disagree, each against a
    null on a sliver)."""
    from pipeline.common.utils.wsc import trim_wsc
    best: dict[str, tuple[float, str]] = {}
    for layer in ("lakes", "manmade_waterbodies"):
        if not fwa.has_layer(layer):
            continue
        gdf = fwa.get_layer(layer, columns=["WATERBODY_KEY", "FWA_WATERSHED_CODE", "AREA_HA"],
                            bbox=bbox, geometry=False)
        for wbk, code, area in zip(gdf["WATERBODY_KEY"], gdf["FWA_WATERSHED_CODE"], gdf["AREA_HA"]):
            if not wbk or _wsc.is_unknown(str(code or "")):
                continue
            w, a = str(wbk), float(area or 0.0)
            if w not in best or a > best[w][0]:
                best[w] = (a, trim_wsc(str(code)))
    return {w: c for w, (_a, c) in best.items() if c}


def _gnis_name_pairs(fwa: FWADataAccessor, layers, bbox=None) -> dict[str, tuple]:
    """wbk -> tuple of a waterbody's gazette ``(name, gnis_id)`` pairs across ``layers`` (GNIS_NAME/
    ID_1/2/3, non-null, positionally paired so NAME_i keeps its ID_i). GNIS_NAME_1/2 are accessor-
    normalized (null -> ""); GNIS_NAME_3/ID_3 are NOT in the prod STRING_COLUMNS (only 4 non-null
    province-wide) so may arrive as float NaN in a bbox subset -> cleaned locally. Only named
    waterbodies are returned. Shared by lakes/manmade (node names) and wetlands (registry names)."""
    cols = ["WATERBODY_KEY", "GNIS_NAME_1", "GNIS_NAME_2", "GNIS_NAME_3",
            "GNIS_ID_1", "GNIS_ID_2", "GNIS_ID_3"]

    def _clean(n) -> str:
        if n is None:
            return ""
        s = plain_name(str(n))
        return "" if s.lower() in ("", "nan", "none") else s

    def _cid(n) -> str:
        s = _clean(n)
        return str(int(float(s))) if s and s.replace(".", "").isdigit() else s

    # A wbk can span several polygon rows (e.g. Nechako Reservoir's reaches), each with
    # different GNIS names — UNION them so every gazette name of the waterbody is captured.
    acc: dict[str, list] = {}
    for layer in layers:
        if fwa.has_layer(layer):
            gdf = fwa.get_layer(layer, columns=cols, bbox=bbox, geometry=False)
            for row in gdf.itertuples():
                wbk = str(row.WATERBODY_KEY) if row.WATERBODY_KEY else ""
                if not wbk:
                    continue
                seen = acc.setdefault(wbk, [])
                for nm, gid in ((_clean(row.GNIS_NAME_1), _cid(row.GNIS_ID_1)),
                                (_clean(row.GNIS_NAME_2), _cid(row.GNIS_ID_2)),
                                (_clean(row.GNIS_NAME_3), _cid(row.GNIS_ID_3))):
                    if nm and (nm, gid) not in seen:
                        seen.append((nm, gid))
    return {w: tuple(v) for w, v in acc.items() if v}


def get_lake_names(fwa: FWADataAccessor, bbox=None) -> dict[str, tuple]:
    """wbk -> gazette ``(name, gnis_id)`` pairs for lakes/manmade (usually empty; ~96.7% of lakes are
    unnamed -> display falls back to a threading river name). The paired gnis id lets a lake node
    carry its gnis (like a stream) so gnis-keyed name variants / overrides resolve onto it."""
    return _gnis_name_pairs(fwa, ("lakes", "manmade_waterbodies"), bbox)


def get_wetland_names(fwa: FWADataAccessor, bbox=None) -> dict[str, tuple]:
    """wbk -> gazette ``(name, gnis_id)`` pairs for NAMED wetlands (marshes/ponds/sloughs). Wetlands
    are NOT graph nodes (streams overlay them), but named ones are regulated waterbodies a reg can
    target (e.g. Minnekhada Marsh, Jerry Sulina Park Pond) — so they enter the registry as
    ``kind='wetland'`` items keyed by wbk. The vast majority of the ~375k wetlands are unnamed and
    excluded here."""
    return _gnis_name_pairs(fwa, ("wetlands",), bbox)


def get_mu_polys(fwa: FWADataAccessor) -> dict:
    """WILDLIFE_MGMT_UNIT_ID -> full MU polygon (the fishing region-MU scheme reuses these).
    Loaded whole (only ~225 rows) so mu_boundary anchors get unclipped polygons for adjacency."""
    if not fwa.has_layer("wildlife_management_units"):
        return {}
    gdf = fwa.get_layer("wildlife_management_units", columns=["WILDLIFE_MGMT_UNIT_ID"])
    return {str(r.WILDLIFE_MGMT_UNIT_ID): r.geometry for r in gdf.itertuples()
            if r.WILDLIFE_MGMT_UNIT_ID and r.geometry is not None}




def bbox_from_gnis(fwa: FWADataAccessor, names: list[str], pad: float = 3000.0):
    gdf = fwa.get_features_by_attribute("streams", "GNIS_NAME", names)
    if gdf.empty:
        raise SystemExit(f"No streams matched GNIS_NAME in {names}")
    minx, miny, maxx, maxy = gdf.total_bounds
    return (minx - pad, miny - pad, maxx + pad, maxy + pad)


def resolve_node(graph, key: str):
    """Resolve a --tributaries-of key to a node_id: exact blk, then exact name, then substring.

    On a name match, prefer the mainstem (largest magnitude, then longest) so
    ``--tributaries-of "Adams River"`` lands on the whole river, not a short same-named reach.
    """
    if key in graph.nodes:
        return key
    lk = key.lower()
    exact = [n for n in graph.nodes.values() if (n.display_name or "").lower() == lk]
    partial = [n for n in graph.nodes.values() if lk in (n.display_name or "").lower()]
    cands = exact or partial
    if not cands:
        return None
    return max(cands, key=lambda n: (n.stream_magnitude or 0, n.length_m)).node_id


def summarize(chains, graph, fids, pruned_fids=None) -> str:
    from pipeline.common.models import WATERBODY_KINDS, NodeKind
    streams = [n for n in graph.nodes.values() if n.kind == NodeKind.stream]
    lakes = [n for n in graph.nodes.values() if n.kind in WATERBODY_KINDS]
    named = sum(1 for n in graph.nodes.values() if n.name_tuples)
    roots = [nid for nid in graph.nodes if not graph.down_adj.get(nid)]
    in_deg = {nid: len(graph.up_adj.get(nid, [])) for nid in graph.nodes}
    with_tribs = sum(1 for v in in_deg.values() if v)
    top = sorted(graph.nodes.values(), key=lambda n: in_deg[n.node_id], reverse=True)[:5]

    # Sanity: every edge references existing nodes; every fid maps to some node.
    bad_edge = sum(1 for e in graph.edges if e.from_node not in graph.nodes or e.to_node not in graph.nodes)
    covered = set()
    for n in graph.nodes.values():
        covered.update(n.member_fids)
    # a DELIBERATELY pruned braid loop is not a missing fid — the check exists to catch fids that
    # silently failed to reach the graph, not ones we chose to drop.
    missing_fids = len({f.fid for f in fids} - covered - set(pruned_fids or ()))
    multi_outlet = sum(1 for n in lakes if len(graph.down_adj.get(n.node_id, [])) > 1)

    lines = [
        f"nodes: {len(graph.nodes)}   stream pieces={len(streams)}  lakes={len(lakes)}",
        f"  with a name:            {named}",
        f"flow edges:               {len(graph.edges)}",
        f"  nodes with tributaries: {with_tribs}",
        f"  roots (drain out/clip): {len(roots)}",
        f"  multi-outlet lakes:     {multi_outlet}",
        "",
        f"INTEGRITY: edges w/ missing node={bad_edge}  fids w/o a node={missing_fids} "
        f"-> {'OK' if bad_edge == 0 and missing_fids == 0 else 'FAIL'}",
        "",
        "biggest confluences (node -> #tributaries in):",
    ]
    for n in top:
        lines.append(f"  {in_deg[n.node_id]:4d}  {n.node_id}  {n.display_name or '(unnamed)'}")
    lines.append("")
    lines.append("sample lake nodes (wbk -> name [through rivers]):")
    for n in lakes[:8]:
        lines.append(f"  {n.wbk}  {n.display_name or '(unnamed)'}  through={list(n.through_names)[:3]}")
    return "\n".join(lines)


_ADDED_STREAMS_JSON = CURATED.waters.added_streams
_ADDED_LAKES_GEOJSON = CURATED.waters.added_lakes
_DEFAULT_SPLITS = CURATED.waters.cuts


#: FWA wsc prefixes the OWNER has approved removing in favour of a city layer. EMPTY (owner 2026-10-29): every
#: FWA line stays; city lines only add names (labels) and the named streams FWA lacks. The old exclusion deleted
#: real creeks (Nelson Creek). Adding a prefix here is the owner's call, never a regeneration's.
OWNER_APPROVED_FWA_EXCLUDE: frozenset[str] = frozenset()


def _apply_fwa_exclude(fids: list, prefixes: list[str]) -> tuple[list, int]:
    """Drop FWA fids whose (already trimmed) WSC starts with any `fwa_exclude` prefix — the coarse FWA
    tributaries the municipal added-streams network supersedes. Returns (kept fids, dropped count).
    REFUSES a prefix the owner has not approved (`OWNER_APPROVED_FWA_EXCLUDE`)."""
    if not prefixes:
        return fids, 0
    unapproved = sorted(set(prefixes) - OWNER_APPROVED_FWA_EXCLUDE)
    if unapproved:
        raise SystemExit("atlas build: added_streams.json `fwa_exclude` removes FWA lines the owner has not approved "
                         f"({', '.join(unapproved)}); every FWA line stays (owner 2026-10-29) — regenerate the "
                         "artifact (build_dataset) or have the owner add them to OWNER_APPROVED_FWA_EXCLUDE")
    kept = [f for f in fids if not _wsc.has_prefix(f.wsc, prefixes)]
    return kept, len(fids) - len(kept)


def _refuse_fwa_code_collisions(streams: list[dict], fwa_fids: list, *, whole_province: bool) -> None:
    """(T1246) REFUSE the build when a city line holds an FWA line's watershed code (the atlas would file the city creek
    as a part of that FWA water: Turner Creek under Noons Creek), naming each line. ``fwa_fids`` = the FWA lines only
    (before the added fids join them). The stored curated file is what the atlas reads, so this is the check that
    matters; the generator runs its twin."""
    from pipeline.atlas.waters.added_streams.validate import fwa_code_collisions
    bad = fwa_code_collisions(streams, ((f.wsc, f.blk) for f in fwa_fids), whole_province=whole_province)
    if bad:
        raise SystemExit("atlas build: added_streams.json holds city lines on FWA watershed codes (T1246):\n  "
                         + "\n  ".join(bad))


def _streams_in_bbox(streams: list[dict], bbox) -> list[dict]:
    """Keep added streams with a vertex inside ``bbox`` (EPSG:3005) PLUS their added-receiver ancestors, so a
    bbox-limited build doesn't add another region's streams as orphans, yet never severs an added->added chain
    at the bbox edge (a kept tributary always keeps the mainstem it drains into). ``bbox`` None keeps all."""
    if bbox is None:
        return streams
    minx, miny, maxx, maxy = bbox
    by_blk = {str(s["blk"]): s for s in streams}
    keep: dict[str, dict] = {}
    stack = [s for s in streams
             if any(minx <= x <= maxx and miny <= y <= maxy
                    for seg in s["segments"] for x, y in seg["coords3005"])]
    while stack:
        s = stack.pop()
        if str(s["blk"]) in keep:
            continue
        keep[str(s["blk"])] = s
        if s.get("receiver_kind") == "added":            # follow the mainstem it drains into
            r = by_blk.get(str(s["receiver_blk"]))
            if r is not None:
                stack.append(r)
    return list(keep.values())


def _added_name_variant_entries(variants: list[dict]) -> list[dict]:
    """Convert the artifact's flat name variants ({kind,name,target_blk,target_gnis}) to apply_name_variants
    entries (a municipal/FWA name aliased onto the blk it belongs to)."""
    from pipeline.common.name_sources import CITY_LABELS
    out = []
    for v in variants:
        if not v.get("name"):
            continue
        city = v.get("source") or ""
        if v.get("kind") == "excluded_fwa":
            # T224: the removed FWA reach's OWN gazetted name, kept on the stream that replaced it — official
            nm = {"name": v["name"], "source": "gazette", "note": "added:excluded_fwa",
                  **({"source_ref": f"gnis:{v['target_gnis']}"} if v.get("target_gnis") else {})}
        elif city == "osm":
            # T222: a stream taken from OpenStreetMap (data/source/osm/streams.geojson), never official
            nm = {"name": v["name"], "source": "osm", "note": f"added:{v.get('kind', '')}",
                  "source_label": "OpenStreetMap", "source_ref": "data/source/osm/streams.geojson"}  # path-label: provenance written into the registry, never opened
        elif city == "manual":
            # T806: a channel drawn by hand (data/curated/waters/manual_streams.geojson) carries the name of the water
            # it continues; today Sheldens Creek, whose only source is DFO's salmon regulations (never official)
            nm = {"name": v["name"], "source": "dfo", "note": f"added:{v.get('kind', '')}",
                  "source_label": "DFO salmon regulations", "source_ref": "data/curated/waters/manual_streams.geojson"}  # path-label: provenance written into the registry, never opened
        else:
            # T224: a city's name (its own minted stream, or an FWA line it maps): the city layer, never official
            nm = {"name": v["name"], "source": "municipal", "note": f"added:{v.get('kind', '')}",
                  "source_label": CITY_LABELS.get(city, "Municipal stream layer"),
                  **({"source_ref": f"data/source/{city}"} if city else {})}  # path-label: provenance written into the registry, never opened
        out.append({"target": {"blk": str(v["target_blk"]), "gnis_id": str(v.get("target_gnis") or "")},
                    "names": [nm]})
    return out




def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    ap = argparse.ArgumentParser()
    # (T1333) THE SOURCE TREE every layer is read from (`SOURCE.under(DIR)`: the mini release builds from an invented
    # one, T667 slice 8); default: the configured source root. A missing file or layer is refused naming its fetch.
    ap.add_argument("--source", default=None, metavar="DIR",
                    help="the source tree the layers are read from (default: the configured source root)")
    # ON by default: an unnamed anabranch is not a water any regulation names, and leaving the loops
    # in is what makes a big braided river a hairball of 330 channels all displaying as one name.
    # A NAMED channel and a dead-end channel are never removed either way.
    ap.add_argument("--no-simplify-braids", dest="simplify_braids", action="store_false",
                    help="keep braid loops that a TRIBUTARY flows into. By default they are removed "
                         "and the tributary's mouth is re-homed onto the loop's downstream exit, "
                         "trading ~16k anabranch pieces for ~10k approximate confluences.")
    ap.set_defaults(simplify_braids=True)
    ap.add_argument("--bbox", nargs=4, type=float, metavar=("MINX", "MINY", "MAXX", "MAXY"))
    ap.add_argument("--gnis", help="comma-separated GNIS_NAME(s); bbox derived from them")
    ap.add_argument("--full", action="store_true", help="whole province (no bbox; heavy)")
    ap.add_argument("--splits", help="path to a splits.json to overlay as an anchors layer "
                    f"(default: the checked-in {_DEFAULT_SPLITS.name})")
    ap.add_argument("--no-splits", action="store_true",
                    help="build with NO curated splits. Almost never what you want — every "
                         "'downstream of the bridge' regulation stops resolving.")
    ap.add_argument("--border", action="store_true",
                    help="split cross-border BLKs at the BC outline + flag out-of-BC pieces "
                         "(auto-on with --full; off for small inland bboxes to stay fast)")
    ap.add_argument("--no-border", action="store_true",
                    help="force-skip the border stage even under --full (the bc_outline WMU union + "
                         "cross-border split is slow; irrelevant to registry item names/MUs)")
    ap.add_argument("--name-variants", help="path to a compiled name_variants.json")
    ap.add_argument("--added-streams", default=None,
                    help="path to a frozen added_streams.build.json (default: the packaged one)")
    ap.add_argument("--write-gpkg", action="store_true",
                    help="also write graph.gpkg (4.7 GB, ~40%% of the build). OFF BY "
                         "DEFAULT: it is a CURATION artifact — QGIS, the dossier tool, the "
                         "review backend — and nothing downstream reads it. Pass it when "
                         "you are about to curate.")
    ap.add_argument("--no-gauge-splits", action="store_true",
                    help="do not section rivers at their hydrometric stations")
    ap.add_argument("--max-section-km", type=float, default=25.0, metavar="KM",
                    help="cap section length: any section longer than this is cut at its "
                         "interior tributary confluences until it fits (default 25). A cut "
                         "lands where the river's drainage actually changes, so each piece "
                         "gets its own catchment, donor panel and colour — see "
                         "pipeline/atlas/splits/length_splits.py for the measured cost of "
                         "each setting. 0 disables the stage.")
    ap.add_argument("--added-lakes", help="path to an added_lakes.geojson (default: the packaged one)")
    ap.add_argument("--no-added-lakes", action="store_true",
                    help="skip the curated non-FWA lake polygons (see pipeline/atlas/waters/added_lakes)")
    ap.add_argument("--no-added-streams", action="store_true",
                    help="skip merging the minted municipal added-streams dataset (on by default)")
    ap.add_argument("--tributaries-of", metavar="NAME|BLK",
                    help="export the upstream tributary walk of this node as a 'tributaries' layer of "
                         "graph.gpkg (turns on --write-gpkg)")
    ap.add_argument("--lakes", action="store_true",
                    help="export lake inlet/outlet points as a 'lake_io' layer of graph.gpkg (turns on "
                         "--write-gpkg)")
    ap.add_argument("--no-leaf-prune", action="store_true",
                    help="keep unnamed headwater capillaries. The leaf prune removes ~9%% of "
                         "stream vertices and is the switch to reach for first if water is "
                         "missing from the map; see pipeline/atlas/graph/leaf_prune.py.")
    # T1242 (owner 2026-11-27, ruling E31, ON by default): remove the river's own braid loops that no creek flows into,
    # any size (`prune.small_loops`, `SMALL_LOOP_CREEKS = "keep"`). Kept: the curated `waters/loop_exemptions.json`,
    # loops that touch a lake, loops a cut / tidal limit / gauge / owner call is placed on, partial blue lines
    # (`prune.loop_keeps`). Loops a creek flows into are never touched (T1260).
    ap.add_argument("--drop-small-loops", type=float, default=float("inf"), metavar="METRES",
                    help="remove creek-less braid loops whose every point lies within METRES of the main line "
                         f"(default 'inf' = any size, ruling E31; the first trial used {SMALL_LOOP_TRIAL_M:.0f})")
    ap.add_argument("--keep-small-loops", dest="drop_small_loops", action="store_const", const=None,
                    help="keep every braid loop (the map before T1242; for comparisons only)")
    ap.add_argument("--out", default=str(GENERATED.build("validate")))
    ap.add_argument("--force", action="store_true",
                    help="build INTO an atlas a shipped bundle or tile set was cut from. Never what "
                         "you want: its handle table is what they key sections by. Build to a new "
                         "--out and promote it (pipeline.atlas.promote).")
    args = ap.parse_args(argv)
    # (T1713, facts-7) both write a layer INTO graph.gpkg: without it the build died at its very end
    args.write_gpkg = args.write_gpkg or bool(args.tributaries_of) or args.lakes
    return args


def _refuse_promoted(args: argparse.Namespace) -> None:
    # A PROMOTED ATLAS IS IMMUTABLE (`vintage.promoted_atlas`): refuse to rewrite the handle table
    # under the artifacts that ship.
    from pipeline.common.vintage import promoted_atlas as _promoted
    _carrier = _promoted(Path(args.out), GENERATED.tiles, GENERATED.bundle / "bundle.sqlite")
    if _carrier and not args.force:
        raise SystemExit(
            f"refusing to build into {args.out}: {_carrier} carries its section handle digest, so "
            f"rebuilding it would change the handle table under a shipped artifact.\n"
            f"  Build to a new directory and promote it:\n"
            f"    python -m pipeline.atlas.build --full --out {args.out}_next\n"
            f"    python -m pipeline.atlas.promote {args.out}_next\n"
            f"  (--force overrides, if you really mean to orphan what ships)")


def _bbox(args: argparse.Namespace, fwa: FWADataAccessor):
    """The build's extent: None for the province, else from --gnis or --bbox."""
    if args.full:
        return None
    if args.gnis:
        bbox = bbox_from_gnis(fwa, [n.strip() for n in args.gnis.split(",")])
        print(f"bbox from GNIS {args.gnis!r}: {bbox}")
        return bbox
    if args.bbox:
        return tuple(args.bbox)
    raise SystemExit("provide --gnis, --bbox, or --full")


class _Build:
    """What the phases hand on. Each phase's docstring names the fields it reads and writes;
    the ones set here are the defaults a phase may leave untouched (a flag turned it off)."""

    def __init__(self, args: argparse.Namespace, fwa: FWADataAccessor, bbox) -> None:
        import time as _time
        self.args, self.fwa, self.bbox = args, fwa, bbox
        self.out = Path(args.out)
        self._clock = _time.perf_counter
        self._t0 = self._prev = self._clock()
        self.timings: list[tuple[str, float]] = []
        self.splits = None              # curated + gauge split defs (gauge_cuts)
        self._owners: list = []         # T1259: waters/line_owners.json (build_graph)
        self.splits_doc = None          # the splits.json document read now: its anchors are recorded (T133)
        self.matches_sha = None         # the gauge match file's digest, when the build cuts at gauges
        self.cuts_sha = None            # the digest of the gauge cut set made from it (T159)
        self.area_polys = None          # rule-scoped area polygons (cut_curated, when a split names one)
        self.applied_splits: list = []
        self.missed_splits: list = []       # resolved, but no boundary could be cut there (`split_graph_at(missed=)`)
        self.braid_sweep = None         # the braid sweep judged before the curated cuts (cut_curated)
        self.braid_swept: list = []     # the points it judged; cut_braids re-homes and reports against them
        self.area_defs: list = []
        self.wetland_basins: dict[str, str] = {}   # {named wetland node: watershed code}, given once the registry says marsh
        self.catalog_polys: dict[str, dict] = {}   # {area_def id: {name: polygon}} for the lazy catalog
        self.clean_inside: dict[str, dict] = {}
        self.straddles: dict[str, dict] = {}     # T1474: {unit area id: {blk: [(a, b)]}} (`_cut_straddles`)
        self.crossings: dict | None = None       # T1474: {blk: top of its mouth crossing}, read once
        self.mu_straddles: dict[str, dict] = {}  # T1474 review: {MU id: {blk: [(a, b)]}} (`_cut_mu_straddles`)
        self.clean_pending: list = []   # T1199: the closure areas cut_areas loaded, for cut_closure_areas
        self.tidal_limits: list = []    # T326: waters/tidal_limits.json (gauge_cuts)
        self.tidal_ids: dict = {}       # {blk: id} of every mouth alias and tidal cut (`tidal.ids`)
        self.tidal_placed: dict = {}    # {blk: where each mouth alias went} (alias_tidal_mouths)
        self.input_hashes: dict = {}    # T547: {input key: digest} (`atlas.inputs`), set by main before any read
        self.city_mouths: list = []     # T1246: the added city creeks' own tidal mouths (load_fwa), for their Areas

    def tick(self, label: str) -> None:
        now = self._clock()
        self.timings.append((label, now - self._prev))
        self._prev = now
        print(f"    [{label}: {self.timings[-1][1]:.1f}s]")


def _keep_timings(out: Path, timings: list) -> None:
    """(T1409) every atlas build's step times, one line each, so a step that got slower shows: T1242's braid loops
    added ~7 min on 2026-11-27 and no run said so. Kept only when `pipeline build` names the place (BUILD_TIMES_DIR,
    beside its manifest: `atlas-timings.tsv`); a test or the mini chain names none and nothing is written (a file
    beside the build folder broke the mini chain's twice-alike check). Columns: when, build folder, step, seconds."""
    import datetime
    import os
    where = os.environ.get("BUILD_TIMES_DIR")
    if not where:
        return
    when = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
    with open(Path(where) / "atlas-timings.tsv", "a", encoding="utf-8") as fh:
        fh.writelines(f"{when}\t{out.name}\t{label}\t{secs:.1f}\n" for label, secs in timings)


def main(argv: list[str] | None = None) -> None:
    """THE ORCHESTRATOR: FWA + curated inputs -> graph -> sections -> registry -> sidecars, one
    named phase at a time. The order is load-bearing; each phase says why it sits where it does."""
    args = _parse_args(argv)
    from pipeline.atlas import inputs as _inputs
    _refuse_promoted(args)
    fwa = FWADataAccessor(source_tree(args.source))
    b = _Build(args, fwa, _bbox(args, fwa))
    # T547: a digest of every curated input, taken BEFORE any is read (an edit made during the build is not recorded as
    # built); written with graph.pkl (`graph.pkl.meta.json` `input_hashes`), checked by `pipeline release`
    b.input_hashes = _inputs.digests(_inputs.build_paths(args))
    git_at_start = _inputs.git_state()              # (T1171) the commit it is built from, with the input digests
    _inputs.clear_complete(args.out)                # T547 §4: a build that dies here leaves no marker
    try:
        load_fwa(b)
        build_graph(b)
        add_waters(b)
        gauge_cuts(b)       # (T1242) before the prune: the creek-less loop pass resolves the cuts to keep their loops
        prune_graph(b)
        sectionize(b)
        build_registry(b)
        if getattr(b, "area_gate", None) is not None:   # (T1493 A5) the area-cut gate's child: its words, its verdict
            b.area_gate.join()
    except BaseException:   # (T1493 A5) a build that fails before the join leaves no child behind
        if getattr(b, "area_gate", None) is not None:
            b.area_gate.cancel()
        raise
    b.area_gate = None
    write_graph(b)          # T678 plan 5: after the registry, so graph.pkl carries the tidal owner on its nodes
    write_sidecars(b)
    # (T1171) every module, code file and config value is read by now; `pipeline release` refuses an atlas whose code
    # moved since, as it refuses one behind a curated input
    rec = _inputs.record_code(b.out, Path(_CODE_TRACE[0]) if _CODE_TRACE else None, git_at_start)
    git = rec.get("git") or {}
    at = f", at {git['commit'][:12]}{' (with uncommitted edits)' if git['dirty'] else ''}" if git else ""
    print(f"  code recorded: {len(rec['modules'])} modules, {len(rec['reads'])} code files, {len(rec['packages'])} "
          f"packages, {len(rec['config'])} config values{at}" if "modules" in rec
          else f"  code NOT recorded ({rec['unrecorded']}): `pipeline release` refuses this atlas — rebuild it")
    _inputs.write_complete(b.out, b.input_hashes)   # T547 §4: LAST — promote refuses a candidate without it


#: (T1493 step 13) item pins are cut in this many threads: each item's union and point are its own, shapely lets the
#: GIL go, and the pins are written in the registry's order whatever the threads finish in
PIN_THREADS = 4


def _item_pin(it, geoms: dict):
    """(item id, [x, y]) of one registry item's representative point, None for an item with no id or no geometry."""
    iid = getattr(it, "id", None) or (it.get("id") if isinstance(it, dict) else None)
    secs = getattr(it, "section_ids", None)
    if secs is None and isinstance(it, dict):
        secs = it.get("section_ids") or ()
    parts = [geoms[n] for n in (secs or ()) if geoms.get(n) is not None and not geoms[n].is_empty]
    if not iid or not parts:
        return None
    from shapely.ops import unary_union
    g = parts[0] if len(parts) == 1 else unary_union(parts)
    pt = g.representative_point()
    return iid, [round(pt.x, 2), round(pt.y, 2)]


def item_pins(registry, geoms: dict, threads: int = PIN_THREADS) -> dict[str, list[float]]:
    """item_id -> [x, y] (BC Albers, 2 dp), in the registry's order; a later item with the same id overwrites, as the
    one loop did."""
    from concurrent.futures import ThreadPoolExecutor
    items = list(registry.values() if isinstance(registry, dict) else registry)
    pins: dict[str, list[float]] = {}
    with ThreadPoolExecutor(max_workers=max(1, threads)) as pool:
        for got in pool.map(lambda it: _item_pin(it, geoms), items):
            if got is not None:
                pins[got[0]] = got[1]
    return pins


def load_fwa(b: _Build) -> None:
    """LOAD: the FWA lakes and stream fids in the extent, plus the curated lakes and the municipal
    added streams merged into them.

    Reads: args, fwa, bbox. Writes: lake_kind, lake_names, lake_wsc, fids, added_lake_polys,
    added_lake_parts, add_specs, add_nv, city_mouths."""
    args, fwa, bbox = b.args, b.fwa, b.bbox
    _tick = b.tick
    print("loading lake/manmade waterbody keys ...")
    lake_kind = get_lake_wbk_kind(fwa, bbox)
    lake_names = get_lake_names(fwa, bbox)
    lake_wsc = get_lake_wsc(fwa, bbox)
    print(f"  {len(lake_kind)} lake/manmade wbks ({len(lake_names)} named)")

    print("loading stream fids ...")
    fids = load_stream_fids(fwa.tree, bbox=bbox)
    print(f"  {len(fids)} fids")
    # T2205: a lake that is gone, with a creek still drawn through it: the creek's again, before any pass reads the lake's key
    from pipeline.atlas.splits import sea_shapes as _sea
    from pipeline.atlas.waters import not_water as _nw
    creeks = _nw.to_creek(fids, lake_kind, _sea.load(CURATED.waters.not_water, _nw.FORMAT, "not water"), strict=bbox is None)
    print(f"  not water: {sum(creeks.values())} line(s) through {len(creeks)} lake(s) that are gone given to their creek: {', '.join(sorted(creeks)) or '-'}")
    from pipeline.atlas.graph.lake_lines import give_to_their_lake
    given = give_to_their_lake(fids, lake_kind, lambda wbks: get_waterbody_polys(fwa, wbks, bbox))
    print(f"  (T1848) {sum(given.values())} line(s) drawn through {len(given)} lake(s) carried another key: "
          + ", ".join(f"{' / '.join(nm for nm, _g in lake_names.get(w, ())) or 'unnamed'} (wbk {w}, {n})" for w, n in given.most_common()))

    # Curated lake polygons the FWA waterbody layer is missing (Redsand Lake). MUST run before
    # build_blk_chains: the whole mechanism is re-stamping FidRow.wbk inside each polygon, and the
    # chain/graph passes below are already what read that field — a fid carrying a lake wbk is given
    # to the lake node and BREAKS the stream run there, which is what cuts the stream and mints the
    # `lake:{wbk}` boundary a regulation binds to. See pipeline/atlas/waters/added_lakes/README.md.
    added_lake_polys: dict = {}
    #: {part wbk: parent wbk} — the relation `registry.add_lake_parts` writes onto the registry
    added_lake_parts: dict[str, str] = {}
    if not args.no_added_lakes:
        from pipeline.atlas.waters.added_lakes.ingest import merge as _merge_lakes
        _alp = Path(args.added_lakes) if args.added_lakes else _ADDED_LAKES_GEOJSON
        _rep = _merge_lakes(fids, lake_kind, lake_names, added_lake_polys, _alp,
                            lake_wsc=lake_wsc)
        added_lake_parts = dict(_rep.get("part_of") or {})
        if _rep["lakes"]:
            print(f"  + {_rep['lakes']} curated lake polygon(s) from {_alp.name}: "
                  + ", ".join(f"{n!r} (wbk {w}, {len(_rep['claimed'].get(w, []))} fid(s) claimed)"
                              for w, n in _rep["names"].items()))

    # Merge the frozen, vetted municipal added-streams dataset (on by default): remove the FWA blue lines it
    # supersedes (fwa_exclude), then add its synthetic fids so the SAME blk-chain / graph / geometry passes below
    # ingest them as first-class streams. Connectors (added stream -> receiver) and name variants are applied
    # after the graph is built. See pipeline/atlas/waters/added_streams.
    add_specs: list = []
    add_nv: list[dict] = []
    if not args.no_added_streams:
        from pipeline.atlas.waters.added_streams.build_dataset import to_graph_inputs
        asp = Path(args.added_streams) if args.added_streams else _ADDED_STREAMS_JSON
        data = json.loads(asp.read_text(encoding="utf-8"))
        add_streams = _streams_in_bbox(data["streams"], bbox)
        add_fids, add_specs = to_graph_inputs(add_streams)
        fids, n_excl = _apply_fwa_exclude(fids, data.get("fwa_exclude", []))
        _refuse_fwa_code_collisions(add_streams, fids, whole_province=bbox is None)
        fids += add_fids
        add_nv = data.get("name_variants", [])
        from pipeline.atlas.splits.pfma_drainage import city_tidal_mouths
        b.city_mouths = city_tidal_mouths(add_streams)     # T1246: each takes the Area its own mouth lies in
        print(f"  added streams: -{n_excl} superseded FWA fids, +{len(add_fids)} added fids, "
              f"{len(add_specs)} connectors, {len(add_nv)} name variants")
    _tick("load fids + lakes")
    b.lake_kind = lake_kind
    b.lake_names = lake_names
    b.lake_wsc = lake_wsc
    b.fids = fids
    b.added_lake_polys = added_lake_polys
    b.added_lake_parts = added_lake_parts
    b.add_specs = add_specs
    b.add_nv = add_nv


def build_graph(b: _Build) -> None:
    """GRAPH: blk chains + names, the stream graph (lakes as nodes), its geometry sidecar, and each
    added stream wired to its receiver.

    Reads: args, fids, lake_kind, lake_names, lake_wsc, add_specs, add_nv. Writes: _nv_all (the curated
    name variants), chains, graph, geoms."""
    fids, lake_kind, lake_names, lake_wsc, add_specs = b.fids, b.lake_kind, b.lake_names, b.lake_wsc, b.add_specs
    _tick = b.tick
    print("building blk chains + names ...")
    # the curated variants are read HERE (not in add_waters) because the names step needs their blks: a
    # channel curation names is not unnamed, so the T497 connection rule leaves it to its curated water
    from pipeline.atlas.graph.names import load_name_variants
    from pipeline.atlas.graph.prune import nv_blks
    b._nv_all = (load_name_variants(b.args.name_variants or CURATED.waters.name_variants)
                 + _added_name_variant_entries(b.add_nv))
    # (T1259) the line owners: blue lines curation gives to another water — named, so the naming leaves them alone
    from pipeline.atlas.graph.names import line_owner_blks, load_line_owners
    b._owners = load_line_owners(CURATED.waters.line_owners)
    chains = resolve_names(build_blk_chains(fids, lake_kind), fids,
                           curated_blks=nv_blks(b._nv_all) | line_owner_blks(b._owners))

    print("building stream graph (lakes as nodes) ...")
    graph = build_stream_graph(chains, fids, lake_kind, lake_names, lake_wsc=lake_wsc)
    print("building geometry sidecar ...")
    geoms = build_section_geometries(chains, fids, lake_kind)
    if add_specs:                                   # wire each added stream to its receiver at the confluence
        from pipeline.atlas.waters.added_streams.ingest import attach_connectors
        cr = attach_connectors(graph, geoms, add_specs)
        print(f"  added-stream connectors: {cr['added']} edges ({cr['skipped']} skipped)")
    _tick("blk-chains + graph + geometry")
    b.chains = chains
    b.graph = graph
    b.geoms = geoms


def add_waters(b: _Build) -> None:
    """WATERS: the whole-feature name variants, then a node for every waterbody no stream runs
    through (named first, then every remaining polygon), basin codes and not-fishing stamps.

    Reads: args, fwa, bbox, graph, lake_kind, lake_names, lake_wsc, add_nv, added_lake_polys, _nv_all.
    Writes: _nv_reach (the reach-qualified variants, applied after the cuts),
    wetland_names, wb_polys (every waterbody outline, curated lakes included)."""
    args, fwa, bbox, graph, lake_kind, lake_names, lake_wsc, add_nv, added_lake_polys = b.args, b.fwa, b.bbox, b.graph, b.lake_kind, b.lake_names, b.lake_wsc, b.add_nv, b.added_lake_polys
    _tick = b.tick
    # Braid loops carry no tributary, no name and no possible regulation; they only make a reach
    # ambiguous ("is this channel above or below the cut" has no answer when it is attached at both
    # ends). Pruned BEFORE the border/split stages so nothing is ever cut onto a piece we then drop.
    # NAME FIRST, then prune. The prune decides what to keep by asking whether a channel carries a
    # name of its own, so it has to be asked AFTER the names exist. Running the variants late meant it
    # was asked too early: a curated channel still looked anonymous and was deleted before it could be
    # named — which is how all four blue lines of Seabird Island North Side Channel once vanished. The
    # fix for that was `protected_blks`, a list of blks the prune must not touch: a patch over the
    # ordering rather than the ordering.
    #
    # Only 7 of 3,663 variants actually need the splits (they name a REACH by measure and must land on
    # a section boundary). The other 3,656 name a whole blk, waterbody, gnis or watershed code and can
    # be applied the moment the graph exists. So the pass is split in two, and `protected_blks` goes.
    from pipeline.atlas.graph.names import apply_name_variants, load_name_variants
    # T224's mined names (city layers, OSM, ECCC…) are NOT graph names (owner 2026-10-28): a name the owner
    # accepted from a mined source is a display/search LABEL only. On a graph node it changed what the braid
    # prune keeps (409 braid pieces kept), which item a feature joins (a named ditch stayed in its river's
    # item: the Quinsam diversion headpond) and what a slough absorbs (an unnamed lake polygon became the
    # "Silverstream Slough" stream). So they are attached to the finished registry instead
    # (`registry.mined.add_mined_names`), never to the graph.
    b._mined = load_name_variants(CURATED.waters.found_names)
    _nv_all = b._nv_all                       # read in build_graph (the names step needs its blks)
    _nv_reach = [e for e in _nv_all if e.get("reach") or (e.get("target") or {}).get("reach")]
    _nv_now = [e for e in _nv_all if e not in _nv_reach]
    if _nv_now:
        n = apply_name_variants(graph, _nv_now)
        print(f"  named {len(_nv_now)} variant entries before the prune -> {n} node attachments")
    # (T1259) the line owners, at the same step and by the same mechanism (the water's own name tuple, its gnis)
    from pipeline.atlas.graph.names import apply_line_owners, owners_in_graph
    if b.bbox is not None:      # (T1253) a small build has only the lines inside its box
        b._owners = owners_in_graph(graph, b._owners)
    n = apply_line_owners(graph, b._owners, _nv_all)
    print(f"  line owners: {len(b._owners)} entr(ies) -> {n} piece(s) named to their water")
    # A waterbody becomes a graph node because stream fids pass THROUGH it. Two kinds of named,
    # regulated water therefore never got one: ISOLATED waters with no stream connection at all
    # (Frazer Lake, Hall Road Pond, Kinglet Lake) and OVERLAID ones where a stream crosses the polygon
    # but the polygon is a wetland/marsh, so the fids record it in `member_wbks` and the waterbody
    # itself is never noded (Cheam Lake, Minnekhada Marsh). Both left their registry item with an empty
    # `section_ids`, so `op=whole` resolved against an empty universe and the rule silently bound
    # nothing — on waters people fish, several of them closures.
    #
    # Mint here, once the curated names are known (they are what makes an FWA-unnamed water matchable
    # at all). Gazetted lakes/manmade + gazetted wetlands + curation-only names, in that precedence:
    # a wbk already noded, or already minted by an earlier source, is skipped.
    from pipeline.atlas.graph.names import mint_waterbody_nodes
    from pipeline.common.models import NameSource
    wetland_names = get_wetland_names(fwa, bbox)
    # Curation-only names, split by which layer the polygon lives in so each gets the right node kind.
    _wet_wbks = get_wetland_wbks(fwa, bbox)
    _curated, _curated_wet = {}, {}
    for _e in _nv_all:
        _nm = next((n.get("name") for n in (_e.get("names") or []) if n.get("name")), "")
        if not _nm:
            continue
        for _w in ((_e.get("target") or {}).get("wbks") or []):
            _w = str(_w)
            if _w in lake_kind:
                _curated.setdefault(_w, ((_nm, ""),))
            elif _w in _wet_wbks:
                _curated_wet.setdefault(_w, ((_nm, ""),))
    from pipeline.common.models import NodeKind as _NK
    _iso = (mint_waterbody_nodes(graph, lake_names, NameSource.gazette, wsc_of=lake_wsc)
            + mint_waterbody_nodes(graph, wetland_names, NameSource.gazette, _NK.wetland)
            + mint_waterbody_nodes(graph, _curated, NameSource.override, wsc_of=lake_wsc)
            + mint_waterbody_nodes(graph, _curated_wet, NameSource.override, _NK.wetland))
    if _iso:
        print(f"  minted {_iso} named waterbody node(s) — no stream runs through them")

    # EVERY REMAINING WATERBODY. A zone regulation targets water by WHERE IT IS, not by what it
    # is called, so an unnamed pond in a management unit with a spring closure is closed. Only a
    # node carries `mus`, so an unnamed waterbody with no node is invisible to every zone rule —
    # 417,111 of them province-wide, which is most of the small water people actually fish.
    # Minted edgeless (nothing flows through them) and given their FWA polygon as sidecar
    # geometry, so the membership passes below and the tile exporter both read ONE source.
    _all_wbks = get_all_waterbody_wbks(fwa, bbox)
    # T1808: but not a polygon that is no water to fish (a swimming pool, a filled pond), each on the owner's word
    from pipeline.atlas.splits import sea_shapes as _sea
    from pipeline.atlas.waters import not_water as _nw
    _none = _sea.load(CURATED.waters.not_water, _nw.FORMAT, "not water")
    _all_wbks = _nw.leave_out(_all_wbks, graph, _none, strict=bbox is None,
                              named=[w for e in _nv_all for w in (e.get("target") or {}).get("wbks") or ()])
    print(f"  not water: {len(_none)} polygon(s) of the Freshwater Atlas left out: {', '.join(sorted(_none)) or '-'}")
    # Load every waterbody polygon ONCE. It is needed three times over: to mint the missing
    # nodes, to give the membership passes something to test, and as the shape the tiles draw.
    wb_polys = get_waterbody_polys(fwa, _all_wbks, bbox)
    # AND THE CURATED ONES, HERE, so there is genuinely one source.
    #
    # `added_lake_polys` was merged into a LOCAL dict for the area-membership pass and
    # nowhere else, under a comment reading "a curated lake draws + gets MUs like any
    # other". It got the MUs. It never drew: `waterbody_polys.pkl` is written from
    # `wb_polys` alone, so the six curated lakes reached the bundle as items you could
    # search and tap, and the lake layer had no polygon for any of them. A water that is
    # findable everywhere except on the map is the hardest kind of missing to notice.
    wb_polys.update(added_lake_polys)
    _todo = {w for w in _all_wbks if f"lake:{w}" not in graph.nodes}
    if _todo:
        _wet = get_wetland_wbks(fwa, bbox)
        _n = 0
        # SORTED (BOUND round, 2026-10-06): `_todo` is a set of wbk strings, and minting in its
        # order made graph.nodes' order — and with it every registry item's section list — follow
        # PYTHONHASHSEED (482 area items differed between two builds of identical inputs).
        for _w in sorted(_todo):
            _pl = wb_polys.get(_w)
            if _pl is None or _pl.is_empty:
                continue
            _kind = _NK.wetland if _w in _wet else _NK.lake
            mint_waterbody_nodes(graph, {_w: ()}, NameSource.gazette, _kind, allow_unnamed=True,
                                 wsc_of=lake_wsc)
            _n += 1
        print(f"  minted {_n} unnamed waterbody node(s) so zone rules can reach them")
    # A LAKE FWA CODES `999` (not on its network) sits on the land of a named watershed all the
    # same, and "watershed" in the book is that land (p80). Give each the code of the smallest FWA
    # named watershed containing it, as `basin_wsc` — membership only, never hydrology. See
    # `registry.basins.derive_basin_wsc`.
    if fwa.has_layer("named_watersheds"):
        from pipeline.atlas.registry.basins import derive_basin_wsc
        from pipeline.common.utils.wsc import trim_wsc as _trim
        _ws = fwa.get_layer("named_watersheds", columns=["FWA_WATERSHED_CODE", "AREA_HA"], bbox=bbox)
        _bc = derive_basin_wsc(graph, wb_polys, (
            (_trim(str(c or "")) if not _wsc.is_unknown(str(c or "")) else "", a, g)
            for c, a, g in zip(_ws["FWA_WATERSHED_CODE"], _ws["AREA_HA"], _ws.geometry)), held=b.wetland_basins)
        print(f"  basin_wsc: {_bc['given']:,} of {_bc['codeless_lakes']:,} lakes with no FWA code "
              f"lie in a named watershed")
    # NOT FISHING WATER (T152): sewage settling basins, mine tailing ponds and dumps are minted
    # like any polygon (a creek may run through one), then stamped from their FEATURE_CODE — the
    # one place the fact is decided (`pipeline.common.fishing_water`).
    _nf = stamp_not_fishing(graph, get_not_fishing_codes(fwa, bbox))
    print(f"  not fishing water: {sum(_nf.values())} polygon node(s) stamped {dict(sorted(_nf.items()))}")
    _tick("name variants (whole-feature)")
    b._nv_all = _nv_all
    b._nv_reach = _nv_reach
    b.wetland_names = wetland_names
    b.wb_polys = wb_polys


def prune_graph(b: _Build) -> None:
    """PRUNE: pure braid loops off the mainstems, then unnamed headwater leaves. After the naming
    (a named channel is never a candidate), before any cut (nothing is cut onto a piece then dropped).

    Reads: args, graph, geoms, fids. Writes: graph (a new one), pruned_fids."""
    args, graph, geoms, fids = b.args, b.graph, b.geoms, b.fids
    _tick = b.tick
    _moved_tribs: list = []
    _nests: list = []
    _closed: dict = {}
    from pipeline.atlas.graph.prune import join_canal_ends, prune_mainstem_loops
    from pipeline.atlas.reach.canal_passes import load_ends, load_own_mouth
    canals = getattr(b, "canal_passes_path", None)     # None: the curated list (a toy graph brings its own)
    print("pruning pure braid loops off mainstems ...")
    from pipeline.atlas.graph.blk_chains import fwa_mainstem_blks
    graph, n_pruned, pruned_fids = prune_mainstem_loops(
        graph, geoms, reconnect_tributaries=args.simplify_braids,
        moved=_moved_tribs, kept_out=_nests, fwa_main=fwa_mainstem_blks(fids), closed=_closed,
        own_mouth=load_own_mouth(canals))
    print(f"  {n_pruned} loop piece(s) removed -> {len(graph.nodes)} nodes")
    if _closed:
        # FIX "complete" (owner 2026-10-28): no surviving line may end where the water goes on.
        print(f"  dangling ends the prune would leave: {_closed.get('dangling_before', 0)}; "
              f"{len(_closed.get('restored', ()))} piece(s) restored to close them; "
              f"left after re-homing: {_closed.get('dangling_after', 0)}")
    if _moved_tribs:
        # A re-homed mouth that moves a long way means the "braid" was not the small anabranch this
        # assumes. The MEDIAN is not the number to watch — most mouths do not move at all, because the
        # braid and its exit share an endpoint — so print the tail, where a bad case would hide.
        worst = sorted(_moved_tribs, key=lambda t: -t[3])
        d = sorted(t[3] for t in _moved_tribs)
        far = sum(1 for x in d if x > 500)
        print(f"  re-homed {len(_moved_tribs)} confluence(s) off removed braids "
              f"(median {d[len(d) // 2]:.0f} m, p99 {d[int(len(d) * .99)]:.0f} m, "
              f"max {d[-1]:.0f} m; {far} over 500 m = {100 * far / len(d):.2f}%)")
        for src, old_t, new_t, dist in worst[:10]:
            print(f"      {src} : {old_t} -> {new_t}  ({dist:.0f} m)")
    if _nests:
        # Each nest is reduced to the channels that carry something, not kept or dropped whole.
        was = sum(a for a, _b, _c in _nests)
        now = sum(b for _a, b, _c in _nests)
        spare = sum(c for _a, _b, c in _nests)
        print(f"  {len(_nests)} braid nest(s): {was} channels -> {now} "
              f"({spare} route(s) already reachable another way)")
    _orphans = sum(1 for nid in graph.nodes if not graph.down_adj.get(nid)
                   and graph.up_adj.get(nid))
    print(f"  fed-but-no-outlet nodes after prune: {_orphans}")
    _tick("prune braid loops")

    # ---- LEAF PRUNE: unnamed headwater capillaries -------------------------------------
    #
    # A separate pass, and nothing to do with the braid prune above. That one reduces nests
    # attached at both ends and has to re-home what flowed through them; this removes leaves,
    # which orphan nothing. See graph/leaf_prune.py.
    #
    # HERE, not in the tile export, so the registry, the bundle, the reach builder and the
    # tiles all see the same water. Pruning at export time would have left the bundle binding
    # rules to sections the map does not draw — and because this runs BEFORE the tributary
    # sweep, no rule ever claims them in the first place.
    #
    # AFTER the naming above, and that is what makes a `protected_blks` list unnecessary
    # here: the braid prune needed one because it ran before anything was named, and the
    # naming pass was split in two precisely so it no longer does. A curated channel already
    # carries its own `display_name` by this point, so it is not a candidate at all.
    from pipeline.atlas.graph.leaf_prune import DEFAULT_RULE
    LEAF_PRUNE = None if args.no_leaf_prune else DEFAULT_RULE
    if LEAF_PRUNE is not None:
        from pipeline.atlas.graph.leaf_prune import prune_leaves
        print(f"pruning unnamed headwater leaves ({LEAF_PRUNE.describe()}) ...")
        _before = len(graph.nodes)
        graph, _leaves = prune_leaves(graph, LEAF_PRUNE)
        print(f"  {len(_leaves):,} leaf section(s) removed -> {len(graph.nodes):,} nodes "
              f"({100 * len(_leaves) / max(_before, 1):.1f}% of the graph)")
        _tick("prune unnamed leaves")
    # T1242: AFTER the leaf prune. Its hop count ("3+ junctions above a named water") reads names, and a tail
    # renamed to an unnamed creek put that creek's headwaters a hop further from a named water: run first, it made the
    # leaf prune drop 4,197 more creek lines (3,203 km). Loops are never leaves, so the candidates are the same; only
    # the creeks on them are fewer (the ones the leaf prune takes anyway).
    if args.drop_small_loops is not None:
        _small_loops(b, graph, geoms, fwa_mainstem_blks(fids))
        pruned_fids = set(pruned_fids) | b.loop_fids
    else:
        # THE RECORD SAYS SO (T1242 review): an atlas built with every loop kept never passes for one without them
        # (`graph.pkl.meta.json` `build.small_loops`; `inputs.behind` reads it)
        print("!! --keep-small-loops: every braid loop kept (the map before T1242; for comparisons only)")
    ends = load_ends(canals)                         # LAST: no nest is made of a canal that is joined here
    joined = join_canal_ends(graph, geoms, ends, whole=b.bbox is None)
    print(f"  listed canals joined to the water they end on: {len(joined)} of {len(ends)}")
    if b.bbox is None and len(joined) != len(ends):  # (T1253) a small build has only the lines inside its box
        raise SystemExit(f"canal_passes.json: {len(ends)} canal(s) name the line they end on, {len(joined)} joined")
    b.build_facts = {**getattr(b, "build_facts", {}), "small_loops": small_loops_fact(args)}
    b.graph = graph
    b.pruned_fids = pruned_fids


def small_loops_fact(args) -> dict:
    """What the atlas record says about the creek-less loop pass (`graph.pkl.meta.json` `build`, `inputs.behind`)."""
    m = getattr(args, "drop_small_loops", None)
    return {"ran": m is not None, "max_offset_m": None if m is None else ("inf" if m == float("inf") else float(m))}


#: (T1242 review) EVERY KIND OF THING THAT KEEPS A CREEK-LESS LOOP in a default build (`loop_keep_inputs`); a test pins
#: that each is offered, so dropping one fails. Loops that touch a lake / are part of a longer blue line: `small_loops`.
LOOP_KEEP_KINDS = ("named", "a found name", "a curated cut", "a gauge", "a tidal limit", "an owner call",
                   "an owner call (pond)", "a line owner")
#: the anchor kinds the loop pass resolves with the cut placement's own resolver, before any loop goes: every kind but
#: the B.C. border, whose crossings the border pass makes later (a border cut scoped to a blue line keeps that line)
_LOOP_RESOLVED_ANCHORS = ("point", "gauge", "line", "confluence", "lake", "mu_boundary", "area_boundary")


def loop_keep_inputs(b: _Build, graph) -> tuple[Path, dict, dict]:
    """(exemptions file, {reason: curated file}, {reason: blue lines}) the creek-less loop pass keeps loops by, read as
    THIS build reads them (`--splits` / `--no-splits`, `--no-gauge-splits`, `flowing.FOLD_CONFIRMED`), so
    `inputs.build_paths` says truthfully what was read. A test hands its own files in `b.loop_keep_paths` = (file,
    files); the blue lines the build works out (cuts as placed, found names) are worked out all the same."""
    from pipeline.atlas.registry import flowing as _flowing
    given = getattr(b, "loop_keep_paths", None)          # (a test's own files; the keeps the build works out stand)
    files: dict = {"an owner call (pond)": CURATED.waters.pond_calls,
                   # (T1259) a line given to another water is that water's: a loop pass never removes it
                   "a line owner": CURATED.waters.line_owners}
    if _flowing.FOLD_CONFIRMED:
        files["an owner call"] = CURATED.waters.slough_calls
    # an owner-accepted found name is a LABEL, never a graph name (T224), so the prune cannot see it: its line is kept
    sets: dict = {"a found name": {str(x) for e in (getattr(b, "_mined", None) or [])
                                   for x in ((e.get("target") or {}).get("blks") or [])}}
    splits = getattr(b, "splits", None)
    if splits:
        # THE CUTS WHERE THE CUT PLACEMENT PUTS THEM: the same resolver, chains and live lines `cut_curated` uses,
        # asked before any loop goes. A cut anchored by coordinate, tributary code or lake lands on the nearest LIVE
        # line, so a cut on a removed loop would otherwise land quietly on the main line beside it.
        from pipeline.atlas.splits.anchors import resolve_split_defs
        kind = lambda d: str(getattr(d.anchor.type, "value", d.anchor.type))          # noqa: E731
        defs = [d for d in splits if kind(d) in _LOOP_RESOLVED_ANCHORS]
        # a unit or area boundary cut (scoped by blue line, name or code) lands where the boundary crosses: the
        # polygons the sectionizer loads for the same defs (`cut_curated`)
        mu_polys = get_mu_polys(b.fwa) if any(kind(d) == "mu_boundary" for d in defs) else None
        specs = [(d.anchor.area_layer, d.anchor.area_name_field, d.anchor.area_name) for d in defs
                 if kind(d) == "area_boundary"]
        area_polys = get_area_polys(b.fwa, specs, bbox=b.bbox) if specs else None
        pts = resolve_split_defs(defs, b.chains, mu_polys=mu_polys, area_polys=area_polys,
                                 live_blks={n.blk for n in graph.nodes.values() if n.blk})
        sets["a curated cut"] = ({p.blk for p in pts if p.source != "gauge"}
                                 | {str(d.blk) for d in splits if kind(d) == "border" and getattr(d, "blk", None)})
        sets["a gauge"] = {p.blk for p in pts if p.source == "gauge"}
        files["a tidal limit"] = CURATED.waters.tidal_limits          # its mouth rows are no cut, but stand on a line
        if getattr(b, "matches_sha", None):
            # every matched station, a cut or not (the bundle places them all); the file's whole identity is recorded
            # beside the graph (`gauge_matches.json`)
            from pipeline.gauges.matches import match_path
            files["a gauge"] = match_path()
    if given:
        return given[0], dict(given[1]), sets
    return CURATED.waters.loop_exemptions, files, sets


def _small_loops(b: _Build, graph, geoms, fwa_main) -> None:
    """T1242 (ruling E31; off only under --keep-small-loops): remove the creek-less braid loops (`prune.small_loops`)
    and write every removed line to small_loops.json beside the graph. Sets `loop_fids` (the removed fids, excused by
    the integrity check)."""
    import hashlib
    from pipeline.atlas.graph.prune import drop_small_loops, loop_keeps, small_loops
    args = b.args
    ex_path, structural, computed = loop_keep_inputs(b, graph)
    raw = Path(ex_path).read_bytes()
    reasons = loop_keeps(ex_path, structural, computed)
    # A NAMED EXEMPTION THE ATLAS NO LONGER HAS IS AN ERROR, never a silent no-op: the row must be fixed or deleted
    blks_here = {n.blk for n in graph.nodes.values() if n.blk}
    missing = sorted({b for b, rs in reasons.items() if b not in blks_here and any(r.startswith("named:") for r in rs)})
    if missing and b.bbox is None:      # (T1253) a small build has only the lines inside its box
        raise SystemExit(f"waters/loop_exemptions.json lists blue line(s) the atlas does not have: {missing[:10]} — "
                         "fix or delete those rows")
    keep = set(reasons)
    why: dict = {}
    loops = small_loops(graph, geoms, args.drop_small_loops, keep, fwa_main=fwa_main, why=why)
    moved: list = []
    graph, n, fids = drop_small_loops(graph, geoms, loops, moved)
    # NOTHING A KEEP NAMES MAY GO (a backstop over `loop_nodes`' own skip): a found name, a cut, a call whose line was
    # removed stops the build by name, never a silent skip downstream (`registry.mined` only counts an absent line)
    gone = {blk for lp in loops for blk in lp["blks"]} - {nd.blk for nd in graph.nodes.values() if nd.blk}
    hit = sorted((blk, reasons[blk]) for blk in gone if blk in reasons)
    if hit:
        raise SystemExit("the creek-less loop pass removed line(s) a keep names: "
                         + "; ".join(f"{blk} ({', '.join(rs)})" for blk, rs in hit[:10]))
    b.loop_fids = fids
    # put back = removing it would have stranded a source (a "tail" loop, never shipped, keeps its tail by design)
    kept = {lp_id for lp_id, lp in enumerate(loops)
            if any(x in graph.nodes for x in lp["nodes"] if x not in (lp.get("tail") or {}))}
    kinds = sorted({("named" if r.startswith("named:") else r) for rs in reasons.values() for r in rs})
    held = {k: sum(1 for rs in reasons.values() if any((r.startswith("named:") if k == "named" else r == k) for r in rs))
            for k in kinds}
    print(f"T1242 creek-less braid loops < {args.drop_small_loops:.0f} m: {len(loops) - len(kept)} loop(s), {n} "
          f"piece(s) removed ({len(kept)} put back: connectivity); not removed: {dict(sorted(why.items()))}; keep "
          f"lines by kind: {held}")
    b.out.mkdir(parents=True, exist_ok=True)
    (b.out / "small_loops.json").write_text(json.dumps({
        "ran": True, "max_offset_m": args.drop_small_loops, "keep_file": str(ex_path),
        "keep_sha256": hashlib.sha256(raw).hexdigest(), "keep_blks": len(keep),
        "keep_by_kind": held, "why": dict(sorted(why.items())),
        "removed": [lp for i, lp in enumerate(loops) if i not in kept],
        "put_back": [loops[i]["nodes"] for i in sorted(kept)]}, indent=1) + "\n", encoding="utf-8")
    b.tick("T1242 creek-less braid loops")


def gauge_cuts(b: _Build) -> None:
    """CUT DEFINITIONS: the curated splits (default on) and the gauge cuts, which ride in as
    ordinary split defs after them.

    Reads: args. Writes: splits, splits_doc, matches_sha, cuts_sha."""
    args = b.args
    _matches_sha = None             # bound only when the build cuts at its gauges
    _cuts_sha = None                # ... and the cut set's digest (T159): a non-cut row change is the same graph
    splits_doc = None          # the splits.json document read now: its anchors are recorded (T133)
    if args.no_splits:
        splits = None
        print("!! --no-splits: building with NO curated splits; 'downstream of X' rules will not resolve")
    else:
        _sp = Path(args.splits) if args.splits else _DEFAULT_SPLITS
        if not _sp.exists():
            raise SystemExit(f"splits file not found: {_sp}  (pass --splits, or --no-splits to skip)")
        splits_doc = json.loads(_sp.read_text(encoding="utf-8"))
        splits = load_split_defs(str(_sp))
        print(f"curated splits: {len(splits)} from {_sp}")
        # T326: THE TIDAL LIMITS (`waters/tidal_limits.json`, read here only). A `cut` row rides in as a curated cut whose id
        # follows from its point; a `split` row must name a cut of splits.json; a `mouth` row is never a cut (it is
        # aliased onto the mouth boundary after every cut, `alias_tidal_mouths`).
        from pipeline.atlas.splits import tidal as _tidal
        _n_cur = len(splits)
        splits, b.tidal_limits, b.tidal_ids = _tidal.curated_cuts(splits)   # the ONE list (the sidecars read it too)
        _tcuts = splits[_n_cur:]
        _n = {k: sum(1 for r in b.tidal_limits if r.limit == k) for k in _tidal.LIMITS}
        print(f"tidal limits:   {_n} ({len(_tcuts)} new cut(s) from waters/tidal_limits.json)")
        # GAUGE CUTS RIDE IN AS ORDINARY SPLIT DEFS, SECOND.
        #
        # A section takes ONE station: the one that most nearly is that water. On a river of
        # 20 sections with 18 stations that means the reading at Hope is claimed for water at
        # Lillooet, because one section runs between them. The answer is not a better ranking
        # but a shorter reach — a gauge is the boundary between two measurements.
        #
        # They are `gauge` point anchors scoped by WSC, derived here from
        # `data/curated/gauges/matches.json` — the one frozen record of where BC's gauges are,
        # written by `match` (raw) then `promote` (the curated file, T94) and read
        # by this and by `pipeline.deliver.bundle`. `pipeline/gauges/consume/cuts.py` draws the flow.
        #
        # Their ORDER no longer matters (T179): the sectionizer places every point of a blue line
        # together, and a station within `sectionizer.MERGE_M["gauge"]` of a hand-authored boundary,
        # a lake edge or another cut joins it as an alias instead of cutting a near-duplicate.
        # Authored geometry is the primary boundary; a gauge defers to it.
        #
        # Appended rather than resolved separately so there is ONE resolver, one set of rules
        # about braids and offsets and proximity, and one place a curator reviews every cut in
        # the province — splits.resolved.json and the gpkg both.
        if not args.no_gauge_splits:
            # READ ONLY. `pipeline.gauges.matches` is the frozen record and its IO; the
            # MATCHER lives in `gauges.generate` and is deliberately not importable from
            # here — a build that could re-derive a match is a build that can silently
            # change one, and 206 of these were confirmed by a person against a map.
            from pipeline.gauges.matches import match_path, matches_digest, read_match
            from pipeline.gauges.matches import REGENERATE as _REGENERATE
            from pipeline.gauges.consume.cuts import split_defs as _gauge_defs
            from pipeline.gauges.consume.shed import load_stations
            from pipeline.gauges.review import load as _load_review
            from pipeline.common.models.splits import SplitDef
            # THE FILE'S IDENTITY, read with it and recorded beside the graph (`gauge_matches.json`,
            # N8): the bundle places stations from this file again later and refuses another version
            _matches_sha = matches_digest()
            _matches = read_match()
            if not _matches:
                # ABSENT IS LOUD, NOT A DEFAULT. A graph with no gauge boundaries looks
                # perfectly healthy and is wrong everywhere it matters: every long river
                # claims one station's reading for its whole length, because one section
                # runs between Hope and Lillooet. This is the `--splits` incident exactly —
                # an omission that produces a plausible result — so it stops the build.
                raise SystemExit(
                    f"no gauge matches at {match_path()}\n"
                    f"  restore it (git checkout -- {match_path()}) or regenerate it:  {_REGENERATE}\n"
                    "  or build without cutting rivers at their gauges: --no-gauge-splits\n"
                    "  (a build without them is valid and wrong: a river of 20 sections "
                    "with 18 stations on it\n"
                    "   reports the reading at Hope for water at Lillooet)")
            _rows = _gauge_defs(_matches, load_stations(
                SOURCE.hydrometric_stations))
            from pipeline.gauges.matches import cuts_digest_of
            _cuts_sha = cuts_digest_of(_rows)
            splits = list(splits) + [SplitDef.from_dict(r) for r in _rows]
            # THE TRUST MIX, not just the count. A build cutting at 1,864 unreviewed
            # guesses is in a different state from one cutting at 206 human-confirmed
            # matches, and the finished graph cannot tell you afterwards which it was.
            _rev = _load_review().stations
            _by = {}
            for _r in _rows:
                _d = _rev.get(_r["station"])
                _by[_d.verdict if _d else "auto"] = _by.get(_d.verdict if _d else "auto", 0) + 1
            _mix = ", ".join(f"{n} {k}" for k, n in sorted(_by.items(), key=lambda kv: -kv[1]))
            print(f"gauge cuts:     {len(_rows)} offered from {match_path().name}  ({_mix})")
    b.splits = splits
    b.splits_doc = splits_doc
    b.matches_sha = _matches_sha
    b.cuts_sha = _cuts_sha


def sectionize(b: _Build) -> None:
    """SECTIONS: every cut, in order — the B.C. border, the curated + gauge points, their braid cuts, the first/last
    areas, the coast cut, the closure areas, the length cap — then the membership passes the pieces need (areas, gates, MUs) and the
    reach-qualified names. Each sub-phase says why it sits where it does.

    Reads: graph, fids. Writes: fid_index, _short_before_cuts (then the sub-phases' own)."""
    graph, fids = b.graph, b.fids
    fid_index = {f.fid: (f.down_m, f.up_m, f.stream_order, f.stream_magnitude) for f in fids}

    # THE SHORT PIECES FWA DREW ITSELF, before any cut: the sliver gate below refuses every OTHER one.
    from pipeline.atlas.splits.sliver_gate import short_pieces as _short_pieces
    _short_before_cuts = _short_pieces(graph)
    b.fid_index, b._short_before_cuts = fid_index, _short_before_cuts
    cut_border(b)
    cut_curated(b)
    cut_braids(b)
    cut_areas(b)
    cut_shores(b)          # T678: the coast cut, before the length cap (length is last)
    cut_closure_areas(b)   # T1199: after every boundary but the length cap, so no area cut lands within its floor
    cut_length(b)
    alias_tidal_mouths(b)
    mark_membership(b)


def alias_tidal_mouths(b: _Build) -> None:
    """T326 TIDAL LIMITS, after every cut: refuse a tidal cut standing on its line's lower end (memory
    end-cut-halves-the-water), then give each `mouth` row's tidal id to the boundary standing at its line's lower
    end — an ALIAS (`sectionizer._coincident`), never a cut, so no section is made. A natural mouth (no boundary
    object) is named on the registry instead (`build_registry`, `tidal.add_mouth_boundaries`).

    Reads: graph, applied_splits, tidal_limits, tidal_ids. Writes: tidal_placed."""
    if not getattr(b, "tidal_limits", None):
        return
    from pipeline.atlas.splits import tidal as _tidal
    _n0 = len(b.graph.nodes)
    _tidal.refuse_end_cuts([*b.applied_splits, *b.missed_splits], b.graph,
                           [b.tidal_ids[r.blk] for r in b.tidal_limits if r.limit == "cut"])
    b.tidal_placed = _tidal.alias_mouths(b.graph, b.tidal_limits, b.tidal_ids)
    if len(b.graph.nodes) != _n0:
        raise SystemExit(f"tidal: aliasing the mouths changed the section count ({_n0} -> {len(b.graph.nodes)})")
    _on = sum(1 for v in b.tidal_placed.values() if v.get("on"))
    _nat = sum(1 for v in b.tidal_placed.values() if "on" in v and not v["on"])
    _abs = sum(1 for v in b.tidal_placed.values() if v.get("absent"))
    print(f"  tidal mouths: {len(b.tidal_placed)} — {_on} aliased onto a standing boundary, {_nat} at a natural "
          f"end (named on the registry), {_abs} not in the atlas; 0 new sections")
    b.tick("tidal mouths")


def cut_border(b: _Build) -> None:
    """BORDER: cross-border BLKs split at the B.C. outline, FIRST (like lakes, but via splits) so
    curated points can pick up border splits.

    Reads: args, fwa, graph, geoms, chains, fid_index. Writes: border_cuts, border_inside."""
    args, fwa, graph, geoms, chains, fid_index = b.args, b.fwa, b.graph, b.geoms, b.chains, b.fid_index
    _tick = b.tick
    #: {blk: [border cut measures]} — the region and clean cutters defer to the border's decisions
    border_cuts: dict = {}
    #: {blk: [inside-B.C. intervals]} for every line the border pass looked at
    border_inside: dict = {}
    # Border pass FIRST (like lakes, but via splits) so curated points can pick up border splits.
    if (args.border or args.full) and not args.no_border:
        from pipeline.atlas.splits.border import apply_border
        print("applying BC border splits (cross-border BLKs) ...")
        n_bsplits, n_flagged = apply_border(fwa, graph, geoms, chains, fid_index,
                                            cuts_out=border_cuts, inside_out=border_inside)
        print(f"  {n_bsplits} border split(s); {n_flagged} out-of-BC piece(s) flagged "
              f"-> {len(graph.nodes)} nodes")
        _tick("border")
    b.border_cuts = border_cuts
    b.border_inside = border_inside


def _say_missed(what: str, missed: list) -> None:
    """Print the points of one cutting pass that made no boundary (`split_graph_at(missed=)`)."""
    if missed:
        print(f"  ** {len(missed)} {what} point(s) made NO boundary (inside a lake, past the line's end, or on an id "
              "already taken):")
        for p in missed:
            print(f"      {p.split_id}  blk {p.blk} at {p.route_measure:.0f} m")


def record_missed(b: _Build, unplaced: list, missed: list) -> None:
    """A curated or gauge point that resolved and made no boundary is UNPLACED too: `split_unplaced.json` is written again
    with those defs beside `unplaced`, each failed point named, so `pipeline.atlas.promote` refuses a candidate that lacks
    an authored cut on any of its lines. Reads `applied_splits`: the cuts must be in it before this runs."""
    from pipeline.atlas.splits.splits import not_made, write_unplaced
    b.missed_splits.extend(missed)
    _say_missed("curated", missed)
    if missed:
        write_unplaced([*unplaced, *not_made(missed, b.applied_splits, b.graph)], Path(b.args.out))


def cut_curated(b: _Build) -> None:
    """CURATED + GAUGE CUTS: placed together (T179), the braid sweep judged before they are made
    (it must see the graph uncut), area points in their own call. The braid cuts the sweep asks for
    are the next phase, `cut_braids`.

    Reads: args, fwa, bbox, graph, geoms, chains, fid_index, splits, border_cuts.
    Writes: applied_splits, area_polys, braid_sweep, braid_swept."""
    args, fwa, bbox, graph, geoms, chains, fid_index, splits, border_cuts = b.args, b.fwa, b.bbox, b.graph, b.geoms, b.chains, b.fid_index, b.splits, b.border_cuts
    _tick = b.tick
    area_polys = None
    applied_splits = b.applied_splits   # the build's own list, filled in place: `record_missed` reads it below
    if not splits:                      # --no-splits: nothing to place, and the record says so (T743)
        from pipeline.atlas.splits.splits import write_unplaced
        write_unplaced([], Path(args.out))
    if splits:
        from pipeline.atlas.splits.anchors import resolve_split_defs
        from pipeline.common.models import AnchorType
        from pipeline.atlas.splits.sectionizer import place_points, split_graph_at
        mu_polys = (get_mu_polys(fwa) if any(s.anchor.type == AnchorType.mu_boundary for s in splits)
                    else None)
        area_specs = [(s.anchor.area_layer, s.anchor.area_name_field, s.anchor.area_name)
                      for s in splits if s.anchor.type == AnchorType.area_boundary]
        area_polys = get_area_polys(fwa, area_specs, bbox=bbox) if area_specs else None
        _unplaced: list = []
        pts = resolve_split_defs(splits, chains, mu_polys=mu_polys, area_polys=area_polys,
                                 live_blks={n.blk for n in graph.nodes.values() if n.blk},
                                 border_cuts=border_cuts, unplaced=_unplaced)
        # NO SILENT SKIP (T743, the Seton cut): every split def that resolved to no point is listed and written
        # (`split_unplaced.json`, `[]` when none). A report, as split_conflicts is — the build goes on, so every other
        # finding of the run is seen — and `pipeline.atlas.promote` refuses a candidate with an authored one.
        from pipeline.atlas.splits.splits import write_unplaced
        write_unplaced(_unplaced, Path(args.out))
        # ONE PLACEMENT (T179): where every curated + gauge point will stand, decided together and
        # before anything is cut, so the braid sweep below judges each cut where it is made.
        _conflicts: list = []
        _proposals: list = []
        pts = place_points(graph, pts, conflicts=_conflicts, proposals=_proposals)
        if _conflicts:
            # An authored cut a sliver from another authored cut, a lake edge or a line end (it never
            # moves): it is cut where it stands, so the sliver gate below stops the build on the piece
            # between — unless it lies on the lake side, where it becomes the edge's alias. Named here.
            print(f"  ** {len(_conflicts)} authored cut(s) a sliver from another boundary — fix the "
                  "source (split_conflicts.json; re-anchorings in split_lake_anchor_proposals.json):")
            for _c in _conflicts[:20]:
                print(f"      [{_c['kind']}] {' ~ '.join(_c['ids'])}  ({_c['distance_m']} m, blk {_c['blk']})")
        Path(args.out).mkdir(parents=True, exist_ok=True)
        (Path(args.out) / "split_conflicts.json").write_text(json.dumps(_conflicts, indent=1) + "\n")
        # PROPOSED, never applied: the owner accepts each into splits.json (T185 — no tool writes it).
        (Path(args.out) / "split_lake_anchor_proposals.json").write_text(
            json.dumps(_proposals, indent=1) + "\n")
        # THE BRAID SWEEP (T67): which side channels each cut must also cut — only a network that
        # attaches to the host on BOTH sides of the cut, only the host's own water — judged on the graph
        # BEFORE these cuts are made. Applied after them, below.
        from pipeline.atlas.splits import braid_sweep as _bs
        from pipeline.atlas.splits.anchors import confluence_mouths
        # A minted point that JOINED a place makes no cut of its own: the place's name cuts, and is
        # swept. (The old pass swept a deferring gauge at its own measure, up to 400 m from any cut.)
        from pipeline.atlas.splits.sectionizer import is_authored as _authored
        _swept = [p for p in pts if not (p.picked_up and not _authored(p.source))]
        _sweep = _bs.sweep(graph, geoms, _swept, mouths=confluence_mouths(splits, chains))
        print(f"  braid sweep: {len(_sweep.points)} braid cut(s), {len(_sweep.rehomes)} junction "
              f"re-home(s); cases {_sweep.counts()}")
        # Area cuts run in their own call because each is followed by its inside marking; they are
        # placed with the rest above. Everything still runs BEFORE any tributary walk so each piece is
        # a first-class node.
        # An area point PLACED WITH another point (same blk + measure) is cut with it, so where that
        # place lands in a lake run and becomes the edge's alias, the area id is aliased too — a merged
        # place keeps every id (owner 2026-10-24); in its own call it found no piece and vanished.
        _shared = {(p.blk, p.route_measure) for p in pts if p.anchor_type != AnchorType.area_boundary}
        area_pts = [p for p in pts if p.anchor_type == AnchorType.area_boundary
                    and (p.blk, p.route_measure) not in _shared]
        _alone = {id(p) for p in area_pts}
        other_pts = [p for p in pts if id(p) not in _alone]
        aliased_splits: list = []
        missed: list = []
        split_graph_at(graph, geoms, other_pts, fid_index,
                       applied=applied_splits, aliased=aliased_splits, missed=missed)
        if area_pts:
            from pipeline.atlas.splits.anchors import ChainIndex, _target_blks
            from pipeline.atlas.splits.border import mark_inside_area
            index = ChainIndex(chains)
            split_graph_at(graph, geoms, area_pts, fid_index, applied=applied_splits, missed=missed)
            for s in splits:
                poly = (area_polys or {}).get(s.anchor.area_name) if s.anchor.type == AnchorType.area_boundary else None
                if poly is not None:
                    blks = set(_target_blks(s, chains, descendants=s.anchor.wsc_descendants, index=index))
                    marked = mark_inside_area(graph, geoms, poly, s.label, blks=blks)
                    print(f"  area '{s.label}': cut {sum(1 for p in area_pts if p.split_id == s.id)} "
                          f"crossing(s), flagged {marked} inside piece(s)")
        record_missed(b, _unplaced, missed)
        b.braid_sweep, b.braid_swept = _sweep, _swept
        n_pick = sum(1 for s in applied_splits if s.picked_up)
        print(f"  resolved {len(pts)} curated split point(s) ({n_pick} picked up existing "
              f"boundaries) -> {len(graph.nodes)} nodes")
        if aliased_splits:
            # Could not be cut because the measure sits inside a LAKE RUN — a dam or weir at the
            # outlet, whose coordinate projects a little way into the water. Recorded as another name
            # for that lake's boundary, so the binding still resolves. The distance from the lake edge
            # is printed: a large one means the authored point is not really at the outlet.
            print(f"  {len(aliased_splits)} split(s) landed in a lake and were aliased onto it:")
            for sid, onto, dist in aliased_splits[:20]:
                print(f"      {sid}  ->  {onto}  ({dist:.0f} m from the lake edge)")
            if len(aliased_splits) > 20:
                print(f"      … and {len(aliased_splits) - 20} more")
        _tick("curated splits")
    b.area_polys = area_polys


def cut_braids(b: _Build) -> None:
    """BRAID CUTS (T67): the side channels the curated + gauge cuts must also cut, as the sweep judged
    them on the uncut graph (`cut_curated`). Their OWN pass, EXACT (not placed): each sits at least
    `END_M` inside its piece, so it never lands on, relabels or aliases a lake edge or any other
    boundary. Then the junctions at a cut are re-homed, the edges touching the networks made
    side-consistent by geometry, and what still straddles is reported (the reach's gate holds it at 0)
    in braid_sweep.json. AFTER the curated cuts, so they cut the host first; BEFORE the blanket areas
    and the length cap, which judge the graph these leave. The length cap runs the same sweep on its
    own cuts as a gate (`cut_length`).

    Reads: args, graph, geoms, fid_index, braid_sweep, braid_swept. Writes: nothing new (graph,
    applied_splits in place; braid_sweep.json)."""
    _sweep, _swept = b.braid_sweep, b.braid_swept
    if _sweep is None:                  # --no-splits: nothing was cut, so nothing to sweep
        return
    from pipeline.atlas.splits import braid_sweep as _bs
    from pipeline.atlas.splits.sectionizer import split_graph_at
    graph, geoms = b.graph, b.geoms
    if _sweep.points:
        _missed: list = []
        split_graph_at(graph, geoms, _sweep.points, b.fid_index, exact=True,
                       applied=b.applied_splits, missed=_missed)
        _say_missed("braid", _missed)
        b.missed_splits.extend(_missed)
    _rehomed = _bs.apply_rehomes(graph, _sweep.rehomes)
    _moved = _bs.rehome_host_edges(graph, geoms, _swept) + _bs.make_edges_consistent(graph, geoms, _sweep)
    _resid = _bs.residual_straddles(graph, geoms, _swept)
    print(f"  braid sweep applied: {_rehomed} junction edge(s) re-homed, {len(_moved)} edge(s) made "
          f"side-consistent; {len(_resid)} network(s) still straddle a cut -> {len(graph.nodes)} nodes")
    _bs.write_record(Path(b.args.out) / "braid_sweep.json", _sweep, _moved, _resid, stage="curated")
    b.tick("braid cuts")


def cut_areas(b: _Build) -> None:
    """BLANKET AREAS (areas.json): every stream crossing a first/last polygon cut at its transitions; the closure
    areas (`cut: clean`) are loaded here and cut after the coast cut (`cut_closure_areas`); membership-only areas just
    load their polygons.

    Reads: fwa, bbox, graph, geoms, chains, fid_index, applied_splits, border_cuts, border_inside.
    Writes: area_defs, catalog_polys, clean_pending, clean_inside (empty until `cut_closure_areas`), straddles,
    mu_straddles and crossings (T1474, `_cut_straddles`, `_cut_mu_straddles`)."""
    fwa, bbox, graph, geoms, chains, fid_index, applied_splits, border_cuts, border_inside = b.fwa, b.bbox, b.graph, b.geoms, b.chains, b.fid_index, b.applied_splits, b.border_cuts, b.border_inside
    _tick = b.tick
    # Blanket areas (areas.json) — cut ALL streams crossing each admin polygon and flag inside reaches. Runs BEFORE
    # name variants (so cut pieces get named); a no-op where the bbox hits no such area.
    from pipeline.atlas.splits.area_splits import (load_area_attrs, load_area_split_defs,
                                                   load_area_polys, resolve_area_splits)
    from pipeline.atlas.splits.area_splits import cut_mode
    area_defs = load_area_split_defs()
    #: the CLEAN-cut (closure) areas, in areas.json order, for `cut_closure_areas`: (area def, polygons, scope)
    clean_pending: list[tuple[dict, dict, dict]] = []
    catalog_polys: dict[str, dict] = {}                # {area_def id: {name: polygon}} for the lazy catalog
    if area_defs:
        for ad in area_defs:
            polys = load_area_polys(fwa, ad, bbox=bbox)
            if not polys:
                continue
            catalog_polys[ad["id"]] = polys
            _mode = cut_mode(ad)                       # `cut` names HOW (areas.json _cut_policy)
            if _mode is not None:
                # `label_term` turns a cut's label from the polygon's own name into what it
                # SEPARATES — "Region 2 – Region 3 boundary" rather than "2". An area whose
                # name already reads as a place ("Garibaldi Provincial Park") sets no term
                # and keeps its name.
                # `cuts` on each feature narrows the cut to the water the area is about —
                # blanket for a park, one river for a sign zone drawn across a confluence.
                scope = {n: a["cuts"] for n, a in load_area_attrs(ad).items() if a.get("cuts")}
                if _mode == "clean":
                    # A CLOSURE AREA is cut after the coast cut (`cut_closure_areas`, T1199): its rule moves a cut
                    # within its floor of another boundary onto it, so every other boundary must stand first.
                    clean_pending.append((ad, polys, scope))
                    print(f"  area '{ad['id']}': {len(polys)} polygon(s), clean cut after the coast cut")
                    continue
                # First-enter/last-exit, as before this round; a crossing on the B.C. outline
                # follows the border's single cut, and a cut that would leave a sliver is not
                # made (`resolve_area_splits`). Membership stays the overlap test (both sides).
                from pipeline.atlas.splits.border import bc_outline as _bc_outline
                _outline = _bc_outline(fwa) if border_cuts else None
                apts = resolve_area_splits(
                    polys, chains, term=ad.get("label_term"), scope=scope,
                    border=((_outline.boundary, border_cuts) if _outline is not None else None),
                    existing=_standing(graph))
                _apply_area_cuts(b, ad, polys, apts)
                _cut_straddles(b, ad, polys)
            else:
                print(f"  area '{ad['id']}': {len(polys)} polygon(s), membership-only (no cut)")
        _tick("blanket area splits (cut only)")
    _cut_mu_straddles(b)
    b.area_defs = area_defs
    b.catalog_polys = catalog_polys
    b.clean_pending = clean_pending
    b.clean_inside = {}


def _cut_straddles(b: _Build, ad: dict, polys: dict) -> None:
    """(T1474, owner 2026-12-13) A UNIT LINE (a region's or MU group's edge) running along a river is cut where it meets
    the river (a) and where it leaves (b); the stretch between is in both units (`b.straddles`, read by the membership
    pass). `splits.straddle`."""
    from pipeline.atlas.splits.area_catalog import area_id as _area_id
    from pipeline.atlas.splits.area_splits import _neighbour_label
    from pipeline.atlas.splits.border import is_unit_line
    from pipeline.atlas.splits.coast import edge1450_tops
    from pipeline.atlas.splits.straddle import resolve_straddles
    kind = ad.get("kind", ad["id"])
    unit = {nm: pl for nm, pl in polys.items() if is_unit_line(_area_id(kind, nm))}
    if not unit:
        return
    if b.crossings is None:
        b.crossings = edge1450_tops(b.fids)
    term = ad.get("label_term")

    def label(nm, chain, m):
        return nm if term is None else _neighbour_label(polys, chain.geometry, m, nm, term)
    pts, spans = resolve_straddles(unit, b.chains, b.crossings, existing=_standing(b.graph), label=label,
                                   span_key=lambda nm: _area_id(kind, nm))
    b.straddles.update(spans)
    _apply_area_cuts(b, {**ad, "id": f"{ad['id']} straddles"}, polys, pts)


def _cut_mu_straddles(b: _Build) -> None:
    """(T1474 review 2026-12-13, owner "cut everywhere") A SINGLE MU's line running along a river is cut at a and b as
    the region and MU-group lines are (`_cut_straddles`): the stretch between is in both MUs (`b.mu_straddles`, read
    by `border.mark_mus`). An MU is still never cut where a river merely crosses its line. Most MU lines are region or
    group lines too, whose cuts stand by now (`_standing`): the same place is not cut twice."""
    from pipeline.atlas.splits.border import load_mu_polys
    from pipeline.atlas.splits.coast import edge1450_tops
    from pipeline.atlas.splits.straddle import resolve_straddles
    mus = load_mu_polys(b.fwa.tree, b.bbox)
    if not mus:
        return
    if b.crossings is None:
        b.crossings = edge1450_tops(b.fids)
    named = {f"MU {mu}": pl for mu, pl in sorted(mus.items())}
    pts, spans = resolve_straddles(named, b.chains, b.crossings, existing=_standing(b.graph),
                                   label=lambda nm, chain, m: nm, span_key=lambda nm: nm[len("MU "):])
    b.mu_straddles = spans
    _apply_area_cuts(b, {"id": "single MUs straddles"}, named, pts)


def _standing(graph) -> dict:
    """Every boundary already on the graph, per blue line: {blk: sorted measures} (stream pieces' bounds)."""
    _existing: dict = {}
    for _n in graph.nodes.values():
        if getattr(_n.kind, "value", _n.kind) != "stream":
            continue
        for _b in (_n.lower_bound, _n.upper_bound):
            if _b is not None:
                _existing.setdefault(_n.blk, set()).add(_b.route_measure)
    return {k: sorted(v) for k, v in _existing.items()}


def _apply_area_cuts(b: _Build, ad: dict, polys: dict, apts: list) -> None:
    """Apply one area def's cut points to the graph, and say how many were applied.

    OFFERED IS NOT APPLIED, and the line used to print only the first. Cuts are resolved against the FWA CHAINS while
    the graph has already been pruned, so an area can be handed a cut on water the graph no longer holds: blk
    360244272 is an unnamed 1.7 km stream inside the Kispiox sign zone, cut 0 nodes because the leaf prune had removed
    it. Nothing was harmed — no node, no binding — but the count said 6 where 3 happened, and a cut that vanishes
    without a word is the same shape as the two real bugs this area found. Offering is skipped for a blk the graph
    does not have, and both numbers are printed so a silent refusal shows up as a gap rather than as nothing."""
    from pipeline.atlas.splits.sectionizer import split_graph_at
    graph = b.graph
    live = {n.blk for n in graph.nodes.values()}
    apts = [p for p in apts if p.blk in live]
    before = len(b.applied_splits)
    missed: list = []
    split_graph_at(graph, b.geoms, apts, b.fid_index, applied=b.applied_splits, missed=missed)
    b.missed_splits.extend(missed)
    done = len(b.applied_splits) - before
    note = "" if done == len(apts) else f"  ** {len(apts) - done} not applied **"
    print(f"  area '{ad['id']}': {len(polys)} polygon(s), "
          f"{done}/{len(apts)} transition cut(s) applied{note}")


def cut_closure_areas(b: _Build) -> None:
    """CLOSURE AREAS (`cut: clean`: national parks, ecological reserves, the Chilkoot; T1199, owner 2026-11-26): the
    clean cut (`clean_cut.resolve_clean_cuts`, rule C2). AFTER the coast cut and the first/last areas, because the
    rule moves an area cut closer than its floor to another boundary onto that boundary — every boundary but the
    length cap (which keeps `length_splits.MIN_PIECE_M` from all of them) stands by then. BEFORE the length cap, whose
    junctions are chosen on the pieces these leave. The cutter's inside intervals ARE the membership.

    Reads: graph, chains, border_inside, clean_pending. Writes: clean_inside (graph, applied_splits in place)."""
    from pipeline.atlas.splits.area_catalog import area_id as _area_id
    from pipeline.atlas.splits.clean_cut import resolve_clean_cuts
    #: {area id: {blk: inside intervals}} — what each CLEAN-cut area's cutter decided. The membership
    #: pass stamps their stream pieces from these and runs no overlap test on them; first_last areas
    #: keep the overlap test (both sides) — areas.json _cut_policy.
    clean_inside: dict[str, dict] = {}
    from pipeline.atlas.splits import area_edge_calls as _edge_calls
    # the stretches the owner called edge water (`waters/area_edge_calls.json` accepted `closed`): inside, whatever
    # the crossings say (the area-cut gate's G6 names the ones the cutter would leave open)
    _closed = _edge_calls.closed_by_area(_edge_calls.load())
    for ad, polys, scope in getattr(b, "clean_pending", ()):
        _forced = {_nm: _closed[_aid] for _nm in polys
                   if (_aid := _area_id(ad.get("kind", ad["id"]), _nm)) in _closed}
        _cc = resolve_clean_cuts(polys, b.chains, scope=scope, existing=_standing(b.graph),
                                 bc_inside=b.border_inside, forced=_forced)
        for _nm, _spans in _cc.inside.items():
            clean_inside[_area_id(ad.get("kind", ad["id"]), _nm)] = _spans
        _st = ", ".join(f"{k} {v}" for k, v in sorted(_cc.stats.items())) or "nothing joined, grown or moved"
        print(f"  area '{ad['id']}': clean cut (edge band + floor) — {len(_cc.grazes)} isolated dip(s) ignored; {_st}")
        _apply_area_cuts(b, ad, polys, _cc.points)
    if getattr(b, "clean_pending", None):
        b.tick("closure area cuts")
    b.clean_inside = clean_inside


def cut_length(b: _Build) -> None:
    """LENGTH CAP: the last cut — sections over --max-section-km cut at their interior confluences.

    Reads: args, graph, geoms, fid_index, applied_splits. Writes: nothing new (graph, applied_splits
    in place)."""
    args, graph, geoms, fid_index, applied_splits = b.args, b.graph, b.geoms, b.fid_index, b.applied_splits
    _tick = b.tick
    # LENGTH CAP — the last cut, and the only one that is not about a named feature.
    #
    # Everything above cuts where somebody drew a line: a lake, a border, a closure, a
    # hand-authored point, a gauge. What is left over is a section that no line happened to
    # cross and that is simply too long to describe with one number — the Fraser between two
    # stations, a 44 km named reach with a dozen tributaries inside it. This cuts those at
    # their own interior confluences, which is where their drainage actually changes.
    #
    # LAST, so it only spends a cut where nothing else reached. BEFORE the membership passes
    # below, because `_split_one` copies the parent's attributes onto the new piece and a
    # piece split after them would inherit MU and area flags across boundaries it crosses.
    if args.max_section_km and args.max_section_km > 0:
        from pipeline.common.models import NodeKind as _LenNK
        from pipeline.atlas.splits.length_splits import junction_cuts
        from pipeline.atlas.splits.sectionizer import place_points, split_graph_at
        _cap_m = args.max_section_km * 1000.0
        # `fid_index` snaps each cut onto the FWA segment boundary at the confluence, so
        # the pieces repartition cleanly and each gets its OWN order and magnitude.
        # A junction a braid spans is never chosen (`braid_sweep.spans_a_braid`, the sweep's own gate).
        from pipeline.atlas.splits import braid_sweep as _bs
        _len_view = _bs.View(graph, geoms)
        _skipped: list = []
        _len_pts = junction_cuts(graph, cap_m=_cap_m, fid_index=fid_index,
                                 spanned=lambda blk, m: _bs.spans_a_braid(_len_view, blk, m),
                                 skipped=_skipped)
        _len_pts = place_points(graph, _len_pts)        # T179: placed before the sweep judges them
        # THE SWEEP RUNS ON THE LENGTH CUTS TOO (owner 2026-10-24: every split kind, one gate) — and must
        # find nothing to cut: a length cut that catches a braid means the junction choice failed.
        _len_sweep = _bs.sweep(graph, geoms, _len_pts, view=_len_view)
        print(f"  length cap: {len(_skipped)} braid-spanned junction(s) skipped; sweep on the length "
              f"cuts: {len(_len_sweep.points)} braid cut(s), cases {_len_sweep.counts()}")
        _bs.write_record(Path(args.out) / "braid_sweep_length.json", _len_sweep, [], [], stage="length",
                         extra={"skipped_junctions": _skipped})
        _bad = _bs.length_cut_failures(_len_sweep)
        if _bad:
            raise SystemExit(f"{len(_bad)} length cut(s) straddle a braid ({_len_sweep.counts()}): the "
                             "junction choice failed — see braid_sweep_length.json")
        if _len_pts:
            _before = len(graph.nodes)
            _missed: list = []
            split_graph_at(graph, geoms, _len_pts, fid_index, applied=applied_splits, missed=_missed)
            _say_missed("length", _missed)
            b.missed_splits.extend(_missed)
            # a braid's own mouth AT a length cut keeps the side the rest of the braid is on, and an edge
            # FWA's x/y hung on the wrong side of a length cut is re-homed by geometry
            _bs.apply_rehomes(graph, _len_sweep.rehomes)
            _len_moved = _bs.rehome_host_edges(graph, geoms, _len_pts)
            _len_resid = _bs.residual_straddles(graph, geoms, _len_pts)
            print(f"    length cuts: {len(_len_moved)} edge(s) re-homed by geometry; "
                  f"{len(_len_resid)} network(s) straddle a length cut")
            _bs.write_record(Path(args.out) / "braid_sweep_length.json", _len_sweep, _len_moved, _len_resid,
                             stage="length", extra={"skipped_junctions": _skipped})
            if _len_resid:
                raise SystemExit(f"{len(_len_resid)} network(s) straddle a length cut after it was made — "
                                 "see braid_sweep_length.json")
            _named = sum(1 for p in _len_pts if p.label)
            # The share landing at a NAMED tributary is the reviewable number here: those
            # cuts produce a section a reader can locate ("downstream of Sloquet Creek"),
            # the rest produce an honest but unlabelled break.
            print(f"  length cap {args.max_section_km:g} km: {len(_len_pts)} confluence cut(s), "
                  f"{_named} at a named tributary -> {len(graph.nodes) - _before} new section(s)")
            # A section with NO interior confluence cannot be cut and stays long. Almost all
            # of them are out-of-BC reaches, where FWA carries no tributaries at all — there
            # is nothing known to change along them, so this is a fact, not a failure.
            _still = [n for n in graph.nodes.values()
                      if n.kind == _LenNK.stream and n.length_m > _cap_m]
            if _still:
                _oob = sum(1 for n in _still if n.out_of_bc)
                print(f"    {len(_still)} section(s) still over the cap "
                      f"({_oob} outside BC, where there are no tributaries to cut at)")
        _tick("length cap splits")


def cut_shores(b: _Build) -> None:
    """T678 / T685 THE COAST CUT, in the cut sequence BEFORE THE LENGTH CAP (owner 2026-11-11: "the cuts used for tidal
    should happen where cuts happen"; `splits.coast`): a DFO-written boundary governs its water (rank 1, the curated
    tidal limits); otherwise ONE rule (RULINGS E21): a line entering a tidal river is cut at the river's edge — where
    it leaves the FWA river polygon its mouth sits in — and a line reaching the sea is fresh to the shoreline (only a
    stretch drawn over the sea is tidal). A fresh stub under 25 m at a line's top makes it tidal whole, and the
    Fraser's named channels below its boundary are tidal whole. The owner's rulings on single lines
    (`waters/shore_held.json`) are applied as written. The DFO polygon is not read: map shading only. Placed and swept
    like every cut (one gate) and recorded in `shore_cuts.json` (every line looked at, cut or why not) and
    `coast_owner.json` (the owner's rulings applied).

    Reads: args, bbox, graph, geoms, fids, fid_index, applied_splits, tidal_limits, tidal_ids. Writes:
    shore_tidal, coast_whole, coast_ok_cuts (graph, applied_splits in place)."""
    args, graph, geoms, fid_index, applied_splits = b.args, b.graph, b.geoms, b.fid_index, b.applied_splits
    import shapely

    from pipeline.atlas.splits import braid_sweep as _bs
    from pipeline.atlas.splits import coast as _coast
    from pipeline.atlas.splits import coast_held as _held
    from pipeline.atlas.splits import shore as _shore
    from pipeline.atlas.splits.sectionizer import place_points, split_graph_at
    from pipeline.common.curated import CURATED
    from pipeline.common.models import NodeKind
    bbox = getattr(b, "bbox", None)
    b.split_authority = _coast.load_authority()
    limits = _coast.rank1(getattr(b, "tidal_limits", None) or (), b.split_authority)
    # THE TIDAL WATER RANK 1 MAKES (a DFO-written split's piece, the owner's whole waters), resolved by the atlas's own
    # resolver (`tidal.rank1_owners`, T678 plan 2) on the registry's waters as they stand before this cut;
    # `build_registry` asks it again on the registry written, proves both cover the same water (`coast.water_cover`)
    # and stops on a difference. WHY A REGISTRY HERE (T678 plan 2, 2026-11-20): the piece below a limit is the
    # `downstream_of` of the item carrying it, and the item is the registry's grouping (a nameless side channel by its
    # watershed code, the folded polygons and ponds, the lake loops; `extent.river_widenings` reads every water the
    # registry holds) — a graph-only reading misses water (70 of 124 sections on build 27). Its waters are made by the
    # same `water_registry` the build writes; only the area items wait for `mark_membership`.
    _ids = getattr(b, "tidal_ids", None) or {}
    waters: list = []
    if not limits:
        tidal = frozenset()
    else:
        from pipeline.atlas.splits import tidal as _tidal
        _reg0, _ = water_registry(b, graph, areas=False)
        tidal = frozenset(_tidal.rank1_owners(_reg0, graph, limits, _ids, strict=bbox is None))
        # each stream water's lines, so a governed water's added lines (no gnis of their own) are governed too
        for _it in _reg0.values():
            if _it.kind == "stream":
                _bs_ = {graph.nodes[s].blk for s in _it.section_ids if s in graph.nodes and graph.nodes[s].blk}
                if len(_bs_) > 1:
                    waters.append(frozenset(_bs_))
        del _reg0
    b.shore_tidal = tidal
    b.shore_tidal_cover = _coast.water_cover(graph, tidal)
    governed = _shore.owner_limited(graph, tidal, limits, waters)
    cg = _coast.CoastGeometry(b.fwa.tree, bbox)
    # THE LINE THE EDGE IS READ ON: the graph's own lowest run of sections of each blue line, mouth first (as the dry
    # run and `shore.graph_lines` read it). Never `b.chains`: a blue line that carries added-stream pieces (Burnaby's
    # Power House Creek, with two tributary branches folded onto its key) has a merged chain geometry that is not one
    # mouth-to-top line, and the edge read on it landed 61 m below the river's edge (T685 build, 2026-11-12)
    # (T1530 N4) each line made when first asked for: the lines ending in the sea or entering tidal water, never all
    chains = _shore.LowestLines(graph, geoms)
    mouth_node: dict[str, object] = {}
    for nid in sorted(graph.nodes):
        n = graph.nodes[nid]
        if n.kind == NodeKind.stream and n.blk and (n.blk not in mouth_node or n.down_m < mouth_node[n.blk].down_m):
            mouth_node[n.blk] = n
    # A LINE ENDING IN THE SEA: nothing leaves it at its mouth (`shore.leaves_at_mouth`). Not "its lowest piece has no
    # edge out": since the closure areas are cut after the coast cut (T1199), a lowest piece can hold a distributary
    # leaving kilometres up, and the line was no longer seen ending in the sea (Lost Shoe, Camper, Schmidt, Clanninick).
    _view = _bs.View(graph, geoms)
    _leaves = _shore.edge_leave_measures(graph, geoms, _view)
    # (T1530 N4) the cheap test first, so a line is made only for a line that ends (both tests read, neither writes)
    ends = sorted(bk for bk, n in mouth_node.items()
                  if not _shore.leaves_at_mouth(graph, n, _leaves, _coast.TIDAL_STUB_M) and bk in chains)
    sea_mouth = frozenset(bk for bk, s in zip(ends, cg.in_sea([shapely.get_point(chains[bk].geometry, 0) for bk in ends])) if s)
    e1450 = _coast.edge1450_tops(b.fids)
    cache: dict = {}

    def edge(blk, via):
        if (blk, via) not in cache:
            ch = chains.get(blk)
            if ch is None:
                raise SystemExit(f"coast: line {blk} enters tidal water but has no geometry to find the water's edge on")
            cache[blk, via] = cg.edge(ch.geometry, ch.mouth_measure, ch.mouth_measure + ch.geometry.length, via, own=blk)
        return cache[blk, via]
    held = _held.load(CURATED.waters.shore_held)
    if bbox is not None:
        held = {k: v for k, v in held.items() if k in mouth_node}
    # a line the owner ruled on that a DFO-written boundary now governs (a split classified or added since) is rank
    # 1's: listed in the owner record, never cut twice
    now_governed = sorted(k for k in held if k in governed)
    if now_governed:
        print(f"  coast: {len(now_governed)} owner-ruled line(s) are governed by a DFO-written boundary now: {now_governed[:5]}")
        held = {k: v for k, v in held.items() if k not in governed}
    pts, whole, rows = _coast.coast_rule(graph, tidal=tidal, e1450=e1450, edge=edge, sea_mouth=sea_mouth,
                                         governed=governed, held=held,
                                         existing=_shore.standing_boundaries(graph), leaves_at=_leaves)
    out = Path(args.out)
    # THE OWNER'S RULINGS APPLIED: every row of the held file, as written
    owner_rows = [{**{k: v for k, v in held[bk].items()}, "blk": bk} for bk in sorted(held)]
    (out / _coast.OWNER_RECORD).write_text(json.dumps({"_about": _coast.OWNER_ABOUT, "lines": owner_rows,
                                                       "splits_without_authority": _coast.unclassified(b.tidal_limits, b.split_authority),
                                                       "held_now_governed": now_governed},
                                                      indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    pts = place_points(graph, pts)
    # (T1530 N4) the view made above: nothing since has cut the graph or changed a geometry
    sweep = _bs.sweep(graph, geoms, pts, view=_view)

    def _write(moved=(), resid=()):
        (out / _shore.RECORD).write_text(json.dumps(
            {"_about": _coast.RECORD_ABOUT, "rule": _coast.RULE, "cuts": len(pts), "tidal_sections": len(tidal),
             "runs": rows}, indent=1) + "\n", encoding="utf-8")
        _bs.write_record(out / "braid_sweep_shore.json", sweep, list(moved), list(resid), stage="shore")

    bad = _bs.length_cut_failures(sweep)
    if bad:
        _write()
        raise SystemExit(f"coast: {len(bad)} coast cut(s) meet a braid ({sweep.counts()}): see braid_sweep_shore.json "
                         "and shore_cuts.json — a line's own braid across its coast crossing is the owner's call "
                         "(his ruling goes in waters/shore_held.json)")
    before = len(graph.nodes)
    moved, resid = [], []
    if pts:
        missed: list = []
        split_graph_at(graph, geoms, pts, fid_index, applied=applied_splits, missed=missed)
        _say_missed("coast", missed)
        b.missed_splits.extend(missed)
        _bs.apply_rehomes(graph, sweep.rehomes)
        moved = _bs.rehome_host_edges(graph, geoms, pts)
        resid = _bs.residual_straddles(graph, geoms, pts)
    _write(moved, resid)
    if resid:
        raise SystemExit(f"coast: {len(resid)} network(s) straddle a coast cut after it was made — see "
                         "braid_sweep_shore.json")
    # what the record of tidal sections is built from at the end (`build_registry`): the lines tidal whole, and every
    # line cut whose piece below goes tidal (its pieces at or below the cut)
    b.coast_whole = {w["blk"]: w["why"] for w in whole}
    b.coast_ok_cuts = {r["blk"]: float(r["cut_m"]) for r in rows if r.get("cut_m") is not None and r.get("below_cut_tidal")}
    print(f"  coast cuts: {len(pts)} line(s) cut at the coast crossing -> {len(graph.nodes) - before} new section(s); "
          f"{len(whole)} line(s) tidal whole; {sum(1 for r in rows if r.get('not_cut'))} line(s) not cut "
          f"({_shore.RECORD}); {len(held)} by the owner's ruling ({_coast.OWNER_RECORD}); sweep cases {sweep.counts()}, "
          f"{len(moved)} edge(s) re-homed, 0 network(s) straddle")
    b.tick("coast cuts")


def mark_membership(b: _Build) -> None:
    """MEMBERSHIP + GATES: area membership, the sliver gate (asserts only), the close-pair report,
    management units, then the reach-qualified name variants (they wait for the cuts).

    Reads: args, bbox, graph, geoms, fids, crossings, straddles, mu_straddles (T1474), wb_polys, catalog_polys, area_defs, clean_inside,
    _short_before_cuts, _nv_reach. Writes: wbk_polys, area_gate (the gate's child, joined before `write_graph`)."""
    args, bbox, graph, geoms, wb_polys, catalog_polys, area_defs, clean_inside, _short_before_cuts, _nv_reach = b.args, b.bbox, b.graph, b.geoms, b.wb_polys, b.catalog_polys, b.area_defs, b.clean_inside, b._short_before_cuts, b._nv_reach
    _tick = b.tick
    from pipeline.atlas.graph.names import apply_name_variants
    # AREA MEMBERSHIP (supersedes the 2026-08-16 "lazy at resolve time" decision). Membership is
    # computed HERE, for every catalog area, because resolve time cannot afford it: testing a polygon
    # against sections needs the 2 GB geometry sidecar, which the review app does not load and should
    # not have to. Doing it once at build costs one STRtree pass and turns every area into an `area:`
    # registry item carrying its sections — after which `within(area)` is a set intersection needing no
    # geometry at all.
    #
    # It also collapses two divergent paths into one. A rule-scoped `area_boundary` split (splits.json,
    # scoped to one water by `applies_to`) already flagged `in_areas` eagerly; blanket areas from
    # areas.json were cut but never flagged, so a `within(ecological reserve)` rule had no item to
    # resolve against and simply failed. Both now produce the same kind of item, and the resolver
    # applies one rule to both (see resolve_extent: intersect with the rule's items, or take the whole
    # area when the rule names no water).
    # ONE POLYGON SOURCE, and `wb_polys` is it — curated lakes included, merged where it is
    # loaded. This used to be built here as `{**wb_polys, **added_lake_polys}`, which meant
    # the curated lakes existed for the membership and MU passes and for nothing else; the
    # tile geometry is pickled from `wb_polys` and never saw them.
    wbk_polys: dict = dict(wb_polys)
    if catalog_polys:
        from pipeline.common.models import WATERBODY_KINDS
        from pipeline.atlas.splits.area_catalog import area_id as _area_id
        from pipeline.atlas.splits.border import mark_inside_areas
        _polys = {_area_id(ad.get("kind", ad["id"]), nm): pl
                  for ad in area_defs for nm, pl in (catalog_polys.get(ad["id"], {}) or {}).items()}
        # A minted waterbody (isolated lake, marsh, reservoir) has no line geometry, so the membership
        # test has nothing to measure — and those are exactly the waters an area closure most often
        # names. Load their FWA polygons and key them by node id. Loaded ONCE here and reused for the
        # MU pass below, which needs the same polygons for the same reason.
        # Every waterbody, not just the ones with no line geometry: a NODED lake's sidecar
        # geometry is the under-lake route through it, which is the wrong shape to test a
        # polygon against. Its actual outline is here.
        _straddlers: list = []
        from pipeline.atlas.splits.coast import edge1450_tops
        # T1474: each blue line's mouth crossing, which a unit line running down the river it enters is not along
        _flags = mark_inside_areas(graph, geoms, _polys,
                                   extra={f"lake:{w}": pl for w, pl in wbk_polys.items()},
                                   cutter=clean_inside, straddlers=_straddlers,
                                   crossings=b.crossings if b.crossings is not None else edge1450_tops(b.fids),
                                   straddles=b.straddles)
        print(f"  area membership: {_flags} flag(s) across {len(_polys)} area(s) "
              f"({len(wbk_polys)} minted waterbody polygon(s) included; {len(clean_inside)} "
              f"cut area(s) stamped by their cutter)")
        _tick("area membership")
    else:
        _straddlers = []

    # THE SLIVER GATE (BOUND round, 2026-10-06). ASSERTS ONLY: it repairs nothing. A cut that leaves a
    # stream piece under `sliver_gate.SLIVER_M`, or a clean-cut piece straddling the inside its cutter
    # decided, stops the build and names every one (also written to sliver_gate.json in --out), so
    # the SOURCE that made it can be fixed. FWA's own short pieces are not cuts and are not counted.
    from pipeline.atlas.splits.sliver_gate import check as _sliver_check
    _sliver_check(graph, _short_before_cuts, _straddlers, Path(args.out))
    # THE AREA-CUT GATE (T1199). ASSERTS ONLY, like the sliver gate: each closure area's built pieces against its
    # polygon — no member with more than floor - band of line beyond the edge band, no open piece with line deeper
    # than 5 m inside, no piece under the floor an area cut made (area_cut_gate.json, written pass or fail).
    if catalog_polys:
        from pipeline.atlas.splits import area_cut_gate as _area_gate
        from pipeline.atlas.splits import area_edge_calls as _edge_calls
        # (T1493 A5) read-only: run in a forked child beside the later steps, joined before `write_graph` (a failed
        # gate still stops the build before graph.pkl). Its inputs are read HERE, by this process and its recorder.
        from pipeline.atlas.forked import Forked
        _gate_areas, _gate_calls = _area_gate.closure_areas(area_defs, catalog_polys), _edge_calls.load()
        if b.bbox is not None:      # (T1253) a small build has only the lines inside its box
            _gate_calls = _edge_calls.in_graph(_gate_calls, graph)
        b.area_gate = Forked(lambda: _area_gate.check(graph, geoms, _gate_areas, Path(args.out), calls=_gate_calls))
        _tick("area-cut gate")
    # THE CLOSE-PAIR REPORT (T179, owner 2026-10-25): every curated cut 5-25 m from any other boundary
    # (curated, gauge, area, border, length, lake edge, line end) -> close_pairs.json. A report, not a gate.
    from pipeline.atlas.splits.close_pairs import report as _close_pairs
    Path(args.out).mkdir(parents=True, exist_ok=True)
    _close_pairs(graph, Path(args.out))

    # MANAGEMENT UNITS. Separate pass from area membership, and unconditional, because the two
    # are different kinds of fact: `in_areas` is membership of a REGULATED area and exists only
    # where someone wrote a rule; `mus` is administrative geography that is true everywhere.
    # Zone regulations ("in MU 4-5, no bait") resolve through `mus` and nothing else — before
    # this pass, MU came only from the synopsis entry, so unnamed streams had no MU and no zone
    # rule could reach them. Measured: every piece in B.C. has one (T1399: a piece outside B.C. ending on its line
    # has none), 99.14% of sections in exactly one MU.
    from pipeline.atlas.splits.border import load_mu_polys, mark_mus
    _mu_polys = load_mu_polys(b.fwa.tree, bbox)
    if _mu_polys:
        _mu_stats: dict = {}
        from pipeline.atlas.splits.coast import edge1450_tops
        _mu_flags = mark_mus(graph, geoms, _mu_polys,
                             extra={f"lake:{w}": pl for w, pl in wbk_polys.items()}, stats=_mu_stats,
                             crossings=b.crossings if b.crossings is not None else edge1450_tops(b.fids),
                             straddles=b.mu_straddles)
        _with_mu = sum(1 for n in graph.nodes.values() if n.mus)
        print(f"  management units: {_mu_flags} flag(s) across {len(_mu_polys)} MU(s); "
              f"{_with_mu}/{len(graph.nodes)} sections stamped; "
              f"{_mu_stats.get('kept_the_mu_holding_most', 0)} left in no MU by the edge rule kept the MU holding most of "
              f"them, {_mu_stats.get('outside_every_mu', 0)} lying outside B.C. kept none (T1399)")
        from pipeline.atlas.splits.border import write_mu_fallback
        Path(args.out).mkdir(parents=True, exist_ok=True)
        _mu_file = write_mu_fallback(Path(args.out), _mu_stats.get("mu_fallback", []))
        print(f"  management units: {len(_mu_stats.get('mu_fallback', []))} left in no MU by the edge rule -> {_mu_file}  "
              "(report only)")
        _tick("management units")

    # The REACH-qualified variants only: these name a measure range and must land on a section
    # boundary, so they wait for the splits. Everything else was applied before the prune, above.
    if _nv_reach:
        n = apply_name_variants(graph, _nv_reach)
        print(f"  applied {len(_nv_reach)} reach-qualified variant entries -> {n} node attachments")
    b.wbk_polys = wbk_polys


def write_graph(b: _Build) -> None:
    """GRAPH ARTIFACTS: waterbody_polys.pkl (each waterbody's SHAPE), graph.pkl, geometries.pkl. After the registry
    (T678 plan 5): the nodes carry their tidal owner when graph.pkl is written.

    Reads: args, graph, geoms, wb_polys. Writes: out (created)."""
    args, graph, geoms, wb_polys = b.args, b.graph, b.geoms, b.wb_polys
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    if wb_polys:
        # A waterbody has TWO geometries and they answer different questions: `geometries.pkl`
        # holds the under-lake ROUTE a river takes through it (a line, for topology), this holds
        # its SHAPE (a polygon, for drawing). One file per fact; neither is derivable from the
        # other, and drawing the route as the shape is what renders a lake as a spiky asterisk.
        import pickle as _pk
        with (out / "waterbody_polys.pkl").open("wb") as _fh:
            _pk.dump({f"lake:{w}": pl for w, pl in wb_polys.items()}, _fh, protocol=5)
        print(f"  wrote waterbody_polys.pkl ({len(wb_polys):,} outlines)")
    # (T1029) each stream piece's compass banks from its own final geometry, before graph.pkl is written
    from pipeline.atlas.graph.graph import stamp_drawn_banks
    print(f"  drawn banks stamped on {stamp_drawn_banks(graph, geoms):,} stream pieces")
    write_artifact(graph, str(out / "graph.pkl"), input_hashes=b.input_hashes, build=getattr(b, "build_facts", None))
    write_artifact(geoms, str(out / "geometries.pkl"), input_hashes=b.input_hashes)
    b.out = out


def water_registry(b: _Build, graph, *, areas: bool = True) -> tuple[dict, dict]:
    """THE REGISTRY'S WATERS from `graph`: the items and every grouping pass (boundary confidence, named waterbodies,
    curated-only wbks, the flowing-polygon fold, the confirmed sloughs, mined names, lake parts, outside-area items).
    Pure: prints and writes nothing; returns (registry, {counts and the passes' reports}). Called twice by a build:
    before the coast cut, so it is decided on the tidal water rank 1 makes (`cut_shores`, `tidal.rank1_owners`), and
    for the registry that is written (`build_registry`), which adds the MUs, one-water, the
    region units and the tidal mouths on top. `areas=False` (the call before the shore cuts): the area flags are
    stamped after every cut (`mark_membership`), so no closure area is an item yet and `outside_area_items`, which
    refuses a missing area, is left out; no tidal answer reads an area item.

    Reads: splits, lake_names, wetland_names, _nv_all, wb_polys, _mined, added_lake_parts, area_defs, city_mouths."""
    from pipeline.atlas.registry import (add_boundary_confidence, add_curated_wbk_items, add_lake_parts,
                                         add_waterbody_items, build_registry as _items, outside_area_items)
    info: dict = {}
    # `build_registry` reads overrides.json itself for the waterbody keys a curator pinned by
    # hand, so an FWA-unnamed water a regulation names still becomes an item. See
    # `pipeline.atlas.registry.build.pinned_by_override`.
    registry = _items(graph, source=b.fwa.tree,     # the drainage areas read the build's own source tree (T667 slice 8)
                      city_mouths=b.city_mouths)    # T1246: the city creeks' own mouths take their Areas
    info["named"] = len(registry)
    # T207: each curated boundary carries its split's authored confidence (display only)
    registry = add_boundary_confidence(registry, b.splits)
    # Named waterbodies the graph alone misses: isolated named lakes/reservoirs with no through-stream
    # (never noded, e.g. Frazer Lake) and wetlands (never noded). Add them from the FWA layers so a reg
    # can target them by name or a curated wbk/gnis pin.
    n0 = len(registry)
    registry = add_waterbody_items(registry, b.lake_names, "lake")
    info["lakes"] = len(registry) - n0
    registry = add_waterbody_items(registry, b.wetland_names, "wetland")
    info["wetlands"] = len(registry) - n0 - info["lakes"]
    # Waterbodies named ONLY by curation (name_variants wbk target on an isolated FWA-unnamed lake) —
    # add them so the curated name is matchable (e.g. Redstart Lake's 2nd polygon).
    n1 = len(registry)
    registry = add_curated_wbk_items(registry, b._nv_all)
    info["curated_wbk"] = len(registry) - n1
    # ONE FLOWING WATER, LINES AND POLYGONS (user rulings 2026-10-03): a river's or slough's
    # polygons join its line's item; a slough drawn only as polygons is one stream item; EVERY
    # flowing polygon leaves as kind `stream`, so `item.kind` is the water kind and nothing
    # downstream recomputes it. `pipeline.atlas.sidecars` applies the same pass to a finished build.
    from pipeline.atlas.registry.flowing import merge_flowing_polygons
    _mrep: dict = {}
    registry = merge_flowing_polygons(
        registry, graph, {f"lake:{w}": pl for w, pl in (b.wb_polys or {}).items()}, _mrep)
    info["merge_report"] = _mrep
    # T322: the owner-CONFIRMED slough polygons join the one stream through them; no stream through -> ignored
    # (`flowing.fold_confirmed_sloughs`, read from the applied file `waters/slough_calls.json`). Behind FOLD_CONFIRMED.
    from pipeline.atlas.registry import flowing as _flowing
    if _flowing.FOLD_CONFIRMED:
        from pipeline.tools.slough_calls import load as _load_slough_calls
        _srep: dict = {}
        registry = _flowing.fold_confirmed_sloughs(registry, graph, _load_slough_calls(), _srep)
        info["slough_report"] = _srep
    # T679 #5 (owner D1): a river's unnamed widening pond IS the river — folded into the stream item whose main flow runs
    # through it, so its water kind is the river's everywhere (`flowing.fold_widening_ponds`)
    _wrep: dict = {}
    registry = _flowing.fold_widening_ponds(registry, graph, _wrep, kept_lakes=_flowing.load_pond_calls())
    info["widening_report"] = _wrep
    # T1659: the ponds the owner himself called the river, which that test never takes (`flowing.fold_river_calls`)
    # A creek known only by a found name is an item after `add_mined_names`: its ponds join it there
    _rrep: dict = {}
    _river_calls = _flowing.load_river_calls()
    _found_calls = {p: i for p, i in _river_calls.items() if i.startswith("blk:")}
    registry = _flowing.fold_river_calls(registry, graph, {p: i for p, i in _river_calls.items() if p not in _found_calls},
                                         _rrep, subset=b.bbox is not None)
    info["river_call_report"] = _rrep
    # T753 (owner 2026-11-15): a nameless line that leaves a lake and comes back into the same lake is the lake's, not
    # its river's (`registry.lake_loops`). After every fold, so the lake's holder is final (a river's own polygon or
    # widening keeps its loop as a braid). A loop that would divide its lake by a cut area stays with its river
    # (criterion 5, Kotcho Lake); the area flags exist only after `mark_membership`, so the pre-shore call has none.
    from pipeline.atlas.registry.lake_loops import cut_area_ids, move_lake_loops
    _lrep: dict = {}
    registry = move_lake_loops(registry, graph, _lrep, area_defs=b.area_defs if areas else None,
                               cut_ids=cut_area_ids(b.area_defs, b.catalog_polys) if areas else None)
    info["lake_loop_report"] = _lrep
    # P9 (owner 2026-11-26, "Treat marshes as lakes"): what is still a wetland after the folds is a lake
    from pipeline.atlas.registry.still_water import marshes_are_lakes
    _marsh: dict = {}
    registry = marshes_are_lakes(registry, _marsh)
    info["marsh_report"] = _marsh
    # T224 mined names: labels on the item that already owns the feature, after every grouping pass
    from pipeline.atlas.registry.mined import add_mined_names
    _mined_rep: dict = {}
    registry = add_mined_names(registry, graph, getattr(b, "_mined", []) or [], _mined_rep)
    info["mined_report"] = _mined_rep
    _frep: dict = {}
    registry = _flowing.fold_river_calls(registry, graph, _found_calls, _frep, subset=b.bbox is not None)
    info["river_call_report"] = {k: ({c: n + _frep[k][c] for c, n in v.items()} if k == "counts" else v + _frep[k])
                                 for k, v in _rrep.items()}
    # Which curated lake PART belongs to which lake (`item.part_of` in the bundle): written here,
    # once, from the polygons the ingest read; refused when they and this build disagree. A lake
    # with parts owns no section of its own (`add_lake_parts`).
    registry = add_lake_parts(registry, b.added_lake_parts, subset=b.bbox is not None)
    # A water the book's geography puts OUTSIDE an area its polygon touches (Kennedy Lake and
    # Pacific Rim, user ruling 2026-10-03): stated once on the area definition, applied to the
    # registry's area item, so every reader of that item agrees (`registry.outside_area_items`).
    if areas:
        registry = outside_area_items(registry, b.area_defs, subset=b.bbox is not None)
    return registry, info


def build_registry(b: _Build) -> None:
    """REGISTRY (parser truth) from the finished graph, plus the waterbody, curated, flowing-polygon,
    lake-part, outside-area, MU and region-unit passes; written with the section handle table.

    Reads: out, fwa, bbox, graph, geoms, splits, lake_names, wetland_names, _nv_all, wb_polys, wbk_polys,
    added_lake_parts, area_defs, catalog_polys. Writes: registry, wbk_polys (topped up)."""
    out, fwa, bbox, graph, geoms, splits, lake_names, wetland_names, _nv_all, wb_polys, wbk_polys, added_lake_parts, area_defs, catalog_polys = b.out, b.fwa, b.bbox, b.graph, b.geoms, b.splits, b.lake_names, b.wetland_names, b._nv_all, b.wb_polys, b.wbk_polys, b.added_lake_parts, b.area_defs, b.catalog_polys
    out.mkdir(parents=True, exist_ok=True)       # T678 plan 5: the registry is written before graph.pkl
    _tick = b.tick
    # Registry (parser truth) — build from the finalized graph + persist, so the parser tools
    # (matcher / batch_exporter / ingest) never need to rebuild the graph from the ~10GB FWA data.
    from pipeline.atlas.registry import add_mu_sets, write_registry
    # `build_registry` reads overrides.json itself for the waterbody keys a curator pinned by
    # hand, so an FWA-unnamed water a regulation names still becomes an item. See
    # `pipeline.atlas.registry.build.pinned_by_override`.
    registry, _info = water_registry(b, graph)
    # (RULINGS K12) a marsh the registry made a lake is in its watershed, as a lake FWA gives no code is
    from pipeline.atlas.registry.basins import give_marshes_their_basin
    registry = give_marshes_their_basin(registry, graph, _info["marsh_report"]["items"], b.wetland_basins)
    # (T1259) the assigned lines bring their geometry, not their old water's ids (`scrub_line_owner_refs`); every line
    # the line owners assign landed in its water's item (none pruned, none left behind), no id answers to two waters.
    # (review L1) The scrub runs AFTER `water_registry`'s inner passes (flowing folds, lake parts, MU sets): none of
    # them reads `ref_ids` to decide anything (they group by item id and section), and the matcher, the only reader
    # that resolves a ref to a water (`build_id_index`), reads the registry as written here.
    from pipeline.atlas.graph.names import (check_line_owner_inflows, check_line_owners, inflows_to_assigned_lines,
                                            scrub_line_owner_refs, unnamed_neighbours_of_assigned_lines)
    _dropped = scrub_line_owner_refs(registry, b._owners, graph)
    print(f"  line owners: {len(_dropped)} inherited id(s) kept off their new water: {', '.join(_dropped) or '-'}")
    check_line_owners(registry, b._owners, graph)
    # (review M2) water flowing into an assigned line becomes its new water's tributary: named, every build
    _in = inflows_to_assigned_lines(graph)
    print(f"  line owners: {len(_in)} blue line(s) flow into an assigned line (their new water's tributaries): "
          + (", ".join(f"{a} ({how}, on {b_})" for a, b_, how in _in) or "-"))
    # (re-review 2) and they must be exactly the ones the owner accepted (each entry's `inflows`): else the build stops
    check_line_owner_inflows(graph, b._owners)
    # (review L2) a same-code channel beside an assigned line is named by its neighbours (`follow_connections`): what
    # each ended up called, every build
    _nb = unnamed_neighbours_of_assigned_lines(graph)
    print(f"  line owners: {len(_nb)} same-code line(s) beside an assigned line: "
          + (", ".join(f"{a} ({nm})" for a, nm in _nb) or "-"))
    print(f"  registry: {_info['named']} named items")
    print(f"  + {_info['lakes']} isolated named lake item(s) + {_info['wetlands']} named wetland item(s)")
    print(f"  + {_info['curated_wbk']} curated-only wbk item(s) (named via name_variants)")
    _mrep = _info["merge_report"]
    print(f"  flowing polygons: {_mrep['absorbed']} item(s) folded into {len(_mrep['merged'])} "
          f"stream(s) + {len(_mrep['own_items'])} stream(s) of their own; "
          f"{sum(len(x['polygons']) for x in _mrep['unnamed_polygons'])} unnamed polygon(s) "
          f"taken by a slough")
    (out / "merge_report.json").write_text(json.dumps(_mrep, indent=1) + "\n", encoding="utf-8")
    if "slough_report" in _info:
        _srep = _info["slough_report"]
        print(f"  confirmed sloughs (T322): {_srep['counts']}")
        (out / "slough_fold_report.json").write_text(json.dumps(_srep, indent=1) + "\n", encoding="utf-8")
    _wrep = _info["widening_report"]
    print(f"  widening ponds (T679 #5): {_wrep['counts']} (held: two streams / a cut on its edge)")
    (out / "widening_fold_report.json").write_text(json.dumps(_wrep, indent=1) + "\n", encoding="utf-8")
    _rrep = _info["river_call_report"]
    print(f"  ponds the owner called the river (T1659): {_rrep['counts']}")
    for _h in _rrep["held"]:
        print(f"    NOT joined, a cut stands on its edge: {_h['pond']} ({_h['items'][0]}): {', '.join(_h['aliases'])}")
    (out / "river_call_report.json").write_text(json.dumps(_rrep, indent=1) + "\n", encoding="utf-8")
    _lrep = _info["lake_loop_report"]
    print(f"  lake loops (T753): {_lrep['counts']} -> lake_loop_report.json")
    (out / "lake_loop_report.json").write_text(json.dumps(_lrep, indent=1) + "\n", encoding="utf-8")
    print(f"  marshes read as lakes (P9): {len(_info['marsh_report']['items'])}")
    _mined_rep = _info["mined_report"]
    print(f"  mined names: {_mined_rep['labelled']} on an existing item, {_mined_rep['own_items']} item(s) of "
          f"their own, {_mined_rep['absent']} on a feature not in the atlas (pruned or absent) -> mined_names_report.json")
    # EACH ONE NAMED (T1242 review): an accepted name whose line is not in the atlas is listed by blue line and name, in
    # the log and the atlas record, never only counted (non-fatal: the 12 of 2026-11-27 predate the loop pass)
    for _a in _mined_rep.get("absent_named") or []:
        print(f"    not in the atlas: {', '.join(_a['blks']) or '(no blue line)'}  {' / '.join(_a['names'])}")
    (out / "mined_names_report.json").write_text(json.dumps(_mined_rep, indent=1, sort_keys=True) + "\n",
                                                 encoding="utf-8")
    if added_lake_parts:
        print(f"  {len(added_lake_parts)} curated lake part(s) name their lake (part_of)")
    _tick("build_registry")
    # Isolated/overlaid waterbodies have a node but NO sidecar geometry (the client draws them from the
    # FWA polygon layer), so load their own wbk polygon for add_mu_sets. Select on missing GEOMETRY,
    # not on missing sections: since these waters are minted as nodes their items do have a section,
    # and keying off `not section_ids` would silently leave every one of them with no MUs. Nor on
    # kind: a flowing polygon of its own (Bowman Slough) is a `stream` item keyed by its wbk.
    nogeom_wbks = {iid.split(":", 1)[1] for iid, it in registry.items()
                   if iid.startswith("wbk:") and it.section_ids
                   and not any(geoms.get(nid) is not None for nid in it.section_ids)}
    _missing = nogeom_wbks - set(wbk_polys)          # already loaded for the area pass; top up any rest
    if _missing:
        wbk_polys = {**wbk_polys, **get_waterbody_polys(fwa, _missing, bbox)}
    print(f"  {len(wbk_polys)} isolated waterbody polygon(s) for MU calc ({len(nogeom_wbks)} needed, "
          f"{len(_missing)} newly loaded)")
    _mu_all = get_mu_polys(fwa)
    registry = add_mu_sets(registry, geoms, _mu_all, wbk_polys)
    # T664: a water the curator named across several codes (`name_variants` record `one_water: true`, the Okanagan
    # River Oxbows) is ONE item; absorbed ids go to the survivor's `aliases`. After the MUs (each member's own count).
    from pipeline.atlas.registry.one_water import merge_one_waters, one_water_names, one_water_takes
    _owrep: dict = {}
    registry = merge_one_waters(registry, one_water_names(_nv_all), _owrep, one_water_takes(_nv_all))
    for _nm, _r in _owrep.items():
        print(f"  one water (T664) {_nm}: {len(_r['absorbed'])} item(s) into {_r['survivor']}, "
              f"{_r['sections']} section(s); listed still water taken as stream: {len(_r.get('took_still_water', ()))}; "
              f"kept apart (still water): {len(_r['kept_apart'])}")
    (out / "one_water_report.json").write_text(json.dumps(_owrep, indent=1) + "\n", encoding="utf-8")
    # Each region item carries the MUs lying in it, so a Region 7 row's MUs name its ZONE
    # (`reach.outside.entry_regions`): `@7-30+7-37+7-38` is 7A, `@7-31+7-36` is 7B.
    from pipeline.atlas.registry.build import add_region_units
    from pipeline.atlas.splits.area_catalog import area_id as _rid
    _reg_polys = {_rid("region", nm): pl
                  for ad in (area_defs or []) if ad.get("kind") == "region"
                  for nm, pl in (catalog_polys.get(ad["id"], {}) or {}).items()}
    registry = add_region_units(registry, _reg_polys, _mu_all)
    print("  region units: " + ", ".join(
        f"{rid.split(':')[-1]} {len(registry[rid].mus)}" for rid in sorted(_reg_polys) if rid in registry))
    _tick("add_mu_sets")
    # T326: a tidal mouth at a NATURAL end (no boundary object stands there) is named on its item: `<item>__mouth`,
    # its alias the tidal id (`tidal.add_mouth_boundaries`). Last, so no later pass rebuilds the boundaries.
    if b.tidal_placed:
        from pipeline.atlas.splits import tidal as _tidal
        registry = _tidal.add_mouth_boundaries(registry, b.tidal_placed)
    # T678: THE ONE TIDAL RECORD (`tidal_sections.json`), made here once, on the registry about to be written: rank 1
    # (the reach's resolvers on this registry), the lines tidal for their length and the pieces below each coast cut
    # (`cut_shores`). The coast cut was decided on rank 1 as the registry's waters stood before it, cut differently (the
    # length cap runs after it): the WATER both cover must be the same (`coast.water_cover`), or the build stops.
    from pipeline.atlas.splits import coast as _coast
    if getattr(b, "shore_tidal", None) is not None:
        _owners = _coast.tidal_owners(graph, registry, list(getattr(b, "tidal_limits", None) or ()),
                                      getattr(b, "tidal_ids", None) or {}, getattr(b, "coast_whole", {}),
                                      getattr(b, "coast_ok_cuts", {}), table=getattr(b, "split_authority", {}),
                                      strict=bbox is None)
        # T1808: a piece of the sea the Freshwater Atlas draws as a lake (`splits.sea_shapes`), each on the owner's word
        from pipeline.atlas.splits import sea_shapes as _sea
        _sea_own = _sea.owners(graph, registry, _sea.load(CURATED.waters.sea_shapes), strict=bbox is None)
        for _s, _o in _sea_own.items():
            _owners.setdefault(_s, _o)
        print(f"  sea shapes: {len(_sea_own)} section(s) of the sea the Freshwater Atlas draws as lakes: tidal")
        _rank1 = {s for s, o in _owners.items() if o.startswith(("split:", "water:"))}
        _cov = _coast.water_cover(graph, _rank1)
        if _cov != b.shore_tidal_cover:
            _k0, _k1 = set(b.shore_tidal_cover), set(_cov)
            _diff = sorted(k for k in _k0 | _k1 if b.shore_tidal_cover.get(k) != _cov.get(k))
            (out / "shore_tidal_mismatch.json").write_text(json.dumps(
                {"water_differs_on": _diff, "before_the_coast_cut": {k: b.shore_tidal_cover.get(k) for k in _diff},
                 "in_the_registry_written": {k: _cov.get(k) for k in _diff}}, indent=1, default=str) + "\n",
                encoding="utf-8")
            raise SystemExit(f"coast: the tidal water the coast cut was decided on is not the registry's on "
                             f"{len(_diff)} line(s) {_diff[:5]} — see shore_tidal_mismatch.json (no registry written)")
        # T678 PLAN 5: the owner on each node too (owner B: kept in the graph, marked tidal), graph.pkl written after
        _on = _coast.record_tidal(out, graph, _owners, getattr(b, "coast_whole", {}))
        print(f"  tidal record: {len(_owners):,} section(s) -> {out / _coast.TIDAL_RECORD} (rank 1 covers the same "
              f"water as the coast cut was decided on: {len(_cov)} line(s)/lake(s)){'; on the graph nodes' if _on else ''}")
    # T679 #1 (`border.ONE_OUTSIDE_FLAG`, ON since the wave-4 build): ONE outside-B.C. flag — every node in
    # no region polygon stamped `out_of_bc` too, before graph.pkl is written, so the reach, the tiles and the walk read
    # one answer
    # one answer. Measured on every build (the count the flip would stamp), written to `step10_report.json`.
    from pipeline.atlas.splits import border as _border
    _rless = _border.regionless(graph, registry)
    _unstamped = sorted(n for n in _rless if not graph.nodes[n].out_of_bc)
    # T679 #6 (`registry.build.NAMED_NODES_ARE_IN_ITEMS`, ON since the wave-4 build): a node no registry
    # water holds carries no name, so the map never names water a tap opens as unnamed. Measured on every build.
    from pipeline.atlas.registry import build as _rb
    _unheld = _rb.unheld_named(graph, registry)
    (out / "step10_report.json").write_text(json.dumps({
        "_about": "T679 step 10, measured on this build (wave 4 flips the switches): #1 the nodes in no region polygon "
                  "not stamped out_of_bc (`border.ONE_OUTSIDE_FLAG`), #6 the named nodes no registry water holds "
                  "(`registry.build.NAMED_NODES_ARE_IN_ITEMS`). Read by people.",
        "one_outside_flag": _border.ONE_OUTSIDE_FLAG, "regionless": len(_rless),
        "regionless_not_out_of_bc": {"count": len(_unstamped), "sample": _unstamped[:50]},
        "named_nodes_are_in_items": _rb.NAMED_NODES_ARE_IN_ITEMS,
        "named_in_no_water": {"count": len(_unheld), "by_kind": _rb.count_by_kind(graph, _unheld),
                              "sample": [[n, graph.nodes[n].display_name] for n in _unheld[:50]]}},
        indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"  step 10 (T679): {len(_unstamped):,} regionless node(s) not out_of_bc, {len(_unheld):,} named node(s) in no "
          f"water -> step10_report.json")
    if _border.ONE_OUTSIDE_FLAG:
        print(f"  outside B.C. (T679 #1): {_border.mark_regionless(graph, registry):,} node(s) in no region stamped out_of_bc")
    if _rb.NAMED_NODES_ARE_IN_ITEMS:
        print(f"  names (T679 #6): {_rb.clear_unheld_names(graph, registry):,} named node(s) in no water lose the name")
    # (T926) THE LAST NAME STEP, the one helper sidecars runs too (`registry.build.finish_names`): every whole-feature wbk
    # name of `name_variants.json` on its item (an isolated lake is minted after the names were put on the graph), then a
    # lettered shown name for a water shown by a number (owner 2026-11-20). After every other pass, the mouth boundaries
    # included: their ids are slugged from the name they were made with, the same in a build and in sidecars.
    from pipeline.atlas.registry.build import finish_names
    registry = finish_names(registry, _nv_all, out)
    write_registry(registry, out / "registry.json")
    print(f"  registry -> {out / 'registry.json'}")
    # THE SECTION HANDLE TABLE, written here because this is where the set of sections is
    # finally known and because exactly one place may decide it. The tile and the bundle both
    # read it; neither invents an order. See pipeline/common/section_handles.
    from pipeline.common.section_handles import FILENAME as _HANDLES, write as _write_handles

    _hd = _write_handles(graph.nodes.keys(), out)
    print(f"  {len(graph.nodes):,} section handles -> {out / _HANDLES}  (digest {_hd})")
    b.registry = registry
    b.wbk_polys = wbk_polys


def write_sidecars(b: _Build) -> None:
    """SIDECARS: the area catalog, region homes, resolved splits, the anchor record, item pins, the
    optional curation gpkg / tributary / lake-io layers, summary.txt and the gauge record.

    Reads: everything the earlier phases wrote. Writes: files under --out only."""
    args, fwa, bbox, out, graph, geoms, chains, fids, pruned_fids, registry, splits, splits_doc, applied_splits, area_polys, wbk_polys, area_defs, catalog_polys, timings, matches_sha = b.args, b.fwa, b.bbox, b.out, b.graph, b.geoms, b.chains, b.fids, b.pruned_fids, b.registry, b.splits, b.splits_doc, b.applied_splits, b.area_polys, b.wbk_polys, b.area_defs, b.catalog_polys, b.timings, b.matches_sha
    _tick = b.tick
    _clock, _t0 = b._clock, b._t0
    _matches_sha = matches_sha
    # THE REGION EACH STRADDLING SECTION LIES IN (`registry.regions`): a fact of this atlas —
    # measured from the region polygons, the waterbody outlines and the section lines written
    # above — so it is written beside them, once, and the reach run, the review app and the
    # bundle all read `region_home.json` instead of measuring it again.
    # The area catalog FIRST: `write_homes` measures each straddler against the region polygons it
    # reads from `area_catalog.gpkg` (CLEAN round: written after it, every full build since
    # 20505230 died here with "area_catalog.gpkg: No such file").
    # Lazy area catalog (polygons only; membership computed at resolve time) — see DECISION 2026-08-16.
    if catalog_polys:
        from pipeline.atlas.splits.area_catalog import catalog_entries, write_area_catalog
        cat = catalog_entries(area_defs, catalog_polys)
        write_area_catalog(cat, out / "area_catalog.gpkg")
        print(f"  area catalog: {len(cat)} referenceable area(s) -> {out / 'area_catalog.gpkg'}")
    from pipeline.atlas.registry import regions as _regions
    _homes = _regions.write_homes(out, registry)
    _hl = sum(1 for s_ in _homes if s_.startswith(_regions.LAKE_PREFIX))
    print(f"  region homes: {len(_homes) - _hl:,} straddling stream piece(s), {_hl:,} straddling "
          f"lake(s) -> {out / _regions.HOME_FILE}")
    if applied_splits:
        from pipeline.atlas.splits.splits import write_resolved
        write_resolved(applied_splits, str(out / "splits.resolved.json"))
    # T326: what this atlas made of every tidal limit — the one file reach, tiles and the review app read for tidal
    from pipeline.atlas.splits import tidal as _tidal
    _tp = _tidal.write_resolved(out, _tidal.resolved_rows(b.tidal_limits, b.tidal_ids, b.tidal_placed))
    print(f"  tidal limits: {len(b.tidal_limits)} -> {_tp}")
    # what this atlas was cut from, split by split: the review tool reads a split added or moved
    # since as "awaiting build" (T133)
    from pipeline.atlas.splits.splits import write_anchor_record
    write_anchor_record(splits_doc, out)
    # (T1333) graph.gpkg's obstacles layer: the one-file gpkg never held an `obstacles` layer, so this read never ran
    # (the fetched obstacles were always their own file, `fiss_obstacles` now). Left empty, as every build had it.
    obstacles = None
    # ITEM PINS: item_id -> (lon, lat), a representative point per registry item.
    #
    # ~21k rows and about a megabyte. It exists so that wanting a MAP PIN does not mean
    # keeping a 4.7 GB GeoPackage alive: `dfo_salmon.dossier` needs one coordinate per water
    # to print an OSM link, and used to open graph.gpkg with a WHERE clause to get it.
    #
    # A REPRESENTATIVE POINT, never a centroid — the centroid of a bent river lands on dry
    # ground, and a curator following that pin ends up looking at a hillside.
    _pins = item_pins(registry, geoms)
    import geopandas as _gpd
    if _pins:
        _ser = _gpd.GeoSeries(
            [__import__("shapely.geometry", fromlist=["Point"]).Point(*v) for v in _pins.values()],
            crs=3005).to_crs(4326)
        _pins = {k: [round(g.x, 5), round(g.y, 5)] for k, g in zip(_pins, _ser)}
    (out / "item_points.json").write_text(json.dumps(_pins, separators=(",", ":")))
    print(f"  item pins: {len(_pins):,} -> {out.name}/item_points.json")
    _tick("item pins")

    # graph.gpkg IS FOR HUMANS, and it is 41% of this build.
    #
    # 4.7 GB and 742 seconds of the 1,810 measured on the province — more than the splits
    # and the graph construction put together. Nothing downstream reads it: not the bundle,
    # not the tiles, not the app. Its readers are the CURATION tools — `dfo_salmon.dossier`
    # and the review backend — which want to open a river in QGIS.
    #
    # So a build made to bundle, to tile, or to check parity should not pay for it, and a
    # build made to curate asks for it. OFF BY DEFAULT: most builds are not curation builds,
    # and 742 seconds is most of the difference between a 30-minute build and an 18-minute
    # one. `dossier.py` and the review backend both name the file they need, so a curator
    # who forgets gets a clear missing-file error rather than a wrong answer.
    if not args.write_gpkg:
        print("graph.gpkg:     skipped — pass --write-gpkg when you are about to curate "
              "(4.7 GB, ~40% of the build)")
        _tick("write artifacts (no gpkg)")
    else:
        gpkg_path = str(out / "graph.gpkg")
        export_graph_gpkg(graph, geoms, gpkg_path, splits=splits, split_points=applied_splits,
                          obstacles=obstacles, area_polys=area_polys if splits else None,
                          wbk_polys=wbk_polys)
        _tick("write artifacts + gpkg")

    if args.tributaries_of:
        nid = resolve_node(graph, args.tributaries_of)
        if nid is None:
            print(f"  tributaries: no node matched {args.tributaries_of!r}")
        else:
            n = export_tributaries(graph, geoms, nid, gpkg_path)
            tgt = graph.nodes[nid]
            print(f"  tributaries of {tgt.display_name or nid} ({nid}): "
                  f"{n - 1} tributary nodes -> 'tributaries' layer")

    if args.lakes:
        n = export_lake_io(graph, geoms, gpkg_path)
        print(f"  lake inlet/outlet edges: {n} -> 'lake_io' layer")

    _total = _clock() - _t0
    timings.append(("TOTAL", _total))
    # PROFILE, not just a log. Sorted by cost with a share column, because "which stage
    # would repay optimising" is the question this is read for, and a chronological list of
    # 30 numbers does not answer it. Anything under 1% is rolled up: a build has a long
    # tail of sub-second stages and listing them buries the four that matter.
    _ranked = sorted((t for t in timings if t[0] != "TOTAL"), key=lambda kv: -kv[1])
    _small = [t for t in _ranked if t[1] / _total < 0.01]
    _big = [t for t in _ranked if t[1] / _total >= 0.01]
    _bar = lambda f: "#" * max(1, round(f * 40))
    timing_str = (
        "timings, by cost:\n"
        + "\n".join(f"  {label:32} {secs:8.1f}s  {secs/_total:5.1%}  {_bar(secs/_total)}"
                    for label, secs in _big)
        + (f"\n  {'(' + str(len(_small)) + ' stages under 1%)':32} "
           f"{sum(t[1] for t in _small):8.1f}s  {sum(t[1] for t in _small)/_total:5.1%}"
           if _small else "")
        + f"\n  {'TOTAL':32} {_total:8.1f}s  ({_total/60:.1f} min)"
        + "\n\nchronological:\n"
        + "\n".join(f"  {label:32} {secs:8.1f}s" for label, secs in timings))

    summary = summarize(chains, graph, fids, pruned_fids) + "\n\n" + timing_str
    (out / "summary.txt").write_text(summary)
    _keep_timings(out, timings)
    # WHICH GAUGE MATCHES THIS GRAPH IS CUT AT (N8, audit F28), for the bundle to check
    from pipeline.gauges.matches import write_record
    write_record(out, cut=not args.no_gauge_splits,
                 sha=None if args.no_gauge_splits else _matches_sha,
                 cuts_sha=None if args.no_gauge_splits else b.cuts_sha)
    print("\n" + summary)
    print(f"\nwrote artifacts + graph.gpkg to {out}/")


if __name__ == "__main__":
    main()
