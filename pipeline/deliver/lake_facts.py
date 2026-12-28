"""LAKE FACTS — per lake SECTION, a survey state and a last stocked day: what the map's Depth and Stocked lake modes
colour by, through the one colouring engine, from DATA ALONE (the tiles' lake features carry only
`section_id, name, water, area_m2`, so a new release recolours the lakes with no tile change).

FED SINCE T1269 (the survey half; planning chat decision D5, a proposal the owner judges, switched by ONE constant,
`SURVEY_TINT_SHIPS`). THE ONE WRITER of the file, both halves (`make`, `python -m pipeline.deliver lake_facts`, a step of
`deliver all`):
  * survey `digitised` = EXACTLY the lakes whose depth lines the tiles draw: the one producer's per-lake file
    (`pipeline.bathymetry.placed_contours`, T1268: `lake_facts.json` beside the placed lines the tiles stage drew,
    `tiles.__main__.placed_home`), read after `require_current` (made from the frozen placings as they are now), every
    row with at least one drawn line. Nothing is recomputed here (AGENTS 56).
  * survey `sheet` = only a lake with an ACCEPTED chart match (`CURATED.bathymetry.matches`, the owner's accept). None
    is accepted today (the file does not exist), so no lake is `sheet`; the day the file appears this writer REFUSES
    until it is taught the file's rows (`sheet_lakes`), never guessing from proposals (W46).
  * stocked: `STOCKING_FEED` (T200). None in 0.10.0: every lake's stocked day is "none / not known" (0) and the file
    names no as-of day. Never a value invented.

WHY THE FILE IS `lake-facts`, NOT `lakes` (T1269, planning chat D4). Installed apps up to 0.9.0 read a release file named
`lakes` (`lakes/1`) and light their Depth colouring when it reports `surveyed` > 0, but they carry no depth credit line.
So the facts ship under a NAME no such app knows: an app's `readsRelease` passes a file its contract does not know (a
newer release's), its loader never asks for it, and the release's app gate (`app_gate.needs`) asks nothing of any app
for it, so `minAppVersion` does not move. `lakes` is gone from the contract (`RETIRED_FILE`): no release can carry it
again. The name moved; the layout is `lakes/2` below.

OWNER 2026-10-21 (docs/app-integration/decisions.md, "Map, colour and chrome"): prepared for the stocking and bathy
feeds before they existed; the source-agnostic parts (the format, the binding rule, the fold) are kept for T200.

WHAT A FUTURE FEED MUST PROVIDE (a first lane used the FFSBC stocking report and the BC Data Catalogue's survey-sheet
rosters; both were dropped — the first has no open licence, the catalogue entries are "Access Only"):
  * a licence that permits redistributing a derived per-lake value;
  * per water, an identifier the FWA lakes layer carries — the 50K waterbody identifier (`00330VICT`) is
    `WATERBODY_KEY_GROUP_CODE_50K` in the FWA `lakes` layer (`fwa/fwa.gpkg`), and the lake's section is
    `lake:<WATERBODY_KEY>` in the atlas's handle table (`pipeline.common.section_handles`) — PLUS the water's name(s);
  * survey: per water, none / sheet (a bathymetric sheet exists) / digitised (the sheet was traced into contours);
  * stocking: per water, the release dates (ISO days); the file keeps the LATEST release on or before the feed's own
    as-of day, and that as-of day itself (the app bands "how long ago" from today, `stock_recency`).
  The output is keyed by section_id (integer handle), never by name: values are pinned to the bundle's
  `section_handles`, and the release refuses a file built against another atlas.

THE BINDING RULE (`bind`, learned the hard way): a 50K code can cover several FWA lakes. A source name that agrees with
one of the FWA's three gazetted names (generic word dropped, "(formerly)" read as the same water) binds ONLY the lakes
under the code whose names agree, plus the code's unnamed parts — never a differently-named neighbour sharing the code
(the first cut bound every lake under the code, so Buntzen's record coloured McCombe Lake, Mara's Rosemond, Meadow's
Pigeon). When the FWA names none of the code's lakes, every lake under it binds. A code whose names all disagree is
REFUSED: a migrated key landing on the wrong water tells somebody there are fish where there are none. A feed reports
the count of every verdict; nothing is dropped silently.

THE FILE (`lakes/2`, shipped as `lake-facts`; T1297 added the chart half to the never-shipped `lakes/1`), little-endian, varints LEB128:
    magic    b"BCLK"
    version  u8 = 1
    handles  8 bytes: the bundle's `meta.section_handles` (16 hex digits) as raw bytes
    asof     varint: the feed's as-of day (days since 1900-01-01, `EPOCH`) + 1, 0 = none
    count    varint: sections listed
    then per section, ascending sid:
      sid delta  varint (from the previous sid; the first from 0)
      survey     u8: 0 none, 1 sheet, 2 digitised
      stocked    varint: last release day + 1, 0 = never stocked (or not known)
      deepest    varint: the deepest CHARTED LINE in centimetres (the producer's `deepest_m` x 100, rounded), 0 = none
      year       varint: the chart's survey year, 0 = not known
      units      u8: the units the chart's own lines are numbered in: 0 none, 1 metres, 2 feet
A section the file does not list has no survey and no stocking: absence is the claim.
"""
from __future__ import annotations

import datetime as dt
import re
from collections import Counter
from pathlib import Path
from typing import Dict, List, Mapping, NamedTuple, Optional, Sequence, Set, Tuple

from pipeline.deliver.binary import read_varint, varint
from pipeline.deliver.tiles.names import normalise

FORMAT = "lakes/2"
#: the release file's name (the contract's key, `release.contract.FILES`): see "WHY THE FILE IS `lake-facts`" above
RELEASE_FILE = "lake-facts"
#: the name apps up to 0.9.0 read (and light their Depth colouring from, with no depth credit): never in a release again
RETIRED_FILE = "lakes"
#: (T1269, planning D5: a proposal the owner judges) THE SWITCH. True: every lake whose depth lines the tiles draw ships
#: `digitised`, and the app lights its Depth colouring. False: the file ships with no survey value, so every app greys the
#: Depth colouring ("No data yet") again. Nothing else moves (the lines and their credit are T1268's / T1270's).
SURVEY_TINT_SHIPS = True
#: (T200) the stocking feed this writer folds in: NONE in 0.10.0 (T200 is the next version, its lake matching reviewed
#: with the owner first). None: no lake carries a stocked day and the file names no as-of day.
STOCKING_FEED = None
MAGIC = b"BCLK"
VERSION = 2
NONE, SHEET, DIGITISED = 0, 1, 2
#: day numbers count from here: stocking records reach back past 1901, so 1970 would make the oldest negative
EPOCH = dt.date(1900, 1, 1)

#: the generic word a name may carry or drop ("LANGFORD" for Langford Lake; "SOUTH BURNIE L." a sheet's title)
_GENERIC = re.compile(r"\s+(lake|lakes|l|pond|ponds|reservoir)$")
_FORMERLY = re.compile(r"\s*\(\s*formerly\s*\)\s*", re.I)


class FwaLake(NamedTuple):
    wbk: str
    gnis: Tuple[str, str, str]


Facts = Dict[int, Tuple[int, Optional[int]]]
UNIT_NONE, UNIT_METRES, UNIT_FEET = 0, 1, 2
_UNITS = {"metres": UNIT_METRES, "feet": UNIT_FEET}


class Chart(NamedTuple):
    """What the lake's chart says of itself (T1297): the deepest drawn LINE (not a sounded maximum), the survey year, and
    the units the chart's lines are numbered in. 0 / 0 / UNIT_NONE is never stored: a lake with no value has no entry."""
    deepest_cm: int
    year: int
    units: int


def core(name: str) -> str:
    """A name for comparison: normalised, "(formerly)" removed, ONE trailing generic word dropped."""
    n = normalise(_FORMERLY.sub(" ", name or ""))
    return _GENERIC.sub("", n)


def bind(ident: str, names: Set[str], lakes: Mapping[str, Sequence[FwaLake]]) -> Tuple[Tuple[str, ...], str]:
    """(the waterbody keys an identifier binds to, the verdict): `verified` binds the lakes under the code whose names
    agree, plus its unnamed parts — never a differently-named neighbour that shares the code; `fwa_unnamed` binds every
    (unnamed) lake under the code; `no_polygon` | `name_disagrees` bind none."""
    cands = lakes.get(ident) or ()
    if not cands:
        return (), "no_polygon"
    fwa = {core(g) for c in cands for g in c.gnis if g}
    if not fwa:
        return tuple(sorted({c.wbk for c in cands})), "fwa_unnamed"
    src = {core(n) for n in names if n}
    if not src & fwa:
        return (), "name_disagrees"
    agree = lambda c: not any(c.gnis) or bool({core(g) for g in c.gnis if g} & src)    # noqa: E731
    return tuple(sorted({c.wbk for c in cands if agree(c)})), "verified"


def facts(survey: Mapping[str, Tuple[Set[str], int]], stocked: Mapping[str, Tuple[Set[str], int]],
          lakes: Mapping[str, Sequence[FwaLake]], handles: Mapping[str, int]) -> Tuple[Facts, Dict[str, Dict[str, int]]]:
    """{sid: (survey, last stocked day | None)} and, per source, how many identifiers got each verdict (`:no_section`
    where the bound lake has no section in this atlas)."""
    out: Dict[int, List] = {}
    report: Dict[str, Counter] = {"survey": Counter(), "stocked": Counter()}
    for kind, src in (("survey", survey), ("stocked", stocked)):
        for ident, (names, value) in sorted(src.items()):
            wbks, verdict = bind(ident, names, lakes)
            sids = [handles[f"lake:{w}"] for w in wbks if f"lake:{w}" in handles]
            if wbks and not sids:
                verdict += ":no_section"
            report[kind][verdict] += 1
            for s in sids:
                cur = out.setdefault(s, [NONE, None])
                if kind == "survey":
                    cur[0] = max(cur[0], value)
                else:
                    cur[1] = value if cur[1] is None else max(cur[1], value)
    return ({s: (v[0], v[1]) for s, v in sorted(out.items())},
            {k: dict(sorted(c.items())) for k, c in report.items()})


# ---- bytes ---------------------------------------------------------------------------------------------------------

def _varint(n: int) -> bytes:
    return varint(n, "lake facts")


def encode(f: Facts, *, handles: str, asof: Optional[int], charts: Optional[Mapping[int, Chart]] = None) -> bytes:
    out = bytearray(MAGIC + bytes([VERSION]) + bytes.fromhex(handles))
    out += _varint(0 if asof is None else asof + 1)
    out += _varint(len(f))
    charts = charts or {}
    stray = sorted(set(charts) - set(f))
    if stray:
        raise ValueError(f"lake facts: a chart for section(s) {stray} that the file does not list")
    prev = 0
    for sid in sorted(f):
        s, d = f[sid]
        c = charts.get(sid, Chart(0, 0, UNIT_NONE))
        out += (_varint(sid - prev) + bytes([s]) + _varint(0 if d is None else d + 1)
                + _varint(c.deepest_cm) + _varint(c.year) + bytes([c.units]))
        prev = sid
    return bytes(out)


def decode(b: bytes) -> dict:
    if b[:4] != MAGIC or b[4] != VERSION:
        raise ValueError("lake facts: not a lakes/2 file")
    handles = b[5:13].hex()
    a, i = read_varint(b, 13)
    n, i = read_varint(b, i)
    out: Facts = {}
    charts: Dict[int, Chart] = {}
    sid = 0
    for _ in range(n):
        d, i = read_varint(b, i)
        sid += d
        s = b[i]
        i += 1
        st, i = read_varint(b, i)
        out[sid] = (s, None if st == 0 else st - 1)
        cm, i = read_varint(b, i)
        yr, i = read_varint(b, i)
        u = b[i]
        i += 1
        if u not in (UNIT_NONE, UNIT_METRES, UNIT_FEET):
            raise ValueError(f"lake facts: chart units code {u} at section {sid}")
        if cm or yr or u:
            charts[sid] = Chart(cm, yr, u)
    if i != len(b):
        raise ValueError(f"lake facts: {len(b) - i} trailing bytes")
    return {"handles": handles, "asof": None if a == 0 else a - 1, "facts": out, "charts": charts}


def handles_of(b: bytes) -> str:
    """The handle digest a lakes file was built against."""
    if b[:4] != MAGIC:
        raise ValueError("lake facts: not a lakes/2 file")
    return b[5:13].hex()


# ---- the one writer (T1269) ------------------------------------------------------------------------------------------

class LakeFactsInputError(RuntimeError):
    """An input the writer cannot read honestly: named, with the command that fixes it."""


class Shoal(NamedTuple):
    """(T1930) One lake's measured shallow share, and its chart's year: the year of the SURVEY (`surveyed`; None = the chart prints none), or
    the year the map was DRAWN, for a chart that is not in the list of charts (`chart_year`)."""
    pct: int
    year: Optional[int]
    surveyed: bool


def shoal_shares(placed: Path, *, inputs: Optional[dict] = None, placings: Optional[Path] = None,
                 years: Optional[Mapping[str, Optional[int]]] = None) -> Dict[str, Shoal]:
    """(T1930) {item_id of a lake that draws its depth lines: its `Shoal`}, from the same per-lake file; a lake whose chart cannot say
    (`placed_contours.shoal`) is not in it. RAISES on two rows of one item: the share of one basin is not the lake's.
    `years`: `survey_years`, read when not given."""
    out: Dict[str, Shoal] = {}
    rows = placed_rows(placed, inputs=inputs, placings=placings)
    if years is None:
        years = survey_years() if rows else {}
    for r in rows:
        if r["contours"] <= 0 or r["shoal_pct"] is None:
            continue
        if r["item"] in out:
            raise LakeFactsInputError(f"{r['item']}: two charts measure its shallow share; say which one speaks")
        out[r["item"]] = Shoal(int(r["shoal_pct"]), *chart_year(r, years))
    return out


def placed_rows(placed: Path, *, inputs: Optional[dict] = None, placings: Optional[Path] = None) -> List[dict]:
    """The rows of the placed set's per-lake file (`lake_facts.json`); none where no frozen placing ships. RAISES when the set is missing or
    was made from other inputs than the frozen placings now (`require_current`)."""
    import json

    from pipeline.bathymetry import placed_contours
    from pipeline.bathymetry import placings as P
    if not P.shipping(P.load(placings)):
        # no shipping frozen placing: the tiles draw no depth line and make no placed set (`export_contours`), so no
        # lake is digitised. Asked of the frozen file itself, as the tiles ask it, never of a missing folder.
        return []
    d = Path(placed)
    placed_contours.require_current(d, inputs=inputs)
    p = d / "lake_facts.json"
    if not p.is_file():
        raise LakeFactsInputError(f"{p}: the placed set has no per-lake file; remake it: {placed_contours.COMMAND}")
    doc = json.loads(p.read_text(encoding="utf-8"))
    if doc.get("schema") != "bathy-lake-facts/1":
        raise LakeFactsInputError(f"{p}: schema {doc.get('schema')!r} is not bathy-lake-facts/1")
    return doc["lakes"]


def survey_years(charts: Optional[Path] = None) -> Dict[str, Optional[int]]:
    """{sheet: the year its lake was SURVEYED, as printed; None where the sheet prints none} from the list of charts the app shows
    (`bathymetry.chart_list`)."""
    from pipeline.bathymetry import chart_list
    return {s: r["year"] for s, r in chart_list.load(charts)["charts"].items()}


def chart_year(r: Mapping, years: Mapping[str, Optional[int]]) -> Tuple[Optional[int], bool]:
    """(the year of a producer's row, whether it is the SURVEY's). The list of charts speaks for every sheet it holds, also when it says
    None: a sheet that prints no survey year says none. The producer's own year is the survey's on a digitised lake; on a vector
    chart it is the year the sheet was DRAWN, up to 38 years later (T1910)."""
    from pipeline.bathymetry.placed_contours import FACTS_DIGITISED
    if r.get("sheet") in years:
        return years[r["sheet"]], True
    return int(r["survey_year"]) if r.get("survey_year") else None, r.get("source") == FACTS_DIGITISED


def digitised_lakes(placed: Path, *, inputs: Optional[dict] = None, placings: Optional[Path] = None,
                    years: Optional[Mapping[str, Optional[int]]] = None) -> Tuple[Dict[int, Chart], dict]:
    """({the WATERBODY_KEY of each lake whose depth lines the tiles draw: its `Chart`}, in key order; a report) from the one producer's per-lake file
    beside the placed lines (`placed_contours`, T1268), RAISING when that set is missing or was made from other inputs
    than the frozen placings now (`require_current`). A lake counts when at least one of its lines is drawn
    (`contours` > 0): a shipping placing whose lines were all cut away draws nothing and is not `digitised`.
    `years`: `survey_years`, read when not given. The report's `year_drawn`: the sheets that say the year they were drawn, being in
    no list of charts (none today)."""
    p, rows = Path(placed) / "lake_facts.json", placed_rows(placed, inputs=inputs, placings=placings)
    if years is None:
        years = survey_years() if rows else {}
    drawn: Dict[int, Chart] = {}
    year_drawn = []
    for r in sorted(rows, key=lambda r: int(r["wbk"])):
        if r["contours"] > 0:
            w = int(r["wbk"])
            if w in drawn:
                raise LakeFactsInputError(f"{p}: lake {w} has two rows; a lake has one chart in the file")
            year, surveyed = chart_year(r, years)
            drawn[w] = _chart(r, p, year)
            if year is not None and not surveyed:
                year_drawn.append(r.get("sheet") or r["item"])
    return drawn, {"placed_lakes": len(rows), "drawn": len(drawn),
                   "no_line_drawn": sorted(r["item"] for r in rows if r["contours"] == 0), "year_drawn": sorted(year_drawn)}


def _chart(r: Mapping, p: Path, year: Optional[int]) -> Chart:
    """The producer's row as the file holds it, with its `chart_year`: the app shows the chart's survey year and this one on one page
    (T1910). A missing value stays missing (0): never guessed (W46); units the file cannot name are REFUSED."""
    u = r.get("units")
    if u not in _UNITS:
        raise LakeFactsInputError(f"{p}: lake {r['wbk']}: units {u!r} is neither 'metres' nor 'feet'")
    m = r.get("deepest_m")
    return Chart(0 if m is None else round(float(m) * 100), year or 0, _UNITS[u])


def sheet_lakes(matches: Path) -> List[int]:
    """The WATERBODY_KEYs with an ACCEPTED chart match (`sheet`): the owner's accept file. Absent (today): none. Present:
    REFUSED until this is taught its rows — a lake is `sheet` only from an accepted match, never from a proposal (W46)."""
    if not Path(matches).exists():
        return []
    raise LakeFactsInputError(f"{matches}: accepted chart matches exist, but the lake facts writer does not read them "
                              "yet: teach pipeline/deliver/lake_facts.py `sheet_lakes` the accepted rows (a lake with "
                              "an accepted chart and no drawn line is `sheet`), then rerun `deliver all`")


def survey_facts(drawn: Sequence[int], sheets: Sequence[int], handles: Mapping[str, int]) -> Facts:
    """{sid: (survey, None)}: `digitised` for every drawn lake, `sheet` for an accepted-chart lake that draws no line,
    each through its section `lake:<WATERBODY_KEY>` of this atlas. A lake whose section this atlas does not hold is
    REFUSED, naming it (a frozen placing on a gone lake is a curated fix, never a quiet drop). With
    `SURVEY_TINT_SHIPS` off: no survey value at all. Stocking: `STOCKING_FEED` (none in 0.10.0)."""
    if STOCKING_FEED is not None:
        raise LakeFactsInputError("STOCKING_FEED is set, but the writer does not fold a stocking feed yet (T200)")
    if not SURVEY_TINT_SHIPS:
        return {}
    want = {w: DIGITISED for w in drawn}
    for w in sheets:
        want.setdefault(w, SHEET)
    missing = sorted(w for w in want if f"lake:{w}" not in handles)
    if missing:
        raise LakeFactsInputError(f"{len(missing)} lake(s) with a survey state have no section in this atlas: "
                                  f"{', '.join(f'lake:{w}' for w in missing)}")
    return {handles[f"lake:{w}"]: (s, None) for w, s in sorted(want.items())}


def make(*, bundle: Path, placed: Path, build: Optional[Path] = None,
         matches: Optional[Path] = None, inputs: Optional[dict] = None,
         placings: Optional[Path] = None) -> Tuple[bytes, dict]:
    """THE lake facts file for a release cut from `bundle` (its handles), its tiles' placed set `placed`, and the atlas the
    bundle was made from (`build`, default `section_handles.build_of_bundle`; refused when its handle table is not the
    bundle's). `inputs`: what the placed set must have been made from (default `placed_contours.inputs_now()`). Returns
    (the bytes, a report)."""
    import sqlite3
    from pipeline.common import section_handles as SHD
    meta = dict(sqlite3.connect(f"file:{bundle}?mode=ro", uri=True).execute("SELECT k, v FROM meta"))
    want = meta["section_handles"]
    b = Path(build) if build else SHD.build_of_bundle(meta)
    if SHD.digest_for(b) != want:
        raise LakeFactsInputError(f"{b}: its section handles ({SHD.digest_for(b)}) are not the bundle's ({want})")
    if matches is None:
        from pipeline.common.curated import CURATED
        matches = Path(CURATED.bathymetry.matches)
    charts, rep = digitised_lakes(Path(placed), inputs=inputs, placings=placings)
    sheets = sorted(set(sheet_lakes(matches)) - set(charts))
    hd = SHD.read(b)[1]
    f = survey_facts(sorted(charts), sheets, hd)
    sid_chart = {hd[f"lake:{w}"]: c for w, c in charts.items() if hd[f"lake:{w}"] in f}
    raw = encode(f, handles=want, asof=None, charts=sid_chart)
    got = decode(raw)
    rep = {**rep, "survey_tint_ships": SURVEY_TINT_SHIPS, "stocking_feed": STOCKING_FEED,
           "digitised": sum(1 for s, _ in got["facts"].values() if s == DIGITISED),
           "sheet": sum(1 for s, _ in got["facts"].values() if s == SHEET),
           "stocked": sum(1 for _, d in got["facts"].values() if d is not None),
           "with_deepest": sum(1 for c in got["charts"].values() if c.deepest_cm), "bytes": len(raw)}
    return raw, rep
