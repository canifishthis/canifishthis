"""(T1332) The species builder: the fish seen in a water (`species`): which, the last year seen, and whether spawning
was seen. The method is the species lane's (T1332 research `species/report.md`), measured there.

THE SOURCE: Known BC Fish Observations (FISS), every record. Dropped, each counted in the report:

- a stocking RELEASE record (`SOURCE` names the releases database): a fish put there, not seen there (stocking is T200);
- a code that is not shipped. `SPECIES` folds the codes to the contract's species (`schema.SPECIES`: the book's 22, then
  the five salmon): BT / ADV / ABT / BT-DV hybrids are DV (AGENTS 45: a bull trout IS a Dolly Varden; BT is never a
  species of its own), CCT / WCT / ACT are CT, SST / WST are ST, AGB is GB. Any other code (suckers, sculpins, "fish
  unidentified", hybrids of two species, mussels) is not shipped;
- a record matched to no water of the atlas, or to a wetland (the table holds streams and lakes).

THE MATCH, by the record's own codes (no point-to-line distance):

- a STREAM record: its 1:50,000 watershed code (`NEW_WATERSHED_CODE`, dashes dropped) is the FWA lines'
  `WATERSHED_CODE_50K`; each such FWA segment counts its length for the water whose section holds its middle
  (`AtlasIndex.item_at`). Stream waters win over a lake owning a line.
- a LAKE / WETLAND record: its `WATERBODY_IDENTIFIER` is FWA's `WATERBODY_KEY_GROUP_CODE_50K` (lakes, wetlands, manmade
  waterbodies), whose WATERBODY_KEYs name the waters (`wbk:` refs, `lake:` sections); a lake cut into parts counts as
  its whole lake.
- several waters: the one whose name is the record's gazetted name, when exactly one is; else the one with the most
  code length (streams) / waterbody keys (lakes), ties to the lower id.

THE FACTS per (water, species): last year = the newest dated record's year (a year before `YEAR_MIN` or after the year
the source was fetched is a typo: the record counts as undated); spawn = any record with a spawning activity
(`SPAWN`). Deterministic: records read in id order, every map sorted.
"""
from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts.base import Built, Sources
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.atlas.water_facts.streams_lines import open_ro
from pipeline.common import source_dates

#: FISS code -> the contract's species (`schema.SPECIES`). A code not here is not shipped.
SPECIES: Dict[str, str] = {
    **{c: c for c in S.SPECIES},
    "BT": "DV", "ADV": "DV", "ABT": "DV", "BT/DV": "DV", "DV/BT": "DV", "DVxBT": "DV",
    "CCT": "CT", "WCT": "CT", "ACT": "CT",
    "SST": "ST", "WST": "ST",
    "AGB": "GB",
}
assert set(SPECIES.values()) <= set(S.SPECIES) and "BT" not in S.SPECIES
SP_INDEX = {c: i for i, c in enumerate(S.SPECIES)}

#: FISS activity codes that mean spawning was seen (spawning, spawning live / mortality / evidence)
SPAWN = frozenset({"S", "SPL", "SPM", "SPE"})
#: the earliest year a record may carry (FISS holds a few 1000s and 9990s)
YEAR_MIN = 1850
#: the FWA polygon sources a WATERBODY_IDENTIFIER may name (all three in the main gpkg; their layers are the contract's)
WATERBODY_SOURCES = ("fwa_lakes", "fwa_wetlands", "fwa_manmade")


def fold(code: Optional[str]) -> Optional[str]:
    """A FISS species code -> the contract's species, or None (not shipped)."""
    return SPECIES.get((code or "").strip())


def is_release(source: Optional[str]) -> bool:
    """A stocking release record (`SOURCE` "Releases Database: release_id …")."""
    return "release" in (source or "").lower()


def spawning(activity: Optional[str]) -> bool:
    return bool({a.strip() for a in (activity or "").split(",")} & SPAWN)


def year(date: Optional[str], latest: int) -> Optional[int]:
    """The record's year, or None (undated, or outside YEAR_MIN..latest)."""
    s = str(date or "")
    if len(s) < 4 or not s[:4].isdigit():
        return None
    y = int(s[:4])
    return y if YEAR_MIN <= y <= latest else None


def norm(name: Optional[str]) -> str:
    """A water's name for comparison: lower case, no brackets or punctuation, the surveyors' short forms spelled out."""
    s = (name or "").lower().replace("&", "and")
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    s = re.sub(r"\bcr\b|\bck\b", "creek", s)
    s = re.sub(r"\bl\b|\blk\b", "lake", s)
    s = re.sub(r"\br\b|\briv\b", "river", s)
    s = re.sub(r"\bmt\b", "mount", s)
    s = re.sub(r"\bst\b", "saint", s)
    return " ".join(s.split())


def pick(cands: Dict[str, float], gazetted: Optional[str], names: Dict[str, str]) -> Tuple[str, str]:
    """(water, how) of several candidates {item: weight} (module doc)."""
    if len(cands) == 1:
        return next(iter(cands)), "single"
    g = norm(gazetted)
    named = sorted(i for i in cands if g and norm(names.get(i)) == g)
    if len(named) == 1:
        return named[0], "by name"
    pool = named or sorted(cands)
    return min(pool, key=lambda i: (-cands[i], i)), "by weight"


@dataclass
class Seen:
    last: Optional[int] = None
    spawn: bool = False


# ---------------------------------------------------------------------------------------------------------------------
# The FWA keys the match goes through
# ---------------------------------------------------------------------------------------------------------------------


def stream_code_weights(ix: AtlasIndex, gpkg: Path, layer: str) -> Tuple[Dict[str, Dict[str, float]], set]:
    """({WATERSHED_CODE_50K: {item: FWA length}}, every code FWA holds): one pass over the FWA lines."""
    out: Dict[str, Dict[str, float]] = defaultdict(lambda: defaultdict(float))
    every = set()
    con = open_ro(gpkg)
    try:
        for blk, drm, length, c50 in con.execute(
                f"select BLUE_LINE_KEY, DOWNSTREAM_ROUTE_MEASURE, LENGTH_METRE, WATERSHED_CODE_50K from \"{layer}\" "
                f"where WATERSHED_CODE_50K is not null and WATERSHED_CODE_50K != '' order by fid"):
            every.add(c50)
            if blk is None or drm is None:
                continue
            iid = ix.item_at(int(blk), float(drm) + float(length or 0.0) / 2)
            if iid is not None:
                out[c50][iid] += float(length or 0.0)
    finally:
        con.close()
    return {k: dict(v) for k, v in out.items()}, every


def waterbody_keys(gpkg: Path, layers: Iterable[str]) -> Dict[str, set]:
    """{WATERBODY_KEY_GROUP_CODE_50K: {WATERBODY_KEY}} over FWA's waterbody polygon layers."""
    out: Dict[str, set] = defaultdict(set)
    con = open_ro(gpkg)
    try:
        for layer in layers:
            for wbk, wbid in con.execute(
                    f"select WATERBODY_KEY, WATERBODY_KEY_GROUP_CODE_50K from \"{layer}\" "
                    f"where WATERBODY_KEY_GROUP_CODE_50K is not null and WATERBODY_KEY_GROUP_CODE_50K != ''"):
                if wbk is not None:
                    out[wbid].add(int(wbk))
    finally:
        con.close()
    return dict(out)


def waters_by_wbk(ix: AtlasIndex) -> Dict[int, List[str]]:
    """{WATERBODY_KEY: waters}: the lakes' `wbk:` refs (`AtlasIndex.lakes_by_wbk`) and every water's `lake:` sections
    (a river owning its polygon), a lake part read as its whole lake."""
    out: Dict[int, set] = defaultdict(set)
    whole = lambda i: ix.waters[i].part_of if ix.waters[i].part_of in ix.waters else i  # noqa: E731
    for k, v in ix.lakes_by_wbk.items():
        out[k].update(whole(i) for i in v)
    for w in ix.waters.values():
        for sid in w.section_ids:
            head, _, tail = sid.rpartition(":")
            if head == "lake":
                out[int(tail)].add(whole(w.item_id))
    return {k: sorted(v) for k, v in out.items()}


# ---------------------------------------------------------------------------------------------------------------------
# The builder
# ---------------------------------------------------------------------------------------------------------------------

_COLUMNS = ("FISH_OBSERVATION_POINT_ID", "WATERBODY_TYPE", "SPECIES_CODE", "OBSERVATION_DATE", "SOURCE",
            "ACTIVITY_CODE", "WATERBODY_IDENTIFIER", "GAZETTED_NAME", "NEW_WATERSHED_CODE")


def read_observations(src: Sources) -> Tuple[List[tuple], int]:
    """(every record as `_COLUMNS`, in id order; the year the source was fetched)."""
    path, layer = src.path("fiss_observations"), src.layer("fiss_observations")
    day = source_dates.day(path, layer)
    if not day:
        raise FileNotFoundError(f"water facts: {source_dates.sidecar(path)} records no fetch day for layer {layer!r} "
                                f"(a record dated after it is a typo) — fetch it: python data/fetch_data.py --layers "
                                f"{S.SOURCE_BY_KEY['fiss_observations'].fetch}")
    con = open_ro(path)
    try:
        rows = con.execute(f"select {', '.join(_COLUMNS)} from \"{layer}\" "
                           f"order by FISH_OBSERVATION_POINT_ID").fetchall()
    finally:
        con.close()
    return rows, int(day[:4])


def build(ix: AtlasIndex, src: Sources) -> Built:
    rep: Counter = Counter()
    records, latest = read_observations(src)
    fwa = src.path("fwa_streams")
    weights, every_code = stream_code_weights(ix, fwa, src.layer("fwa_streams"))
    paths = {src.path(k) for k in WATERBODY_SOURCES}
    if len(paths) != 1:
        raise ValueError(f"water facts species: the waterbody layers are in several files {sorted(map(str, paths))}")
    wb_keys = waterbody_keys(paths.pop(), tuple(src.layer(k) for k in WATERBODY_SOURCES))
    by_wbk = waters_by_wbk(ix)
    names = {i: w.name for i, w in ix.waters.items()}

    seen: Dict[Tuple[str, str], Seen] = {}
    not_shipped: Counter = Counter()
    for oid, wtype, code, date, source, activity, wbid, gazetted, nwc in records:
        rep["records"] += 1
        t = (wtype or "").strip() or "no type"
        if t == "Stream":
            c50 = (nwc or "").replace("-", "")
            w = weights.get(c50) if c50 else None
            if not c50:
                how = "no watershed code"
            elif not w:
                how = "a code on no water of the atlas" if c50 in every_code else "a code FWA does not hold"
            else:
                st = {i: v for i, v in w.items() if ix.kind[i] == "stream"}
                iid, how = pick(st or w, gazetted, names)
        else:
            keys = wb_keys.get(wbid or "")
            cands: Counter = Counter()
            for k in sorted(keys or ()):
                for i in by_wbk.get(k, ()):
                    cands[i] += 1
            if not wbid:
                how = "no waterbody identifier"
            elif not keys:
                how = "an identifier FWA does not hold"
            elif not cands:
                how = "a waterbody that is no water of the atlas"
            else:
                iid, how = pick(dict(cands), gazetted, names)
        rep[f"match {t}: {how}"] += 1
        if how not in ("single", "by name", "by weight"):
            continue
        if ix.kind[iid] not in S.TABLE["species"].kinds:
            rep[f"dropped: on a {ix.kind[iid]}"] += 1
            continue
        if is_release(source):
            rep["dropped: a stocking release record"] += 1
            continue
        sp = fold(code)
        if sp is None:
            not_shipped[(code or "").strip() or "(none)"] += 1
            continue
        y = year(date, latest)
        if y is None:
            rep["kept, undated (no date, or a typo)"] += 1
        s = seen.setdefault((iid, sp), Seen())
        if y is not None and (s.last is None or y > s.last):
            s.last = y
        s.spawn = s.spawn or spawning(activity)
        rep["kept"] += 1

    rows = sorted((iid, SP_INDEX[sp], None if s.last is None else s.last - 1900, int(s.spawn))
                  for (iid, sp), s in seen.items())
    rep["dropped: a code not shipped"] = sum(not_shipped.values())
    report = {k: rep[k] for k in sorted(rep)}
    report["codes not shipped"] = dict(sorted(not_shipped.items(), key=lambda kv: (-kv[1], kv[0])))
    waters = {r[0] for r in rows}
    for k in ("stream", "lake"):
        report[f"waters: {k}"] = sum(1 for i in waters if ix.kind[i] == k)
        report[f"waters with spawning seen: {k}"] = len({r[0] for r in rows if r[3] and ix.kind[r[0]] == k})
    report["rows"] = len(rows)
    report["rows undated"] = sum(1 for r in rows if r[2] is None)
    report["fetch year (the latest year a record may carry)"] = latest
    return Built(tables={"species": rows}, report=report)


__all__ = ["SPECIES", "SPAWN", "build", "fold", "is_release", "norm", "pick", "spawning", "year"]
