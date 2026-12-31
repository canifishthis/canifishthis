"""THE LIST OF DEPTH CHARTS THE APP SHOWS (T1912): `data/curated/bathymetry/charts.json`, its shape and its reader.

    python -m pipeline.bathymetry.chart_list          # check the file

One row per printed chart (its 8-digit sheet number, the PDF's name):

    "00054901": {"year": 1974, "unit": "feet", "regions": ["3"], "lakes": {"329519736": [[-120.4, 50.7], …4 corners]}}

`year`    the year of the survey as printed (the DATE of the title block, never the year of the air photo its shore was drawn from,
          nor of the mapping); null: none is printed
`unit`    "metres" | "feet", the unit of the numbers on the chart; null: not known
`regions` the fishing regions its lakes are in ("1" … "8", "7A", "7B"), in the book's order: it is saved with each of them.
          As the release has them (`region_problems`)
`lakes`   the app's lakes on the sheet (FWA WATERBODY_KEY) -> where the SHEET lies for that lake: the corners of the page,
          top left, top right, bottom right, bottom left, as a viewer shows it (the PDF's CropBox), [lon, lat]. null: no sure place, so the chart
          is opened as a file and never laid on the map

`cut`     only on a sheet far bigger than its lake (Babine Lake, 60 inches): the part of the page the map lays down, [left, top, right, bottom] as
          shares of the page; the corners in `lakes` are then this part's. "Open the chart" shows the whole page

`bend`    only on a sheet whose drawing is uneven, so that no four corners fit it (Babine Lake, 155 km long): pins [x, y, u, v], at x, y of the
          laid picture stands the place u, v of the page (or of its `cut`), all as shares; between the pins the page is bent smoothly.
          The map's pictures are bent, never "Open the chart"

`left_out` names the charts not shown, with the reason (surveyed before a dam changed the lake; the lake is not sure).
The places were made by a program and looked at by hand (`tickets/T1912-…`): never re-made; a row is edited through
`pipeline.common.curated_write`.
"""
from __future__ import annotations

import json
import math
import re
import sqlite3
from pathlib import Path
from typing import Dict, List, Optional

FORMAT = "depth-chart-list/1"
UNITS = ("metres", "feet")
REGIONS = ("1", "2", "3", "4", "5", "6", "7A", "7B", "8")
_SHEET = re.compile(r"^[0-9]{8}$")
#: British Columbia with a margin for a sheet's empty paper: a corner outside it is a wrong place, never a big sheet
_BOX = (-142.0, 47.0, -112.0, 61.5)
#: a page is a rectangle: opposite sides may differ by this share (the map's projection is not the chart's)
_SKEW = 0.04
#: and a corner may be off square by this (the cosine of its angle)
_LEAN = 0.05


#: a bent page is still the page: nowhere squeezed or stretched past this, and never folded
_STRETCH = (0.7, 1.4)
#: dots a side of the grid a bend is worked out on (`bent`); between them it is a straight line
BEND_GRID = 121


class ChartListError(ValueError):
    """The chart list, or one row of it, out of shape."""


def _side(a, b) -> float:
    k = math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot((a[0] - b[0]) * k, a[1] - b[1])


def check_corners(who: str, q: object) -> None:
    """Four [lon, lat] corners of a page: inside B.C., a rectangle, read clockwise (a mirrored page is a wrong place)."""
    if not isinstance(q, list) or len(q) != 4 or any(
            not isinstance(p, list) or len(p) != 2 or any(type(v) is not float or not math.isfinite(v) for v in p) for p in q):
        raise ChartListError(f"{who}: a place is four [lon, lat] corners")
    if any(not (_BOX[0] <= x <= _BOX[2] and _BOX[1] <= y <= _BOX[3]) for x, y in q):
        raise ChartListError(f"{who}: a corner outside British Columbia")
    sides = [_side(q[i], q[(i + 1) % 4]) for i in range(4)]
    if min(sides) <= 0 or any(abs(a / b - 1) > _SKEW for a, b in ((sides[0], sides[2]), (sides[1], sides[3]))):
        raise ChartListError(f"{who}: the four corners are not a page")
    k = math.cos(math.radians(q[0][1]))
    (ax, ay), (bx, by) = (((p[0] - q[0][0]) * k, p[1] - q[0][1]) for p in (q[1], q[3]))
    if abs(ax * bx + ay * by) > _LEAN * math.hypot(ax, ay) * math.hypot(bx, by):
        raise ChartListError(f"{who}: the page leans: its corners are not square")
    if sum(q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1] for i in range(4)) >= 0:
        raise ChartListError(f"{who}: the page is laid mirrored")


def check_cut(sheet: str, r: dict) -> None:
    """The part of the page that is laid down: inside the page, of some size, and only on a sheet with a place."""
    c = r["cut"]
    if not isinstance(c, list) or len(c) != 4 or any(type(v) not in (int, float) for v in c) \
            or not (0 <= c[0] and c[2] <= 1 and c[2] - c[0] >= 0.05 and 0 <= c[1] and c[3] <= 1 and c[3] - c[1] >= 0.05):
        raise ChartListError(f"{sheet}: `cut` is left, top, right and bottom as shares of the page")
    if not any(r["lakes"].values()):
        raise ChartListError(f"{sheet}: a `cut` on a sheet with no place")


def bent(pins: List[List[float]]):
    """Where the page is under each dot of a BEND_GRID square grid over the laid picture: [row, column, (u, v)], shares of the page."""
    import numpy as np
    from scipy.interpolate import RBFInterpolator
    p, t = np.asarray(pins, float), np.linspace(0, 1, BEND_GRID)
    at = np.stack(np.meshgrid(t, t), -1).reshape(-1, 2)
    return RBFInterpolator(p[:, :2], p[:, 2:], kernel="thin_plate_spline", degree=1)(at).reshape(BEND_GRID, BEND_GRID, 2)


def check_bend(sheet: str, r: dict) -> None:
    """The pins are pins, and the page between them is neither folded nor pulled out of shape."""
    import numpy as np
    b = r["bend"]
    if not isinstance(b, list) or len(b) < 4 or any(
            not isinstance(p, list) or len(p) != 4 or any(type(v) not in (int, float) or not -0.05 <= v <= 1.05 for v in p) for p in b):
        raise ChartListError(f"{sheet}: `bend` is four or more pins [x, y, u, v], shares of the picture and of the page")
    q = next(filter(None, r["lakes"].values()), None)
    if not q:
        raise ChartListError(f"{sheet}: a `bend` on a sheet with no place")
    if len({(p[0], p[1]) for p in b}) != len(b):
        raise ChartListError(f"{sheet}: two pins of the `bend` at one place")
    w, h = _side(q[0], q[1]), _side(q[0], q[3])
    try:
        g = bent(b) * (w, h) * (BEND_GRID - 1)
    except np.linalg.LinAlgError:
        raise ChartListError(f"{sheet}: the pins of the `bend` stand in one line") from None
    over, down = np.diff(g, axis=1)[:-1] / w, np.diff(g, axis=0)[:, :-1] / h
    J = np.stack([over, down], -1)
    pull = np.linalg.svd(J, compute_uv=False)
    if np.linalg.det(J).min() <= 0 or pull.min() < _STRETCH[0] or pull.max() > _STRETCH[1]:
        raise ChartListError(f"{sheet}: the `bend` folds the page or pulls it out of shape ({pull.min():.2f} to {pull.max():.2f} of its size)")


def check(doc: object, where: str = "the chart list") -> dict:
    """The whole document, checked; -> it."""
    if not isinstance(doc, dict) or doc.get("format") != FORMAT or not isinstance(doc.get("charts"), dict) \
            or not isinstance(doc.get("left_out"), dict) or not doc["charts"]:
        raise ChartListError(f"{where}: not a {FORMAT} file")
    for block in ("charts", "left_out"):
        if list(doc[block]) != sorted(doc[block]):
            raise ChartListError(f"{where}: `{block}` is not in sheet order")
        for sheet in doc[block]:
            if not _SHEET.fullmatch(sheet):
                raise ChartListError(f"{sheet}: not a sheet number")
    for sheet, r in doc["charts"].items():
        if not isinstance(r, dict) or set(r) - {"cut", "bend"} != {"year", "unit", "regions", "lakes"}:
            raise ChartListError(f"{sheet}: a row holds year, unit, regions, lakes (and cut, bend)")
        if r["year"] is not None and (type(r["year"]) is not int or not 1900 <= r["year"] <= 2100):
            raise ChartListError(f"{sheet}: `year` is a year, or null")
        if r["unit"] is not None and r["unit"] not in UNITS:
            raise ChartListError(f"{sheet}: `unit` is {', '.join(UNITS)}, or null")
        if not isinstance(r["regions"], list) or not r["regions"] or r["regions"] != [x for x in REGIONS if x in r["regions"]]:
            raise ChartListError(f"{sheet}: `regions` is one or more of {', '.join(REGIONS)}, in this order")
        if not isinstance(r["lakes"], dict) or not r["lakes"]:
            raise ChartListError(f"{sheet}: no lake")
        for wbk, q in r["lakes"].items():
            if not wbk.isdecimal():
                raise ChartListError(f"{sheet}: {wbk} is not a WATERBODY_KEY")
            if q is not None:
                check_corners(f"{sheet} on {wbk}", q)
        if "cut" in r:
            check_cut(sheet, r)
        if "bend" in r:
            check_bend(sheet, r)
    for sheet, why in doc["left_out"].items():
        if sheet in doc["charts"] or not isinstance(why, str) or not why.strip():
            raise ChartListError(f"{sheet}: left out with a reason, and not shown")
    return doc


def _once(pairs) -> dict:
    out: dict = {}
    for k, v in pairs:
        if k in out:
            raise ChartListError(f"{k} is written twice")
        out[k] = v
    return out


def check_text(text: str, where: str = "the chart list") -> dict:
    """The `validate` of `curated_write.write`; -> the document."""
    return check(json.loads(text, object_pairs_hook=_once), where)


def load(path: Optional[Path] = None) -> dict:
    """The chart list, checked. A missing or malformed file raises (never "no charts")."""
    from pipeline.common.curated import CURATED
    p = Path(path or CURATED.bathymetry.charts)
    return check_text(p.read_text(encoding="utf-8"), str(p))


def region_problems(doc: dict, core: Path) -> List[str]:
    """Where a chart's regions are not those the release's core file (`item_area`) gives its lakes: a reader who saves a
    region would miss it. A lake the release has no area for says nothing about its chart."""
    con = sqlite3.connect(f"file:{core}?mode=ro", uri=True)
    try:
        area: Dict[str, set] = {}
        for item, whole, r in con.execute(
                "SELECT i.item_id, i.part_of, a.regions FROM item i JOIN item_area a USING (ord) WHERE a.regions <> ''"):
            for i in filter(None, (item, whole)):           # a lake in parts (Babine Lake) has its area on the parts alone
                area.setdefault(i, set()).update(r.upper().split(","))
    finally:
        con.close()
    bad = []
    for sheet, r in doc["charts"].items():
        known = [area.get(f"wbk:{w}") for w in r["lakes"]]
        have, want = set(r["regions"]), set().union(*(k for k in known if k))
        if want - have or (all(known) and have != want):
            bad.append(f"{sheet}: regions {', '.join(r['regions'])}; its lakes are in {', '.join(x for x in REGIONS if x in want)}")
    return bad


def dumps(doc: dict) -> str:
    """The file's text: one chart a line, so a change is one line of a diff."""
    def rows(block: Dict[str, object]) -> str:
        return ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in block.items())
    return (f'{{\n "_about": {json.dumps(doc["_about"], ensure_ascii=False)},\n "format": {json.dumps(doc["format"])},\n'
            f' "left_out": {{\n{rows(doc["left_out"])}\n }},\n "charts": {{\n{rows(doc["charts"])}\n }}\n}}\n')


def main() -> int:
    doc = load()
    places = [q for r in doc["charts"].values() for q in r["lakes"].values()]
    print(f"{len(doc['charts'])} depth charts on {len({w for r in doc['charts'].values() for w in r['lakes']})} lakes: "
          f"{sum(q is not None for q in places)} places on the map, {sum(q is None for q in places)} opened as a file only; "
          f"{len(doc['left_out'])} left out")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
