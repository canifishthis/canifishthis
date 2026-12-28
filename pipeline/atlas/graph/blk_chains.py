"""Step 1 (03 S1): load FWA stream fids and merge them into per-BLK chains.

`load_stream_fids` reads the `streams` layer once (via FWADataAccessor) into lightweight
FidRow records (with computed endpoint node ids); both `build_blk_chains` and
`graph.build_stream_graph` consume that single load. Chains are sorted mouth->source by
DOWNSTREAM_ROUTE_MEASURE, geometry stitched, under-lake runs recorded. Sentinel 999-999999
WSC/BLKs are skipped. Names beyond the direct gazette tuple are added by names.py.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Optional

from pipeline.atlas.fwa import FWADataAccessor
from pipeline.common.utils.wsc import trim_wsc
from pipeline.common.utils import wsc as _wsc

from pipeline.atlas.graph import cutting
from pipeline.common.models import BlkChain, FidSpan, NameSource, NameTuple, WaterbodyRun

_STREAM_COLUMNS = [
    "LINEAR_FEATURE_ID", "BLUE_LINE_KEY", "FWA_WATERSHED_CODE", "GNIS_ID", "GNIS_NAME",
    "WATERBODY_KEY", "STREAM_ORDER", "STREAM_MAGNITUDE", "EDGE_TYPE",
    "DOWNSTREAM_ROUTE_MEASURE", "UPSTREAM_ROUTE_MEASURE", "LENGTH_METRE", "WATERSHED_KEY",
    "LEFT_RIGHT_TRIBUTARY",
]
_SENTINEL_WSC = "999-999999"

#: FWA's UPSTREAM_ROUTE_MEASURE is WRONG on 1,317 stream features (371 blue lines, mostly the Comox / Courtenay codes
#: 905- and 920-; measured 2026-11-13): it reads as if DOWNSTREAM_ROUTE_MEASURE were counted twice (Black Creek
#: 354154247, feature 2: DRM 1,686.6 + LENGTH 1,214.3 but URM 4,587.5), while the DRM chain and LENGTH_METRE agree with
#: the geometry (each feature's DRM = the one below's DRM + its LENGTH, 1 gap in 1,826). A junction measure read from
#: that URM put a tributary's confluence kilometres up its receiver, and the section ids cut there carried the inflated
#: number. So the upstream measure is DRM + LENGTH_METRE wherever FWA's URM differs from it by more than this (the
#: other 4.9 M features agree to under 1 m: rounding).
URM_TOLERANCE_M = 1.0


def upstream_measure(down_m: float, up_m: float, length_m: float) -> float:
    """A feature's upstream route measure: FWA's URM, unless it disagrees with DRM + LENGTH_METRE by more than
    `URM_TOLERANCE_M` (the inflated-URM features above) — then DRM + LENGTH_METRE."""
    want = down_m + length_m
    return up_m if abs(up_m - want) <= URM_TOLERANCE_M else want


@dataclass(slots=True)
class FidRow:
    """One FWA linear feature, build-time only (carries geometry + topology fields).

    `slots=True` is not decoration: the full build makes ~4.9M of these, and a per-instance
    `__dict__` costs 344 bytes against 144 with slots -- 1.6 GB versus 0.7 GB."""
    fid: str
    blk: str
    wsc: str            # trim_wsc'd
    edge_type: str
    wbk: str
    gnis_id: str
    gnis_name: str
    stream_order: Optional[int]
    stream_magnitude: Optional[int]
    down_m: float
    up_m: float
    geometry: Any
    down_node: str      # mouth end  (coords[0])
    up_node: str        # source end (coords[-1])
    #: FWA's WATERSHED_KEY: the blue line this feature's river IS. A side channel carries its main
    #: river's blk here; the river's own line carries its own (`fwa_mainstem_blks`).
    watershed_key: str = ""
    #: (T1029) FWA's LEFT_RIGHT_TRIBUTARY: the bank of its PARENT this feature's blue line joins on, looking
    #: downstream ("LEFT" / "RIGHT"; "NONE" on a line that joins nothing, "" where the source has no value)
    left_right: str = ""


def load_stream_fids(source, bbox: Optional[tuple] = None,
                     streams_layer: str = "streams", where: Optional[str] = None, *, corrections=None) -> list[FidRow]:
    """The stream rows as the atlas uses them: the source's (`_read_stream_fids`), with the corrected government lines in
    place of the wrong ones (T1807, `fwa_corrections`; `corrections`: other entries than the curated ones, for a test).
    An entry is applied when any of its blue lines is in the load; the rest of their rows are then read too, so a small
    box never gets half a correction. A whole-province load of the configured source without them raises there."""
    from pipeline.atlas.graph import fwa_corrections
    rows = _read_stream_fids(source, bbox, streams_layer, where)
    entries = fwa_corrections.live() if corrections is None else corrections
    whole = bbox is None and where is None
    for e in entries:
        blks = fwa_corrections.touched([e])
        if not any(str(r.blk) in blks for r in rows):
            if whole and source.is_configured:
                raise ValueError(f"FWA correction {e['id']}: none of its blue lines ({', '.join(sorted(blks))}) is in the "
                                 "source's streams")
            continue
        if not whole:
            rows = [r for r in rows if str(r.blk) not in blks] + _read_stream_fids(
                source, None, streams_layer, f"BLUE_LINE_KEY IN ({', '.join(sorted(blks))})")
        rows = fwa_corrections.apply(rows, [e])
    return rows


def _read_stream_fids(source, bbox: Optional[tuple] = None,
                      streams_layer: str = "streams", where: Optional[str] = None) -> list[FidRow]:
    """Read stream fids into FidRow records. Skips sentinel WSC and degenerate geometry. `where`: an
    attribute filter (T355: the review app's split preview loads one water's lines, not a bbox's). `source`: the
    source tree the layer is read from (`SOURCE`, `SOURCE.under(dir)`; T1333)."""
    fwa = FWADataAccessor(source)
    rows: list[FidRow] = []
    # Chunked: the whole layer at once peaks near this machine's memory ceiling (see iter_layer).
    for gdf in fwa.iter_layer(streams_layer, columns=_STREAM_COLUMNS, bbox=bbox, where=where):
        for r in gdf.itertuples():
            wsc_raw = r.FWA_WATERSHED_CODE or ""
            if _wsc.is_no_code(wsc_raw):
                continue
            down_node, up_node = cutting.blk_endpoints(r.geometry)
            if down_node is None or up_node is None:
                continue
            down_m = float(r.DOWNSTREAM_ROUTE_MEASURE)
            up_m = upstream_measure(down_m, float(r.UPSTREAM_ROUTE_MEASURE), float(r.LENGTH_METRE))
            rows.append(FidRow(
                fid=r.LINEAR_FEATURE_ID, blk=r.BLUE_LINE_KEY, wsc=trim_wsc(wsc_raw),
                edge_type=r.EDGE_TYPE or "", wbk=r.WATERBODY_KEY or "",
                gnis_id=r.GNIS_ID or "", gnis_name=" ".join((r.GNIS_NAME or "").split()),
                stream_order=r.STREAM_ORDER, stream_magnitude=r.STREAM_MAGNITUDE,
                down_m=down_m, up_m=up_m, geometry=r.geometry,
                down_node=down_node, up_node=up_node,
                watershed_key=str(getattr(r, "WATERSHED_KEY", "") or ""),
                left_right=_left_right(getattr(r, "LEFT_RIGHT_TRIBUTARY", "")),
            ))
    return rows


def _left_right(v) -> str:
    """FWA's LEFT_RIGHT_TRIBUTARY, one of LEFT / RIGHT / NONE / UNKNOWN (FWA's own four, 188 UNKNOWN in the 2026 source),
    or "" where the source has none (a missing column, null). Any other value is refused: a bank read wrong would put a
    creek on the wrong side of a one-bank closure."""
    if v is None or (isinstance(v, float) and v != v):
        return ""
    s = str(v).strip().upper()
    if s not in ("", "LEFT", "RIGHT", "NONE", "UNKNOWN"):
        raise ValueError(f"LEFT_RIGHT_TRIBUTARY {v!r}: not LEFT, RIGHT, NONE or UNKNOWN")
    return s


def fwa_mainstem_blks(fid_rows) -> frozenset[str]:
    """THE FWA MAINSTEMS: every blue line FWA itself calls a river's own line — BLUE_LINE_KEY ==
    WATERSHED_KEY. A braid's side channel carries its main river's key (Kechika River 359572903:
    its 1,009 anabranches all say WATERSHED_KEY 359572903). Read by the braid prune
    (`prune.prune_mainstem_loops(fwa_main=)`), which keeps the FWA mainstem first."""
    return frozenset(r.blk for r in fid_rows if r.watershed_key and r.watershed_key == r.blk)


def _max_opt(a: Optional[int], b: Optional[int]) -> Optional[int]:
    vals = [v for v in (a, b) if v is not None]
    return max(vals) if vals else None


def build_blk_chains(fid_rows: list[FidRow], lake_wbk_kind: dict[str, str]) -> list[BlkChain]:
    """Merge FidRows into one BlkChain per blue line. ``lake_wbk_kind`` maps wbk -> lake|manmade."""
    by_blk: dict[str, list[FidRow]] = {}
    for row in fid_rows:
        by_blk.setdefault(row.blk, []).append(row)

    chains: list[BlkChain] = []
    for blk, group in by_blk.items():
        group.sort(key=lambda r: r.down_m)
        fids = tuple(FidSpan(fid=r.fid, down_m=r.down_m, up_m=r.up_m) for r in group)
        geometry = cutting.merge_ordered([r.geometry for r in group])
        mouth_measure = group[0].down_m
        length_m = group[-1].up_m - mouth_measure

        gnis_id = next((r.gnis_id for r in group if r.gnis_id), "")
        gnis_name = next((r.gnis_name for r in group if r.gnis_name), "")
        order = None
        magnitude = None
        for r in group:
            order = _max_opt(order, r.stream_order)
            magnitude = _max_opt(magnitude, r.stream_magnitude)
        # Preserve distinct edge types: the merge would otherwise lose per-fid EDGE_TYPE, and
        # 2300 (artificial connector) must survive to act as a tributary-walk barrier (S2).
        edge_types = tuple(sorted({r.edge_type for r in group if r.edge_type}))

        runs = tuple(
            WaterbodyRun(wbk=r.wbk, down_m=r.down_m, up_m=r.up_m,
                         kind=lake_wbk_kind[r.wbk])
            for r in group if r.wbk in lake_wbk_kind
        )
        name_tuples = ((NameTuple(gnis_name, NameSource.gazette),) if gnis_name else ())

        chains.append(BlkChain(
            blk=blk, fwa_watershed_code=group[0].wsc, fids=fids, geometry=geometry,
            mouth_measure=mouth_measure, length_m=length_m, name_tuples=name_tuples,
            gnis_id=gnis_id, gnis_name=gnis_name, stream_order=order,
            stream_magnitude=magnitude, waterbody_runs=runs, edge_types=edge_types,
        ))
    return chains
