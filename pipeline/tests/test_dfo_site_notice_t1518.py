"""(T1518, owner 2026-12-10 "Separate, one line") THE CANADA.CA SITE BANNER IS NO REGION'S HEADER.

On 2026-12-10 DFO's pages for Regions 1, 3, 4, 5a, 5b, 7 and 8 printed a Government of Canada notice ("Due to an
increase in cyber threats, some Government of Canada websites ... may be temporarily unavailable ...") in a
`<div class="alert alert-warning">` under the <h1>. The feed read it as each region's header text: seven "header text
changed" warnings, and the card showed it. It is recognised by its CONTAINER (`parse._RE_SITE_NOTICE`), never its words:
the header notes, their digest and the page's general text are the same with it as without it, and the feed tells it as
ONE quiet line naming the regions. The page with the banner is the saved Region 1 page with the live banner inserted
exactly as DFO printed it (`dfo_vectors.SITE_BANNER`, the vectors' `site_banner` case the worker reproduces).
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from pipeline.regs.dfo_salmon import header as H
from pipeline.regs.dfo_salmon import live as L
from pipeline.regs.dfo_salmon import parse as P
from pipeline.tools.emit import dfo_vectors as V

BANNER = ("Due to an increase in cyber threats, some Government of Canada websites and online services may be temporarily "
          "unavailable. We're taking precautionary measures and working to restore services quickly. If you can’t "
          "access a service, please try again later.")


def _pages() -> tuple[str, str]:
    clean = (V.PAGES / "region1-eng.html").read_text(encoding="utf-8")
    assert clean.count(V.R1_H1) == 1
    return clean, clean.replace(V.R1_H1, V.R1_H1 + V.SITE_BANNER)


def test_the_banner_changes_no_header_note_no_digest_and_no_general_text():
    clean, banner = _pages()
    assert H.parse_header(banner, "1") == H.parse_header(clean, "1")
    assert H.digest(H.parse_header(banner, "1")) == H.digest(H.parse_header(clean, "1"))
    assert L.page_texts(banner, "1") == L.page_texts(clean, "1")
    assert P.parse_region(banner, "1").preamble == P.parse_region(clean, "1").preamble
    assert P.site_notices(banner) == [BANNER]
    assert P.site_notices(clean) == []


def test_dfos_own_alert_box_stays_page_text():
    """`alert-info` is DFO's own prose box ("Unless otherwise stated in the table below ..."): never a site notice."""
    clean, _ = _pages()
    info = '<div class="alert alert-info"><p>Unless otherwise stated in the table below'
    assert info in clean
    assert P.site_notices(clean) == []
    assert any(t.startswith("Unless otherwise stated in the table below") for t in L.page_texts(clean, "1"))


def test_a_header_sentence_in_the_banner_container_is_left_out_and_told_by_its_words():
    """Recognised by the container, not the words: a sentence inside it is the site notice, quoted in the line."""
    clean, _ = _pages()
    odd = V.R1_H1 + '<div class="alert alert-warning"><div><p>Odd words</p></div><p>more</p></div>'
    page = clean.replace(V.R1_H1, odd)
    assert P.site_notices(page) == ["Odd words more"]
    assert H.parse_header(page, "1") == H.parse_header(clean, "1")


def test_a_container_that_never_closes_is_no_site_notice():
    """A hand-edit slip (no </div>) must not swallow DFO's prose: the words stay page text."""
    clean, _ = _pages()
    page = clean.replace(V.R1_H1, V.R1_H1 + '<div class="alert alert-warning"><p>Odd words</p>')
    assert P.site_notices(page) == []
    assert "Odd words" in L.page_texts(page, "1")
    assert set(L.page_texts(clean, "1")) <= set(L.page_texts(page, "1"))


def _run(tmp: Path, pages: list[str]) -> dict:
    tmp.mkdir(parents=True, exist_ok=True)
    ents = tmp / "entries"
    shutil.copytree(V.ENTRIES, ents)
    out = tmp / "feed"
    got = {}
    for i, html in enumerate(pages):
        got = L.run(out, fetcher=lambda s, h=html: (h, None), regions=["1"], entries_dir=ents,
                    now=f"2026-12-10T{10 + i}:00:00Z", with_marks=False)
    return got


def test_the_banner_alone_raises_no_region_warning_and_one_site_line(tmp_path):
    clean, banner = _pages()
    got = _run(tmp_path, [clean, banner])
    keys = [n["key"] for n in got["notices"]]
    assert not [k for k in keys if k.startswith(("dfo-text", "dfo-header"))], keys
    site = [n for n in got["notices"] if n["key"].startswith("dfo-site:")]
    assert site == [{"key": site[0]["key"], "urgent": False,
                     "text": f"Canada.ca site notice on 1 region (not a fishing rule)\n- Region 1: {BANNER}"}]
    # the published region carries the same notes as without it, and no site words (they stay in the private state)
    without = _run(tmp_path / "without", [clean, clean])
    assert got["index"]["regions"]["1"]["notes"] == without["index"]["regions"]["1"]["notes"]
    for k in ("header", "texts"):
        assert got["state"]["regions"]["1"][k] == without["state"]["regions"]["1"][k]
    assert BANNER not in json.dumps(got["index"], ensure_ascii=False)
    assert got["state"]["regions"]["1"]["site"] == [BANNER]


def test_a_banner_an_earlier_run_kept_as_text_is_no_text_change():
    """The cutover: a run before T1518 kept the banner in the region's `texts`; this run's page still carries it."""
    clean, banner = _pages()
    reg = {"sha256": "x", "site": [BANNER]}
    notices: list[dict] = []
    L._read_texts("1", banner, reg, {"texts": [*L.page_texts(clean, "1"), BANNER]}, notices)
    assert notices == [] and reg["texts"] == L.page_texts(clean, "1")


def test_one_line_for_every_region_with_the_banner():
    on = {s: [BANNER] for s in ("1", "3", "4", "5a", "5b", "7", "8")}
    lines = L.site_line({**on, "2": [], "6": []})
    assert [(n["urgent"], n["text"].split("\n")) for n in lines] == [
        (False, ["Canada.ca site notice on 7 regions (not a fishing rule)", f"- Regions 1, 3, 4, 5a, 5b, 7, 8: {BANNER}"])]
    assert L.site_line({"1": [], "2": []}) == []
    # keyed by the regions and the words: the same set is one key, a region more is a new one
    assert L.site_line(on)[0]["key"] == lines[0]["key"] != L.site_line({**on, "2": [BANNER]})[0]["key"]
