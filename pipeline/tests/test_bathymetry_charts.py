"""T1910 / T1912: THE DEPTH CHARTS THE APP SHOWS: the curated list (`chart_list`), the files made from it (`chart_files`) and
their upload. Synthetic charts only; the one real file read is the committed list."""
from __future__ import annotations

import gzip
import io
import json
import os
import re
import sqlite3
import stat
import subprocess
from pathlib import Path

import numpy as np
import pytest

from pipeline.bathymetry import chart_files as F
from pipeline.bathymetry import chart_list as L
from pipeline.tests import under_test

ROOT = Path(__file__).resolve().parents[2]
#: a page 0.02 of a degree wide, read clockwise from its top left
PAGE = [[-120.0, 50.01], [-119.98, 50.01], [-119.98, 50.0], [-120.0, 50.0]]


#: the pins of a page that is not bent
FLAT = [[0, 0, 0, 0], [1, 0, 1, 0], [1, 1, 1, 1], [0, 1, 0, 1]]


def _doc(**rows):
    base = {"year": 1974, "unit": "feet", "regions": ["3"], "lakes": {"11": PAGE}}
    return {"_about": "test", "format": L.FORMAT, "left_out": {"00000009": "The lake is not sure."},
            "charts": {k.lstrip("s"): {**base, **v} for k, v in (rows or {"s00000001": {}}).items()}}


# ---- the list -------------------------------------------------------------------------------------------------------

def test_the_committed_list_is_in_shape_and_written_one_chart_a_line():
    path = under_test.curated().bathymetry.charts
    doc = L.load(path)
    assert L.dumps(doc) == path.read_text(encoding="utf-8")
    assert len(doc["charts"]) > 2600 and doc["left_out"]


#: the lakes a dam raised and the year of the dam (T2094; the proof is in the ticket): WATERBODY_KEY -> (lake, year)
RAISED = {"328961689": ("Upper Arrow Lake", 1968), "328961720": ("Lower Arrow Lake", 1968), "329645532": ("Whitesail Lake", 1952),
          "329197060": ("Clowhom Lake", 1952), "329504245": ("Sooke Lake", 1971)}


def test_a_lake_a_dam_raised_offers_no_chart_of_the_old_smaller_lake():
    """(T2094) Six charts of 1949 to 1951 were still laid on lakes that a later dam made deeper and bigger."""
    doc = L.load(under_test.curated().bathymetry.charts)
    old = [f"{RAISED[w][0]}: {s} of {r['year']}" for s, r in doc["charts"].items() for w in r["lakes"]
           if w in RAISED and (r["year"] is None or r["year"] < RAISED[w][1])]
    assert old == []
    assert {s: why for s, why in doc["left_out"].items() if "Dam" in why} == {
        "00098101": "Measured before a dam changed the lake: Clowhom Lake in 1950, Clowhom Dam 1952.",
        "00173101": "Measured before a dam changed the lake: Whitesail Lake in 1951, Kenney Dam 1952.",
        "00214301": "Measured before a dam changed the lake: Sooke Lake in 1959, Sooke Lake Dam 1971.",
        "00214302": "Measured before a dam changed the lake: Sooke Lake in 1959, Sooke Lake Dam 1971.",
        "00295001": "Measured before a dam changed the lake: Lower Arrow Lake in 1949, Keenleyside Dam 1968.",
        "00295002": "Measured before a dam changed the lake: Lower Arrow Lake in 1949, Keenleyside Dam 1968.",
        "00323701": "Measured before a dam changed the lake: Upper Arrow Lake in 1949, Keenleyside Dam 1968.",
        "00323702": "Measured before a dam changed the lake: Upper Arrow Lake in 1949, Keenleyside Dam 1968."}


def test_sooke_has_no_old_depth_lines_and_both_knot_lakes_have_their_own():
    """(T2131) The 1959 lines of Sooke Lake were still drawn though its charts were gone; one sheet draws both Knot Lakes, and every line went to the north one."""
    from pipeline.bathymetry import placings as P
    ships = {r["sheet"]: r for r in P.shipping(P.load(under_test.curated().bathymetry.placings))}
    assert "00214301" not in ships
    assert [lk["wbk"] for lk in ships["00258401"]["lakes"]] == ["wbk:329238136", "wbk:329238139"]


def test_a_row_out_of_shape_is_refused_and_named():
    assert L.check(_doc())
    mirrored = [PAGE[1], PAGE[0], PAGE[3], PAGE[2]]
    for row, words in (({"year": 74}, "`year` is a year"), ({"unit": "fathoms"}, "`unit` is metres, feet"),
                       ({"regions": ["7"]}, "`regions` is one or more of"), ({"regions": ["8", "4"]}, "in this order"), ({"lakes": {}}, "no lake"),
                       ({"lakes": {"x1": None}}, "not a WATERBODY_KEY"), ({"more": 1}, "a row holds"),
                       ({"cut": [0.2, 0.1, 0.1, 0.9]}, "`cut` is left, top"), ({"cut": [0, 0, 1.2, 1]}, "`cut` is left, top"),
                       ({"cut": [0, 0, 0.5, 0.5], "lakes": {"11": None}}, "a `cut` on a sheet with no place"),
                       ({"bend": FLAT[:3]}, "`bend` is four or more pins"), ({"bend": FLAT[:3] + [[1, 1, 1.2, 1]]}, "`bend` is four or more pins"),
                       ({"bend": FLAT, "lakes": {"11": None}}, "a `bend` on a sheet with no place"),
                       ({"bend": FLAT + [[0, 0, 0.1, 0]]}, "two pins of the `bend` at one place"),
                       ({"bend": [[x, 0.5, x, 0.5] for x in (0, 0.2, 0.7, 1)]}, "stand in one line"),
                       ({"bend": FLAT + [[0.4, 0.5, 0.6, 0.5], [0.6, 0.5, 0.4, 0.5]]}, "folds the page or pulls it out of shape"),
                       ({"bend": FLAT + [[0.5, 0.5, 0.7, 0.5]]}, "folds the page or pulls it out of shape"),
                       ({"lakes": {"11": PAGE[:3]}}, "four [lon, lat] corners"),
                       ({"lakes": {"11": mirrored}}, "laid mirrored"),
                       ({"lakes": {"11": [[-12.0, 50.01], *PAGE[1:]]}}, "outside British Columbia"),
                       ({"lakes": {"11": [PAGE[0], PAGE[1], [-119.99, 50.0], PAGE[3]]}}, "not a page"),
                       ({"lakes": {"11": [PAGE[0], PAGE[1], [-119.97, 50.0], [-119.99, 50.0]]}}, "not square")):
        with pytest.raises(L.ChartListError, match=re.escape(words)) as e:
            L.check(_doc(s00000001=row))
        assert "00000001" in str(e.value)
    with pytest.raises(L.ChartListError, match="left out with a reason"):
        L.check(_doc(s00000009={}))
    with pytest.raises(L.ChartListError, match="written twice"):
        L.check_text('{"format": "x", "format": "y"}')


def test_a_bent_page_is_the_page_moved_by_its_pins_and_no_pins_is_the_page():
    page = np.full((200, 400), 255, np.uint8)
    page[98:103, 198:203] = 0                                               # a mark in the middle
    assert F.laid(page) is page
    assert (F.laid(page, FLAT) == page).all()
    ys, xs = np.nonzero(F.laid(page, FLAT + [[0.55, 0.45, 0.5, 0.5]]) < 128)    # at 0.55, 0.45 of the picture stands the page's middle
    assert abs(xs.mean() - 220) < 1.5 and abs(ys.mean() - 90) < 1.5
    assert F.laid(np.zeros((200, 400), np.uint8), [[x, y, x * 1.04 - 0.02, y] for x, y, _, _ in FLAT])[100, 0] == 255    # past the page: paper


def test_babine_lakes_page_is_bent_and_only_its():
    rows = L.load()["charts"]
    assert [s for s, r in rows.items() if "bend" in r] == ["00329001"]
    babine, nilkitkwa = rows["00329001"]["lakes"].values()
    assert babine == nilkitkwa, "both lakes are on the sheet at one scale, so one place serves both"
    g = L.bent(rows["00329001"]["bend"])
    assert np.abs(g[:, 0, 0]).max() < 0.02 and np.abs(g[:, -1, 0] - 1).max() < 0.02       # the sheet's ends stay the sheet's ends


def _core(path: Path, areas: dict) -> Path:
    con = sqlite3.connect(path)
    con.executescript("CREATE TABLE item (ord INTEGER, item_id TEXT, part_of TEXT); CREATE TABLE item_area (ord INTEGER, regions TEXT, mus TEXT)")
    for n, (wbk, regions) in enumerate(areas.items()):
        con.execute("INSERT INTO item VALUES (?, ?, ?)", (n, f"wbk:{wbk}", "wbk:14" if wbk.startswith("-") else None))
        con.execute("INSERT INTO item_area VALUES (?, ?, '')", (n, regions))
    con.commit()
    con.close()
    return path


def test_a_chart_is_saved_with_every_region_the_release_gives_its_lakes(tmp_path):
    core = _core(tmp_path / "core.sqlite", {"11": "1", "12": "4,7a", "13": "", "14": "", "-1": "6", "-2": "5"})
    at = lambda regions, *lakes: L.region_problems(_doc(s00000001={"regions": regions, "lakes": dict.fromkeys(lakes)}), core)  # noqa: E731
    assert at(["6"], "11") == ["00000001: regions 6; its lakes are in 1"]
    assert at(["4"], "12") == ["00000001: regions 4; its lakes are in 4, 7A"]
    assert at(["1", "4", "7A"], "11", "12") == at(["1"], "11") == []
    assert at(["7A"], "14") == ["00000001: regions 7A; its lakes are in 5, 6"], "a lake in parts: its parts' regions"
    assert at(["6"], "13") == at(["1", "6"], "11", "99") == [], "a lake with no area says nothing"


@pytest.mark.needs_bundle
def test_the_committed_list_has_the_releases_regions(request, tmp_path):
    release = under_test.release(request)
    url = json.loads((release / "manifest.json").read_text())["files"]["core"]["url"]
    core = tmp_path / "core.sqlite"
    core.write_bytes(gzip.decompress((release / Path(url).name).read_bytes()))
    assert L.region_problems(L.load(under_test.curated().bathymetry.charts), core) == []


# ---- the pictures ---------------------------------------------------------------------------------------------------

def _open(data: bytes):
    from PIL import Image
    return Image.open(io.BytesIO(data))


def test_the_map_picture_is_ink_with_a_white_edge_on_see_through_paper():
    g = np.full((60, 80), 255, np.uint8)
    g[30, 10:70] = 0            # a line
    g[5, 5] = 0                 # a speck of dust
    a = np.asarray(_open(F.map_picture(g)).convert("RGBA"))
    assert tuple(a[30, 40]) == (0, 0, 0, 255) and tuple(a[28, 40]) == (255, 255, 255, F.EDGE_ALPHA)
    assert a[5, 5, 3] == 0 and a[20, 40, 3] == 0


def test_the_map_picture_keeps_every_dot_of_ink_and_its_edge_is_whole():
    rng = np.random.default_rng(1)
    g = np.full((61, 83), 255, np.uint8)
    for x, y in rng.integers(5, 55, (12, 2)):
        g[y, x - 5:x + 6] = g[y - 5:y + 6, x] = 0
    a = np.asarray(_open(F.map_picture(g)).convert("RGBA"))
    ink = g == 0
    assert (a[ink] == (0, 0, 0, 255)).all() and not (a[~ink][:, 3] == 255).any(), "no ink lost or made"
    from scipy import ndimage
    assert (a[ndimage.binary_dilation(ink, np.ones((3, 3), bool), iterations=2)][:, 3] > 0).all(), "two white dots round every line"


def test_a_cut_lies_on_the_page_and_is_some_part_of_it():
    row = lambda c: _doc(s00000001={"cut": c})  # noqa: E731
    for ok in ([0, 0, 1, 1], [0, 0.1, 0.05, 0.2], [0.9, 0.9, 1, 1]):
        assert L.check(row(ok))
    for bad in ([-0.01, 0, 1, 1], [0, -0.01, 1, 1], [0, 0, 1.01, 1], [0, 0, 1, 1.01], [0.5, 0, 0.54, 1], [0, 0.5, 1, 0.54], [0, 0, 1], ["0", 0, 1, 1], None):
        with pytest.raises(L.ChartListError, match="^00000001: `cut` is left, top"):
            L.check(row(bad))


def test_the_maps_picture_is_as_fine_as_the_pdf_and_within_a_phones_texture():
    assert F.MAP_PX == F.PDF_PX and 2000 < F.MAP_PX <= 4096
    assert F.JBIG2 is True, "the app's PDFs are the small ones"


def test_a_big_sheets_pdf_keeps_its_numbers():
    assert F.pdf_dpi(1800) == 144
    assert F.pdf_dpi(60 * 72) == F.PDF_MIN_DPI, "Babine Lake's sheet is 60 inches wide: 3,600 dots would be 60 an inch"


def test_the_small_page_keeps_a_hairline_black():
    g = np.full((1200, 2000), 255, np.uint8)
    g[600, 200:1800] = 0        # one dot high: averaged down by two it would be half grey
    a = np.asarray(_open(F.far_picture(g)).convert("RGBA"))
    assert a.shape == (600, 1000, 4) and tuple(a[300, 500]) == (0, 0, 0, 255)
    assert tuple(a[303, 500]) == (0, 0, 0, 0) or tuple(a[303, 500]) == (255, 255, 255, F.EDGE_ALPHA)
    assert a[100, 500, 3] == 0


def test_the_menu_picture_is_the_lakes_own_part_of_the_page():
    g = np.full((400, 600), 255, np.uint8)
    g[100, 100:300] = g[250, 100:300] = 0          # two shores
    g[100:251, 100] = g[100:251, 300] = 0
    g[350, 400:590] = 0                            # the title box, off the lake
    ring = np.array([[100, 100], [300, 100], [300, 250], [100, 250], [100, 100]], float)
    a = np.asarray(_open(F.thumb_picture(g, [ring])).convert("L"))
    assert a.shape == F.THUMB[::-1] and (a < 128).any() and a[88, 132] == 255
    whole = np.asarray(_open(F.thumb_picture(g, None)).convert("L"))
    assert (whole[140:] < 128).any(), "with no place the whole page is shown"


def test_the_lakes_shape_is_north_up_and_see_through_round_it():
    r = np.array([[0, 0], [100, 0], [50, 100], [0, 0]], float)      # wide at the south
    a = np.asarray(_open(F.lake_picture([r])).convert("RGBA"))[..., 3]
    rows = (a > 0).sum(1)
    assert rows[150] > rows[30] and a[0, 0] == 0


def test_a_lakes_outline_is_put_on_the_page_by_its_corners():
    from pyproj import Transformer
    to = Transformer.from_crs(4326, 3005, always_xy=True)
    [q] = F.page_rings(PAGE, (1000, 2000), [np.array([to.transform(-119.99, 50.005), to.transform(*PAGE[0])])])
    assert np.allclose(q, [[1000, 500], [0, 0]], atol=2)


# ---- the set --------------------------------------------------------------------------------------------------------

@pytest.fixture
def made(tmp_path, monkeypatch):
    """Two charts of two lakes, the second in two regions and with no place, made from scanned pages."""
    from PIL import Image, ImageDraw
    from pyproj import Transformer
    monkeypatch.setattr(F, "JBIG2", False)                # its tool is not on GitHub's machines; its own tests stand below
    monkeypatch.setattr(F, "MAP_PX", 1200)                # the full size takes ten times as long and shows nothing more
    to = Transformer.from_crs(4326, 3005, always_xy=True)
    src = tmp_path / "src"
    src.mkdir()
    for s in ("00000001", "00000002"):
        im = Image.new("L", (900, 700), 255)
        ImageDraw.Draw(im).ellipse((200, 200, 700, 500), outline=0, width=4)
        im.save(src / f"{s}.pdf", resolution=72)
    ring = np.array([to.transform(-119.99 + .005 * np.cos(t), 50.005 + .002 * np.sin(t)) for t in np.linspace(0, 6.283, 40)])
    doc = _doc(s00000001={}, s00000002={"regions": ["3", "7A"], "year": None, "unit": None, "lakes": {"11": None, "12": None}})
    return doc, src, tmp_path / "out", {11: [ring], 12: [ring]}


def test_the_set_is_whole_and_its_packs_hold_every_file(made):
    doc, src, out, lakes = made
    assert F.run(doc, src, out, lakes, 1) == [] and F.problems(doc, out) == []
    ix = json.loads((out / "index.json").read_text())
    assert ix["format"] == "depth-charts/1" and ix["minAppVersion"] == "0.0.0"
    assert ix["charts"] == doc["charts"]
    assert {r: (x["charts"], x["lakes"]) for r, x in ix["regions"].items()} == {"3": (2, 2), "7A": (1, 2)}, "in both packs"
    assert F.files_of("00000002", doc["charts"]["00000002"]) == [
        "pdf/00000002.pdf", "thumb/00000002-11.webp", "thumb/00000002-12.webp"], "no place: no picture for the map"
    for r, x in ix["regions"].items():
        body = (out / f"region/{r}.pack").read_bytes()
        table = json.loads((out / f"region/{r}.json").read_text())
        assert len(body) == x["bytes"] == sum(n for _, n in table["files"].values())
        for name, (at, n) in table["files"].items():
            assert body[at:at + n] == (out / name).read_bytes()
    first = {p.relative_to(out): p.read_bytes() for p in out.rglob("*") if p.is_file()}
    assert F.run(doc, src, out, lakes, 1, fresh=True) == []
    assert {p.relative_to(out): p.read_bytes() for p in out.rglob("*") if p.is_file()} == first, "same input, same bytes"


def test_a_chart_that_fails_is_named_and_leaves_no_index(made):
    doc, src, out, lakes = made
    assert F.run(doc, src, out, lakes, 1) == []
    (src / "00000002.pdf").unlink()
    [bad] = F.run(doc, src, out, lakes, 1, fresh=True)
    assert bad.startswith("00000002: ") and not (out / "index.json").exists()
    assert F.problems(doc, out) == [f"{out}: no index.json (the set was never finished)"]
    assert F.run(doc, src, out, {11: lakes[11]}, 1) == ["lake 12: no outline in the source"]


def test_a_sheets_bend_reaches_both_map_pictures_and_never_its_pdf(made):
    doc, src, out, lakes = made
    read = lambda: {d: (out / d).read_bytes() for d in ("map/00000001.webp", "far/00000001.webp", "pdf/00000001.pdf")}  # noqa: E731
    assert F.run(doc, src, out, lakes, 1) == []
    flat = read()
    doc["charts"]["00000001"]["bend"] = FLAT + [[0.55, 0.55, 0.5, 0.5]]
    assert F.run(doc, src, out, lakes, 1, fresh=True) == []
    assert [d for d, b in read().items() if b != flat[d]] == ["map/00000001.webp", "far/00000001.webp"]


def test_a_sheets_cut_is_what_the_map_lays_down_and_its_pdf_stays_whole(made):
    from pipeline.bathymetry.compress import page_sizes
    doc, src, out, lakes = made
    whole = F.page_grey(src / "00000001.pdf", 1800)
    part = F.page_grey(src / "00000001.pdf", 900, [0.25, 0.25, 0.75, 0.75])
    assert part.shape == (700, 900) and np.abs(part.astype(int) - whole[350:1050, 450:1350]).max() <= 1, "the same dots, only this part"
    doc["charts"]["00000001"]["cut"] = [0.2, 0.25, 0.8, 0.75]                     # 540 by 350 points of 900 by 700
    [bad] = F.run(doc, src, out, lakes, 1)
    assert "the page is 1.54" in bad, "the corners are the cut's, never the whole page's"
    (ax, ay), (bx, _), (_, cy) = PAGE[0], PAGE[1], PAGE[2]
    k = (900 / 700) / (540 / 350)
    doc["charts"]["00000001"]["lakes"]["11"] = [[ax, ay], [bx, ay], [bx, ay - (ay - cy) * k], [ax, ay - (ay - cy) * k]]
    assert F.run(doc, src, out, lakes, 1) == []
    assert _open((out / "map/00000001.webp").read_bytes()).size == (1200, 778)
    assert page_sizes(out / "pdf/00000001.pdf") == [(900.0, 700.0)]
    assert "cut" not in json.loads((out / "index.json").read_text())["charts"]["00000001"], "the app needs only the corners"


def test_without_the_packer_nothing_is_made_and_the_last_set_stays(made, monkeypatch):
    doc, src, out, lakes = made
    assert F.run(doc, src, out, lakes, 1) == []
    monkeypatch.setattr(F, "JBIG2", True)
    monkeypatch.setenv("PATH", str(out))
    [why] = F.run(doc, src, out, lakes, 1, fresh=True)
    assert "brew install jbig2enc" in why and F.problems(doc, out) == []


#: `jbig2 -p` on the page of the test below (jbig2enc 0.29, 2026-12-31)
RING = ("AAAAADAAAQAAABMAAAB4AAAAWgAAAAAAAAAAAQAAAAAAASYAAQAAAH0AAAB4AAAAWgAAAAAAAAAAAAAD//3/Av7+/qudA+a0WGea6b95s90TMpJTVREdl12JDapaKpm0tNfL"
        "IVLhFs3jYaHnaMm/D5v+qnrsBY3A8V/+YJz3QH112mlzUThwJtcP3TOAEol5cCeI24QyYx6Kza8QwSXoCPR2zV//rA==")


def test_a_packed_page_is_read_back_and_one_wrong_dot_is_refused(tmp_path, monkeypatch):
    import base64

    from PIL import Image, ImageDraw

    from pipeline.bathymetry import compress as C
    im = Image.new("L", (120, 90), 255)
    ImageDraw.Draw(im).ellipse((20, 20, 100, 70), outline=0, width=3)
    im.save(tmp_path / "a.pdf", resolution=72)
    monkeypatch.setattr(C, "jb2", lambda bw: base64.b64decode(RING))
    C.compress_one(tmp_path / "a.pdf", tmp_path / "out/a.pdf", dpi=72, jbig2=True)
    assert C.page_sizes(tmp_path / "out/a.pdf") == [(120.0, 90.0)]
    im.putpixel((5, 5), 0)
    im.save(tmp_path / "b.pdf", resolution=72)
    with pytest.raises(RuntimeError, match="not the page it was made from"):
        C.compress_one(tmp_path / "b.pdf", tmp_path / "out/b.pdf", dpi=72, jbig2=True)
    assert [p.name for p in (tmp_path / "out").iterdir()] == ["a.pdf"]


def test_two_lakes_on_one_drawing_are_refused_and_named(made):
    """Eleven sheets of several lakes once had two of them on the same drawing: Deer Lake showed Trout Lake's depths (T1912)."""
    doc, src, out, lakes = made
    doc["charts"]["00000001"]["lakes"] = {"11": PAGE, "12": PAGE}
    assert F.run(doc, src, out, lakes, 1) == ["00000001: lakes 11 and 12 are on one drawing (100% of the smaller)"]
    assert not (out / "index.json").exists()
    beside = {**lakes, 12: [lakes[11][0] + (0, 500)]}            # its own drawing, 500 m up the page
    assert F.run(doc, src, out, beside, 1) == []
    doc["charts"]["00000001"]["lakes"]["12"] = None              # no place: nothing lies on anything
    assert F.run(doc, src, out, lakes, 1) == []


def test_a_set_of_another_list_or_with_a_file_gone_is_not_uploaded(made):
    doc, src, out, lakes = made
    assert F.run(doc, src, out, lakes, 1) == []
    other = _doc(s00000001={"year": 1980})
    assert F.problems(other, out) == [f"{out}: made from another chart list: make the files again"]
    (out / "map/00000001.webp").unlink()
    (out / "region/3.pack").write_bytes(b"cut")
    assert F.problems(doc, out) == ["map/00000001.webp: missing", "region/3.pack: missing, or not the one the index names"]


def test_a_file_of_no_chart_is_not_uploaded(made):
    doc, src, out, lakes = made
    assert F.run(doc, src, out, lakes, 1) == []
    (out / "pdf/00000009.pdf").write_bytes(b"a chart since left out")
    assert F.problems(doc, out) == ["pdf/00000009.pdf: not of this set (delete it)"]


def test_the_place_is_the_page_a_viewer_shows_and_no_other_cut_of_it(made):
    """The corners were once measured on the MediaBox while every picture is the CropBox: 2,298 places were wrong."""
    import pikepdf
    doc, src, out, lakes = made
    with pikepdf.open(src / "00000001.pdf", allow_overwriting_input=True) as pdf:
        pdf.pages[0].cropbox = [0, 0, 900, 500]
        pdf.save(src / "00000001.pdf")
    [bad] = F.run(doc, src, out, lakes, 1, fresh=True)
    assert re.fullmatch(r"00000001: RuntimeError: its place on lake 11 is 1\.\d+ wide for 1 high, the page is 1\.(80|79)\d", bad)


def test_a_charted_lake_filed_as_a_wetland_has_an_outline():
    from pipeline.common.curated import SOURCE_LAYERS
    assert F.LAKE_LAYERS == ("lakes", "manmade_waterbodies", "wetlands") and set(F.LAKE_LAYERS) <= set(SOURCE_LAYERS)


def test_the_output_never_lands_in_the_repository():
    with pytest.raises(SystemExit, match="outside the repository"):
        F.main(["--out", str(ROOT / "charts")])


# ---- the upload -----------------------------------------------------------------------------------------------------

@pytest.mark.parametrize("script,args,env,to", [
    ("deploy/staging/charts.sh", ["SET"], {}, "r2:bc-fishing-regulations-staging/charts"),
    ("deploy/prod/charts.sh", ["--bucket", "rehearsal"], {}, "r2:rehearsal/charts")])
def test_the_index_goes_up_last_and_is_never_kept_by_a_browser(tmp_path, script, args, env, to):
    log = tmp_path / "log"
    for rel in (script, "deploy/lib/charts.sh", "deploy/lib/bucket.sh"):
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text((ROOT / rel).read_text())
    for tool in ("bin/rclone", ".venv/bin/python"):
        p = tmp_path / tool
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(f'#!/usr/bin/env bash\necho "$*" >> "{log}"\n')
        p.chmod(p.stat().st_mode | stat.S_IXUSR)
    out = subprocess.run(["bash", script, *args], cwd=tmp_path, capture_output=True, text=True,
                         env={**os.environ, **env, "PATH": f"{tmp_path / 'bin'}:{os.environ['PATH']}"})
    assert out.returncode == 0, out.stderr
    copies = [ln for ln in log.read_text().splitlines() if ln.startswith("copy")]
    assert [ln.split()[2] for ln in copies] == [f"{to}/{d}" for d in ("pdf", "map", "far", "thumb", "lake", "region", "index.json")]
    assert all("max-age=604800" in ln for ln in copies[:5]) and all("Cache-Control: no-cache" in ln for ln in copies[5:])
    if "staging" in script:
        assert log.read_text().startswith("-m pipeline.bathymetry.chart_files --check --out SET")


def test_a_depth_read_off_a_chart_says_that_charts_survey_year():
    """`lake_surveys.json` (T1648) says some depths as the lake's chart prints them; the app shows that year beside the chart's own (T1910)."""
    cur = under_test.curated()
    charts = L.load(cur.bathymetry.charts)["charts"]
    said = {(r["name"], k): (v[1], charts[r["chart"]]["year"]) for r in json.loads(Path(cur.bathymetry.lake_surveys).read_text(encoding="utf-8"))["lakes"]
            for k, v in (r.get("say") or {}).items() if v and k in ("max_depth", "mean_depth") and charts.get(r.get("chart"), {}).get("year")}
    assert len(said) > 50
    assert {w: y for w, y in said.items() if y[0] != y[1]} == {}
    # a shallow share worked out from another survey's areas says that survey's year, and its row says whose it is
    rows = json.loads(Path(cur.bathymetry.lake_surveys).read_text(encoding="utf-8"))["lakes"]
    other = {r["name"]: r["why"] for r in rows if (v := (r.get("say") or {}).get("shoal")) and (y := charts.get(r.get("chart"), {}).get("year")) and v[1] != y}
    assert sorted(other) == ["Beatrice Lake", "Cleland Lake", "Telfer Lake"] and all("The areas are the survey's of" in w for w in other.values())


def test_staging_uploads_nothing_when_the_set_is_not_whole(tmp_path):
    for rel in ("deploy/staging/charts.sh", "deploy/lib/charts.sh"):
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text((ROOT / rel).read_text())
    for tool, code in (("bin/rclone", 0), (".venv/bin/python", 1)):
        p = tmp_path / tool
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(f'#!/usr/bin/env bash\necho "{tool}" >> "{tmp_path}/log"\nexit {code}\n')
        p.chmod(p.stat().st_mode | stat.S_IXUSR)
    out = subprocess.run(["bash", "deploy/staging/charts.sh"], cwd=tmp_path, capture_output=True, text=True,
                         env={**os.environ, "PATH": f"{tmp_path / 'bin'}:{os.environ['PATH']}"})
    assert out.returncode != 0 and (tmp_path / "log").read_text() == ".venv/bin/python\n"


def test_the_upload_takes_every_folder_the_maker_writes():
    sh = (ROOT / "deploy/lib/charts.sh").read_text(encoding="utf-8")
    line = next(x for x in sh.splitlines() if x.startswith("CHART_FOLDERS="))
    assert {w.split(":")[0] for w in line.split('"')[1].split()} == set(F.FOLDERS)


#: drawn more than three years after the survey, each read by eye on the sheet (2026-12-26): old surveys drawn again
DRAWN_LONG_AFTER = """00015001 00015501 00018101 00018601 00042001 00133001 00147701 00149801 00150101 00154201 00158801 00163901 00170001 00189601
    00215801 00221701 00225401 00226301 00227101 00250601 00275401 00282501 00285201 00285801 00287201 00287301 00288101 00289001 00292701
    00351201""".split()


def test_a_survey_year_long_before_the_drawing_was_read_by_eye():
    """The year of the air photo a shore was drawn from stood as the survey's on 20 sheets ("Outline source: air photo, 1972", surveyed 1985). On the sheets the
    app draws lines of, the year of the drawing is known apart from the PDF: most are drawn within three years of the survey, none before it."""
    from pipeline.bathymetry import placings as P
    cur = under_test.curated()
    years = {s: c["year"] for s, c in L.load(cur.bathymetry.charts)["charts"].items() if c["year"]}
    drawn = {r["sheet"]: int(r["draft_date"][:4]) for r in P.shipping(P.load(cur.bathymetry.placings)) if r.get("draft_date")}
    gap = {s: drawn[s] - years[s] for s in drawn if s in years}
    assert len(gap) > 300
    assert {s: g for s, g in gap.items() if g < 0} == {}
    assert sorted(s for s, g in gap.items() if g > 3) == DRAWN_LONG_AFTER
