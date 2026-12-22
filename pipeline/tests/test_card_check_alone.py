"""T1716: THE CARD GATE PROVES THE ROWS THAT STAND ALONE.

`card_check.check_model` read only rows with a `group`. A fish with a row of its own (kokanee, perch, burbot, crayfish) has
none, so a wrong number on it passed with 0 problems (bug hunt, r7-gates-2). Each such row is now held against the engine.
Anchor (a) of the test rules: the mini chain's own bundle and answers (`mini_chain`), one shipped row changed at a time.
"""
from __future__ import annotations

import copy
import json

import pytest

from pipeline.deliver.answers import card_check as CC
from pipeline.deliver.answers import encode as E
from pipeline.deliver.calendar import day_of
from pipeline.tests import mini_chain

SILENT = {"log": lambda *_: None}


class Chain:
    def __init__(self, tmp_path_factory):
        d = mini_chain.deliver(tmp_path_factory)
        self.bundle = str(d / "bundle.sqlite")
        self.data = json.loads((d / "ui-rules-export.json").read_bytes())
        self.model = E.decode(json.loads((d / "ui-rules-answers.json").read_bytes()), self.data)

    def lone(self, fish: str):
        """(key, segment, row index, month and day) of the first kept row of `fish` that no group holds."""
        for k in range(len(self.model.keys)):
            for md in CC.DATES:
                s = E.segment_index(self.model.segments[k], day_of(md))
                for i, r in enumerate(self.model.sections["rows"][k][s]["rows"]):
                    if r["members"] == [fish] and r["kind"] == "keep" and not r.get("group"):
                        return k, s, i, md
        raise AssertionError(f"the mini world keeps no {fish} on a row of its own")

    def prove(self, k: int, s: int, i: int, md, **change) -> list:
        """The gate's problems on that date with the row's fields changed."""
        m = copy.copy(self.model)
        m.sections = {**self.model.sections, "rows": list(self.model.sections["rows"])}
        m.sections["rows"][k] = copy.deepcopy(m.sections["rows"][k])
        m.sections["rows"][k][s]["rows"][i].update(change)
        return CC.check_model(m, self.bundle, self.data, dates=[md], keys=[k], **SILENT)["problems"]


@pytest.fixture(scope="module")
def chain(tmp_path_factory):
    return Chain(tmp_path_factory)


def test_the_answers_as_built_are_proved_and_their_lone_rows_are_counted(chain):
    got = CC.check_model(chain.model, chain.bundle, chain.data, **SILENT)
    assert got["problems"] == []
    assert got["alone"] > 0


@pytest.mark.parametrize("change, says", [
    ({"daily": 6}, "KO: the row says 6 a day, the rules let 5 be kept"),
    ({"daily": 4}, "KO: the row says 4 a day, the rules let 5 or more be kept"),
    ({"kind": "no_limit", "daily": None}, "KO: the row says no daily limit, the rules let 5 be kept"),
    ({"kind": "closed", "daily": None}, "KO: the row says 0 a day, the rules let 1 or more be kept"),
    ({"kind": "release", "daily": None}, "KO: the row says 0 a day, the rules let 1 or more be kept"),
])
def test_a_wrong_number_on_a_kokanee_row_is_reported(chain, change, says):
    k, s, i, md = chain.lone("KO")
    assert chain.prove(k, s, i, md) == []
    assert chain.prove(k, s, i, md, **change) == [f"key {k} ({md[0]:02d}-{md[1]:02d}): {says}"]


def test_a_closed_fish_said_to_be_kept_is_reported(chain):
    """The other way round, the dangerous one: the rules close the fish, the row says keep 5."""
    for k in range(len(chain.model.keys)):
        for md in CC.DATES:
            s = E.segment_index(chain.model.segments[k], day_of(md))
            for i, r in enumerate(chain.model.sections["rows"][k][s]["rows"]):
                if r["kind"] in ("closed", "release") and r["members"]:
                    fish = ", ".join(r["members"])
                    assert chain.prove(k, s, i, md, kind="keep", daily=5) == [
                        f"key {k} ({md[0]:02d}-{md[1]:02d}): {fish}: the row says 5 a day, the rules let 0 be kept"]
                    return
    raise AssertionError("the mini world closes no fish")
