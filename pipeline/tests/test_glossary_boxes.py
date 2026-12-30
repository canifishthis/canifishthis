"""T1380 — a glossary term's page link marks WHERE the book defines it: the p.80 definitions and p.4 legend lines a term quotes,
located by their words in the PDF the release ships (`passage_boxes.locate`: exactly once, never guessed).

MUTATIONS: a definition whose words are not on the page stops the build (no term loses its highlight in silence); a term that
quotes two definitions carries both; without the PDF no term carries any."""
from __future__ import annotations

import pytest

from pipeline.common.synopsis_pages import default_pdf
from pipeline.deliver.answers import glossary as G
from pipeline.deliver.answers.common import AnswersError
from pipeline.deliver.answers.model.top import GlossaryTerm
from pipeline.deliver.bundle.glossary_source import rows_from_book
from pipeline.regs.extraction.passage_boxes import Book as PdfBook, norm
from pipeline.tests.conftest import need

pytestmark = pytest.mark.needs_source
PDF_PAGES = {"4": 6, "80": 86}


@pytest.fixture(scope="module")
def pdf():
    return PdfBook(default_pdf())


@pytest.fixture(autouse=True)
def _the_pdf(request):
    need(request, "source", default_pdf(), "the repo synopsis PDF (data/source; see pipeline.common.synopsis_pages)")


@pytest.fixture
def only(monkeypatch):
    """`build` over the generators that need no export."""
    monkeypatch.setattr(G, "GENERATORS", (G.t_no_fishing_for, G.t_release, G.t_fly_fishing, G.t_mu, G.t_stream))
    monkeypatch.setattr(G, "t_surcharge_stamps", lambda B, D: [])
    monkeypatch.setattr(G, "t_regions", lambda B, D: [])
    monkeypatch.setattr(G, "Data", lambda doc: None)
    return lambda pages=None, rows=None: {t["id"]: t for t in G.build({}, G.Book(rows or rows_from_book()), pages)["terms"]}


def _inside(pdf, box: dict) -> str:
    """The words of the page that stand in `box`."""
    x0, top, x1, bot = box["box"]
    return "".join(norm(w["text"]) for w in pdf.page(box["pdf"]).words
                   if w["x0"] >= x0 and w["x1"] <= x1 and w["top"] >= top and w["bottom"] <= bot)


def test_every_definition_of_the_page_is_marked_where_it_stands(only, pdf):
    terms = only(G.Pages(pdf, PDF_PAGES))
    book = {t: x for k, t, x in rows_from_book() if k == "definition"}
    assert len(book) == 45
    for t in (t for t in book if t not in G.COVERED):
        got = terms[f"def_{G._slug(t)}"]["boxes"]
        assert {b["pdf"] for b in got} == {86}
        assert norm(f"{t} {book[t]}") in "".join(_inside(pdf, b) for b in got), t
    for t in terms.values():
        GlossaryTerm.model_validate(t, strict=False)


def test_a_term_carries_each_definition_it_quotes_and_the_legend_line(only, pdf):
    terms = only(G.Pages(pdf, PDF_PAGES))
    said = "".join(_inside(pdf, b) for b in terms["fly_fishing"]["boxes"])
    assert said.startswith("flyfishing") and "artificialfly" in said and len(terms["fly_fishing"]["boxes"]) >= 2
    assert {b["pdf"] for b in terms["no_fishing_for"]["boxes"]} == {6}
    assert _inside(pdf, terms["no_fishing_for"]["boxes"][0]).startswith("nofishingfor")


def test_every_quoted_definition_and_legend_line_is_located_but_the_pinned(pdf):
    pages, off = G.Pages(pdf, PDF_PAGES), set()
    for kind, term, text in rows_from_book():
        if kind == "definition":
            assert pages.boxes([(80, term, text)])
        elif kind == "legend" and term in G.LEGEND_NOT_LOCATED and not pages.boxes([(4, term, text)]):
            off.add(term)
    assert off == G.LEGEND_NOT_LOCATED


def test_a_definition_not_on_the_page_stops_the_build(only, pdf):
    rows = [(k, t, x + " and more" if (k, t) == ("definition", "kokanee") else x) for k, t, x in rows_from_book()]
    with pytest.raises(AnswersError, match="'kokanee' is not located on printed page 80"):
        only(G.Pages(pdf, PDF_PAGES), rows)


def test_without_the_pdf_no_term_carries_a_box(only):
    assert not any("boxes" in t for t in only().values())
