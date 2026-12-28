"""(T883) EVERY FISH'S "HOW THIS WAS DECIDED", BUILT IN PYTHON: `answers/decided_steps.py`, its shape (`model/steps.py`,
`Decided.decided`, `FishSheet.decided`) and its check.

Hand cases, each the ticket's case in miniature: Mamquam River's rainbow (gap 2: Region 2's "At most 2 hatchery trout
and char a day from streams" is the step that makes it 2, kept uncut) and Cultus Lake's kokanee ("Release", Region 2's
quota replaced by the lake's rule). The mini release (`test_trout_check.py`'s chain) builds both families end to end.
"""
from __future__ import annotations

import pytest
from pydantic import ValidationError

from pipeline.deliver.answers import decided_steps as DS
from pipeline.deliver.answers.model.rows import Decided
from pipeline.deliver.answers.model.steps import DecidedFlow
from pipeline.deliver.answers.model.trout import FishSheet
from pipeline.deliver.answers.trout.down import DownRule


def _r(key, rank, says, name=None, region="2", species=(), origin=None):
    return DownRule(key, rank, None, name, ("quota", says), region, species, (), origin)


RULES = {
    0: _r("z2::quota", 3, "Keep up to 4 trout and char a day", "Region 2", species=("RB", "CT", "DV")),
    1: _r("z2::streams", 3, "At most 2 hatchery trout and char a day from streams", "Region 2", species=("RB", "CT", "DV"),
          origin="hatchery"),
    2: _r("mamquam::r1", 0, "Release wild trout and char", "Mamquam River", species=("RB", "CT", "DV"), origin="wild"),
    3: _r("z2::poss", 3, "Possession: 2 daily quotas", "Region 2"),
    4: _r("z2::kokanee", 3, "Keep up to 5 kokanee a day", "Region 2", species=("KO",)),
    5: _r("cultus::ko", 0, "Release kokanee", "Cultus Lake", species=("KO",)),
    6: _r("cultus::same", 0, "Keep up to 4 trout and char a day", "Cultus Lake", species=("RB",)),
    7: _r("z2::bass", 3, "Keep up to 20 bass a day", "Region 2", species=("SMB",)),
}
rule = RULES.__getitem__
MAMQUAM = ("Mamquam River",)
CULTUS = ("Cultus Lake",)


def dec(status, win, *roles, daily=None, narrow=None):
    return {"status": status, "win": win, "daily": daily, "narrow": narrow, "lines": [], "lift_notes": [],
            "roles": [[ix, role, by] for ix, role, by in roles]}


#: Mamquam's rainbow: hatchery ones kept (Region 2's 4, lowered to 2 from streams), wild ones go back (the river's rule)
RB_H = dec("keep", 0, (0, "governs", None), (1, "narrows", None), (3, "possession", None), daily=2, narrow=1)
RB_W = dec("release", 2, (2, "governs", None), (0, "moot", 2), (3, "possession", None))
#: Cultus Lake's kokanee: the lake's release replaces Region 2's 5
KO = dec("release", 5, (5, "governs", None), (4, "replaced", 5))


def _mamquam():
    cells = [("hatchery", RB_H), ("wild", RB_W)]
    f = DS.flow_of(cells, rule, MAMQUAM, src=[0, 2, 3, 1], hatchery_only=True)
    return f, cells


# ------------------------------------------------------------------------------------------------------- the rail

def test_mamquam_rainbow_lists_the_rule_that_makes_it_2_uncut():
    """Gap 2: `FishSheet.src` (cut to 4) can drop Region 2's streams rule; `steps` holds every step of the answer."""
    f, cells = _mamquam()
    DS.check(f, "RB", cells, rule)
    assert [(s["rule"], s["role"], s["level"], s["effect"]) for s in f["steps"]] == [
        (0, "sets", "Region 2 · base rule", "Hatchery ones"),
        (1, "narrows", "Region 2 · base rule", "Hatchery ones: Lowers the limit"),
        (2, "sets", "Mamquam River · this water’s rule", "Wild ones"),
    ]
    assert f["steps"][1]["words"] == "At most 2 hatchery trout and char a day from streams"
    assert [(s["rule"], s["role"]) for s in f["other"]] == [(3, "possession")]
    # the wild answer's "moot" Region 2 quota says a deciding step's words: drawn once, as that step (the app's rule)
    assert f["aside"] == []
    # gap 3: the answer is a sentence, not the head
    assert f["answer"] == "Keep up to 2 a day here, hatchery only."


def test_cultus_kokanee_the_replaced_rule_stands_first_saying_what_replaced_it():
    f = DS.flow_of([(None, KO)], rule, CULTUS)
    DS.check(f, "KO", [(None, KO)], rule)
    assert [(s["rule"], s["role"], s["level"], s["effect"], s["by"]) for s in f["steps"]] == [
        (4, "replaced", "Region 2 · base rule", "Replaced by Cultus Lake", 5),
        (5, "sets", "Cultus Lake · this water’s rule", None, None),
    ]
    assert f["answer"] == "Release every one here." and f["other"] == [] and f["aside"] == []


def test_a_rule_of_another_listed_water_says_listed_water():
    f = DS.flow_of([(None, KO)], rule, ("Chilliwack Lake",))
    assert f["steps"][-1]["level"] == "Cultus Lake · listed water"


def test_one_shape_for_a_rows_frame_answer_and_a_trout_row():
    """Gap 4: the same model holds both families' flows; both are optional and absent on today's data."""
    trout, _ = _mamquam()
    rows = DS.flow_of([(None, KO)], rule, CULTUS)
    for f in (trout, rows):
        DecidedFlow.model_validate({**f, **{k: tuple(f[k]) for k in ("steps", "other", "aside")}})
    assert set(trout) == set(rows) == {"answer", "steps", "other", "aside"}
    assert set(trout["steps"][0]) == set(rows["steps"][0]) == {"rule", "role", "level", "words", "effect", "by"}
    # today's data: no `decided` on either side validates, and no key is written as null
    FishSheet.model_validate({"head": "Release", "here": (), "src": (5,)})
    FishSheet.model_validate({"head": "Release", "here": (), "src": (5,),
                              "decided": {**rows, **{k: tuple(rows[k]) for k in ("steps", "other", "aside")}}})
    Decided.model_validate({**KO, **{k: tuple(tuple(x) for x in KO[k]) for k in ("roles",)}, "lines": (),
                            "lift_notes": ()})


def test_the_model_refuses_a_possession_step_in_the_answer():
    f = DS.flow_of([(None, RB_H)], rule, MAMQUAM)
    bad = {**f, "steps": tuple(f["steps"]) + tuple(f["other"]), "other": (), "aside": ()}
    with pytest.raises(ValidationError):
        DecidedFlow.model_validate(bad)


def test_answer_sentences():
    k = lambda n: dec("keep", 0, (0, "governs", None), daily=n)          # noqa: E731
    assert DS.answer_of([(None, k(4))]) == "Keep up to 4 a day here."
    assert DS.answer_of([("hatchery", k(4)), ("wild", k(4))]) == "Keep up to 4 a day here."
    assert DS.answer_of([("hatchery", k(4)), ("wild", k(1))]) == "Keep up to 4 a day here if hatchery, up to 1 if wild."
    assert DS.answer_of([("hatchery", RB_W), ("wild", k(1))]) == "Keep up to 1 a day here, wild only."
    nolimit = dec("no_limit", 0, (0, "governs", None))
    assert DS.answer_of([("hatchery", k(4)), ("wild", nolimit)]) == "Keep up to 4 a day here if hatchery, no daily limit if wild."
    assert DS.answer_of([(None, dec("closed", 0, (0, "governs", None)))]) == "Closed here."
    assert DS.answer_of([(None, dec("no_limit", 0, (0, "governs", None)))]) == "No daily limit here."


def _limit(key, take, *species, lengths=None, group=None):
    """A Region 7A limit with its fields, as the reader gives it (`DownRule.x`)."""
    within = {"within": "r1"} if take is not None and key != "r1" else {}
    x = {**within, "entry": "z7a", "rule": key, "type": "retention_limit", "species": list(group or species), "take": take,
         "lengths": lengths}
    return DownRule(f"z7a::{key}", 3, None, "Region 7A", ("quota", key), "7a", species, (), None, x)


#: Williston Lake's bull trout: 5 trout and char, 1 over 50 cm, and only 1 bull trout, 30 to 50 cm
Z7A = {0: _limit("r1", 5, "RB", "DV", "LT", group=["TROUT_CHAR"]),
       1: _limit("r2", 1, "RB", "DV", "LT", group=["TROUT_CHAR"], lengths=[{"min_cm": 50}]),
       2: _limit("r5", 1, "DV", lengths=[{"min_cm": 30, "max_cm": 50}, {"max_cm": 30, "take": 0}, {"min_cm": 50, "take": 0}]),
       3: _limit("r4", 3, "LT"),
       4: _limit("r9", None, "LT", lengths=[{"max_cm": 30, "take": 0}]),
       5: _limit("two", 2, "RB", lengths=[{"min_cm": 40}]),
       6: _limit("one", 1, "RB", lengths=[{"max_cm": 40}])}
z7a = Z7A.__getitem__


def test_a_fish_with_its_own_limit_ends_on_that_limit_not_the_total():
    """r2-rules-1: the head said "Keep · only 1 · counts toward the 5" and the last line "Keep up to 5 a day here."."""
    dv = dec("keep", 0, (0, "governs", None), (1, "limit", None), (2, "limit", None), daily=5)
    f = DS.flow_of([(None, dv)], z7a, ("Williston Lake",), fish="DV")
    DS.check(f, "DV", [(None, dv)], z7a)
    assert f["answer"] == "Keep up to 1 a day here, part of the 5 trout and char."
    lt = dec("keep", 0, (0, "governs", None), (1, "limit", None), (3, "limit", None), (4, "floor", None), daily=5)
    assert DS.answer_of([(None, lt)], rule=z7a) == "Keep up to 3 a day here, part of the 5 trout and char."
    assert DS.answer_of([("hatchery", lt), ("wild", RB_W)], rule=z7a) == \
        "Keep up to 3 a day here, hatchery only, part of the 5 trout and char."
    assert DS.answer_of([("hatchery", lt), ("wild", dv)], rule=z7a) == \
        "Keep up to 3 a day here if hatchery, up to 1 if wild."


def test_a_limit_on_some_sizes_only_leaves_the_total():
    """"Only 1 over 50 cm" still lets 5 smaller ones be kept; a steelhead is always over 50 cm, so for it that is 1."""
    d = dec("keep", 0, (0, "governs", None), (1, "limit", None), daily=5)
    assert DS.answer_of([(None, d)], rule=z7a, fish="RB") == "Keep up to 5 a day here."
    assert DS.answer_of([(None, d)], rule=z7a, fish="ST") == "Keep up to 1 a day here, part of the 5 trout and char."
    both = dec("keep", 0, (0, "governs", None), (5, "limit", None), (6, "limit", None), daily=5)
    assert DS.most_of(both, z7a) == 3                      # 1 up to 40 cm and 2 over it


def test_the_check_stops_a_last_line_that_says_the_total_for_a_fish_with_its_own_limit():
    dv = dec("keep", 0, (0, "governs", None), (2, "limit", None), daily=5)
    f = {**DS.flow_of([(None, dv)], z7a, ("Williston Lake",), fish="DV"), "answer": "Keep up to 5 a day here."}
    with pytest.raises(DS.DecidedStepsError, match=r"'Keep up to 5 a day here.' does not say the 1 a day"):
        DS.check(f, "DV", [(None, dv)], z7a)
    with pytest.raises(DS.DecidedStepsError, match="counts toward a total no answer of the fish has"):
        DS.check({**f, "answer": "Keep up to 1 a day here, part of the 4 trout and char."}, "DV", [(None, dv)], z7a)


# MUTATION: A_SETTER_SURVIVES_UNIQUE = False (keep the first of two deciding steps with the same words) -> the lake's own
# "Keep up to 4" (the rule that sets it) is dropped for Region 2's, and the check stops the build: this test fails.
def test_a_repeated_sentence_keeps_the_step_that_sets_the_answer():
    d = dec("keep", 6, (6, "governs", None), (0, "contains", None), daily=4)
    f = DS.flow_of([(None, d)], rule, CULTUS)
    DS.check(f, "RB", [(None, d)], rule)
    assert [(s["rule"], s["role"]) for s in f["steps"]] == [(6, "sets")]


def _two_regions():
    """Qualcho Creek (Regions 5 and 6) in summer, a brook trout: the real rules (`fixtures/t678_qualcho_5_6.json`), the
    lower limit first in the row's own list, as the data build met it."""
    from pipeline.tests.test_t183_two_regions_card import _card
    out, P = _card("qualcho_5_6")
    keys = [f"z{z}:daily_quotas::trout_char_quota.r{n}" for z, n in ((5, 1), (6, 4), (5, 3))]
    rules = {k: DownRule(k, 3, None, f"Region {k[1]}", ("quota", k), k[1], P.by_key[k].species, P.by_key[k].except_,
                         None, P.by_key[k].x) for k in P.by_key}
    d = out["fish"]["EB"]
    return [(o, d[o]) for o in ("hatchery", "wild")], rules.__getitem__, keys


# MUTATION: A_SETTING_LIMIT_IS_LAST = False -> Region 5's 2 is read after Region 6's 1, and the check stops the build.
def test_of_two_regions_limits_the_one_that_sets_the_answer_is_read_last(monkeypatch):
    cells, rules, (r1, lower, higher) = _two_regions()
    names = ("Qualcho Creek",)
    f = DS.flow_of(cells, rules, names, src=[r1, lower, higher], fish="EB")
    DS.check(f, "EB", cells, rules)
    assert [(s["rule"], s["role"]) for s in f["steps"] if s["role"] in DS.DECIDING] == [
        (r1, "sets"), (higher, "narrows"), (lower, "narrows")]
    assert f["answer"] == "Keep up to 1 a day here."
    monkeypatch.setattr(DS, "A_SETTING_LIMIT_IS_LAST", False)
    with pytest.raises(DS.DecidedStepsError, match=r"EB/hatchery: the last deciding step is z5:daily_quotas::"
                                                   r"trout_char_quota.r3, but the answer is set by z6:daily_quotas::"):
        DS.check(DS.flow_of(cells, rules, names, src=[r1, lower, higher], fish="EB"), "EB", cells, rules)


# ------------------------------------------------------------------------------------------------------- the check

# MUTATION: A_CHECK_LAST_DECIDING = False -> a rail whose last deciding step is not the rule that sets the answer passes;
# this test fails.
def test_the_check_stops_a_rail_whose_last_deciding_step_does_not_set_the_answer():
    f, cells = _mamquam()
    swapped = {**f, "steps": [f["steps"][1], f["steps"][0], f["steps"][2]]}
    with pytest.raises(DS.DecidedStepsError, match=r"RB/hatchery: the last deciding step is z2::quota, but the answer "
                                                   r"is set by z2::streams"):
        DS.check(swapped, "RB", cells, rule, "trout row RB")


def test_the_check_stops_an_answer_that_does_not_say_the_number():
    f, cells = _mamquam()
    with pytest.raises(DS.DecidedStepsError, match="does not say the 2 a day"):
        DS.check({**f, "answer": "Keep up to 4 a day here."}, "RB", cells, rule)


# MUTATION: A_CHECK_HOLDS = False -> a step for a rule of other fish (Region 2's bass) passes; this test fails.
def test_the_check_stops_a_step_whose_rule_does_not_hold_for_the_fish():
    f, cells = _mamquam()
    bass = {**f["steps"][0], "rule": 7}
    with pytest.raises(DS.DecidedStepsError, match=r"step z2::bass \(sets\) is no role the answer gives it"):
        DS.check({**f, "steps": [bass, *f["steps"]]}, "RB", cells, rule)
    # stored for the fish, but a rule for other fish
    d = dec("release", 7, (7, "governs", None))
    with pytest.raises(DS.DecidedStepsError, match=r"step z2::bass \(sets\) is a rule for other fish"):
        DS.check(DS.flow_of([(None, d)], rule, CULTUS), "RB", [(None, d)], rule)


def test_a_size_free_rainbow_rule_holds_for_a_steelhead_as_the_engine_says():
    """The 2026-12-09 build: the Similkameen's "Rainbow and cutthroat trout catch and release" (RB, CT, no size band) sets
    the steelhead row where no steelhead rule applies; the check asks the engine's `_covers`, not the literal list."""
    sim = DownRule("similkameen::r1", 0, None, "Similkameen River", ("quota", "Rainbow and cutthroat trout catch and "
                   "release"), "8", ("RB", "CT"), (), None, x={"species": ["RB", "CT"], "take": 0})
    banded = DownRule("z8::rb_band", 0, None, "Region 8", ("quota", "Rainbow trout 30-50 cm"), "8", ("RB",), (), None,
                      x={"species": ["RB"], "lengths": [{"min_cm": 30, "max_cm": 50, "take": 1}]})
    rules = {0: sim, 1: banded}.__getitem__
    d = dec("release", 0, (0, "governs", None))
    DS.check(DS.flow_of([(None, d)], rules, ("Similkameen River",)), "ST", [(None, d)], rules)
    d = dec("release", 1, (1, "governs", None))
    with pytest.raises(DS.DecidedStepsError, match=r"step z8::rb_band \(sets\) is a rule for other fish"):
        DS.check(DS.flow_of([(None, d)], rules, ("Region 8",)), "ST", [(None, d)], rules)


@pytest.mark.parametrize("pin", ["A_CHECK_HOLDS", "A_CHECK_LAST_DECIDING", "A_SETTER_SURVIVES_UNIQUE"])
def test_each_pin_off_silences_its_proof(monkeypatch, pin):
    monkeypatch.setattr(DS, pin, False)
    f, cells = _mamquam()
    if pin == "A_CHECK_HOLDS":
        d = dec("release", 7, (7, "governs", None))
        DS.check(DS.flow_of([(None, d)], rule, CULTUS), "RB", [(None, d)], rule)
    elif pin == "A_CHECK_LAST_DECIDING":
        DS.check({**f, "steps": [f["steps"][1], f["steps"][0], f["steps"][2]]}, "RB", cells, rule)
    else:
        d = dec("keep", 6, (6, "governs", None), (0, "contains", None), daily=4)
        with pytest.raises(DS.DecidedStepsError):
            DS.check(DS.flow_of([(None, d)], rule, CULTUS), "RB", [(None, d)], rule)


# ------------------------------------------------------------------------------------------------------ the wiring

def test_a_trout_row_carries_its_flow_on_its_sheet_and_the_frame_is_not_changed():
    row = {"key": "RB", "fish": "RB", "origin": None, "label": "Hatchery only", "src": (0, 2, 3),
           "sheet": {"head": "Keep · up to 2", "here": (), "src": (0, 2, 3)}}
    table = {"boxes": ({"kind": "keep", "label": None, "rows": (row,)},)}
    frame = {"fish": {"RB": {"hatchery": RB_H, "wild": RB_W, "lead": "hatchery"}}}
    got = DS.with_decided(table, frame, rule, MAMQUAM)
    f = got["boxes"][0]["rows"][0]["sheet"]["decided"]
    assert isinstance(f["steps"], tuple) and [s["rule"] for s in f["steps"]] == [0, 1, 2]
    assert "decided" not in row["sheet"]
    # a hatchery twin row speaks for its own answer only: no origin words
    twin = {**row, "key": "RB/hatchery", "origin": "hatchery", "label": None}
    f = DS.with_decided({"boxes": ({"kind": "keep", "label": None, "rows": (twin,)},)}, frame, rule, MAMQUAM)
    f = f["boxes"][0]["rows"][0]["sheet"]["decided"]
    assert [(s["rule"], s["effect"]) for s in f["steps"]] == [(0, None), (1, "Lowers the limit")]
    assert f["answer"] == "Keep up to 2 a day here."


def test_a_rows_frame_fish_carries_one_flow_on_both_answers_and_the_shared_answers_are_not_changed():
    """One flow per fish answer: Mamquam's rainbow in the rows frame reads as its trout row does (no label: the wild
    answer says it)."""
    frame = {"fish": {"RB": {"hatchery": RB_H, "wild": RB_W, "lead": "hatchery"},
                      "KO": {"hatchery": KO, "wild": None, "lead": "hatchery"}}, "rows": []}
    memo = {}
    got = DS.with_rows_decided(frame, rule, MAMQUAM, memo)
    assert "decided" not in RB_H and "decided" not in KO
    rb = got["fish"]["RB"]
    assert rb["hatchery"]["decided"] is rb["wild"]["decided"] and rb["lead"] == "hatchery"
    trout, _ = _mamquam()
    assert rb["hatchery"]["decided"]["steps"] == trout["steps"]
    assert rb["hatchery"]["decided"]["answer"] == "Keep up to 2 a day here, hatchery only."
    assert got["fish"]["KO"]["hatchery"]["decided"]["answer"] == "Release every one here." and got["fish"]["KO"]["wild"] is None
    again = DS.with_rows_decided(frame, rule, MAMQUAM, memo)
    assert again["fish"]["RB"]["hatchery"] is rb["hatchery"]


def test_the_build_stops_naming_the_answer_where_the_check_fails():
    bad = dec("release", 7, (7, "governs", None))
    with pytest.raises(DS.DecidedStepsError, match=r"rows answer RB: RB: step z2::bass"):
        DS.with_rows_decided({"fish": {"RB": {"hatchery": bad, "wild": None, "lead": "hatchery"}}}, rule, CULTUS)


# ------------------------------------------------------------------------------------------- the mini chain, built

def test_the_mini_release_carries_a_checked_flow_on_every_answer_of_both_families(tmp_path_factory):
    """The real build over the invented world (`mini_chain`): every rows-frame answer and every trout row's sheet carries
    `decided` (each was checked as it was built), the same keys on both sides, through the file's own round trip."""
    import json
    from pipeline.deliver.answers import common as C
    from pipeline.deliver.answers import encode as E
    from pipeline.tests import mini_chain
    d = mini_chain.deliver(tmp_path_factory)
    data, _ = C.load_export(d)
    m = E.decode(json.loads((d / "ui-rules-answers.json").read_bytes()), data)
    answers = [a for frames in m.sections["rows"] for f in frames if f for fa in f["fish"].values()
               for a in (fa["hatchery"], fa["wild"]) if a is not None]
    sheets = [r["sheet"] for cells in m.sections["trout"] for c in cells if c for b in c["table"]["boxes"]
              for r in b["rows"]]
    assert answers and sheets
    assert all("decided" in a for a in answers) and all("decided" in s for s in sheets)
    for f in [a["decided"] for a in answers] + [s["decided"] for s in sheets]:
        assert set(f) == {"answer", "steps", "other", "aside"} and f["steps"]
