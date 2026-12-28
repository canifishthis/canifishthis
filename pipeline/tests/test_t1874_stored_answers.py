"""T1874: five stored answers said something their own rules do not (owner 2026-12-24, all "yes, a bug").

  r34-fish-4  the Kitimat's hatchery rainbow trout stop at 50 cm, and its released steelhead say what they are;
  r36-rest-1  "Kept 1 at a lake?" names the fish that may go past the share;
  r34-fish-2  closed fish share a row only when their whole year is the same;
  r34-fish-3  a method is never said for a fish that must go back here;
  r35-sheets-1 a fish of the smaller of two limits says both.

Five real waters' rules (`fixtures/t1874_waters.json`), read by the real reader, rows, table and checker: no bundle.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import gear as GE
from pipeline.deliver.answers import rows as RW
from pipeline.deliver.answers import year as Y
from pipeline.deliver.answers.common import AnswersError
from pipeline.deliver.answers.model.gear import Way
from pipeline.deliver.answers.rows import groups as GR
from pipeline.deliver.answers.rows.assemble import totals_groups
from pipeline.deliver.answers.trout import check as J
from pipeline.deliver.answers.trout import sheets as S
from pipeline.deliver.answers.trout import table as T
from pipeline.deliver.answers.trout import words as W
from pipeline.deliver.bundle import read
from pipeline.regs.parsing.catalogue import BOOK_SPECIES
from pipeline.tests import answers28_fixture as F

PATH = "fixture:t1874"
_DOC = json.loads((Path(__file__).parent / "fixtures" / "t1874_waters.json").read_text(encoding="utf-8"))
RULES = {(r["entry"], r["rule"]): {**r, "_rank": read.source_of(r).rank} for r in _DOC["rules"]}
TROUT = ("RB", "CT", "EB", "GB", "DV", "LT", "ST")
JAN1, JUL1, AUG1, DEC24 = (1, 1), (7, 1), (8, 1), (12, 24)
KITIMAT, LARDEAU, PEACE = "Kitimat River", "Lardeau River", "Peace River"
WHITETAIL, LITTLE = "Whitetail Lake", "Little River"


def _rows(water, md, fish=TROUT):
    read._RULES_BY_PATH[PATH] = RULES
    w = _DOC["waters"][water]
    bound = [tuple(x) for x in w["via"]]
    lad = {f: {o: A.ladder_verdict(read.effective_rules_bound(
        bound, w["steelhead_water"], md, f, PATH, steelhead_rules_here=w["steelhead_rules"],
        origin=None if o == "none" else o, trace=True)) for o in F.ORIGINS} for f in fish}
    P = RW.Part(F._B(rules=RULES, sets={1: bound}), 1, w["steelhead_water"], w["steelhead_rules"], w["kind"],
                w["presence"], lad, md, {})
    return RW.produce(P), P


def _table(water, md, monkeypatch):
    monkeypatch.setattr(S, "documents", lambda licence: {})     # no licence answer here: no stamps
    out, P = _rows(water, md)
    return T.Body(T.split_mixed(out)[0], T.Rules(P.by_key), {}).build()


def _row(table, fish, label=None):
    return next(r for b in table["boxes"] for r in b["rows"]
                if r["fish"] == fish and (label is None or label in (b["label"], r["label"])))


def _here(row):
    return [x["t"] for x in row["sheet"]["here"]]


# -- r34-fish-4 ------------------------------------------------------------------------------------------------

def test_the_kitimats_hatchery_rainbow_trout_stop_at_the_steelhead_size(monkeypatch):
    t = _table(KITIMAT, DEC24, monkeypatch)
    rb = _row(t, "RB", "Hatchery only")
    assert rb["lines"][0] == "50 cm (19.7 in) or less"
    assert _here(rb)[0] == "Size: 50 cm (19.7 in) or less."


def test_the_kitimats_released_steelhead_say_what_they_are(monkeypatch):
    assert _row(_table(KITIMAT, DEC24, monkeypatch), "ST")["sub"] == "a rainbow over 50 cm (19.7 in)"
    monkeypatch.setattr(T, "A_RELEASED_STEELHEAD_SAYS_WHAT_IT_IS", False)
    assert _row(_table(KITIMAT, DEC24, monkeypatch), "ST")["sub"] is None


# -- r36-rest-1 ------------------------------------------------------------------------------------------------

def _lake_line(water, md):
    out, _P = _rows(water, md)
    return next(w["a"] for r in out["rows"] if r.get("group") for w in r["group"]["worked"]
                if w["q"] == "Kept 1 at a lake?")


@pytest.mark.parametrize("water, md, says", [
    (KITIMAT, AUG1, "Keep 1 more here, or 4 if they’re hatchery rainbow trout. Fish from lakes count toward the 5 a day, "
                    "not toward the 1 from streams."),
    (LARDEAU, AUG1, "Keep 2 more here, or 4 if they’re rainbow trout. Fish from lakes count toward the 5 a day, not toward "
                    "the 2 from streams."),
    # the river's own 3 lake trout counts one kept at a lake too: 2 more then, so no bigger number is said
    (PEACE, AUG1, "Keep 2 more here. Fish from lakes count toward the 5 a day, not toward the 2 from streams."),
])
def test_the_lake_line_names_the_fish_that_go_past_the_share(water, md, says, monkeypatch):
    assert _lake_line(water, md) == says
    monkeypatch.setattr(GR, "A_LAKE_LINE_NAMES_THE_LIFTED_FISH", False)
    assert _lake_line(water, md).split(".")[0] == {PEACE: "Keep 3 more here"}.get(water, "Keep 4 more here")


def _protected():
    """B.C.'s real protected species rule, which binds every water (`fixtures/t678_qualcho_5_6.json`): (key, rule)."""
    doc = json.loads((Path(__file__).parent / "fixtures" / "t678_qualcho_5_6.json").read_text(encoding="utf-8"))
    r = next(r for r in doc["rules"] if r["entry"] == "zp:protected_species" and r["rule"] == "protected_species.r1")
    return (r["entry"], r["rule"]), {**r, "_rank": read.source_of(r).rank}


def _checks_part(water, P, md):
    """The Part as the build's card check makes it (`check.check_model`): with the protected species rule every water
    binds, and no reader's answer for it."""
    key, rule = _protected()
    bound = [tuple(x) for x in _DOC["waters"][water]["via"]] + [(*key, "reach")]
    return RW.Part(F._B(rules={**RULES, key: rule}, sets={1: bound}), 1, P.steelhead_water, P.steelhead_rules, P.kind,
                   P.presence, P.ladder, md, {})


def _proof(water, md, monkeypatch, bare=None):
    """The build's own proof of the kept-elsewhere lines (`check.elsewhere_problems`), the lake line's words swapped. It
    reads the rows as they ship: cut over, a covered row without its `group` and `elsewhere` (the data build's card check
    refused 36 true lines, because the lifts were read from that `group`)."""
    monkeypatch.setattr(S, "documents", lambda licence: {})
    out, P = _rows(water, md)
    t0 = T.Body(T.split_mixed(out)[0], T.Rules(P.by_key), {}).build()
    t = json.loads(json.dumps(t0))
    if bare:
        t["elsewhere"] = [x.replace(*bare) for x in t["elsewhere"]]
    covers = J.covers_of(out)
    monkeypatch.setattr(A, "A_SPLIT_YEARS_RECUT", False)        # one day here: no year strips to cut again
    (out,) = A.cut_over([out], [{"table": t0, "covers": covers}], [{}], [1], None, {}, 0)
    assert not any(k in out["rows"][i] for i in covers for k in A.COVERED_DROP)
    c = J.Cell({"table": t, "covers": covers, "dates": None}, out, {}, None, lambda r: P.by_key[r].f, _checks_part(water, P, md),
               _DOC["waters"][water]["steelhead_water"])
    return J.elsewhere_problems(c, J.Table(c.cell))


@pytest.mark.parametrize("water, md", [(KITIMAT, AUG1), (LARDEAU, AUG1), (PEACE, AUG1)])
def test_the_proof_holds_the_lake_line(water, md, monkeypatch):
    assert _proof(water, md, monkeypatch) == []


@pytest.mark.parametrize("water", [KITIMAT, LARDEAU, PEACE, WHITETAIL, LITTLE])
def test_the_checks_totals_are_the_cards(water):
    """What the check makes again is what the card shows, and the open subjects' verdicts are not asked for it."""
    out, P = _rows(water, AUG1, sorted(BOOK_SPECIES))
    groups = totals_groups(P)
    assert groups
    lifts = lambda gs: sorted(  # noqa: E731
        (g["pool"], s["r"], str(s["lifted"])) for g in gs for s in g["subcaps"])
    assert lifts(groups) == lifts([r["group"] for r in out["rows"] if r.get("group")])
    with pytest.raises(AnswersError, match="no reader answer for the open-subject rule zp:protected_species"):
        RW.produce(_checks_part(water, P, AUG1))
    assert lifts(totals_groups(_checks_part(water, P, AUG1))) == lifts(groups)


@pytest.mark.parametrize("water, wrong", [
    (KITIMAT, ("Keep 1 more here, or 4 if they’re hatchery rainbow trout", "Keep 4 more here")),
    (KITIMAT, ("or 4 if", "or 5 if")),
    (KITIMAT, ("hatchery rainbow trout. Fish", "cutthroat trout. Fish")),
    (LARDEAU, ("Keep 2 more here, or 4 if they’re rainbow trout", "Keep 2 more here")),
    (PEACE, ("Keep 2 more here", "Keep 3 more here")),
    (PEACE, ("Keep 2 more here", "Keep 2 more here, or 3 if they’re lake trout")),
])
def test_the_proof_refuses_a_wrong_lake_line(water, wrong, monkeypatch):
    assert len(_proof(water, AUG1, monkeypatch, wrong)) == 1


# -- r34-fish-2 ------------------------------------------------------------------------------------------------

def _closed_rows():
    fish = sorted(BOOK_SPECIES)
    frames = [_rows(LITTLE, JAN1, fish)[0], _rows(LITTLE, JUL1, fish)[0]]
    jan = Y.stamp_years(frames, [1, 183], None)[0]
    return [(r["members"], r["year"]) for r in jan["rows"] if r["kind"] == "closed"]


def test_closed_fish_share_a_row_only_when_their_year_is_the_same(monkeypatch):
    opens = [["closed", 181], ["keep", 184]]
    goes_back = [["closed", 181], ["release", 184]]
    assert _closed_rows() == [
        (["GB", "CT"], opens),                      # the trout table says these two, each with its own dates
        (["BB", "CRA", "LW", "MW"], opens),
        (["KO", "WSG"], goes_back),                 # "You can keep them from Jul 1" was said of these too
        (["LMB", "SMB", "YP"], [["closed", 365]])]
    monkeypatch.setattr(Y, "A_CLOSED_ROW_HOLDS_ONE_YEAR", False)
    assert [m for m, _y in _closed_rows()] == [["GB", "BB", "CRA", "CT", "KO", "LW", "MW", "WSG"], ["LMB", "SMB", "YP"]]


def _r(kind, *fish, **kw):
    return {"kind": kind, "members": list(fish), "all_members": list(fish), "groups": [], **kw}


# -- r34-fish-3 ------------------------------------------------------------------------------------------------

SPEAR = {"method": "spear_fishing", "allowed": True, "by": [7, 0], "not_for": ["ALL_GAME_FISH"], "for": ["BB"],
         "cites": [7, 8]}
TRAPS = {"method": "crayfish_trapping", "allowed": True, "by": [9, 0]}


def _ways(*rows):
    return GE.fit_the_keep_list([{"ways": [SPEAR, TRAPS]}], [{"rows": list(rows)}])[0]["ways"]


def test_a_method_is_not_said_for_a_fish_that_goes_back_here():
    not_here = {"method": "spear_fishing", "allowed": True, "by": [7, 0], "not_for": ["ALL_GAME_FISH"],
                "not_here": ["BB"], "cites": [7, 8, 12]}
    trout = _r("keep", "RB", win=1)
    assert _ways(trout, _r("release", "BB", win=12)) == [not_here, TRAPS]
    assert _ways(trout, _r("closed", "BB", "CRA", win=12)) == [not_here]
    assert _ways(trout, _r("keep", "BB", win=12), _r("keep", "CRA", win=13)) == [SPEAR, TRAPS]
    assert Way.model_validate_json(json.dumps(not_here)).not_here == ("BB",)


def test_a_day_the_whole_water_is_closed_keeps_its_methods_as_they_are():
    """Its page says "closed" and draws no method."""
    assert _ways(_r("closed", "RB", win=1), _r("closed", "BB", "CRA", win=1)) == [SPEAR, TRAPS]


def test_a_tidal_answer_has_no_methods_to_fit():
    assert GE.fit_the_keep_list([{"tidal": True}], [{"tidal": True}]) == [{"tidal": True}]


# -- r35-sheets-1 ----------------------------------------------------------------------------------------------

def test_a_fish_of_the_smaller_limit_says_both(monkeypatch):
    t = _table(WHITETAIL, DEC24, monkeypatch)
    said = {S: next(x for x in _here(_row(t, S)) if x.startswith("Counts toward")) for S in ("DV", "GB", "EB")}
    assert said == {
        "DV": "Counts toward the 5, together with brown, lake, cutthroat and rainbow trout. Only brook trout may go past 5, "
              "up to 20 in all.",
        "GB": "Counts toward the 5, together with lake trout, Dolly Varden/bull trout, cutthroat trout and rainbow trout. "
              "Only brook trout may go past 5, up to 20 in all.",
        "EB": "Counts toward the 20 in all, together with brown trout, lake trout, Dolly Varden/bull trout, cutthroat trout "
              "and rainbow trout."}
    assert W.parse_sheet_line(said["DV"]) == ("box_except", 5, ("GB", "LT", "CT", "RB"), ("EB",), 20)
    monkeypatch.setattr(S, "A_SHEET_SAYS_BOTH_LIMITS", False)
    assert "Counts toward the 20 in all" in " ".join(_here(_row(_table(WHITETAIL, DEC24, monkeypatch), "DV")))


def test_the_reader_refuses_two_different_small_limits():
    with pytest.raises(W.WordsError):
        W.parse_sheet_line("Counts toward the 5, together with brown trout. Only brook trout may go past 4, up to 20 in all.")
