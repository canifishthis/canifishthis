"""(T1880) The closed "Trout and char" row says a number only where one limit covers the trout.

Owner, 2026-12-24, on q-words-87: "Hatchery only makes sense but we don't want to start putting everything into the short form text
which this could quickly become so maybe for complex cases it should say no numbers and just prompt user to open to
see"; then q-words-89 "a": a number, "2 a day, hatchery only", or "open to see".
The table that ships (`Body._folded`) and the check that reads it back (`check.fold_expected`) are held to the same cases.
"""
from types import SimpleNamespace as NS

import pytest

from pipeline.deliver.answers.trout import check as K
from pipeline.deliver.answers.trout import table as T
from pipeline.deliver.answers.trout import words as W


def _box(kind, *fish, label=None, bands=(), nested=(), lines=None):
    """`fish`: "RB", "RB*" (hatchery only of its own), "RB/wild" (one origin of a twin pair). `bands`, `nested`: (from, to,
    kind, text); `lines`: a fish -> its own lines."""
    rows = [{"fish": f.rstrip("*").split("/")[0], "label": W.HATCHERY_ONLY if f.endswith("*") else None,
             "origin": f.split("/")[1] if "/" in f else None, "lines": tuple((lines or {}).get(f, ()))} for f in fish]
    band = lambda xs: [dict(zip(("from", "to", "kind", "text"), x)) for x in xs]                   # noqa: E731
    return {"kind": kind, "label": label, "rows": rows, "bands": band(bands), "nested": band(nested)}


def _read(boxes):
    """The table as `check.Table` reads it back: each keep row's band, its lines, its box's nested counts."""
    keep, read = [], []
    for bi, b in enumerate(boxes):
        inner = [(x["from"], x["to"], *((W.parse_band(x["text"])[1], None) if x["kind"] == "shared"
                                        else W.parse_size_part(x["text"])[:2])) for x in b["nested"]]
        read.append({"inner": inner})
        for i, r in enumerate(b["rows"] if b["kind"] == "keep" else ()):
            x = next((x for x in b["bands"] if x["from"] <= i <= x["to"]), None)
            keep.append(NS(b=bi, i=i, fish=r["fish"], lines=[(t, W.parse_row_line(t)) for t in r["lines"]],
                           band=(*W.parse_band(x["text"]), x["from"], x["to"]) if x else None))
    return NS(t={"boxes": boxes}, boxes=read, keep_rows=keep)


ONE = W.fold_up_to(5)
CASES = {
    "one limit": (ONE, [_box("keep", "RB", "CT", "LT")], "5 a day"),
    "bull trout and steelhead go back": (ONE, [_box("keep", "RB", "CT"), _box("release", "DV", "ST")], "5 a day"),
    "a hatchery-only steelhead": (ONE, [_box("keep", "RB", "ST*")], "5 a day"),
    "every fish hatchery only": (W.fold_up_to(2), [_box("keep", "RB", "CT", label=W.HATCHERY_ONLY)],
                                 "2 a day, hatchery\u00a0only"),
    "cutthroat goes back": (ONE, [_box("keep", "RB"), _box("release", "CT")], "open to see"),
    "rainbow closed": (ONE, [_box("keep", "LT"), _box("closed", "RB")], "open to see"),
    "wild rainbow goes back": (ONE, [_box("keep", "RB*", "LT")], "open to see"),
    "hatchery and wild rainbow apart": (ONE, [_box("keep", "RB/hatchery", "RB/wild")], "open to see"),
    "hatchery only, and wild cutthroat goes back": (
        W.fold_up_to(2), [_box("keep", "RB", label=W.HATCHERY_ONLY), _box("release", "CT/wild")], "open to see"),
    "two numbers (the Vedder)": (W.fold_up_to(2, [4]), [_box("keep", "RB", "CT")], "open to see"),
    "2 rainbow inside the 5 (Kamloops Lake)": (
        ONE, [_box("keep", "RB", "LT", bands=[(0, 0, "own", W.band_own(2)), (1, 1, "upto", W.band_upto(5))])], "open to see"),
    "rainbow and bull trout share 1 (Shuswap Lake)": (
        ONE, [_box("keep", "RB", "BT", "KO", bands=[(0, 1, "shared", W.band_shared(1, 2)), (2, 2, "upto", W.band_upto(5))])],
        "open to see"),
    "a nested count": (ONE, [_box("keep", "RB", "CT", "LT", bands=[(0, 2, "shared", W.band_shared(5, 3))],
                                  nested=[(0, 1, "shared", W.band_shared(1, 2))])], "open to see"),
    "a count said on the row": (ONE, [_box("keep", "CT", "LT", lines={"CT": [W.count_line(1, ["LT"])]})], "open to see"),
    "only bull trout has a smaller limit": (
        ONE, [_box("keep", "RB", "BT", bands=[(0, 0, "upto", W.band_upto(5)), (1, 1, "own", W.band_own(1))])], "5 a day"),
    "only 1 over 50 cm": (ONE, [_box("keep", "RB", "CT", lines={"RB": [W.size_count_line(1, 50, ["CT"])]})], "5 a day"),
    "two boxes": (W.fold_apart([(6, "rainbow")], 4), [_box("keep", "RB"), _box("keep", "LT")], "open to see"),
}


@pytest.mark.parametrize("name", sorted(CASES))
def test_the_closed_row_and_its_check(name):
    value, boxes, want = CASES[name]
    body = NS(boxes=[{**b, "rows": [NS(**r) for r in b["rows"]]} for b in boxes])
    assert T.Body._folded(body, {"value": value, "tone": "keep"}) == {"value": want, "tone": "keep"}
    assert K.fold_expected(_read(boxes), W.parse_fold(value)[1]) == W.parse_fold(want)


@pytest.mark.parametrize("value, tone", [(W.FOLD_RELEASE, "release"), (W.FOLD_CLOSED, "closed"), (W.FOLD_NONE, "none")])
def test_a_row_with_nothing_to_keep_says_so(value, tone):
    assert T.Body._folded(NS(boxes=[_box(tone, "RB")]), {"value": value, "tone": tone}) == {"value": value, "tone": tone}


def test_the_words_read_back():
    assert W.parse_fold("2 a day, hatchery\u00a0only") == ("hatchery", (2,))
    assert W.parse_fold("open to see") == ("open", ())
    with pytest.raises(W.WordsError):
        W.parse_fold("2 a day, hatchery only")                # the two words must not part at a line's end
