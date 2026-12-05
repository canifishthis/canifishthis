#!/usr/bin/env python3
"""T1424 part 2: how many waters' own maps open further out than zoom 9 (and 10), on a phone.

    python3 tickets/T1424-files/zoom-water-fit.py <release dir> [zoom-marks.json] [item ...]

Writes the counts to zoom-water-fit.json beside this file (zoom-sheet.mjs prints them on the sheet).

Reads the release's `part_geo` (manifest file `geo`: each part's box in microdegrees) and `item` (file `core`), and
frames each water's opening part the way the app does, restated here from the code (no app code is run):
  - the part a water opens at with no part named: its first (`waterMapStartIx`, part null -> 0), its box
    (`partBounds`: the part's box, else a kilometre round its middle: skipped here, such a part opens close);
  - the box widened for its end labels when the water has more than one part (`withLabelRoom`; a one-part water has no
    ends to name: an approximation, the app asks whether the lit part has end words);
  - the padding `round(min(56, 12% of width, 12% of height))`, at least 8 (`packages/map/src/web/useFit.ts`);
  - the zoom `fitZoomOf` (core `ladder.ts`); `fitZoomLimit` caps only the close end (`PART_FIT_MAX_ZOOM` 12, not below
    fitZoom - `PART_MIN_FILL`), so it never moves a frame that opens further out than 12: shown here as min(zoom, 12).
The map's size is the water page's map as measured by zoom-shots.mjs (`waterMap` in zoom-marks.json), else 390 x 600.
Items named on the command line are printed one by one.
"""
import gzip, json, math, sqlite3, sys, tempfile
from pathlib import Path

rel = Path(sys.argv[1])
marks = Path(sys.argv[2]) if len(sys.argv) > 2 else None
named = sys.argv[3:]
size = json.loads(marks.read_text())["waterMap"] if marks and marks.exists() else {"width": 390, "height": 600}
W, H = size["width"], size["height"]


manifest = json.loads((rel / "manifest.json").read_text())["files"]


def open_db(key):
    f = rel.parent / manifest[key]["url"]  # the manifest names each file (`core` and `geo`)
    tmp = tempfile.NamedTemporaryFile(suffix=".sqlite", delete=False)
    tmp.write(gzip.decompress(f.read_bytes()))
    tmp.close()
    return sqlite3.connect(tmp.name)


def merc_y(lat):
    s = math.sin(math.radians(lat))
    return 0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)


def fit_zoom(b):
    pad = max(round(min(56, W * 0.12, H * 0.12)), 8)
    w, h = max(1, W - 2 * pad), max(1, H - 2 * pad)
    sx = max(1e-12, (b[2] - b[0]) / 360)
    sy = max(1e-12, merc_y(b[1]) - merc_y(b[3]))
    return min(math.log2(w / (512 * sx)), math.log2(h / (512 * sy)))


geo, core = open_db("geo"), open_db("core")
names = dict((o, (i, n)) for o, i, n in core.execute("SELECT ord, item_id, name FROM item"))
parts = {}
for ord_, ix, w, s, e, n in geo.execute("SELECT ord, part_ix, w, s, e, n FROM part_geo ORDER BY ord, part_ix"):
    parts.setdefault(ord_, []).append((ix, None if w is None else (w / 1e6, s / 1e6, e / 1e6, n / 1e6)))

zooms = {}
for ord_, ps in parts.items():
    box = ps[0][1]
    if box is None:
        continue
    if len(ps) > 1:  # withLabelRoom
        bw, bh = box[2] - box[0], box[3] - box[1]
        v, x = max(bh * 0.25, bw * 0.125), bw * 0.125
        box = (box[0] - x, box[1] - v, box[2] + x, box[3] + v)
    zooms[ord_] = min(fit_zoom(box), 12)

total = len(zooms)
out = {"release": rel.name, "map": {"width": W, "height": H}, "waters": total, "below": {}}
for t in (8, 9, 10):
    k = sum(1 for z in zooms.values() if z < t)
    out["below"][str(t)] = k
    print(f"opens below zoom {t}: {k} of {total} waters ({100 * k / total:.1f}%)")
(Path(__file__).parent / "zoom-water-fit.json").write_text(json.dumps(out, indent=1) + "\n")
print(f"map {W} x {H} px; release {rel.name}; waters with a part box: {total} (of {len(parts)} with a part)")
by_id = {i: o for o, (i, _) in names.items()}
for item in named:
    o = by_id.get(item)
    print(f"  {item} {names[o][1] if o in names else '?'}: opens at zoom {zooms[o]:.2f}" if o in zooms else f"  {item}: no box")
