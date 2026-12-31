"""THE DEPTH CHART FILES THE APP READS (T1910): every chart of `CURATED.bathymetry.charts` as small files, with one index.

    brew install jbig2enc                                                                  # once: packs the PDFs
    scripts/heavy.sh charts 40 -- .venv/bin/python -m pipeline.bathymetry.chart_files --fresh   # all, 4 workers
    .venv/bin/python -m pipeline.bathymetry.chart_files --only 00005801 --out /tmp/x       # one chart

Into a folder OUTSIDE git (default `~/data-offgit/bc-depth-charts/`), laid out as it is served (`charts/` on the data origin):

    index.json                  `depth-charts/1`: per chart its year, unit, regions and its place on each lake; per region its pack
    pdf/<sheet>.pdf             the whole chart, 1-bit, its long side PDF_PX dots, a big sheet's more (`pdf_dpi`): what "Open the chart" shows
    map/<sheet>.webp            the page as the map lays it down: black ink with a thin white edge, the paper see-through
    far/<sheet>.webp            the same page small and bold, for a map that shows the whole sheet: thin ink averaged down is grey or gone
    thumb/<sheet>-<wbk>.webp    the menu's small picture: the lake's own part of the page, black on white
    lake/<wbk>.webp             the lake's shape (one colour, see-through round it), the menu's "Map only"
    region/<r>.pack, <r>.json   every file above of one region's charts, one after the other, and where each stands (T1911)

Rules: the source PDFs are only read; the same input makes the same bytes; every PDF's pages are checked against the original's
(`compress_one`); a chart that fails is named, nothing is written to the index, and the exit code is 1 (never a chart missing in
silence). A finished PDF or map picture is kept on a re-run (`--fresh` makes all again: needed whenever this file changed how they are made); a menu picture never is, it hangs on
the chart's place.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

from pipeline.bathymetry import chart_list
from pipeline.bathymetry.compress import MAX_PIXELS, MAX_WORKERS, compress_one, jbig2_missing
from pipeline.common.feed_formats import FEED_FORMATS, FEED_MIN_APP
from pipeline.common.safe_write import atomic_write

FORMAT = FEED_FORMATS["depth_charts"]
#: the long side, in dots: a sounding's smallest digits read at PDF_PX, and (owner 2026-12-31: "The chart on map looks way blurier the pdf") the map's picture is
#: as fine; it stays under a phone's texture limit (4096). GREY_PX: the page the small pictures are made from
PDF_PX, MAP_PX, GREY_PX = 3600, 3600, 2000
#: a sheet of 60 inches gets PDF_PX's 60 dots an inch, too few for its numbers: its PDF has at least this many
PDF_MIN_DPI = 100
#: the long side of the small bold page, and how much its averaged ink is strengthened
FAR_PX, FAR_GAIN = 1000, 1.8
#: grey level below which a dot of a picture is ink (0 black, 255 white), and the smallest speck kept, in dots of a page GREY_PX long
INK, SPECK = 165, 5
#: the white edge round the ink, dots, and how solid it is (0..255): the ink reads on the lake's darkest blue
EDGE, EDGE_ALPHA = 2, 215
#: the map picture's edge is drawn in squares of this many dots: a third of the file's size less than a round one; its steps show only zoomed far in, with the white paper off
EDGE_GRID = 4
THUMB = (264, 176)
#: the PDFs are packed with JBIG2 (`compress.jb2`); only a test of the rest of the set says no
JBIG2 = True
#: the folders that are uploaded (`deploy/lib/charts.sh`)
FOLDERS = ("pdf", "map", "far", "thumb", "lake", "region")
#: how far a placed page's proportions may be from the page's own
SAME_PAGE = 0.005
#: how much of a lake may lie on another lake of its sheet: two lakes on one drawing is a wrong place, an outline's edge is not
SAME_DRAWING = 0.02
#: the FWA layers a chart's lake is in (six charted lakes are filed as wetlands: `placed_contours.LAKE_LAYERS` has two)
LAKE_LAYERS = ("lakes", "manmade_waterbodies", "wetlands")


def default_out() -> Path:
    return Path.home() / "data-offgit" / "bc-depth-charts"


# ---- one chart ------------------------------------------------------------------------------------------------------

def page_grey(src: Path, long_side: int, cut: Optional[List[float]] = None):
    """The first page in grey, or the part `cut` of it (`chart_list`), its long side `long_side` dots, as an array."""
    import numpy as np
    import pypdfium2 as pdfium
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    doc = pdfium.PdfDocument(str(src))
    try:
        w, h = doc[0].get_size()
        x0, y0, x1, y1 = cut or (0, 0, 1, 1)
        g = doc[0].render(scale=long_side / max(w * (x1 - x0), h * (y1 - y0)), grayscale=True).to_pil().convert("L")
        if cut:
            g = g.crop((round(x0 * g.width), round(y0 * g.height), round(x1 * g.width), round(y1 * g.height)))
    finally:
        doc.close()
    k = long_side / max(g.size)
    size = (round(g.width * k), round(g.height * k))      # pdfium rounds a side up: exactly `long_side`, so a place holds
    return np.asarray(g if g.size == size else g.resize(size, Image.Resampling.BILINEAR))


def laid(grey, bend: Optional[List[List[float]]] = None):
    """The page as the map lays it down: bent by its pins (`chart_list.bent`), paper where the page ends; without pins the page itself."""
    import numpy as np
    from scipy import ndimage
    if not bend:
        return grey
    h, w = grey.shape
    g = chart_list.bent(bend)
    at = np.meshgrid((np.arange(h) + 0.5) / h * (len(g) - 1), (np.arange(w) + 0.5) / w * (len(g) - 1), indexing="ij")
    u, v = (ndimage.map_coordinates(g[..., i], at, order=1) for i in (0, 1))
    return ndimage.map_coordinates(grey, [v * h - 0.5, u * w - 0.5], order=1, mode="constant", cval=255)


def _disc(r: int):
    import numpy as np
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r + 1


def _webp(rgba) -> bytes:
    from PIL import Image
    buf = io.BytesIO()
    Image.fromarray(rgba).save(buf, "WEBP", lossless=True, quality=100, method=4)
    return buf.getvalue()


def _ink(grey, speck: int = SPECK):
    """The page's ink, its dust gone."""
    import numpy as np
    from scipy import ndimage
    ink = grey < INK
    lab, n = ndimage.label(ink, structure=np.ones((3, 3), bool))
    if n:
        ink &= (np.bincount(lab.ravel()) >= speck)[lab]
    return ink


def map_picture(grey) -> bytes:
    """The page for the map: ink black, a white edge round it, the paper see-through."""
    import numpy as np
    from scipy import ndimage
    ink, k = _ink(grey, round(SPECK * (MAP_PX / GREY_PX) ** 2)), EDGE_GRID
    h, w = ink.shape
    pad = np.zeros((-(-h // k) * k, -(-w // k) * k), bool)
    pad[:h, :w] = ink
    near = ndimage.binary_dilation(pad.reshape(pad.shape[0] // k, k, -1, k).any((1, 3)), structure=np.ones((3, 3), bool))
    edge = near.repeat(k, 0).repeat(k, 1)[:h, :w]
    level = edge.astype(np.uint8) + ink
    return _webp(np.array([[255, 255, 255, 0], [255, 255, 255, EDGE_ALPHA], [0, 0, 0, 255]], np.uint8)[level])


def far_picture(grey) -> bytes:
    """The same page FAR_PX long: every line made wider first, then averaged down and strengthened, so a hairline is still black."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    ink = ndimage.binary_dilation(_ink(grey), structure=_disc(1))
    k = FAR_PX / max(ink.shape)
    size = (round(ink.shape[1] * k), round(ink.shape[0] * k))
    small = np.asarray(Image.fromarray((ink * 255).astype(np.uint8)).resize(size, Image.Resampling.BOX), np.float32) / 255
    a = np.round(np.clip(small * FAR_GAIN, 0, 1) * 4) / 4                        # five levels: a smaller file
    edge = ndimage.binary_dilation(a >= 0.5, structure=_disc(EDGE)) * (EDGE_ALPHA / 255)
    alpha = a + (1 - a) * edge                                                   # black ink over its white edge
    white = np.where(alpha > 0, (1 - a) * edge / np.maximum(alpha, 1e-6), 0)
    return _webp(np.round(np.dstack([white] * 3 + [alpha]) * 255).astype(np.uint8))


def _fit(lo, hi, size: Tuple[int, int], room: float):
    """The scale (source per dot) and the middle that frame the box `lo`..`hi` in `size` with `room` round it."""
    m = max((hi[0] - lo[0]) / size[0], (hi[1] - lo[1]) / size[1]) * room
    return m, ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2)


def thumb_picture(grey, rings: Optional[List]) -> bytes:
    """The menu's picture of a chart: the drawn lines inside `rings` (the lake's outline in page dots); None: the whole page."""
    import numpy as np
    from PIL import Image, ImageDraw
    from scipy import ndimage
    W, H = THUMB
    h, w = grey.shape
    if rings:
        P = np.concatenate(rings)
        lo, hi = np.maximum(P.min(0), 0), np.minimum(P.max(0), (w, h))
    if not rings or (hi - lo).min() < 8:
        rings, lo, hi = None, np.zeros(2), np.array([w, h], float)
    m, (cx, cy) = _fit(lo, hi, THUMB, 1.12)
    m = max(m, 0.5)
    ink = ndimage.binary_closing(grey < 185, structure=_disc(2))   # a thin or worn line is still one line
    if rings:
        mask = Image.new("1", (w, h))
        d = ImageDraw.Draw(mask)
        for r in rings:
            d.polygon([tuple(p) for p in r], fill=1)
        ink &= ndimage.binary_dilation(np.asarray(mask), structure=_disc(1), iterations=max(1, int(m * 3)))
        lab, n = ndimage.label(ink, structure=np.ones((3, 3), bool))
        if n:                                              # the numbers and marks go: at this size they are dirt
            big = np.zeros(n + 1, bool)
            for i, s in enumerate(ndimage.find_objects(lab), 1):
                big[i] = max(s[0].stop - s[0].start, s[1].stop - s[1].start) >= m * 18
            ink &= big[lab]
    r = int(m * 0.5)
    if r:
        ink = ndimage.binary_dilation(ink, structure=_disc(r))
    soft = Image.fromarray((ink * 255).astype(np.uint8)).transform(
        (W * 2, H * 2), Image.Transform.AFFINE, (m / 2, 0, cx - W * m / 2, 0, m / 2, cy - H * m / 2), Image.Resampling.BILINEAR
    ) if m <= 2 else _shrunk(ink, m, cx, cy)
    out = 255 - np.minimum(np.asarray(soft.resize(THUMB, Image.Resampling.BOX), np.float32) * 1.5, 255)
    grey4 = (np.round(out / 17) * 17).astype(np.uint8)
    return _webp(np.dstack([grey4] * 3))


def _shrunk(ink, m: float, cx: float, cy: float):
    """The ink averaged down (a line one dot wide would be missed by a plain sample)."""
    import numpy as np
    from PIL import Image
    W, H = THUMB
    x0, y0 = cx - W * m / 2, cy - H * m / 2
    img = Image.fromarray((ink * 255).astype(np.uint8))
    canvas = Image.new("L", (round(W * m), round(H * m)))
    canvas.paste(img, (round(-x0), round(-y0)))
    return canvas.resize((W * 2, H * 2), Image.Resampling.BOX)


def lake_picture(rings: List) -> bytes:
    """The lake's shape, north up: white, see-through round it (the app gives it its water colour)."""
    import numpy as np
    from PIL import Image, ImageDraw
    P = np.concatenate(rings)
    m, (cx, cy) = _fit(P.min(0), P.max(0), THUMB, 1.14)
    W, H = THUMB
    big = Image.new("L", (W * 4, H * 4))
    d = ImageDraw.Draw(big)
    for r in rings:
        d.polygon([(4 * ((x - cx) / m + W / 2), 4 * ((cy - y) / m + H / 2)) for x, y in r], fill=255)
    a = np.asarray(big.resize(THUMB, Image.Resampling.BOX), np.float32)
    alpha = (np.round(a / 17) * 17).astype(np.uint8)
    return _webp(np.dstack([np.full_like(alpha, 255)] * 3 + [alpha]))


def page_rings(corners, shape: Tuple[int, int], rings: List) -> List:
    """A lake's outline (EPSG:3005 rings) in the page's dots, by the page's corners."""
    import numpy as np
    from pyproj import Transformer
    to = Transformer.from_crs(4326, 3005, always_xy=True)
    q = np.array([to.transform(*p) for p in corners])
    h, w = shape
    A = np.linalg.lstsq(np.c_[q, np.ones(4)], np.array([(0, 0), (w, 0), (w, h), (0, h)], float), rcond=None)[0]
    return [np.c_[r, np.ones(len(r))] @ A for r in rings]


def files_of(sheet: str, row: dict) -> List[str]:
    """The files of one chart, by their names under `charts/`."""
    out = [f"pdf/{sheet}.pdf"]
    if any(q is not None for q in row["lakes"].values()):
        out += [f"map/{sheet}.webp", f"far/{sheet}.webp"]
    return out + [f"thumb/{sheet}-{w}.webp" for w in sorted(row["lakes"], key=int)]


def pdf_dpi(side_pt: float) -> float:
    """The dots an inch of a chart's PDF, its page's long side `side_pt` points."""
    return max(PDF_PX / side_pt * 72.0, PDF_MIN_DPI)


def make_chart(sheet: str, row: dict, src: Path, out: Path, lakes: Dict[int, List], fresh: bool = False) -> None:
    """One chart's files under `out`; raises on any failure. `lakes`: WATERBODY_KEY -> outline rings, EPSG:3005."""
    import pypdfium2 as pdfium
    todo = [f for f in files_of(sheet, row) if fresh or f.startswith("thumb/") or not (out / f).exists()]
    pdf = f"pdf/{sheet}.pdf"
    if pdf in todo:
        doc = pdfium.PdfDocument(str(src))
        try:
            side = max(doc[0].get_size())
        finally:
            doc.close()
        (out / "pdf").mkdir(parents=True, exist_ok=True)
        compress_one(src, out / pdf, dpi=pdf_dpi(side), jbig2=JBIG2)
        todo.remove(pdf)
    grey = page_grey(src, GREY_PX, row.get("cut"))
    for w, q in row["lakes"].items():
        if q:
            check_place(sheet, w, q, grey.shape)
    grey = laid(grey, row.get("bend"))
    for f in todo:
        if f.startswith("map/"):
            atomic_write(out / f, map_picture(laid(page_grey(src, MAP_PX, row.get("cut")), row.get("bend"))))
        elif f.startswith("far/"):
            atomic_write(out / f, far_picture(grey))
        else:
            wbk = f[:-len(".webp")].split("-")[1]
            q = row["lakes"][wbk]
            atomic_write(out / f, thumb_picture(grey, page_rings(q, grey.shape, lakes[int(wbk)]) if q else None))


def check_place(sheet: str, wbk: str, corners, shape: Tuple[int, int]) -> None:
    """The page laid on the map has the page's own proportions: a place measured on another cut of the page (its MediaBox) has not."""
    from pyproj import Transformer
    to = Transformer.from_crs(4326, 3005, always_xy=True)
    (ax, ay), (bx, by), _, (dx, dy) = (to.transform(*p) for p in corners)
    placed = math.hypot(bx - ax, by - ay) / math.hypot(dx - ax, dy - ay)
    page = shape[1] / shape[0]
    if abs(placed / page - 1) > SAME_PAGE:
        raise RuntimeError(f"its place on lake {wbk} is {placed:.3f} wide for 1 high, the page is {page:.3f}")


def shared_drawings(doc: dict, lakes: Dict[int, List]) -> List[str]:
    """The sheets where two lakes lie on one drawing: a sheet of several lakes was once fitted to the neighbour's (T1912)."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    bad = []
    for sheet, r in doc["charts"].items():
        on = {w: unary_union([Polygon(p).buffer(0) for p in page_rings(q, (1000, 1000), lakes[int(w)])])
              for w, q in r["lakes"].items() if q} if len(r["lakes"]) > 1 else {}
        for i, a in enumerate(on):
            for b in list(on)[:i]:
                part = on[a].intersection(on[b]).area / min(on[a].area, on[b].area)
                if part > SAME_DRAWING:
                    bad.append(f"{sheet}: lakes {b} and {a} are on one drawing ({part:.0%} of the smaller)")
    return bad


def _job(a) -> Optional[str]:
    sheet, row, src, out, lakes, fresh = a
    try:
        if src is None:
            raise RuntimeError("not in the local source folder")
        make_chart(sheet, row, src, out, lakes, fresh)
        return None
    except Exception as e:                                 # named by the run AND its exit code, never dropped
        return f"{sheet}: {type(e).__name__}: {e}"


# ---- the set --------------------------------------------------------------------------------------------------------

def rings_of(geom) -> List:
    """An outline's outer rings as arrays (an island is not cut out: the menu's pictures are the size of a thumb)."""
    import numpy as np
    return [np.asarray(p.exterior.coords)[:, :2] for p in getattr(geom, "geoms", [geom])]


def pack(out: Path, region: str, names: Iterable[str]) -> dict:
    """The region's files one after the other in `region/<r>.pack`, `region/<r>.json` says where; -> the index's words on it."""
    at, buf = {}, io.BytesIO()
    for n in names:
        data = (out / n).read_bytes()
        at[n] = [buf.tell(), len(data)]
        buf.write(data)
    body = buf.getvalue()
    sha = hashlib.sha256(body).hexdigest()
    atomic_write(out / f"region/{region}.pack", body)
    table = json.dumps({"format": FORMAT, "sha256": sha, "files": at}, separators=(",", ":")) + "\n"
    atomic_write(out / f"region/{region}.json", table)
    return {"bytes": len(body), "sha256": sha, "table": hashlib.sha256(table.encode()).hexdigest()}


def index(doc: dict, out: Path) -> dict:
    """The packs written and the index they are named in."""
    by: Dict[str, List[str]] = {}
    for sheet, r in doc["charts"].items():
        for region in r["regions"]:             # a sheet of lakes in two regions is in both packs
            by.setdefault(region, []).append(sheet)
    regions = {}
    for r in sorted(by):
        names = [f for s in by[r] for f in files_of(s, doc["charts"][s])]
        lakes = sorted({w for s in by[r] for w in doc["charts"][s]["lakes"]}, key=int)
        regions[r] = {"charts": len(by[r]), "lakes": len(lakes),
                      **pack(out, r, names + [f"lake/{w}.webp" for w in lakes])}
    return {"format": FORMAT, "minAppVersion": FEED_MIN_APP["depth_charts"], "regions": regions, "charts": charts_of(doc)}


def charts_of(doc: dict) -> dict:
    """The index's rows."""
    return {s: {"year": r["year"], "unit": r["unit"], "regions": r["regions"],
                "lakes": {w: q and [[round(v, 5) for v in p] for p in q] for w, q in r["lakes"].items()}}     # 5: about 1 m
            for s, r in doc["charts"].items()}


def run(doc: dict, src_dir: Path, out: Path, lakes: Dict[int, List], workers: int, fresh: bool = False) -> List[str]:
    """Every chart's files, the lakes' shapes, the packs and the index; -> what failed (then no index is written)."""
    from multiprocessing import Pool
    if JBIG2 and (why := jbig2_missing()):
        return [why]                                        # said before the last finished set is touched
    out.mkdir(parents=True, exist_ok=True)
    (out / "index.json").unlink(missing_ok=True)            # an unfinished set never carries the last one's index
    local = {p.stem.lower(): p for p in src_dir.iterdir() if p.is_file()}
    want = {int(w) for r in doc["charts"].values() for w in r["lakes"]}
    bad = [f"lake {w}: no outline in the source" for w in sorted(want - set(lakes))] or shared_drawings(doc, lakes)
    if bad:
        return bad
    for w in sorted(want):
        f = out / f"lake/{w}.webp"
        if fresh or not f.exists():
            atomic_write(f, lake_picture(lakes[w]))
    jobs = [(s, r, local.get(s), out, {int(w): lakes[int(w)] for w in r["lakes"]}, fresh) for s, r in doc["charts"].items()]
    if workers <= 1:
        bad = [e for e in map(_job, jobs) if e]
    else:
        with Pool(min(workers, MAX_WORKERS)) as pool:
            bad = [e for e in pool.imap(_job, jobs, chunksize=4) if e]
    if not bad:
        atomic_write(out / "index.json", json.dumps(index(doc, out), separators=(",", ":")) + "\n")
    return bad


def problems(doc: dict, out: Path) -> List[str]:
    """What keeps the set in `out` from being uploaded: no index, another chart list's index, a file missing, a file
    too many, or a cut pack."""
    if not (out / "index.json").exists():
        return [f"{out}: no index.json (the set was never finished)"]
    ix = json.loads((out / "index.json").read_text(encoding="utf-8"))
    if ix.get("format") != FORMAT or ix.get("charts") != charts_of(doc):
        return [f"{out}: made from another chart list: make the files again"]
    bad = [f"{f}: missing" for s, r in doc["charts"].items() for f in files_of(s, r) if not (out / f).exists()]
    bad += [f"lake/{w}.webp: missing" for w in sorted({w for r in doc["charts"].values() for w in r["lakes"]}, key=int)
            if not (out / f"lake/{w}.webp").exists()]
    mine = {f for s, r in doc["charts"].items() for f in files_of(s, r)} | {
        f"lake/{w}.webp" for r in doc["charts"].values() for w in r["lakes"]} | {
        f"region/{r}.{x}" for r in ix["regions"] for x in ("pack", "json")}
    bad += [f"{f}: not of this set (delete it)" for f in sorted(
        str(p.relative_to(out)) for d in FOLDERS for p in (out / d).rglob("*") if p.is_file()) if f not in mine]
    for r, x in ix["regions"].items():
        for name, sha in ((f"region/{r}.pack", x["sha256"]), (f"region/{r}.json", x["table"])):
            p = out / name
            if not p.exists() or hashlib.sha256(p.read_bytes()).hexdigest() != sha:
                bad.append(f"{name}: missing, or not the one the index names")
    return bad


def main(argv=None) -> int:
    from pipeline.bathymetry.placed_contours import lake_outlines
    from pipeline.common.curated import SOURCE

    ap = argparse.ArgumentParser(description="the depth chart files the app reads (T1910)")
    ap.add_argument("--out", type=Path, default=default_out(), help="output folder, outside git")
    ap.add_argument("--workers", type=int, default=MAX_WORKERS)
    ap.add_argument("--only", nargs="*", help="these sheets only (their own small set, with its index)")
    ap.add_argument("--fresh", action="store_true", help="make every file again")
    ap.add_argument("--check", action="store_true", help="make nothing: is the set in --out whole, and this chart list's?")
    a = ap.parse_args(argv)
    out = a.out.expanduser().resolve()
    repo = Path(__file__).resolve().parents[2]
    if out == repo or repo in out.parents:
        raise SystemExit(f"{out}: output must be outside the repository")
    doc = chart_list.load()
    if a.check:
        bad = problems(doc, out)
        print("\n".join(bad[:20] + [f"{len(bad)} problem(s): not to be uploaded"]) if bad
              else f"{out}: {len(doc['charts'])} charts, whole")
        return 1 if bad else 0
    if a.only:
        if a.out == default_out():
            raise SystemExit("--only: give its own --out, or the full set's index would be replaced by a part")
        gone = sorted(set(a.only) - set(doc["charts"]))
        if gone:
            raise SystemExit(f"--only: {gone} not in the chart list")
        doc = {**doc, "charts": {s: doc["charts"][s] for s in sorted(a.only)}}
    outlines = lake_outlines(SOURCE, {int(w) for r in doc["charts"].values() for w in r["lakes"]}, LAKE_LAYERS)
    bad = run(doc, Path(SOURCE.bathymetry_pdfs), out, {w: rings_of(g) for w, g in outlines.items()}, a.workers, a.fresh)
    if bad:
        print("\n".join(bad))
        print(f"{len(bad)} failed: NO index.json was written, so there is nothing to upload")
        return 1
    size = {d: sum(p.stat().st_size for p in (out / d).iterdir()) for d in FOLDERS}
    print(f"wrote {out}: {len(doc['charts'])} charts; " + ", ".join(f"{d} {n / 1e6:.0f} MB" for d, n in size.items()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
