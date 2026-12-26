"""T1913 (owner 2026-12-24, q-charts-14: yes, "Makes sure they are added like other lakes"): four ponds that have a provincial
depth chart. The Atlas draws all four, so each is a NAME on the Atlas's own lake (as T1296 J), never a second shape."""
from __future__ import annotations

import json

from pipeline.tests import under_test

#: the lake's key -> (its shown name, its chart)
NAMED_BY_CHART = {"329676604": ("Shaw Lake", "00265001"), "329676763": ("Kingswood Pond", "00091101"),
                  "329533184": ("Marie Lake", "00265901")}
SHERWOOD = "329676629"                                       # named since before T1913
OTHER_KINGSWOOD = "329676418"                                # 1.6 ha, the Province's list puts the name there


def _variants() -> dict[str, list[dict]]:
    rows = json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8"))
    out: dict[str, list[dict]] = {}
    for r in rows:
        for w in r["target"].get("wbks") or []:
            out.setdefault(w, []).extend(r["names"])
    return out


def test_each_pond_is_named_by_its_chart_and_shown_by_that_name():
    v = _variants()
    got = {w: [(n["name"], n["source"], n["display"], n["source_ref"]) for n in v.get(w, [])] for w in NAMED_BY_CHART}
    assert got == {w: [(name, "bathymetry", True,
                        f"https://a100.gov.bc.ca/pub/fidq/downloadBathymetricMap.do?filename={chart}.pdf")]
                   for w, (name, chart) in NAMED_BY_CHART.items()}
    assert [n["name"] for n in v[SHERWOOD]] == ["SHERWOOD POND"]


def test_the_kingswood_name_stays_off_the_bigger_pond_a_kilometre_east():
    assert OTHER_KINGSWOOD not in _variants()


def test_no_pond_is_drawn_a_second_time_as_an_added_lake():
    feats = json.loads(under_test.curated().waters.added_lakes.read_text(encoding="utf-8"))["features"]
    names = {f["properties"]["name"].casefold() for f in feats}
    assert not names & {"shaw lake", "kingswood pond", "marie lake", "sherwood pond"}
