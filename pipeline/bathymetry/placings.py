"""The frozen ACCEPTED placings of the vector depth sheets (T1267 W1): the ONLY writer of `CURATED.bathymetry.placings`.

Owner, 2026-11-28: nothing of a lake's depth ships without its placing in this frozen file. Which placings, in his
words: "every high one plus all the ones i review. in the end it should be all of them" and "Ship them with the high
ones". So a sheet is ACCEPTED when
  * the fitter run of record classes it `high` or `high_stretched` (`ACCEPT_CLASSES`), or
  * the owner marked its chart `right` or `right_adjusted` on the review page (`ACCEPT_MARKS`);
and NEVER when he marked it `wrong_lake`, `wrong_fit` or `unsure` (`NEVER_MARKS`), whatever its class.

A mark judges the placing the review page SHOWED when it was saved, so a marked row's pose is that page's pose (its
own fitter run, `--page`), plus his adjustment EXACTLY as saved (`compose`), never the adjustment laid over another
run's pose. Every page states its window (`--page LABEL,DATA,REFIT,FROM,UNTIL|showing@TIME`, or the marks export's
`poses_shown`); a mark saved in no window is refused and listed, so a mark made after the page moved to another run is
never read against the old run's pose. The run of record's own pose for a marked sheet is REPORTED when it disagrees,
never applied.

An ACCEPTED ROW IS NEVER REWRITTEN: a rerun appends new acceptances only and reports every row it would now make
differently (`rerun_disagrees`). A row is WITHDRAWN (kept as a record, `status: withdrawn`, out of the shipping view
`shipping()`) only by the owner's later wrong mark on its chart or a newer survey of its lake; only his later `right`
brings it back, as a new decision. Held-out sheets are not rows; they are listed, by reason, in the generated report
(`GENERATED.bathymetry / "placings_report.json"`).

Held out (each a named rule, flippable): the units (`UNITS_UNSTATED`, D2: a sheet whose vector file states no unit
waits for its printed chart's words in `CURATED.bathymetry.sheet_units`), a no-data depth code the arcs cannot prove
(`NO_DATA_DEPTHS`), an older survey of a lake two surveys cover (`SURVEYS_PER_LAKE`, D9), a lake with no single registry
item, an adjustment the page's own maths does not reproduce (`OVERLAP_TOLERANCE`).

    python -m pipeline.bathymetry.placings --freeze --run-label v5 --marks MARKS.json \\
        --page "v2,PAGE_DATA_DIR,V2_REFIT.json,2026-11-28T06:01:00Z,showing@2026-11-28 01:24 MST" --by OWNER [--dry-run]
    python -m pipeline.bathymetry.placings --check                # every row's zip proved, the schema whole
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

import numpy as np

SCHEMA = "bathy-placings/1"
UNITS_SCHEMA = "bathy-sheet-units/1"

# ------------------------------------------------------------------ the policy: named, flippable (owner decisions)

#: D1 (owner 2026-11-28): the run-of-record classes taken without a mark.
ACCEPT_CLASSES = ("high", "high_stretched")
#: D1: the owner's verdicts that accept a chart, whatever its class.
ACCEPT_MARKS = ("right", "right_adjusted")
#: D1: the owner's verdicts that NEVER accept a chart, even a `high` one.
NEVER_MARKS = ("wrong_lake", "wrong_fit", "unsure")
#: D2 (planning chat's default, the owner sees it): a sheet whose vector file states no depth unit is
#: "read": accepted only with its printed chart's unit in `sheet_units.json` (the words, where, the page);
#: "hold": held out whatever the chart says;  "feet": taken as feet without reading (NOT the default).
UNITS_UNSTATED = "read"
#: (T1910) A SHEET WHOSE VECTOR FILE STATES THE WRONG UNIT, put right from its printed chart: sheet -> {the words of the file
#: this ruling answers, the unit its line values are in, the evidence}. Diana Lake 00302001: the file says "DEPTHS IN METRES", its
#: lines are 10 to 100 and its soundings go to 104, exactly the numbers the chart prints beside MAX. DEPTH 104', MEAN DEPTH 35.3'
#: and AREA, 20 FT. CONTOUR: read as metres every line was 3.3 times too deep. A file that says other words is not answered (raises).
UNITS_RULED: Mapping[str, Mapping[str, object]] = {
    "00302001": {"answers": "DEPTHS IN METRES", "unit": "feet", "evidence": {
        "from": "printed chart, over the vector file's DEPTHS IN METRES", "words": "MAX. DEPTH 104' ; MEAN DEPTH 35.3'",
        "where": "STATISTICS AT TIME OF SURVEY block", "page": 1, "pdf": "00302001.pdf"}},
}
#: Depth values the Province's files use as a code, not a depth. A sheet carrying one is held out: the arc data cannot
#: prove what it stands for, unless the owner ruled the sheet's code from its printed chart (NO_DATA_RECODE).
NO_DATA_DEPTHS = (999.0,)
#: (T1296 K) A PER-SHEET RECODE of a no-data code, BY POSITION, the owner's ruling from the printed chart: sheet -> the
#: code, the depth `line` it sits beside, and the depth an arc of that code takes `outside` (shoreward of) and `inside`
#: that line. Albert Head Lagoon 00019301: its 14 arcs at 999 lie on the printed 0.5 m and 1.5 m lines (owner
#: 2026-11-30, from the picture of the chart: "Recode them, ship"). The `line`'s arcs are chained into ONE closed ring,
#: end to nearest end, each gap (the printed number's space) at most RECODE_GAP_MAX native units; an arc of the code that
#: crosses the ring, or a ring that will not close, raises (`recode_contours`); a code on a sheet not listed here stays
#: held (NO_DATA_DEPTHS). Both readers of a sheet's arcs recode: the freeze (`contour_values`) and the placed lines
#: (`placed_contours.read_sheet`).
NO_DATA_RECODE: Mapping[str, Mapping[str, float]] = {
    "00019301": {"code": 999.0, "line": 1.0, "outside": 0.5, "inside": 1.5},
}
#: the widest gap (native units) between two arcs of a recode's `line` that still closes its ring (Albert Head's five
#: 1 m arcs leave 3.2 to 9.2 units where the chart prints its numbers)
RECODE_GAP_MAX = 12.0
#: (T1296) PER-LINE LEVEL RULINGS, BY POSITION: a line the vector file codes at one VALID level that its printed chart
#: shows at another, the owner's ruling one line at a time from pictures of its soundings and printed labels (planning
#: notes T1296/diag-2026-11-30/levels/: levels_plot.py drew each line, red, as he saw it). sheet -> its rulings, each
#: {code, to, arcs, at}: the arcs of that ONE line, coded `code`, are recoded `to` (sign kept); every other arc of the
#: code stays. The LINE IS CHOSEN BY POSITION (`ruled_arcs`): the arcs of the code joined end to end (ends within
#: LINE_JOIN_TOL native units: the zip breaks a line at its nodes) are pieces, and each `at` point (sheet coordinates:
#: the middle of a piece's longest arc) names the ONE piece passing within LINE_AT_TOL of it; `arcs` is how many arcs
#: the named pieces hold. A point naming no piece or two, two points naming one piece, or another count RAISES
#: (RecodeError): a recode never lands on a line it does not name. Both readers of a sheet's arcs recode
#: (`recode_contours`): the freeze (`contour_values`) and the placed lines and bands (`placed_contours.read_sheet`).
#: A WALL is no recode: {code, wall, arcs, at} names a line that is BOTH its code and the deeper level `wall` (a steep
#: wall: the two lines lie on one place, so the band between them has no width there and the water inside is deeper
#: than `wall`). The lines carry it at both levels (its copy at `wall` follows it); the bands take it at `wall` only
#: (`band_contours`), so the deep side of the line is the band below `wall`.
LEVEL_RULINGS: Mapping[str, Tuple[Mapping, ...]] = {
    # Each line traced WHOLE, as one ring of the chart (its pieces joined across their label gaps, the soundings beside
    # them read), lane B 2026-11-30 (planning notes T1296/diag-2026-11-30/writer/: pieces-*.png, trace_rings.py). The
    # owner's pictures (levels-*.png) drew in red the arcs a nearest-partner test picked, which also took a stretch of
    # the neighbouring ring where the two run alone (Marie's west side, Tzenzaicut's west end) and left out Khtada's
    # east tip; the ruling is the ring, so the ring is recoded.
    # Marie Lake (metres): of its two rings coded 18, the INNER one (printed "21" on its south-east) is 21 m; of its two
    # rings coded 30, the OUTER one (printed "27") is 27 m. No line in the file is coded 21 or 27. Owner 2026-11-30:
    # "Recode to 21 and 27 (Recommended)"
    "00295601": (
        {"code": 18.0, "to": 21.0, "arcs": 3, "at": ((759.4, 538.7), (803.1, 984.7), (855.3, 578.4))},
        {"code": 30.0, "to": 27.0, "arcs": 4, "at": ((729.2, 676.6), (816.1, 948.5), (846.0, 691.0), (910.9, 803.0))},
    ),
    # Tzenzaicut Lake (feet; levels 5 to 25, then 35): the INNER of its two rings coded 25 (12 of 14 soundings along it
    # read 30, 4 of 5 labels beside it print 30) is a WALL. Owner 2026-11-30: "That is just a steep wall. It is 30ft ring
    # coinciding with 25ft": the water inside it is deeper than 30 ft
    "00225001": (
        {"code": 25.0, "wall": 30.0, "arcs": 175,
         "at": ((1182.4, 1976.4), (1506.2, 2045.9), (1555.2, 1554.9), (1889.2, 1645.0), (2068.1, 2222.1),
                (2329.7, 1753.9), (2737.4, 2483.1), (2950.0, 1871.0), (3166.6, 2648.4), (3648.5, 2287.0),
                (3926.7, 2424.1), (4193.3, 3443.9), (4556.3, 2525.6), (5047.6, 3956.9), (5735.9, 3830.9),
                (6332.2, 3680.1), (6623.3, 3372.6))},
    ),
    # Khtada Lake (metres): of its two rings coded 120, the OUTER one, between the 80 m line and the true 120 m line (9
    # of 18 soundings along it read 100, none 120; the labels beside it print 100), is 100 m, its east tip included.
    # Owner 2026-11-30: "Recode to 100 m (Recommended)"; the inner 120 m ring stays
    "00171901": (
        {"code": 120.0, "to": 100.0, "arcs": 146,
         "at": ((4517.8, 4114.4), (4671.4, 3928.1), (5081.6, 4232.8), (5165.2, 3836.7), (5472.8, 4212.3),
                (5736.8, 3787.6), (5873.9, 4252.0), (6041.6, 3990.4), (6363.9, 4349.2), (6394.6, 3905.8),
                (7240.4, 3873.7), (7316.7, 4274.3), (7796.4, 4202.5), (8409.9, 3966.9))},
    ),
}
#: (T1686) A SHEET WHOSE WHOLE FILE IS ON ANOTHER SCALE than its printed chart: sheet -> {code in the file: the metres or
#: feet the chart prints}, every level named. Donnely Lake 00095401 prints "DEPTHS IN METRES", lines 3 to 33 every 3 and
#: "MAX. DEPTH 35.5 m"; its file codes the same eleven lines 58 to 641 (x 3500/180), so a 35 m lake read 641 m deep.
#: A level the map does not name RAISES: the file changed.
SHEET_LEVELS: Mapping[str, Mapping[float, float]] = {
    "00095401": {58.0: 3.0, 116.0: 6.0, 175.0: 9.0, 233.0: 12.0, 291.0: 15.0, 350.0: 18.0, 408.0: 21.0, 466.0: 24.0,
                 525.0: 27.0, 583.0: 30.0, 641.0: 33.0},
}
#: (native units) two arcs of a ruled code whose ends lie this close are one piece of a line (the zip's own node: 0)
LINE_JOIN_TOL = 0.01
#: (native units) an `at` point names the piece passing this close to it (the lines of one code lie 8.2 units apart at
#: the closest on the three ruled sheets)
LINE_AT_TOL = 1.0
#: D9 (planning chat's default): a lake two accepted surveys cover takes "newest" (the later draft date) only; "all"
#: keeps every survey.
SURVEYS_PER_LAKE = "newest"
#: The page's own overlap (a 220-cell raster IoU) recomputed here must land within this of the figure the mark saved,
#: or the adjustment is refused as not understood.
OVERLAP_TOLERANCE = 0.02
#: Two poses AGREE when no corner of the sheet's box moves more than this (metres).
POSE_AGREE_M = 1.0
#: The page's raster size (script.js `RC`).
PAGE_RASTER = 220


# ------------------------------------------------------------------ poses and the review page's adjustment maths

def mat(angle_deg: float, scale: float, mirror: bool) -> np.ndarray:
    """The linear part of a pose: mirror (x -> -x) first, then scale, then turn counter-clockwise (refit.apply)."""
    r = math.radians(angle_deg)
    c, s = math.cos(r), math.sin(r)
    return np.array([[c, -s], [s, c]]) @ np.diag([scale, scale]) @ np.diag([-1.0 if mirror else 1.0, 1.0])


def decompose(L: np.ndarray) -> Tuple[bool, float, float]:
    """(mirror, scale, angle_deg) with mat(angle, scale, mirror) == L, angle in [0, 360)."""
    mirror = float(np.linalg.det(L)) < 0
    Lp = L @ np.diag([-1.0, 1.0]) if mirror else L
    scale = math.hypot(Lp[0, 0], Lp[1, 0])
    angle = math.degrees(math.atan2(Lp[1, 0], Lp[0, 0])) % 360.0
    return mirror, scale, angle


def place(points: np.ndarray, pose: Mapping) -> np.ndarray:
    """Sheet points (n x 2) placed by a frozen pose {origin, mirror, scale, angle_deg, dx, dy} (refit.apply's order)."""
    o = np.asarray(pose["origin"], float)
    L = mat(pose["angle_deg"], pose["scale"], pose["mirror"])
    return (np.asarray(points, float) - o) @ L.T + o + np.array([pose["dx"], pose["dy"]])


def compose(base: Mapping, adjust: Mapping, pivot: Sequence[float]) -> dict:
    """The base pose followed by the review page's adjustment, as ONE pose about the same origin.

    The page (review-page/v3/script.js `mapM`): M2 = T(c0 + (dx, dy)) . R(turn) . S(scale) . Mirror(mirror) . T(-c0),
    applied AFTER the fitter's pose M1; c0 is the fitter-placed centre of the chart's box (`page_pivot`). So the world
    point w = L1 (p - o) + o + d1 goes to A (w - c0) + c0 + dd, A = mat(turn, scale, mirror)."""
    o = np.asarray(base["origin"], float)
    L1 = mat(base["angle_deg"], base["scale"], base["mirror"])
    d1 = np.array([base["dx"], base["dy"]], float)
    A = mat(float(adjust["turn_deg"]), float(adjust["scale"]), bool(adjust["mirror"]))
    c = np.asarray(pivot, float)
    dd = np.array([float(adjust["dx_m"]), float(adjust["dy_m"])])
    L = A @ L1
    t = A @ (o + d1 - c) + c + dd - o
    mirror, scale, angle = decompose(L)
    return {"origin": [float(o[0]), float(o[1])], "mirror": mirror, "scale": round(scale, 9),
            "angle_deg": round(angle, 9), "dx": round(float(t[0]), 6), "dy": round(float(t[1]), 6)}


def pose_of_run_row(r: Mapping) -> Optional[dict]:
    """A refit.json row's final pose (refit.after.fit, else the baseline fit), or None when not placed."""
    if r.get("state") != "fitted":
        return None
    after = (r.get("refit") or {}).get("after")
    f = after["fit"] if after else r["fit"]
    origin = (r.get("refit") or {}).get("origin") or r["fit"]["origin"]
    return {"origin": [float(origin[0]), float(origin[1])], "mirror": bool(f.get("mirror", False)),
            "scale": float(f.get("scale", 1.0) or 1.0), "angle_deg": float(f["angle_deg"]),
            "dx": float(f["dx"]), "dy": float(f["dy"])}


def target_of_run_row(r: Mapping) -> str:
    after = (r.get("refit") or {}).get("after")
    return after["target"] if after else r["fit"]["wbk"]


def class_of_run_row(r: Mapping) -> str:
    after = (r.get("refit") or {}).get("after")
    return after["grade"] if after else r.get("grade", r.get("state"))


def max_shift(box: Sequence[float], a: Mapping, b: Mapping) -> float:
    """The largest distance any corner of the sheet box (minx, miny, maxx, maxy) moves between poses a and b."""
    pts = np.array([[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]], float)
    return float(np.max(np.hypot(*(place(pts, a) - place(pts, b)).T)))


# ------------------------------------------------------------------ the review page's own data (what he saw)

def _dec(arr: Sequence[int], u: float) -> np.ndarray:
    """script.js `dec`: delta-encoded ints -> coordinates (x u)."""
    a = np.asarray(arr, float).reshape(-1, 2)
    return np.cumsum(a, axis=0) * u


class PageChart:
    """One chart's page data file (`d/<id>.json`, review-page build3.py) read the way script.js reads it."""

    def __init__(self, d: Mapping):
        self.d = d
        u = float(d["u"])
        self.shore = [_dec(a, u) for a in d.get("shore", [])]
        self.joins = [_dec(a, u) for a in d.get("joins", [])]
        self.water = [_dec(a, u) for a in d.get("water", [])]
        self.depth = [_dec(a, u) for g in d.get("depth", []) for a in g["l"]]
        lk = d.get("lake")
        self.lake_ref = np.asarray(lk["ref"], float) if lk else None
        self.lake = [_dec(a, float(lk["u"])) for a in lk["rings"]] if lk else []
        pts = [p for ring in self.shore + self.joins + self.depth for p in ring]
        if pts:
            P = np.asarray(pts)
            self.box = (P[:, 0].min(), P[:, 1].min(), P[:, 0].max(), P[:, 1].max())
        else:                                   # script.js: `if (b[0] === Infinity) b = [-1, -1, 1, 1]`
            self.box = (-1.0, -1.0, 1.0, 1.0)

    def fit_matrix(self) -> Tuple[np.ndarray, np.ndarray]:
        """script.js `fitM`: chart-relative -> lake frame, as (L, t)."""
        f = self.d["fit"]
        return mat(float(f["a"]), float(f["s"]), bool(f["m"])), np.array([float(f["tx"]), float(f["ty"])])

    def pivot_lake_frame(self) -> np.ndarray:
        """script.js `centre`: the fitter-placed centre of the chart's box, in the lake frame."""
        L, t = self.fit_matrix()
        b = self.box
        return L @ np.array([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) + t

    def pivot_world(self) -> np.ndarray:
        return self.pivot_lake_frame() + self.lake_ref

    def world_pose(self, origin: Sequence[float]) -> dict:
        """The page's fitter pose in world coordinates about `origin` (tx = origin + dx - ref, build3.fitjson)."""
        f = self.d["fit"]
        o = np.asarray(origin, float)
        return {"origin": [float(o[0]), float(o[1])], "mirror": bool(f["m"]), "scale": float(f["s"]),
                "angle_deg": float(f["a"]), "dx": float(f["tx"]) + self.lake_ref[0] - o[0],
                "dy": float(f["ty"]) + self.lake_ref[1] - o[1]}

    def overlap(self, adjust: Optional[Mapping] = None, n: int = PAGE_RASTER) -> Optional[float]:
        """script.js `overlap`: the lake and the chart's water rasterised on an n x n grid (pixel centres, even-odd
        fill), intersection over union, with the adjustment laid on the fitter's pose about the page's pivot."""
        if not self.water or not self.lake:
            return None
        L1, t1 = self.fit_matrix()
        c0 = self.pivot_lake_frame()
        a = adjust or {"turn_deg": 0, "scale": 1, "mirror": False, "dx_m": 0, "dy_m": 0}
        A = mat(float(a["turn_deg"]), float(a["scale"]), bool(a["mirror"]))
        L = A @ L1
        t = A @ (t1 - c0) + c0 + np.array([float(a["dx_m"]), float(a["dy_m"])])
        b = self.box
        corners = np.array([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) @ L.T + t
        lake = np.vstack(self.lake)
        x0 = min(corners[:, 0].min(), lake[:, 0].min()); y0 = min(corners[:, 1].min(), lake[:, 1].min())
        x1 = max(corners[:, 0].max(), lake[:, 0].max()); y1 = max(corners[:, 1].max(), lake[:, 1].max())
        ext = max(x1 - x0, y1 - y0, 1.0)
        kk = (n - 4) / ext
        ii, jj = np.meshgrid(np.arange(n) + 0.5, np.arange(n) + 0.5)
        X = (ii.ravel() - 2) / kk + x0
        Y = (jj.ravel() - 2) / kk + y0
        in_lake = _evenodd(self.lake, X, Y)
        Q = np.linalg.solve(L, np.vstack([X - t[0], Y - t[1]]))      # lake frame -> chart-relative
        in_water = _evenodd(self.water, Q[0], Q[1])
        uni = np.count_nonzero(in_lake | in_water)
        return float(np.count_nonzero(in_lake & in_water) / uni) if uni else None


def _evenodd(rings: Iterable[np.ndarray], X: np.ndarray, Y: np.ndarray) -> np.ndarray:
    """Points inside the rings under the even-odd rule (canvas `fill(path, "evenodd")`)."""
    inside = np.zeros(X.shape, bool)
    for ring in rings:
        xs, ys = ring[:, 0], ring[:, 1]
        xa, ya = xs, ys
        xb, yb = np.roll(xs, -1), np.roll(ys, -1)
        for k in range(len(xs)):
            cond = (ya[k] > Y) != (yb[k] > Y)
            if not cond.any():
                continue
            with np.errstate(divide="ignore", invalid="ignore"):
                xi = xa[k] + (Y - ya[k]) * (xb[k] - xa[k]) / (yb[k] - ya[k])
            inside ^= cond & (X < xi)
    return inside


def read_page_chart(data_dir: Path, sheet: str) -> PageChart:
    p = Path(data_dir) / "d" / f"{sheet}.json"
    if not p.is_file():
        p = Path(data_dir) / f"{sheet}.json"
    if not p.is_file():
        raise FileNotFoundError(f"{sheet}: no review-page data file under {data_dir} (d/{sheet}.json)")
    return PageChart(json.loads(p.read_text(encoding="utf-8")))


# ------------------------------------------------------------------ the inputs

def file_sha256(p: Path) -> str:
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def load(path: Optional[Path] = None) -> dict:
    """The frozen placings. RAISES on a missing file or a wrong schema (AGENTS 37), never returns an empty set."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.bathymetry.placings
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"{p}: the frozen placings are missing; restore from git, or "
                                "`empty_file()` is its first committed state")
    d = json.loads(p.read_text(encoding="utf-8"))
    if d.get("schema") != SCHEMA or not isinstance(d.get("placings"), list):
        raise ValueError(f"{p}: not a {SCHEMA} file")
    for r in d["placings"]:
        is_shipping(r)                          # a row's status is accepted or withdrawn, nothing else
    return d


def is_shipping(row: Mapping) -> bool:
    """An accepted row ships; a withdrawn one (`status: withdrawn`) is kept as a record and never drawn."""
    st = row.get("status", "accepted")
    if st not in ("accepted", "withdrawn"):
        raise ValueError(f"placing {row.get('sheet')}: status {st!r}")
    return st == "accepted"


def shipping(frozen: Mapping) -> List[dict]:
    """THE SHIPPING VIEW: the rows a build may draw (every reader of the placings reads this, never `placings`)."""
    return [r for r in frozen["placings"] if is_shipping(r)]


#: (T1713) the lakes a sheet covers that a NEWER sheet draws: [{the lake's own fields, kept: the newer sheet, at: its
#: place in the sheet's own list}]
SUPERSEDED = "lakes_superseded"


def covered_lakes(row: Mapping) -> List[dict]:
    """Every lake the sheet covers, the drawn ones first. A line or band is given to one of THESE, and what falls to a
    lake a newer sheet draws is left out: given only the drawn ones, it would be drawn as theirs, over the newer chart."""
    return [*row["lakes"], *(row.get(SUPERSEDED) or [])]


def load_units(path: Optional[Path] = None) -> Dict[str, dict]:
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.bathymetry.sheet_units
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    if d.get("schema") != UNITS_SCHEMA:
        raise ValueError(f"{path}: not a {UNITS_SCHEMA} file")
    out = {}
    for r in d["sheets"]:
        if r["sheet"] in out:
            raise ValueError(f"{path}: sheet {r['sheet']} twice")
        if r["unit"] not in ("feet", "metres"):
            raise ValueError(f"{path}: sheet {r['sheet']}: unit {r['unit']!r}")
        out[r["sheet"]] = r
    return out


def empty_file() -> dict:
    return {"_about": ("PROMOTED (T1267): the vector depth sheets ACCEPTED onto their lakes, frozen. Written ONLY by "
                       "`python -m pipeline.bathymetry.placings --freeze` (through curated_write); an accepted row is "
                       "NEVER rewritten by a rerun (a disagreeing run is reported, not applied). Accepted = the fitter "
                       "run of record's `high` / `high_stretched` placings plus every chart the owner marked `right` / "
                       "`right_adjusted` (his adjustment composed into `pose` and kept as saved in `adjust`); a chart "
                       "he marked wrong_lake / wrong_fit / unsure never: his later wrong mark, or a newer survey of the lake, "
                       "WITHDRAWS a row (`status: withdrawn`, kept as a record, never drawn; `placings.shipping()` is "
                       "the view every reader takes). Each row: the sheet and its zip's sha256, the "
                       "lake(s) by durable item id, the full pose (origin, mirror, scale, angle_deg, dx, dy; "
                       "refit.apply's order, EPSG:3005 metres), the units with their evidence, how and when it was "
                       "accepted. Read by pipeline.bathymetry.placed_contours (T1268); nothing of a lake's depth ships "
                       "without its row here (owner 2026-11-28)."),
            "schema": SCHEMA,
            "licence": "Province of BC vector lake depth maps; the owner holds the permission (T201, 2026-11-26)",
            "placings": []}




_PHRASE = re.compile(r"\bdepths?\s+(?:are\s+)?in\s+(feet|foot|ft|metres|meters|metre|meter|m)\b", re.I)


def e00_units(zpath: Path, coverage: str) -> Tuple[Optional[str], Optional[str]]:
    """(unit, the words) as the vector file's own META / annotation says "depth(s) in ...", else (None, None)."""
    from pipeline.bathymetry import e00
    sh = [s for s in e00.read_zip_all(zpath) if s.lines.name == coverage]
    texts = [sh[0].text()] if sh else []
    texts += e00.annotation_words(zpath)
    unit = e00.units_stated(texts)
    words = next((m.group(0) for t in texts for m in _PHRASE.finditer(t)), None)
    return unit, words


class RecodeError(ValueError):
    """A NO_DATA_RECODE that cannot be applied as ruled (the line's ring does not close, an arc crosses it)."""


def _ring_of(arcs: List[List[Tuple[float, float]]], sheet: str, line: float) -> List[Tuple[float, float]]:
    """The arcs chained into one closed ring, each next arc the one with the nearest free end (ties: arc order);
    every gap at most RECODE_GAP_MAX, or RecodeError."""
    todo = [list(map(tuple, a)) for a in arcs]
    ring = todo.pop(0)
    while todo:
        end = ring[-1]
        gap, k, rev = min([(math.dist(end, a[0]), k, False) for k, a in enumerate(todo)]
                          + [(math.dist(end, a[-1]), k, True) for k, a in enumerate(todo)])
        if gap > RECODE_GAP_MAX:
            raise RecodeError(f"{sheet}: the {line} line's arcs leave a {gap:.2f} gap (RECODE_GAP_MAX {RECODE_GAP_MAX})")
        a = todo.pop(k)
        ring += a[::-1] if rev else a
    if math.dist(ring[-1], ring[0]) > RECODE_GAP_MAX:
        raise RecodeError(f"{sheet}: the {line} line does not close ({math.dist(ring[-1], ring[0]):.2f} apart)")
    return ring + [ring[0]]


def ruled_arcs(sheet: str, contours: Sequence[Tuple], rule: Mapping) -> List[int]:
    """The indices (into `contours`) of the ONE line a LEVEL_RULINGS rule names by position: the pieces of its code
    named by its `at` points, holding exactly `arcs` arcs, or RecodeError."""
    code = float(rule["code"])
    ix = [i for i, (c, _f, p) in enumerate(contours) if c not in (None, 0) and abs(float(c)) == code and len(p) >= 2]
    if not ix:
        raise RecodeError(f"{sheet}: no arc coded {code:g} to rule")
    ends = np.asarray([p for i in ix for p in (contours[i][2][0], contours[i][2][-1])], float)   # (2n, 2)
    near = np.hypot(*(ends[:, None, :] - ends[None, :, :]).transpose(2, 0, 1)) <= LINE_JOIN_TOL
    parent = list(range(len(ix)))

    def root(a: int) -> int:
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for a, b in zip(*np.nonzero(near)):
        ra, rb = root(int(a) // 2), root(int(b) // 2)
        if ra != rb:
            parent[max(ra, rb)] = min(ra, rb)
    pieces: Dict[int, List[int]] = defaultdict(list)
    for k, i in enumerate(ix):
        pieces[root(k)].append(i)
    from shapely.geometry import LineString, Point
    lines = {i: LineString(contours[i][2]) for i in ix}
    named: List[int] = []
    for x, y in rule["at"]:
        pt = Point(x, y)
        hit = [r for r, arcs in sorted(pieces.items()) if min(lines[i].distance(pt) for i in arcs) <= LINE_AT_TOL]
        if len(hit) != 1:
            raise RecodeError(f"{sheet}: the point ({x:g}, {y:g}) names {len(hit)} lines coded {code:g} within "
                              f"{LINE_AT_TOL:g}, not one")
        if hit[0] in named:
            raise RecodeError(f"{sheet}: two points name one piece of the line coded {code:g} near ({x:g}, {y:g})")
        named.append(hit[0])
    out = sorted(i for r in named for i in pieces[r])
    if len(out) != int(rule["arcs"]):
        raise RecodeError(f"{sheet}: the line coded {code:g} named by position holds {len(out)} arcs, the ruling "
                          f"{rule['arcs']}")
    return out


def _sheet_levels(sheet: str, contours: List[Tuple]) -> List[Tuple]:
    """SHEET_LEVELS applied, sign kept; RecodeError on a level it does not name."""
    levels = SHEET_LEVELS.get(sheet)
    if levels is None:
        return contours
    odd = sorted({abs(float(c)) for c, _f, _p in contours if c not in (None, 0)} - set(levels))
    if odd:
        raise RecodeError(f"{sheet}: the file holds levels {odd} its scale ruling does not name")
    return [(c if c in (None, 0) else math.copysign(levels[abs(float(c))], float(c)), f, p) for c, f, p in contours]


def recode_contours(sheet: str, contours: Sequence[Tuple]) -> List[Tuple]:
    """A sheet's arcs (CONTOUR, FCODE, pts) with its rulings applied, sign kept (the zips store depths negative):
    NO_DATA_RECODE (each arc at the code becomes `outside` or `inside` by where it lies against the `line`'s ring), then
    (T1296) LEVEL_RULINGS (the one line each names by position recoded `to`, or a wall carried at both its levels), after
    (T1686) SHEET_LEVELS (every level of a sheet filed on another scale). A sheet with none comes back unchanged.
    RecodeError when a ring will not close, an arc of the code crosses it, or a ruled line is not found exactly."""
    contours = _level_rulings(sheet, _sheet_levels(sheet, list(contours)))
    rule = NO_DATA_RECODE.get(sheet)
    if rule is None:
        return list(contours)
    from shapely.geometry import LineString, Polygon
    code, line = float(rule["code"]), float(rule["line"])
    arcs = [list(p) for c, _f, p in contours if c not in (None, 0) and abs(float(c)) == line and len(p) >= 2]
    if not arcs:
        raise RecodeError(f"{sheet}: no {line} line to recode its {code} arcs by")
    ring = Polygon(_ring_of(arcs, sheet, line))
    if not ring.is_valid:
        raise RecodeError(f"{sheet}: the {line} line's ring is not a simple polygon")
    out = []
    for c, f, p in contours:
        if c not in (None, 0) and abs(float(c)) == code:
            ls = LineString(p)
            if ring.contains(ls):
                v = float(rule["inside"])
            elif not ls.intersects(ring):
                v = float(rule["outside"])
            else:
                raise RecodeError(f"{sheet}: a {code} arc crosses its {line} line")
            c = math.copysign(v, float(c))
        out.append((c, f, p))
    return out


def _rule_kind(sheet: str, rule: Mapping) -> str:
    kinds = [k for k in ("to", "wall") if k in rule]
    if len(kinds) != 1:
        raise RecodeError(f"{sheet}: a level ruling is a recode (`to`) or a wall (`wall`), not {kinds or 'neither'}")
    if kinds[0] == "wall" and not float(rule["wall"]) > float(rule["code"]):
        raise RecodeError(f"{sheet}: a wall's second level ({rule['wall']}) lies deeper than its code ({rule['code']})")
    return kinds[0]


def _level_rulings(sheet: str, contours: List[Tuple]) -> List[Tuple]:
    """LEVEL_RULINGS applied: every rule's line found on the arcs AS FILED (one rule never sees another's recode), then
    each recoded `to`, or each wall arc followed by its copy at `wall`."""
    rules = LEVEL_RULINGS.get(sheet) or ()
    to: Dict[int, float] = {}
    wall: Dict[int, float] = {}
    for rule in rules:
        kind = _rule_kind(sheet, rule)
        for i in ruled_arcs(sheet, contours, rule):
            (to if kind == "to" else wall)[i] = float(rule[kind])
    if not rules:
        return list(contours)
    out = []
    for i, (c, f, p) in enumerate(contours):
        out.append((math.copysign(to[i], float(c)), f, p) if i in to else (c, f, p))
        if i in wall:
            out.append((math.copysign(wall[i], float(c)), f, p))
    return out


def band_contours(sheet: str, contours: Sequence[Tuple]) -> List[Tuple]:
    """(T1296) The arcs the BANDS read: `recode_contours`' arcs with each WALL (LEVEL_RULINGS `wall`) at its deeper
    level only, its copy at the code dropped, so the band below the wall lies inside it and the band between the two
    levels has no width there (one place, two levels). RecodeError when a wall's copies are not exactly its `arcs`."""
    walls = [r for r in LEVEL_RULINGS.get(sheet) or () if _rule_kind(sheet, r) == "wall"]
    if not walls:
        return list(contours)
    drop = set()
    for rule in walls:
        code, deep = float(rule["code"]), float(rule["wall"])
        copies = {tuple(map(tuple, p)) for c, _f, p in contours if c not in (None, 0) and abs(float(c)) == deep}
        mine = [i for i, (c, _f, p) in enumerate(contours)
                if c not in (None, 0) and abs(float(c)) == code and tuple(map(tuple, p)) in copies]
        if len(mine) != int(rule["arcs"]):
            raise RecodeError(f"{sheet}: the wall coded {code:g} has {len(mine)} arcs at {deep:g} too, the ruling "
                              f"{rule['arcs']}: read it through recode_contours first")
        drop.update(mine)
    return [a for i, a in enumerate(contours) if i not in drop]


def contour_values(zpath: Path, coverage: str) -> List[float]:
    from pipeline.bathymetry import e00
    sh = [s for s in e00.read_zip_all(zpath) if s.lines.name == coverage]
    if len(sh) != 1:
        raise ValueError(f"{zpath}: {len(sh)} coverages named {coverage}")
    cs = recode_contours(Path(zpath).name[:8], sh[0].contours())
    return sorted({abs(float(c)) for c, _f, _p in cs if c not in (None, 0)})


def sheet_box(zpath: Path, coverage: str) -> Tuple[float, float, float, float]:
    from pipeline.bathymetry import e00
    sh = [s for s in e00.read_zip_all(zpath) if s.lines.name == coverage][0]
    P = np.array([p for _c, _f, pts in sh.contours() for p in pts], float)
    return (float(P[:, 0].min()), float(P[:, 1].min()), float(P[:, 0].max()), float(P[:, 1].max()))


def lake_items(registry_items: Iterable[Mapping]) -> Dict[str, List[str]]:
    """`wbk:<key>` -> the registry item ids that name it (its own lake item, or the item that took it in)."""
    out: Dict[str, List[str]] = defaultdict(list)
    for it in registry_items:
        for ref in it.get("ref_ids") or []:
            if ref.startswith("wbk:"):
                out[ref].append(it["id"])
    return {k: sorted(set(v)) for k, v in out.items()}


# ------------------------------------------------------------------ the freeze

#: the zone names a marks export prints its time in (`exported_at`: "2026-11-28 01:24 MST")
_ZONES = {"UTC": "+00:00", "MST": "-07:00", "MDT": "-06:00", "PST": "-08:00", "PDT": "-07:00"}


def parse_time(s: str) -> dt.datetime:
    """An ISO time (`Z` or an offset) or a marks export's "YYYY-MM-DD HH:MM ZONE". Raises on anything else (a time
    with no zone cannot be placed in a window)."""
    s = s.strip()
    parts = s.rsplit(" ", 1)
    if len(parts) == 2 and parts[1] in _ZONES:
        s = parts[0].replace(" ", "T") + _ZONES[parts[1]]
    t = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    if t.tzinfo is None:
        raise ValueError(f"{s!r}: a time with no zone")
    return t


class Page:
    """One fitter run the review page showed, in its window [start, end): a mark saved in the window judged this run's
    placing. `still_showing`: the page still showed it at `end` (then the marks export must not be newer than `end`)."""

    def __init__(self, label: str, data_dir: Path, refit: Path, start: str, end: str, still_showing: bool = False):
        self.label, self.data_dir, self.refit = label, Path(data_dir), Path(refit)
        self.start, self.end, self.still_showing = parse_time(start), parse_time(end), still_showing
        if self.end <= self.start:
            raise ValueError(f"page {label}: its window ends ({end}) before it starts ({start})")
        self.rows = json.loads(self.refit.read_text(encoding="utf-8"))["rows"]
        self.sha256 = file_sha256(self.refit)

    def holds(self, t: dt.datetime) -> bool:
        return self.start <= t < self.end or (self.still_showing and t == self.end)

    def window(self) -> dict:
        return {"label": self.label, "from": self.start.isoformat(),
                ("still_showing_at" if self.still_showing else "until"): self.end.isoformat()}

    @staticmethod
    def parse(spec: str) -> "Page":
        """LABEL,PAGE_DATA_DIR,REFIT_JSON,FROM,UNTIL where UNTIL is a time or `showing@<time>` (still showing then)."""
        parts = spec.split(",")
        if len(parts) != 5:
            raise SystemExit(f"--page {spec}: LABEL,PAGE_DATA_DIR,REFIT_JSON,FROM_TIME,UNTIL_TIME|showing@TIME "
                             "(every page states its window)")
        label, data, refit, start, end = parts
        showing = end.startswith("showing@")
        return Page(label, Path(data), Path(refit), start, end[len("showing@"):] if showing else end, showing)


#: a `poses_shown` time as the marks export writes it: the time, then words ("2026-11-27 23:01 MST (safe lower bound)")
_LEAD_TIME = re.compile(r"^\s*(\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z| ?[A-Z]{3}|[+-]\d{2}:\d{2}))")
#: the words the marks export uses for a run the page still shows when it was exported
STILL_SHOWN = "still shown at export time"


def export_time(export: Mapping) -> Optional[str]:
    """The marks export's own time: `exported_at` starts with a time (words may follow, as the 04:25 export writes
    "2026-11-28 04:25 MST (same 27 marks ...)"). None when absent; a value that does not start with a time is refused."""
    raw = export.get("exported_at")
    if raw is None:
        return None
    m = _LEAD_TIME.match(str(raw))
    if not m:
        raise SystemExit(f"marks export `exported_at` {raw!r}: does not start with a time")
    return m.group(1)


def export_windows(export: Mapping) -> List[dict]:
    """The marks export's `poses_shown` as windows [{run, from, until | still_showing_at}]. The export writes ONE block
    {run, from, to, note}: `from` a time followed by words, `to` a time or STILL_SHOWN (then the window ends at the
    export's own `exported_at`). A list of such blocks is read the same way. Anything else is refused by name."""
    raw = export.get("poses_shown")
    blocks = [raw] if isinstance(raw, Mapping) else list(raw or [])
    out = []
    for w in blocks:
        m = _LEAD_TIME.match(str(w.get("from", "")))
        if not w.get("run") or not m:
            raise SystemExit(f"marks export `poses_shown` {w!r}: no run, or a `from` that does not start with a time")
        to = str(w.get("to", w.get("until", ""))).strip()
        if to == STILL_SHOWN or w.get("still_showing_at"):
            end = w.get("still_showing_at") or export.get("exported_at")
            if not end:
                raise SystemExit("marks export: a run still shown, but no `exported_at` to end its window")
            out.append({"run": w["run"], "from": m.group(1), "still_showing_at": end})
            continue
        mt = _LEAD_TIME.match(to)
        if not mt:
            raise SystemExit(f"marks export `poses_shown` {w!r}: `to` is neither a time nor {STILL_SHOWN!r}")
        out.append({"run": w["run"], "from": m.group(1), "until": mt.group(1)})
    # (2026-11-28 04:25 export) `switch_time_utc`: when the page moved to per-chart poses; a closed window must end there
    sw = export.get("switch_time_utc")
    if sw is not None:
        closed = [w for w in out if "until" in w]
        if not closed or any(parse_time(w["until"]) != parse_time(sw) for w in closed[-1:]):
            raise SystemExit(f"marks export: `switch_time_utc` {sw!r} is not where the last closed `poses_shown` "
                             f"window ends ({[w.get('until') for w in closed]})")
    return out


def page_from_spec(spec: str, export: Mapping) -> Page:
    """A `--page` spec; with three parts its window comes from the marks export's `poses_shown` (`export_windows`);
    with neither, refused."""
    parts = spec.split(",")
    if len(parts) == 5:
        return Page.parse(spec)
    if len(parts) != 3:
        raise SystemExit(f"--page {spec}: LABEL,PAGE_DATA_DIR,REFIT_JSON[,FROM_TIME,UNTIL_TIME|showing@TIME]")
    label = parts[0]
    rows = [r for r in export_windows(export) if r["run"] == label]
    if len(rows) != 1:
        raise SystemExit(f"--page {spec}: the marks export states no single window for run {label} "
                         "(`poses_shown`); give FROM_TIME,UNTIL_TIME|showing@TIME")
    w = rows[0]
    if w.get("still_showing_at"):
        end = export_time({"exported_at": w["still_showing_at"]})
        return Page(label, Path(parts[1]), Path(parts[2]), w["from"], end, True)
    return Page(label, Path(parts[1]), Path(parts[2]), w["from"], w["until"])


def check_pages(pages: Sequence[Page], exported_at: Optional[str]) -> None:
    """Every page states its window; windows do not overlap; a page "still showing" covers the marks export's own
    time (an export newer than it may hold marks made on another page). Raises naming the page."""
    ps = sorted(pages, key=lambda p: p.start)
    for a, b in zip(ps, ps[1:]):
        if b.start < a.end:
            raise ValueError(f"pages {a.label} and {b.label}: their windows overlap")
    for p in ps:
        if p.still_showing:
            if not exported_at:
                raise ValueError(f"page {p.label} is 'still showing': the marks export must say when it was made")
            if parse_time(exported_at) > p.end:
                raise ValueError(f"page {p.label} was still showing at {p.end.isoformat()}, but the marks were "
                                 f"exported later ({exported_at}): say what the page showed until the export")


def page_for(pages: Sequence[Page], saved_at: Optional[str]) -> Optional[Page]:
    """The page a mark saved at `saved_at` was made on: the one whose window holds it. None when no window does (or
    the time cannot be read): the mark is then refused, never read against a guessed run."""
    if not saved_at:
        return None
    try:
        t = parse_time(saved_at)
    except ValueError:
        return None
    hits = [p for p in pages if p.holds(t)]
    return hits[0] if len(hits) == 1 else None


#: THE PER-MARK FIELD (owner rule from the page's switch to v5, 2026-11-28): a chart he has marked keeps being shown on
#: the pose it was marked on, so from the switch on the run a mark judged is PER CHART. The export names it on each mark:
#: `"pose_run": "<run label>"` (a `--page` label: "v2", "v5"). A mark that carries it is read against that run's page
#: (its window is not asked: a v2 chart may be re-marked after the switch); one that does not is placed by the page
#: windows. Any other value is refused by name.
POSE_RUN = "pose_run"
#: EVERY field a mark may carry (the 2026-11-28 04:25 export's, plus POSE_RUN), and every field of its `adjust`: a mark
#: is the owner's decision, so a field the freeze does not know is REFUSED by name, never ignored (header fields of the
#: export other than those read are not his decisions and stay unread)
MARK_FIELDS = frozenset({"verdict", "note", "saved_at", "chart_title", "lake_after", "adjusted", "adjust", POSE_RUN})
ADJUST_FIELDS = frozenset({"turn_deg", "scale", "mirror", "dx_m", "dy_m", "on_lake", "overlap", "turn_total_deg",
                           "scale_total_pct"})
_WBK = re.compile(r"^wbk:\d+$")


def _num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def unknown_mark_fields(marks: Mapping[str, Mapping]) -> List[str]:
    """`chart: field` for every field a mark (or its adjust) carries that the freeze does not know."""
    out = []
    for cid, m in sorted(marks.items()):
        out += [f"{cid}: {k}" for k in sorted(set(m) - MARK_FIELDS)]
        a = m.get("adjust")
        if a is not None:
            if not isinstance(a, Mapping):
                out.append(f"{cid}: adjust is {type(a).__name__}")
            else:
                out += [f"{cid}: adjust.{k}" for k in sorted(set(a) - ADJUST_FIELDS)]
    return out


def page_of_mark(pages: Sequence[Page], m: Mapping, exported_at: Optional[str]):
    """The page a mark judged, or the reason it cannot be told (a str): its `pose_run` names a `--page`, else the one
    window that holds its `saved_at`. A mark saved after the export it came in is refused."""
    if m.get("saved_at") and exported_at:
        try:
            if parse_time(m["saved_at"]) > parse_time(exported_at):
                return "mark_after_its_export"
        except ValueError:
            return "mark_time_unreadable"
    if POSE_RUN in m:
        run = m[POSE_RUN]
        hits = [p for p in pages if isinstance(run, str) and p.label == run]
        return hits[0] if len(hits) == 1 else "mark_pose_run_unknown"
    page = page_for(pages, m.get("saved_at"))
    return page if page is not None else "mark_outside_page_windows"


def _rows_by_sheet(rows: Sequence[Mapping]) -> Dict[str, Mapping]:
    """sheet file number -> its one placeable row (a duplicate coverage of the same zip is never a sheet)."""
    by: Dict[str, List[Mapping]] = defaultdict(list)
    for r in rows:
        if r.get("state") == "duplicate_coverage":
            continue
        by[r["zip"][:8]].append(r)
    out = {}
    for k, v in by.items():
        if len(v) != 1:
            raise ValueError(f"sheet {k}: {len(v)} rows in one run; a sheet is one row")
        out[k] = v[0]
    return out


def sheet_facts(sheet: str, zname: str, cov: str, lakes: Sequence[str], *, zip_of, units: Mapping[str, dict],
                items: Mapping[str, List[str]], hold) -> Optional[dict]:
    """A sheet's zip (proved), units (with their evidence), depth codes and lake items, or None after `hold`ing it by
    reason (units stated twice / unread, a no-data depth code, a lake with no single registry item). One rule set for
    both freezes (the marks freeze and the placed export, T1295)."""
    zpath, zsha = zip_of(zname)
    # (T1296) a chart whose lines coverage holds no depth line draws nothing (no line, no band): held, not shipped
    # empty (Lower Arrow 00295001: shore and land arcs only)
    values = contour_values(zpath, cov)
    if not values:
        hold("no_depth_lines", sheet)
        return None
    # --- units
    unit, words = e00_units(zpath, cov)
    if unit == "both":
        hold("units_both_stated", sheet, words=words)
        return None
    ruled = UNITS_RULED.get(sheet)
    if ruled is not None:
        if words != ruled["answers"]:
            raise ValueError(f"{sheet}: UNITS_RULED answers {ruled['answers']!r}, but the vector file says {words!r}")
        unit, ev = ruled["unit"], dict(ruled["evidence"])
    elif unit:
        ev = {"from": "vector file", "words": words}
    else:
        row = units.get(sheet)
        if UNITS_UNSTATED == "hold":
            hold("units_unstated", sheet)
            return None
        if UNITS_UNSTATED == "feet":
            unit, ev = "feet", {"from": "policy UNITS_UNSTATED=feet (not read)"}
        elif row is None:
            hold("units_not_read", sheet)
            return None
        else:
            unit = row["unit"]
            ev = {"from": "printed chart", "words": row["words"], "where": row["where"], "page": row["page"],
                  "pdf": row["pdf"]}
    bad = [v for v in values if v in NO_DATA_DEPTHS]
    if bad:
        hold("depth_code_unproven", sheet, codes=bad, levels=values)
        return None
    lake_rows = []
    for w in lakes:
        ids = items.get(w, [])
        if len(ids) != 1:
            hold("no_single_registry_item", sheet, lake=w, items=ids)
            return None
        lake_rows.append({"wbk": w, "item": ids[0]})
    return {"zip_sha256": zsha, "units": unit, "units_evidence": ev, "lakes": lake_rows, "zpath": zpath}


def freeze(frozen: dict, *, run_rows: Sequence[Mapping], run_label: str, run_sha256: str,
           marks: Mapping[str, Mapping], pages: Sequence[Page], units: Mapping[str, dict],
           sheets_meta: Mapping[str, Mapping], items: Mapping[str, List[str]], titles: Mapping[str, List[str]],
           zip_of, today: str, by: str, marks_exported_at: Optional[str] = None,
           run_commit: Optional[str] = None) -> dict:
    """Append every newly accepted sheet to `frozen` (in place). Returns the report: added, held out by reason, the
    rows WITHDRAWN, the run-of-record disagreements and the rerun disagreements.

    An accepted row is never rewritten by a rerun. It is WITHDRAWN (kept as a record, `status: withdrawn`, out of the
    shipping set) only by (a) the owner's later wrong_lake / wrong_fit / unsure mark on its chart: his decision, not a
    rerun; (b) a newer survey of its lake accepted later (`SURVEYS_PER_LAKE`). A withdrawn row comes back only as a
    new decision: a `right` mark saved after the mark that withdrew it, under the pose rules of that freeze."""
    check_pages(pages, marks_exported_at)
    bad = unknown_mark_fields(marks)
    if bad:
        raise ValueError("marks export: per-mark field(s) the freeze does not know (a mark is the owner's decision, so "
                         "nothing in it is ignored): " + "; ".join(bad))
    run = _rows_by_sheet(run_rows)
    have = {r["sheet"]: r for r in frozen["placings"]}
    held: Dict[str, List[dict]] = defaultdict(list)
    withdrawn: Dict[str, List[dict]] = defaultdict(list)
    run_disagrees, rerun_disagrees, cands = [], [], []

    def hold(reason, sheet, **kw):
        held[reason].append(dict(sheet=sheet, **kw))

    def withdraw(row, reason, **kw):
        row["status"] = "withdrawn"
        row["withdrawn"] = dict(reason=reason, on=today, by=by, **kw)
        withdrawn[reason].append(dict(sheet=row["sheet"], title=row.get("title"),
                                      lakes=[lk["wbk"] for lk in row["lakes"]], **kw))

    for sheet in sorted(set(run) | set(marks)):
        r = run.get(sheet)
        m = marks.get(sheet) or {}
        verdict = m.get("verdict")
        title = (titles.get(r["zip"]) if r else None) or [m.get("chart_title")]
        old = have.get(sheet)
        mark_rec = ({k: m.get(k) for k in ("verdict", "saved_at", "note", "chart_title", "lake_after")}
                    if verdict else None)
        if verdict in NEVER_MARKS:
            if old is not None and is_shipping(old):
                withdraw(old, f"owner_marked_{verdict}", mark=mark_rec)
            elif old is None:
                hold(f"owner_marked_{verdict}", sheet, title=title, note=m.get("note", ""))
            else:
                hold("withdrawn_stays_withdrawn", sheet, why=old["withdrawn"]["reason"])
            continue
        if old is not None and not is_shipping(old):
            why = old["withdrawn"]["reason"]
            wm = (old["withdrawn"].get("mark") or {}).get("saved_at")
            new_decision = (verdict in ACCEPT_MARKS and why.startswith("owner_marked_") and wm and m.get("saved_at")
                            and parse_time(m["saved_at"]) > parse_time(wm))
            if not new_decision:
                hold("withdrawn_stays_withdrawn", sheet, why=why)
                continue
        if verdict and verdict not in ACCEPT_MARKS:
            hold("mark_verdict_unknown", sheet, verdict=verdict)
            continue
        conf = r.get("confidence") if r else None
        if not verdict and conf not in ACCEPT_CLASSES:
            if r is not None:
                held["not_accepted_review_unmarked" if r.get("state") == "fitted" else "not_placed"].append(
                    {"sheet": sheet, "confidence": conf, "state": r.get("state")})
            continue
        # --- the base pose: the run of record's, or (a mark) the page's he saw
        adjust_rec = None
        if verdict:
            got = page_of_mark(pages, m, marks_exported_at)
            if isinstance(got, str):
                hold(got, sheet, saved_at=m.get("saved_at"), pose_run=m.get(POSE_RUN),
                     windows=[p.window() for p in pages])
                continue
            page = got
            prow = _rows_by_sheet(page.rows).get(sheet)
            if prow is None or prow.get("state") != "fitted":
                hold("mark_on_unplaced_sheet", sheet, page=page.label)
                continue
            base_row, base_label, base_sha = prow, page.label, page.sha256
            base = pose_of_run_row(prow)
            target = target_of_run_row(prow)
            if m.get("lake_after") and m["lake_after"] != target:
                hold("mark_lake_differs", sheet, mark=m["lake_after"], page=target)
                continue
            pc = read_page_chart(page.data_dir, sheet)
            pw = pc.world_pose(base["origin"])
            if abs(pw["dx"] - base["dx"]) > 0.05 or abs(pw["dy"] - base["dy"]) > 0.05 or \
                    abs(pw["angle_deg"] - base["angle_deg"]) > 1e-3:
                hold("page_data_not_its_run", sheet, page=page.label)
                continue
            pose = dict(base)
            a = m.get("adjust") if m.get("adjusted") or verdict == "right_adjusted" else None
            if verdict == "right_adjusted" and not a:
                hold("adjusted_mark_without_adjust", sheet)
                continue
            if a:
                if a.get("on_lake") and a["on_lake"] != target:
                    hold("adjusted_onto_another_lake", sheet, on_lake=a["on_lake"], placed=target)
                    continue
                ov = pc.overlap(a)
                saved = a.get("overlap")
                if saved is None or ov is None or abs(ov - float(saved)) > OVERLAP_TOLERANCE:
                    hold("adjust_not_reproduced", sheet, saved=saved, recomputed=ov)
                    continue
                pivot = pc.pivot_world()
                pose = compose(base, a, pivot)
                adjust_rec = {"as_saved": dict(a), "relative_to": base_label, "base_pose": base,
                              "pivot": [round(float(pivot[0]), 3), round(float(pivot[1]), 3)],
                              "pivot_is": "the page's fitter-placed centre of the chart's box (script.js centre())",
                              "overlap_recomputed": round(ov, 4),
                              "overlap_fitter": round(pc.overlap(None) or 0.0, 4)}
            accepted_as = verdict
        else:
            base_row, base_label, base_sha = r, run_label, run_sha256
            base = pose_of_run_row(r)
            target = target_of_run_row(r)
            pose = dict(base)
            accepted_as = conf
        zname, cov = base_row["zip"], base_row["coverage"]
        facts = sheet_facts(sheet, zname, cov, target.split("+"), zip_of=zip_of, units=units, items=items, hold=hold)
        if facts is None:
            continue
        zsha, unit, ev, lake_rows, zpath = (facts[k] for k in ("zip_sha256", "units", "units_evidence", "lakes", "zpath"))
        meta = sheets_meta.get(sheet) or {}
        cand = {
            "sheet": sheet, "zip": zname, "zip_sha256": zsha, "coverage": cov,
            "title": (titles.get(zname) or [meta.get("map_title")])[0],
            "lakes": lake_rows,
            "pose": pose,
            "units": unit, "units_evidence": ev,
            "accepted_as": accepted_as,
            "fitter_run": {"label": base_label, "sha256": base_sha, "class": class_of_run_row(base_row),
                           "confidence": base_row.get("confidence"),
                           # the code that made the run of record (a page's run is named by its label and sha256)
                           "commit": run_commit if base_label == run_label else None},
            "adjust": adjust_rec,
            "mark": mark_rec,
            "status": "accepted",
            "draft_date": (meta.get("draft_date") or "").rstrip("Z") or None,
            "accepted_on": today, "accepted_by": by,
        }
        # the run of record's own pose for a marked sheet: reported, never applied
        if verdict and r is not None and r.get("state") == "fitted":
            box = sheet_box(zpath, cov)
            rp = pose_of_run_row(r)
            shift = max_shift(box, pose, rp)
            if shift > POSE_AGREE_M or target_of_run_row(r) != target:
                run_disagrees.append({"sheet": sheet, "run": run_label, "max_shift_m": round(shift, 1),
                                      "run_lake": target_of_run_row(r), "frozen_lake": target,
                                      "run_confidence": r.get("confidence")})
        cands.append(cand)

    cands = one_survey_per_lake(cands, have, withdraw, hold)

    added, re_accepted = [], []
    for c in cands:
        old = have.get(c["sheet"])
        if old is not None and is_shipping(old):
            diff = {k: (old.get(k), c.get(k)) for k in ("pose", "lakes", "units", "accepted_as", "zip_sha256")
                    if old.get(k) != c.get(k)}
            if diff:
                rerun_disagrees.append({"sheet": c["sheet"], "differs": sorted(diff)})
            continue
        if old is not None:                         # withdrawn, and his later right mark re-accepts it: a new row
            c["previous"] = (old.get("previous") or []) + [{k: v for k, v in old.items() if k != "previous"}]
            frozen["placings"][frozen["placings"].index(old)] = c
            re_accepted.append(c["sheet"])
            continue
        frozen["placings"].append(c)
        added.append(c["sheet"])
    frozen["placings"].sort(key=lambda r: r["sheet"])
    ship = shipping(frozen)
    return {"added": added, "re_accepted": re_accepted, "kept": sorted(k for k, v in have.items() if is_shipping(v)),
            "WITHDRAWN": {k: sorted(v, key=lambda x: x["sheet"]) for k, v in sorted(withdrawn.items())},
            "held_out": {k: sorted(v, key=lambda x: x["sheet"]) for k, v in sorted(held.items())},
            "run_disagrees": run_disagrees, "rerun_disagrees": rerun_disagrees,
            "pages": [p.window() for p in pages],
            "counts": {"rows": len(frozen["placings"]), "shipping": len(ship), "added": len(added),
                       "re_accepted": len(re_accepted),
                       "withdrawn_now": {k: len(v) for k, v in sorted(withdrawn.items())},
                       "withdrawn_total": len(frozen["placings"]) - len(ship),
                       "held_out": {k: len(v) for k, v in sorted(held.items())},
                       "accepted_as": dict(Counter(r["accepted_as"] for r in ship)),
                       "units": dict(Counter(r["units"] for r in ship)),
                       "lakes": len({lk["item"] for r in ship for lk in r["lakes"]})},
            "policy": {"ACCEPT_CLASSES": ACCEPT_CLASSES, "ACCEPT_MARKS": ACCEPT_MARKS, "NEVER_MARKS": NEVER_MARKS,
                       "UNITS_UNSTATED": UNITS_UNSTATED, "UNITS_RULED": UNITS_RULED, "NO_DATA_DEPTHS": NO_DATA_DEPTHS,
                       "SURVEYS_PER_LAKE": SURVEYS_PER_LAKE, "OVERLAP_TOLERANCE": OVERLAP_TOLERANCE,
                       "POSE_AGREE_M": POSE_AGREE_M}}


# ------------------------------------------------------------------ the placed export (T1295): one absolute placing per chart

#: Owner 2026-11-28: "convert all charts into perfect orientation etc in a single layer ... then app doesnt do anything
#: with that real time and it is locked in". The review page computes, with the same maths that drew what he approved,
#: ONE ABSOLUTE placing per accepted chart (`placed-export/1`); this freeze only VALIDATES and APPLIES it: nothing here
#: composes an adjustment, reads the page's data files or knows which run the page showed.
PLACED_FORMAT = "placed-export/1"
#: the export's top fields: `marks` read on the page, `accepted` = the charts carried, `removed` charts that leave the
#: frozen file (withdrawn), `problems` the export's own notes on charts it CARRIES [{id, problem}] (recorded, never a
#: hold: those charts are frozen like the rest; T1289 review, the owner: "any i accepted already where a bend improves
#: even more is still aproved."); `frame`,
#: `frame_proof`, `affine`, `verified`, `prior_exports` its own words (recorded, never read as rules). An export lies
#: OVER the frozen file: a complete one or (T1296) a follow-up carrying only its own charts (its `verified.scope` says
#: so); either way a row it does not carry stays as frozen, and each carried chart that had a shipping row is listed
#: in the report's `overrides` (the placing it lay over, kept or replaced). Any other field is refused.
PLACED_TOP = frozenset({"format", "asof", "marks", "accepted", "frame", "frame_proof", "removed", "prior_exports",
                        "affine", "problems", "verified", "charts"})
PLACED_CHART = frozenset({"verdict", "by", "saved_at", "note", "title", "on_lakes", "lake_names", "target", "source",
                          "affine", "warp", "check"})
#: a check point's `native` must be a vertex of the chart's LINES coverage as `e00.read_zip_all` reads it (`Arc.points`):
#: the frame proof, per chart, in the pipeline (within this, native units)
FRAME_VERTEX_TOLERANCE = 1e-6
#: `target`: which lake the chart is the chart OF ("main": the first of `on_lakes` is the chart's own lake). Another
#: value is refused by name until it is understood.
PLACED_TARGETS = ("main",)
PLACED_BY = ("owner", "claude-on-owner-word")
#: (T1296) CHARTS THE OWNER RULED OUT: never frozen, whatever an export carries; listed in the report's `ruled_out`,
#: never among the charts held for later
RULED_OUT: Mapping[str, str] = {
    "00296001": "Natalkuz L. (review page 206, marked Unsure): ruled out by the owner, 2026-11-30 (T1296 A)",
}
#: the three check points the page computed must land within this of where this module puts them (metres)
CHECK_TOLERANCE_M = 0.05
CHECK_POINTS = 3
#: the warp (the page's bent chart): native (x, y) -> native (x', y') BEFORE the affine, x' = sum coeffs_x[k] * term k,
#: term k = xn^p * yn^q over (p, q) with p = 0..degree outer and q = 0..degree-p inner, xn = (x - centre[0]) / spread,
#: yn = (y - centre[1]) / spread. The export spells that order in `terms`; this module applies the warp only when the
#: words are EXACTLY `warp_terms(degree)` and `applied` is WARP_APPLIED (anything else: that chart is held, by name).
WARP_APPLIED = "to native x,y BEFORE the affine; the result is in the same native frame"
WARP_FIELDS = frozenset({"degree", "coeffs_x", "coeffs_y", "terms", "applied", "centre", "spread"})
WARP_MAX_DEGREE = 5


def warp_pairs(degree: int) -> List[Tuple[int, int]]:
    return [(p, q) for p in range(degree + 1) for q in range(degree - p + 1)]


def warp_terms(degree: int) -> str:
    return (f"term k = xn^p * yn^q for (p,q) in {warp_pairs(degree)}, xn = (x - centre[0]) / spread, "
            "yn = (y - centre[1]) / spread; x_warped = sum(coeffs_x[k] * term k), y_warped likewise")


#: (T1296 C) THE NO-FOLD WARP, a rubber sheet that cannot fold (owner 2026-11-28 on Drewry Lake 00289001: "the chart is
#: just ditorted ... it is very close just the middle is off"; a polynomial bend cannot bring that middle in without
#: folding at the edges). A warp whose `kind` is TPS_KIND is a THIN-PLATE SPLINE on native x,y, BEFORE the affine, the
#: same frame as the polynomial: xn = (x - centre[0]) / spread, yn likewise; the displacement
#: d = linear[0] + linear[1] * xn + linear[2] * yn + sum_i weights[i] * phi(|(xn, yn) - control[i]|), phi(r) = r^2 ln r
#: (phi(0) = 0); x_warped = x + spread * d[0], y_warped = y + spread * d[1]. Its words (`kernel`, `terms`, `applied`) must
#: be EXACTLY these. NO FOLD IS PROVEN, never taken on the export's word: the warp's Jacobian determinant, computed in
#: closed form, must hold every local scale sqrt(det J) within NOFOLD_SCALE (det > 0 is "no fold"; the band is the
#: page's own sanity, tpsfit.py) at a NOFOLD_GRID x NOFOLD_GRID lattice over the warp's stated `extent` (native) AND at
#: every vertex of the chart's lines coverage, and the extent must hold every such vertex (the freeze reads the zip;
#: `check` re-proves the lattice). The spec, for the page's export: the planning notes' review-page/v6/NOFOLD-WARP-SPEC.md.
#: A polynomial warp (no `kind`) is read as before.
TPS_KIND = "thin_plate_spline"
TPS_FIELDS = frozenset({"kind", "applied", "centre", "spread", "control", "weights", "linear", "kernel", "terms",
                        "extent"})
TPS_KERNEL = "phi(r) = r^2 * ln(r), phi(0) = 0; r = |(xn, yn) - control[i]|, control in normalised units"
TPS_TERMS = ("xn = (x - centre[0]) / spread, yn = (y - centre[1]) / spread; d = linear[0] + linear[1] * xn + "
             "linear[2] * yn + sum_i weights[i] * phi(r_i); x_warped = x + spread * d[0], y_warped = y + spread * d[1]")
TPS_MIN_CONTROL = 3
#: the most control points one warp may carry (applying it costs vertices x control points)
TPS_MAX_CONTROL = 2000
#: the no-fold proof's lattice: this many samples on each side of the warp's extent (spacing = side / (NOFOLD_GRID - 1))
NOFOLD_GRID = 257
#: every local scale sqrt(det J) of a no-fold warp lies within this band (tpsfit.py's "sane": no fold, 0.6..1.6)
NOFOLD_SCALE = (0.6, 1.6)
#: points per block when a spline is evaluated (memory: block x control x 2 floats)
_TPS_BLOCK = 1024


def _tps_eval(w: Mapping, points, jacobian: bool = False):
    """The spline's displaced points (n x 2, native) and, with `jacobian`, det J of the warp at each (n,)."""
    P = np.asarray(points, float).reshape(-1, 2)
    C = np.asarray(w["control"], float)
    W = np.asarray(w["weights"], float)
    lin = np.asarray(w["linear"], float)
    c0, s = np.asarray(w["centre"], float), float(w["spread"])
    out, dets = np.empty_like(P), np.empty(len(P))
    for k in range(0, len(P), _TPS_BLOCK):
        Q = (P[k:k + _TPS_BLOCK] - c0) / s
        D = Q[:, None, :] - C[None, :, :]
        r2 = np.einsum("mid,mid->mi", D, D)
        pos = r2 > 0
        lnr = np.zeros_like(r2)
        lnr[pos] = 0.5 * np.log(r2[pos])
        d = lin[0] + Q[:, :1] * lin[1] + Q[:, 1:] * lin[2] + (r2 * lnr) @ W
        out[k:k + _TPS_BLOCK] = P[k:k + _TPS_BLOCK] + s * d
        if jacobian:
            g = np.where(pos, 2.0 * lnr + 1.0, 0.0)[..., None] * D           # grad phi in normalised units
            J = np.einsum("mib,ia->mab", g, W) + lin[1:].T[None]             # J[a, b] = d d_a / d qn_b
            dets[k:k + _TPS_BLOCK] = (1 + J[:, 0, 0]) * (1 + J[:, 1, 1]) - J[:, 0, 1] * J[:, 1, 0]
    return (out, dets) if jacobian else out


def nofold_problems(w: Mapping, points=None) -> List[str]:
    """The no-fold proof of a spline (TPS_KIND): every local scale sqrt(det J) within NOFOLD_SCALE at the NOFOLD_GRID
    lattice over its `extent`, and at `points` (native) when given. [] = proven."""
    x0, y0, x1, y1 = (float(v) for v in w["extent"])
    gx, gy = np.meshgrid(np.linspace(x0, x1, NOFOLD_GRID), np.linspace(y0, y1, NOFOLD_GRID))
    where = [("lattice", np.column_stack([gx.ravel(), gy.ravel()]))]
    if points is not None:
        where.append(("chart vertices", np.asarray(points, float).reshape(-1, 2)))
    out = []
    lo, hi = NOFOLD_SCALE
    for name, P in where:
        _, det = _tps_eval(w, P, jacobian=True)
        folds = int(np.count_nonzero(det <= 0))
        if folds:
            out.append(f"warp: folds (det J <= 0) at {folds} of {len(P)} {name} samples, min det {float(det.min()):.4g}")
            continue
        sc = np.sqrt(det)
        if sc.min() < lo or sc.max() > hi:
            out.append(f"warp: local scale {float(sc.min()):.3f}..{float(sc.max()):.3f} at the {name} is outside "
                       f"NOFOLD_SCALE {lo}..{hi}")
    return out


def tps_problems(w: Mapping) -> List[str]:
    """Every reason a spline (TPS_KIND) cannot be applied exactly as stated, or is not proven fold-free. [] = fine."""
    out = [f"warp: unknown field {k}" for k in sorted(set(w) - TPS_FIELDS)]
    out += [f"warp: lacks {k}" for k in sorted(TPS_FIELDS - set(w))]
    if out:
        return out
    for k, want in (("kernel", TPS_KERNEL), ("terms", TPS_TERMS), ("applied", WARP_APPLIED)):
        if w[k] != want:
            out.append(f"warp: {k} {w[k]!r} is not {want!r}")
    ctl = w["control"]
    if not (isinstance(ctl, list) and TPS_MIN_CONTROL <= len(ctl) <= TPS_MAX_CONTROL and all(
            isinstance(p, list) and len(p) == 2 and all(map(_num, p)) for p in ctl)):
        out.append(f"warp: control is not {TPS_MIN_CONTROL}..{TPS_MAX_CONTROL} points [xn, yn]")
    elif not (isinstance(w["weights"], list) and len(w["weights"]) == len(ctl) and all(
            isinstance(p, list) and len(p) == 2 and all(map(_num, p)) for p in w["weights"])):
        out.append(f"warp: weights are not {len(ctl)} pairs (one per control point)")
    lin = w["linear"]
    if not (isinstance(lin, list) and len(lin) == 3 and all(
            isinstance(p, list) and len(p) == 2 and all(map(_num, p)) for p in lin)):
        out.append("warp: linear is not three pairs [constant, per xn, per yn]")
    if not (isinstance(w["centre"], list) and len(w["centre"]) == 2 and all(map(_num, w["centre"]))):
        out.append(f"warp: centre {w['centre']!r} is not two numbers")
    if not (_num(w["spread"]) and w["spread"] > 0):
        out.append(f"warp: spread {w['spread']!r} is not a positive number")
    ex = w["extent"]
    if not (isinstance(ex, list) and len(ex) == 4 and all(map(_num, ex)) and ex[0] < ex[2] and ex[1] < ex[3]):
        out.append(f"warp: extent {ex!r} is not [minx, miny, maxx, maxy] (native)")
    return out or nofold_problems(w)


def tps_warp(control, warped, extent, *, centre=None, spread=None) -> dict:
    """THE spline an export carries (TPS_KIND), from native control points and where the warp puts them (both n x 2):
    the one interpolating thin-plate spline through them (smoothing 0), solved here so the page and the build share one
    formula. A spline the page fitted WITH smoothing, given its own nodes and values at them, comes back exactly (a
    thin-plate spline is the unique interpolant of its own node values). `extent` [minx, miny, maxx, maxy] native: the
    box the no-fold proof covers (the chart's whole lines coverage); `centre` / `spread` default to its middle and half
    its longer side. Refuses (ValueError) a warp that folds or one this module would not apply."""
    X = np.asarray(control, float).reshape(-1, 2)
    Y = np.asarray(warped, float).reshape(-1, 2)
    if X.shape != Y.shape:
        raise ValueError("control and warped differ in shape")
    ex = [float(v) for v in extent]
    c0 = np.asarray(centre if centre is not None else [(ex[0] + ex[2]) / 2, (ex[1] + ex[3]) / 2], float)
    s = float(spread if spread is not None else max(ex[2] - ex[0], ex[3] - ex[1]) / 2)
    Q = (X - c0) / s
    D = Q[:, None, :] - Q[None, :, :]
    r2 = np.einsum("ijd,ijd->ij", D, D)
    K = np.zeros_like(r2)
    pos = r2 > 0
    K[pos] = r2[pos] * 0.5 * np.log(r2[pos])
    Pm = np.column_stack([np.ones(len(Q)), Q])
    n = len(Q)
    A = np.zeros((n + 3, n + 3))
    A[:n, :n], A[:n, n:], A[n:, :n] = K, Pm, Pm.T
    rhs = np.zeros((n + 3, 2))
    rhs[:n] = (Y - X) / s
    sol = np.linalg.solve(A, rhs)
    w = {"kind": TPS_KIND, "applied": WARP_APPLIED, "centre": [float(c0[0]), float(c0[1])], "spread": s,
         "control": Q.tolist(), "weights": sol[:n].tolist(), "linear": sol[n:].tolist(),
         "kernel": TPS_KERNEL, "terms": TPS_TERMS, "extent": ex}
    bad = tps_problems(w)
    if bad:
        raise ValueError("; ".join(bad))
    return w


def warp_problems(w) -> List[str]:
    """Every reason this module cannot apply a warp exactly as stated. [] = it can (`apply_warp`). A spline
    (`kind` TPS_KIND) is judged by `tps_problems`, its no-fold proof included."""
    if not isinstance(w, Mapping):
        return [f"warp is {type(w).__name__}"]
    if "kind" in w:
        if w["kind"] != TPS_KIND:
            return [f"warp: kind {w['kind']!r} is not {TPS_KIND!r} (a polynomial warp has no kind)"]
        return tps_problems(w)
    out = [f"warp: unknown field {k}" for k in sorted(set(w) - WARP_FIELDS)]
    out += [f"warp: lacks {k}" for k in sorted(WARP_FIELDS - set(w))]
    if out:
        return out
    deg = w["degree"]
    if not (isinstance(deg, int) and not isinstance(deg, bool) and 1 <= deg <= WARP_MAX_DEGREE):
        return [f"warp: degree {deg!r}"]
    n = (deg + 1) * (deg + 2) // 2
    for k in ("coeffs_x", "coeffs_y"):
        if not (isinstance(w[k], list) and len(w[k]) == n and all(map(_num, w[k]))):
            out.append(f"warp: {k} is not {n} numbers (degree {deg})")
    if w["terms"] != warp_terms(deg):
        out.append(f"warp: terms {w['terms']!r} is not {warp_terms(deg)!r}")
    if w["applied"] != WARP_APPLIED:
        out.append(f"warp: applied {w['applied']!r} is not {WARP_APPLIED!r}")
    if not (isinstance(w["centre"], list) and len(w["centre"]) == 2 and all(map(_num, w["centre"]))):
        out.append(f"warp: centre {w['centre']!r} is not two numbers")
    if not (_num(w["spread"]) and w["spread"] > 0):
        out.append(f"warp: spread {w['spread']!r} is not a positive number")
    return out


def apply_warp(points: np.ndarray, w: Mapping) -> np.ndarray:
    if w.get("kind") == TPS_KIND:
        return _tps_eval(w, points)
    P = np.asarray(points, float)
    xn =(P[:, 0] - float(w["centre"][0])) / float(w["spread"])
    yn = (P[:, 1] - float(w["centre"][1])) / float(w["spread"])
    cx, cy = np.asarray(w["coeffs_x"], float), np.asarray(w["coeffs_y"], float)
    X, Y = np.zeros(len(P)), np.zeros(len(P))
    for k, (p, q) in enumerate(warp_pairs(int(w["degree"]))):
        t = xn ** p * yn ** q
        X += cx[k] * t
        Y += cy[k] * t
    return np.column_stack([X, Y])


def check_points_off_vertices(zpath: Path, coverage: str, natives: Sequence[Sequence[float]]) -> List[float]:
    """The check points that are no vertex of the coverage's arcs (`Arc.points`, as `e00.read_zip_all` reads them),
    with their distance to the nearest one. [] = every point is a vertex (the export's frame is the zip's)."""
    V = coverage_vertices(zpath, coverage)
    d = [float(np.min(np.hypot(*(V - np.asarray(n, float)).T))) for n in natives]
    return [round(x, 6) for x in d] if max(d) > FRAME_VERTEX_TOLERANCE else []


def coverage_vertices(zpath: Path, coverage: str) -> np.ndarray:
    """Every vertex of the coverage's arcs (`Arc.points`, as `e00.read_zip_all` reads them), n x 2 native."""
    from pipeline.bathymetry import e00
    sh = [s for s in e00.read_zip_all(zpath) if s.lines.name == coverage]
    if len(sh) != 1:
        raise ValueError(f"{zpath}: {len(sh)} coverages named {coverage}")
    return np.array([p for a in sh[0].lines.arcs for p in a.points], float)


def warp_vertex_problems(zpath: Path, coverage: str, w: Mapping) -> List[str]:
    """A spline's proof on the chart itself (TPS_KIND; [] for a polynomial): its extent holds every vertex of the lines
    coverage, and no fold at any of them (`nofold_problems`)."""
    if w.get("kind") != TPS_KIND:
        return []
    V = coverage_vertices(zpath, coverage)
    x0, y0, x1, y1 = (float(v) for v in w["extent"])
    out_ = int(np.count_nonzero((V[:, 0] < x0) | (V[:, 0] > x1) | (V[:, 1] < y0) | (V[:, 1] > y1)))
    if out_:
        return [f"warp: extent {w['extent']} leaves out {out_} of the coverage's {len(V)} vertices"]
    return nofold_problems(w, V)


def apply_placement(points, placement: Mapping) -> np.ndarray:
    """Native chart points (n x 2) -> EPSG:3005 by a frozen `placement` {affine [a, b, c, d, tx, ty], warp}:
    the warp (if any) first, then X = a x + b y + tx, Y = c x + d y + ty."""
    P = np.asarray(points, float).reshape(-1, 2)
    if placement.get("warp") is not None:
        P = apply_warp(P, placement["warp"])
    a, b, c, d, tx, ty = (float(v) for v in placement["affine"])
    return np.column_stack([a * P[:, 0] + b * P[:, 1] + tx, c * P[:, 0] + d * P[:, 1] + ty])


def place_row(points, row: Mapping) -> np.ndarray:
    """A frozen row's points placed: its `placement` (a placed export's) or its `pose` (the marks freeze's)."""
    if row.get("placement") is not None:
        return apply_placement(points, row["placement"])
    return place(points, row["pose"])


def wbk_of(v) -> Optional[str]:
    """`wbk:<key>` from an int key or a `wbk:<key>` string; None for anything else."""
    if isinstance(v, int) and not isinstance(v, bool) and v > 0:
        return f"wbk:{v}"
    if isinstance(v, str) and _WBK.match(v):
        return v
    return None


def placed_chart_problems(c) -> List[str]:
    """Every way one chart of a placed export is not whole (fields, verdict, by, lakes, affine, check). [] = fine.
    The warp is judged apart (`warp_problems`): a warp this module cannot apply holds that chart only."""
    if not isinstance(c, Mapping):
        return [f"is {type(c).__name__}"]
    out = [f"unknown field {k}" for k in sorted(set(c) - PLACED_CHART)]
    out += [f"lacks {k}" for k in sorted(PLACED_CHART - {"note", "title", "lake_names"} - set(c))]
    src = c.get("source")
    if not (isinstance(src, Mapping) and set(src) <= {"zip", "lines_e00", "points_e00"}
            and isinstance(src.get("zip"), str) and isinstance(src.get("lines_e00"), list)
            and len(src["lines_e00"]) == 1 and isinstance(src["lines_e00"][0], str)):
        out.append(f"source {src!r} is not {{zip, lines_e00: [one coverage], points_e00}}")
    names = c.get("lake_names")
    if names is not None and not (isinstance(names, list) and isinstance(c.get("on_lakes"), list)
                                  and len(names) == len(c["on_lakes"]) and all(isinstance(n, str) for n in names)):
        out.append("lake_names is not a list of names parallel to on_lakes")
    if c.get("target") not in PLACED_TARGETS:
        out.append(f"target {c.get('target')!r} is not one of {PLACED_TARGETS}")
    if c.get("by") not in PLACED_BY:
        out.append(f"by {c.get('by')!r} is not one of {PLACED_BY}")
    on = c.get("on_lakes")
    if not (isinstance(on, list) and on and all(wbk_of(w) for w in on) and len({wbk_of(w) for w in on}) == len(on)):
        out.append(f"on_lakes {on!r} is not a non-empty list of distinct wbk keys")
    af = c.get("affine")
    if not (isinstance(af, list) and len(af) == 6 and all(map(_num, af))):
        out.append(f"affine {af!r} is not six numbers")
    elif abs(af[0] * af[3] - af[1] * af[2]) < 1e-12:
        out.append("affine is singular")
    ck = c.get("check")
    if not (isinstance(ck, list) and len(ck) == CHECK_POINTS and all(
            isinstance(p, Mapping) and set(p) == {"native", "albers"}
            and all(isinstance(p[k], list) and len(p[k]) == 2 and all(map(_num, p[k])) for k in ("native", "albers"))
            for p in ck)):
        out.append(f"check is not {CHECK_POINTS} points {{native: [x, y], albers: [X, Y]}}")
    if "saved_at" in c:
        try:
            parse_time(str(c["saved_at"]))
        except ValueError:
            out.append(f"saved_at {c['saved_at']!r} has no readable time")
    return out


def freeze_placed(frozen: dict, export: Mapping, *, export_sha256: str, units: Mapping[str, dict],
                  sheets_meta: Mapping[str, Mapping], items: Mapping[str, List[str]], zip_of, today: str,
                  by: str, only: Optional[Sequence[str]] = None) -> dict:
    """(T1296) `only`: take ONLY these charts of the export (the whole export is still validated; its `removed` is not
    applied, and a chart named that it does not carry is refused): a past export re-read for named charts, never for
    the rest of it (the 2327 export carries Boy Lake, held on the owner's word, and Wright / North Cameron with the
    second pieces he had taken off). Every chart of a placed export (`placed-export/1`) frozen with its absolute placing (in place). A malformed
    export (top fields, an unknown per-chart field, a chart id) is REFUSED WHOLE; a chart that fails its own check is
    HELD by reason and the rest freeze: a verdict that does not accept, check points this module does not reproduce
    within `CHECK_TOLERANCE_M`, a check point that is no vertex of the chart's lines coverage (the frame), a warp it
    cannot apply, a lake with no single registry item (no lake), the units, a depth code, an older survey (D9). The zip
    and its one lines coverage are the chart's `source` (proved against the committed hash list by `zip_of`).
    A chart in `removed` leaves the frozen file: its row is WITHDRAWN (kept as a record, never drawn).

    Rows the export does not carry are KEPT AS THEY ARE (accepted earlier from the 04:25 marks export: their pose stays).
    A carried chart already shipping is kept when its placing agrees (no corner of the sheet's box moves more than
    `POSE_AGREE_M` and the lakes are the same); otherwise the export is the owner's later decision and REPLACES the
    row (the old one kept under `previous`). A withdrawn row comes back only by a placing saved after the mark that
    withdrew it."""
    top = sorted(set(export) - PLACED_TOP) + [f"lacks {k}" for k in sorted(PLACED_TOP - set(export))]
    if export.get("format") != PLACED_FORMAT:
        top.append(f"format {export.get('format')!r} is not {PLACED_FORMAT}")
    charts = export.get("charts")
    if not isinstance(charts, Mapping):
        top.append("charts is not an object")
        charts = {}
    elif export.get("accepted") != len(charts):
        top.append(f"accepted {export.get('accepted')!r} but {len(charts)} charts")
    probs, removed = export.get("problems"), export.get("removed")
    if not (isinstance(probs, list) and all(isinstance(p, Mapping) and {"id", "problem"} <= set(p) for p in probs)):
        top.append(f"problems {probs!r} is not a list of {{id, problem}}")
    if not (isinstance(removed, list) and all(isinstance(r, Mapping) and set(r) == {"id", "last_in", "reason"}
                                              for r in removed)):
        top.append(f"removed {removed!r} is not a list of {{id, last_in, reason}}")
        removed = []
    both = sorted({r["id"] for r in removed} & set(charts))
    if both:
        top.append(f"charts both carried and removed: {both}")
    bad = {cid: placed_chart_problems(c) for cid, c in sorted(charts.items())}
    bad = {cid: v for cid, v in bad.items() if v}
    ids = [cid for cid in charts if not (isinstance(cid, str) and len(cid) == 8 and cid.isdigit())]
    if top or bad or ids:
        raise ValueError("placed export refused whole (nothing frozen): " + "; ".join(
            [str(t) for t in top] + [f"chart id {i!r}" for i in ids]
            + [f"{cid}: {p}" for cid, ps in bad.items() for p in ps]))
    if only is not None:
        missing = sorted(set(only) - set(charts))
        if missing:
            raise ValueError(f"--placed ...@{','.join(only)}: the export carries no chart {missing}")
        charts = {k: charts[k] for k in sorted(set(only))}
        removed = []
    have = {r["sheet"]: r for r in frozen["placings"]}
    held: Dict[str, List[dict]] = defaultdict(list)
    withdrawn: Dict[str, List[dict]] = defaultdict(list)
    cands, removed_absent = [], []

    def hold(reason, sheet, **kw):
        held[reason].append(dict(sheet=sheet, **kw))

    def withdraw(row, reason, **kw):
        row["status"] = "withdrawn"
        row["withdrawn"] = dict(reason=reason, on=today, by=by, **kw)
        withdrawn[reason].append(dict(sheet=row["sheet"], title=row.get("title"),
                                      lakes=[lk["wbk"] for lk in row["lakes"]], **kw))

    for r in sorted(removed, key=lambda r: str(r["id"])):
        old = have.get(r["id"])
        if old is not None and is_shipping(old):
            withdraw(old, "removed_from_placed_export", last_in=r["last_in"], why=r["reason"],
                     export_asof=export.get("asof"))
        else:
            removed_absent.append(r["id"])

    ruled_out = []
    for sheet, c in sorted(charts.items()):
        if sheet in RULED_OUT:
            ruled_out.append({"sheet": sheet, "why": RULED_OUT[sheet]})
            continue
        if c["verdict"] not in ACCEPT_MARKS:
            hold("verdict_not_accepting", sheet, verdict=c["verdict"])
            continue
        old = have.get(sheet)
        if old is not None and not is_shipping(old):
            wm = (old["withdrawn"].get("mark") or {}).get("saved_at")
            if not (old["withdrawn"]["reason"].startswith("owner_marked_") and wm and c.get("saved_at")
                    and parse_time(c["saved_at"]) > parse_time(wm)):
                hold("withdrawn_stays_withdrawn", sheet, why=old["withdrawn"]["reason"])
                continue
        w = c.get("warp")
        if w is not None:
            wp = warp_problems(w)
            if wp:
                hold("warp_not_applicable", sheet, problems=wp)
                continue
        placement = {"affine": [float(v) for v in c["affine"]], "warp": w}
        got = apply_placement([p["native"] for p in c["check"]], placement)
        err = [round(float(math.hypot(*(g - np.asarray(p["albers"], float)))), 4) for g, p in zip(got, c["check"])]
        if max(err) > CHECK_TOLERANCE_M:
            hold("check_not_reproduced", sheet, errors_m=err, tolerance_m=CHECK_TOLERANCE_M)
            continue
        zname, cov = c["source"]["zip"], c["source"]["lines_e00"][0]
        if not zname.startswith(sheet):
            hold("source_zip_not_this_chart", sheet, zip=zname)
            continue
        on = [wbk_of(x) for x in c["on_lakes"]]
        facts = sheet_facts(sheet, zname, cov, on, zip_of=zip_of, units=units, items=items, hold=hold)
        if facts is None:
            continue
        far = check_points_off_vertices(facts["zpath"], cov, [p["native"] for p in c["check"]])
        if far:
            hold("check_point_not_a_zip_vertex", sheet, coverage=cov, distances=far,
                 tolerance=FRAME_VERTEX_TOLERANCE)
            continue
        if w is not None:
            wv = warp_vertex_problems(facts["zpath"], cov, w)
            if wv:
                hold("warp_not_applicable", sheet, problems=wv)
                continue
        meta = sheets_meta.get(sheet) or {}
        cands.append({
            "sheet": sheet, "zip": zname, "zip_sha256": facts["zip_sha256"], "coverage": cov,
            "title": c.get("title") or meta.get("map_title"),
            "lakes": facts["lakes"],
            "placement": placement,
            "units": facts["units"], "units_evidence": facts["units_evidence"],
            "accepted_as": c["verdict"],
            "placed_from": {"format": PLACED_FORMAT, "asof": export.get("asof"), "sha256": export_sha256,
                            "frame": export.get("frame"), "check_errors_m": err,
                            "lake_names": c.get("lake_names")},
            "mark": {"verdict": c["verdict"], "by": c["by"], "saved_at": c.get("saved_at"), "note": c.get("note", "")},
            "status": "accepted",
            "draft_date": (meta.get("draft_date") or "").rstrip("Z") or None,
            "accepted_on": today, "accepted_by": by,
            "_zpath": facts["zpath"],
        })
    cands = one_survey_per_lake(cands, have, withdraw, hold)
    added, replaced, agrees, re_accepted, overrides = [], [], [], [], []
    for cand in cands:
        zpath = cand.pop("_zpath")
        old = have.get(cand["sheet"])
        if old is None:
            frozen["placings"].append(cand)
            added.append(cand["sheet"])
            continue
        if is_shipping(old):
            box = sheet_box(zpath, cand["coverage"])
            pts = np.array([[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]], float)
            shift = float(np.max(np.hypot(*(place_row(pts, cand) - place_row(pts, old)).T)))
            # (T1296) THE LAYERING, by chart: a placed export lies OVER the frozen file (a follow-up export carries only
            # its own charts; every other row stays as frozen). Each chart it carries that already had a shipping row
            # is listed with the placing it lay over and whether it moved it: which file won is never hidden
            overrides.append({"sheet": cand["sheet"], "over": _origin(old), "by": export.get("asof"),
                              "max_shift_m": round(shift, 3),
                              "outcome": "kept" if shift <= POSE_AGREE_M and cand["lakes"] == old["lakes"]
                              else "replaced"})
            if shift <= POSE_AGREE_M and cand["lakes"] == old["lakes"]:
                agrees.append({"sheet": cand["sheet"], "max_shift_m": round(shift, 3)})
                continue
            replaced.append({"sheet": cand["sheet"], "max_shift_m": round(shift, 1),
                             "lakes_before": [lk["wbk"] for lk in old["lakes"]],
                             "lakes_after": [lk["wbk"] for lk in cand["lakes"]]})
        else:
            re_accepted.append(cand["sheet"])
        cand["previous"] = (old.get("previous") or []) + [{k: v for k, v in old.items() if k != "previous"}]
        frozen["placings"][frozen["placings"].index(old)] = cand
    frozen["placings"].sort(key=lambda r: r["sheet"])
    ship = shipping(frozen)
    return {"added": added, "replaced": replaced, "re_accepted": re_accepted, "agrees": agrees,
            "overrides": overrides, "ruled_out": ruled_out, "only": list(only) if only is not None else None,
            "scope": (export.get("verified") or {}).get("scope")
            if isinstance(export.get("verified"), Mapping) else None,
            "kept_not_in_export": sorted(k for k, v in have.items() if is_shipping(v) and k not in charts),
            # rows a mark accepted that the (complete) export neither carries nor removes: kept, listed to be asked
            "marked_rows_not_in_export": sorted(k for k, v in have.items() if is_shipping(v) and k not in charts
                                                and v.get("accepted_as") in ACCEPT_MARKS),
            "removed_absent": removed_absent, "export_problems": probs,
            "WITHDRAWN": {k: sorted(v, key=lambda x: x["sheet"]) for k, v in sorted(withdrawn.items())},
            "held_out": {k: sorted(v, key=lambda x: x["sheet"]) for k, v in sorted(held.items())},
            "counts": {"charts": len(charts), "rows": len(frozen["placings"]), "shipping": len(ship),
                       "added": len(added), "replaced": len(replaced), "agrees": len(agrees),
                       "re_accepted": len(re_accepted),
                       "held_out": {k: len(v) for k, v in sorted(held.items())},
                       "accepted_as": dict(Counter(r["accepted_as"] for r in ship)),
                       "lakes": len({lk["item"] for r in ship for lk in r["lakes"]})},
            "policy": {"CHECK_TOLERANCE_M": CHECK_TOLERANCE_M, "POSE_AGREE_M": POSE_AGREE_M,
                       "SURVEYS_PER_LAKE": SURVEYS_PER_LAKE, "UNITS_UNSTATED": UNITS_UNSTATED, "UNITS_RULED": UNITS_RULED,
                       "NOFOLD_GRID": NOFOLD_GRID, "NOFOLD_SCALE": NOFOLD_SCALE, "NO_DATA_RECODE": NO_DATA_RECODE}}


def _origin(row: Mapping) -> str:
    """Where a frozen row's placing came from: its placed export (`placed-export/1 <asof>`) or the marks freeze."""
    pf = row.get("placed_from")
    if pf:
        return f"{pf.get('format')} {pf.get('asof')}"
    return f"marks freeze ({row.get('accepted_as')}, {row.get('accepted_on')})"


def one_survey_per_lake(cands: List[dict], have: Mapping[str, dict], withdraw, hold) -> List[dict]:
    """D9 (`SURVEYS_PER_LAKE`): the candidates left after an older survey of a lake another candidate or shipping row
    covers is held out (or, already frozen, withdrawn). Both freezes."""
    if SURVEYS_PER_LAKE != "newest":
        return cands
    # one survey per lake. A lake is drawn by ONE shipping row (a two-lake sheet's two lakes are two lakes)
    # and a sheet of several lakes loses only the lake with the newer chart (T1713, r2-curate-6: the whole sheet went, and
    # its other lakes were left with no chart). It is dropped only when every lake of it has a newer one
    # Asked afresh each time: a lake comes back to its older sheet when the newer one no longer ships
    for h in have.values():
        if is_shipping(h) and h.get(SUPERSEDED):
            for lk in sorted(h.pop(SUPERSEDED), key=lambda lk: lk["at"]):
                h["lakes"].insert(lk["at"], {k: v for k, v in lk.items() if k not in ("kept", "at")})
    by_lake: Dict[str, List[dict]] = defaultdict(list)
    cand_sheets = {c["sheet"] for c in cands}
    rows = {c["sheet"]: c for c in cands + [h for h in have.values() if is_shipping(h) and h["sheet"] not in cand_sheets]}
    for c in rows.values():
        for lk in c["lakes"]:
            by_lake[lk["wbk"]].append(c)
    lost: Dict[str, Dict[str, dict]] = defaultdict(dict)        # sheet -> its lake -> the newer sheet that draws it
    for w, cs in sorted(by_lake.items()):
        keep = max(cs, key=lambda c: (c.get("draft_date") or "", c["sheet"]))
        for c in cs:
            if c is not keep:
                lost[c["sheet"]][w] = keep
    drop = set()
    for sheet, newer in lost.items():
        c, old = rows[sheet], have.get(sheet)
        old = old if old is not None and is_shipping(old) else None
        if len(newer) < len(c["lakes"]):
            for w, keep in newer.items():
                hold("older_survey_of_one_lake", sheet, lake=w, draft_date=c.get("draft_date"), kept=keep["sheet"],
                     kept_draft_date=keep.get("draft_date"))
            for row in [c] + ([old] if old is not None and old is not c else []):
                gone = [{**lk, "kept": newer[lk["wbk"]]["sheet"], "at": i} for i, lk in enumerate(row["lakes"])
                        if lk["wbk"] in newer]
                if gone:
                    row["lakes"] = [lk for lk in row["lakes"] if lk["wbk"] not in newer]
                    row[SUPERSEDED] = gone
            continue
        w, keep = next(iter(newer.items()))
        if old is not None:
            withdraw(old, "superseded_by_newer_survey", lake=w, draft_date=c.get("draft_date"),
                     kept=keep["sheet"], kept_draft_date=keep.get("draft_date"))
        else:
            hold("older_survey", sheet, lake=w, draft_date=c.get("draft_date"),
                 kept=keep["sheet"], kept_draft_date=keep.get("draft_date"))
        drop.add(sheet)
    return [c for c in cands if c["sheet"] not in drop]


def check(frozen: dict) -> List[str]:
    """Every row's zip proved against the committed list and its sha256 as frozen; the rows whole. [] = fine."""
    from pipeline.bathymetry import vectors
    bad = []
    seen = set()
    for r in frozen["placings"]:
        if r["sheet"] in seen:
            bad.append(f"{r['sheet']}: twice")
        seen.add(r["sheet"])
        try:
            if vectors.zip_sha256(r["zip"]) != r["zip_sha256"]:
                bad.append(f"{r['sheet']}: {r['zip']} sha256 differs from the frozen row")
        except vectors.VectorSourceError as e:
            bad.append(f"{r['sheet']}: {e}")
        if r["units"] not in ("feet", "metres"):
            bad.append(f"{r['sheet']}: units {r['units']!r}")
        pl = r.get("placement")
        if pl is not None:                      # a placed export's row (T1295): the affine and the warp it froze
            af = pl.get("affine")
            if not (isinstance(af, list) and len(af) == 6 and all(map(_num, af))):
                bad.append(f"{r['sheet']}: placement affine {af!r}")
            if pl.get("warp") is not None:
                bad += [f"{r['sheet']}: {w}" for w in warp_problems(pl["warp"])]
        else:
            for k in ("origin", "mirror", "scale", "angle_deg", "dx", "dy"):
                if k not in (r.get("pose") or {}):
                    bad.append(f"{r['sheet']}: pose lacks {k}")
        if not r["lakes"] or any(not lk.get("item") for lk in r["lakes"]):
            bad.append(f"{r['sheet']}: no lake item")
    return bad


def _dump(d: dict) -> str:
    return json.dumps(d, indent=1, ensure_ascii=False) + "\n"


def freeze_layers(frozen: dict, exports: Sequence[tuple], **kw) -> dict:
    """(T1296) THE STATED LAYERING: each placed export `(name, export, sha256)` frozen over the result of the one before,
    in the order given (a base export, then the follow-ups over it), the later one winning where both carry a chart.
    Returns {"layers": [{"export": name, ...its freeze_placed report}], "counts": the last layer's counts}; each
    layer's `overrides` names every chart it laid over a shipping row, and which export that row came from."""
    layers = []
    for name, export, sha, *rest in exports:
        rep = freeze_placed(frozen, export, export_sha256=sha, only=rest[0] if rest else None, **kw)
        layers.append(dict(rep, export=name))
    return {"layers": layers, "order": [e[0] for e in exports], "counts": layers[-1]["counts"] if layers else {}}


def _freeze_placed_cli(a, path: Path, frozen: dict) -> int:
    from pipeline.common.curated import GENERATED, SOURCE
    from pipeline.common import curated_write
    from pipeline.bathymetry import vectors
    sheets_meta = {s["map_image_filename"][:8]: s
                   for s in json.loads((SOURCE.bathymetry_sheets).read_text(encoding="utf-8"))}
    rp = Path(a.build) / "registry.json" if a.build else GENERATED.registry()
    if not rp.is_file():
        raise SystemExit(f"{rp}: no registry; the atlas build is not complete")
    reg = json.loads(rp.read_text(encoding="utf-8"))["items"]
    exports = []
    for spec in a.placed:                       # PATH, or PATH@SHEET,SHEET (only those charts of it)
        src, _at, only = str(spec).partition("@")
        p = Path(src)
        exports.append((str(p), json.loads(p.read_text(encoding="utf-8")), file_sha256(p),
                        only.split(",") if only else None))
    report = freeze_layers(frozen, exports, units=load_units(), sheets_meta=sheets_meta, items=lake_items(reg),
                           zip_of=lambda n: (vectors.zip_path(n), vectors.zip_sha256(n)),
                           today=a.today or dt.date.today().isoformat(), by=a.by)
    out = GENERATED.mkdir("bathymetry") / "placings_report.json"
    out.write_text(_dump(report), encoding="utf-8")
    for layer in report["layers"]:
        print(layer["export"], json.dumps(layer["counts"]))
    print(f"report: {out}")
    if a.dry_run:
        print("dry run: the frozen file is unchanged")
        return 0
    curated_write.write(path, _dump(frozen), tool="pipeline.bathymetry.placings", by=a.by,
                        source="--freeze --placed " + " then ".join(Path(str(p)).name for p in a.placed) + ": "
                               + "; ".join(f"+{len(l['added'])} ~{len(l['replaced'])}" for l in report["layers"]))
    print(f"wrote {path} ({len(frozen['placings'])} rows)")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="the frozen accepted depth-sheet placings (T1267)")
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--freeze", action="store_true", help="append the newly accepted sheets")
    g.add_argument("--check", action="store_true", help="prove every row's zip and shape")
    ap.add_argument("--run", type=Path, help="the run of record's refit.json (default GENERATED.bathymetry/refit.json)")
    ap.add_argument("--run-label", help="the run of record's name (e.g. v5)")
    ap.add_argument("--run-commit", help="the commit whose fitter made the run of record (recorded on its rows)")
    ap.add_argument("--marks", type=Path, help="the owner's marks export (marks-<date>.json)")
    ap.add_argument("--placed", type=Path, action="append", default=[],
                    help="(T1295) a placed export (placed-export/1: one absolute placing per accepted chart); takes the "
                         "place of --marks / --page. (T1296) Given more than once: each laid over the one before, in "
                         "order (`freeze_layers`); PATH@SHEET,SHEET takes only those charts of that export")
    ap.add_argument("--build", type=Path, default=None,
                    help="(T1296) the atlas build whose registry names the lakes (default: the configured build)")
    ap.add_argument("--page", action="append", default=[],
                    help="LABEL,PAGE_DATA_DIR,REFIT_JSON[,FROM_TIME,UNTIL_TIME|showing@TIME]: a run the review page "
                         "showed and its window; without the two times the window is read from the marks export's "
                         "`poses_shown` (run, from, until | still_showing_at)")
    ap.add_argument("--by", help="who accepts (the owner's rule, recorded on every new row)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--today", default=None, help=argparse.SUPPRESS)
    a = ap.parse_args(argv)
    from pipeline.common.curated import CURATED, GENERATED, SOURCE
    from pipeline.common import curated_write
    path = Path(CURATED.bathymetry.placings)
    frozen = load(path)
    if a.check:
        bad = check(frozen)
        for b in bad:
            print(b)
        print(f"{len(frozen['placings'])} rows, {len(bad)} problems")
        return 1 if bad else 0
    if not a.by or not (a.run_label or a.placed):
        raise SystemExit("--freeze needs --by and --run-label (or --placed)")
    if a.placed:
        if a.marks or a.page or a.run:
            raise SystemExit("--placed takes the place of --run / --marks / --page: give one or the other")
        return _freeze_placed_cli(a, path, frozen)
    run_path = a.run or Path(GENERATED.bathymetry) / "refit.json"
    if not run_path.is_file():
        raise SystemExit(f"{run_path}: no run of record; run `python -m pipeline.bathymetry.refit_all` (heavy.sh) first")
    run_doc = json.loads(run_path.read_text(encoding="utf-8"))
    export = json.loads(a.marks.read_text(encoding="utf-8")) if a.marks else {}
    marks = export.get("marks", {})
    pages = [page_from_spec(s, export) for s in a.page]
    if marks and not pages:
        raise SystemExit("--marks needs --page: a mark is relative to the placing the page showed")
    from pipeline.bathymetry import vectors
    sheets_meta = {s["map_image_filename"][:8]: s
                   for s in json.loads((SOURCE.bathymetry_sheets).read_text(encoding="utf-8"))}
    reg = json.loads(GENERATED.registry().read_text(encoding="utf-8"))["items"]
    report = freeze(frozen, run_rows=run_doc["rows"], run_label=a.run_label, run_sha256=file_sha256(run_path),
                    marks=marks, pages=pages, units=load_units(), sheets_meta=sheets_meta, items=lake_items(reg),
                    titles=run_doc.get("titles", {}),
                    zip_of=lambda n: (vectors.zip_path(n), vectors.zip_sha256(n)),
                    today=a.today or dt.date.today().isoformat(), by=a.by,
                    marks_exported_at=export_time(export), run_commit=a.run_commit)
    report["run"] = {"label": a.run_label, "commit": a.run_commit, "path": str(run_path), "sha256": file_sha256(run_path)}
    report["marks"] = str(a.marks) if a.marks else None
    report["pages"] = [dict(p.window(), refit=str(p.refit), sha256=p.sha256) for p in pages]
    out = GENERATED.mkdir("bathymetry") / "placings_report.json"
    out.write_text(_dump(report), encoding="utf-8")
    print(json.dumps(report["counts"], indent=1))
    print(f"report: {out}")
    if a.dry_run:
        print("dry run: the frozen file is unchanged")
        return 0
    curated_write.write(path, _dump(frozen), tool="pipeline.bathymetry.placings", by=a.by,
                        source=f"--freeze {a.run_label}: +{len(report['added'])}")
    print(f"wrote {path} ({len(frozen['placings'])} rows)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
