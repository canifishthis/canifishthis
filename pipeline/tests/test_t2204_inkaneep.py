"""T2204 (owner 2027-01-02, "yes fix the name if we are SURE"): the stocking name Inkaneep is Water Dog Lake's, by the 1957 survey
(EcoCat 35734). It stood on a nameless pond of Inkaneep Creek: the name kept the pond a lake of its own, open while its creek
is closed (`flowing.fold_widening_ponds` folds only a nameless one)."""
from __future__ import annotations

import json

from pipeline.tests import under_test

CREEK_POND = "329461300"
WATER_DOG = "329459288"


def _names(wbk: str) -> list[dict]:
    rows = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    return [n for r in rows if wbk in (r["target"].get("wbks") or []) for n in r["names"]]


def test_the_pond_on_inkaneep_creek_has_no_name_of_its_own():
    assert _names(CREEK_POND) == []


def test_inkaneep_finds_water_dog_lake_and_is_not_its_shown_name():
    got = [n for n in _names(WATER_DOG) if n["name"].casefold() == "inkaneep"]
    assert len(got) == 1 and not got[0].get("display")
    assert got[0]["source"] == "stocking"
