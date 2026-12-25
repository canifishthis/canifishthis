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


def _box(kind, *fish, label=None):
    """`fish`: "RB", "RB*" (hatchery only of its own), "RB/wild" (one origin of a twin pair)."""
    rows = [{"fish": f.rstrip("*").split("/")[0], "label": W.HATCHERY_ONLY if f.endswith("*") else None,
             "origin": f.split("/")[1] if "/" in f else None} for f in fish]
    return {"kind": kind, "label": label, "rows": rows}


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
    "two boxes": (W.fold_apart([(6, "rainbow")], 4), [_box("keep", "RB"), _box("keep", "LT")], "open to see"),
}


@pytest.mark.parametrize("name", sorted(CASES))
def test_the_closed_row_and_its_check(name):
    value, boxes, want = CASES[name]
    body = NS(boxes=[{**b, "rows": [NS(**r) for r in b["rows"]]} for b in boxes])
    assert T.Body._folded(body, {"value": value, "tone": "keep"}) == {"value": want, "tone": "keep"}
    assert K.fold_expected(NS(t={"boxes": boxes}), W.parse_fold(value)[1]) == W.parse_fold(want)


@pytest.mark.parametrize("value, tone", [(W.FOLD_RELEASE, "release"), (W.FOLD_CLOSED, "closed"), (W.FOLD_NONE, "none")])
def test_a_row_with_nothing_to_keep_says_so(value, tone):
    assert T.Body._folded(NS(boxes=[_box(tone, "RB")]), {"value": value, "tone": tone}) == {"value": value, "tone": tone}


def test_the_words_read_back():
    assert W.parse_fold("2 a day, hatchery\u00a0only") == ("hatchery", (2,))
    assert W.parse_fold("open to see") == ("open", ())
    with pytest.raises(W.WordsError):
        W.parse_fold("2 a day, hatchery only")                # the two words must not part at a line's end
