"""A CLASSIFIED WATER'S LICENCE AND STAMP, BY DAY: which licence requirements hold on an invented stream in and out of its
classified dates. The bundle is the real schema with invented records, in memory; no data.

MUTATION: `designations_in_force` keeping the days `in_force(…) == "no"` turns summer and winter round (a licence in January,
none in July); `requirements_in_force` without the `continue` after `waived[key] = waivers` says a waived stamp is needed.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest

from pipeline.deliver import bundle
from pipeline.deliver.bundle import read as R

STREAM, OTHER = 1, 2
LICENCE, STAMP = "zp:steelhead#classified_licence", "zp:steelhead#steelhead_stamp"
UNIT = "r9:river#river"
JUN_10, JUN_11, JUL_20, OCT_31, NOV_1, JAN_15 = (6, 10), (6, 11), (7, 20), (10, 31), (11, 1), (1, 15)


def _row(db, table: str, key: str, id_column: str, placement: str, record: dict, **columns) -> None:
    entry, name = key.split("#")
    row = {"entry_id": entry, id_column: name, "placement": placement, "label": "", "parts": "{}", "verbatim": "",
           "record": json.dumps(record), **columns}
    db.execute(f"INSERT INTO {table} ({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", tuple(row.values()))


def _bundle(waives_the_stamp: bool) -> sqlite3.Connection:
    """Two streams: `STREAM` is a Class II water June 11-October 31, `OTHER` is not classified."""
    db = sqlite3.connect(":memory:")
    db.executescript((Path(bundle.__file__).parent / "schema.sql").read_text(encoding="utf-8"))
    for ord_, sid in enumerate((STREAM, OTHER)):
        db.execute("INSERT INTO item (ord, item_id, name, kind) VALUES (?, ?, 'Test River', 'stream')", (ord_, f"test:{sid}"))
        db.execute("INSERT INTO item_section VALUES (?, ?)", (ord_, sid))
    unit = {"classified": "II", "unit": "river", "unit_name": "Test River", "verbatim": "Class II water June 11-Oct 31",
            "extents": [{"op": "whole"}],
            "when": {"dates": [{"from_month": 6, "from_day": 11, "to_month": 10, "to_day": 31}]}}
    if waives_the_stamp:
        unit["steelhead_stamp_waived"] = {"verbatim": "Steelhead Stamp not required"}
    _row(db, "designation", UNIT, "designation_id", "sections", {"id": "river", **unit}, classified="II", unit="river",
         unit_name="Test River")
    db.execute("INSERT INTO section_licensing VALUES (?, 0)", (STREAM,))
    db.execute("INSERT INTO licensing_set VALUES (0, 'designation', 'r9:river', 'river', 'reach')")
    _row(db, "requirement", LICENCE, "req_id", "on_designation", {"on": "classified_period", "water": "stream"})
    _row(db, "requirement", STAMP, "req_id", "province", {"waived_where": "steelhead_stamp_waived"})
    return db


@pytest.mark.parametrize("day, classified", [(JAN_15, False), (JUN_10, False), (JUN_11, True), (JUL_20, True), (OCT_31, True),
                                             (NOV_1, False)])
def test_the_classified_licence_holds_on_its_dates_and_no_others(day, classified):
    db = _bundle(waives_the_stamp=False)
    assert [f"{d['entry_id']}#{d['id']}" for d in R.designations_in_force(db, STREAM, day)] == ([UNIT] if classified else [])
    assert R.requirements_in_force(db, STREAM, day)["holds"] == \
        {**({LICENCE: "on_designation"} if classified else {}), STAMP: "province"}
    assert R.requirements_in_force(db, OTHER, day)["holds"] == {STAMP: "province"}


@pytest.mark.parametrize("day, sid, holds, waived", [
    (JUL_20, STREAM, {LICENCE: "on_designation"}, {STAMP: [UNIT]}),
    (JAN_15, STREAM, {STAMP: "province"}, {}),
    (JUL_20, OTHER, {STAMP: "province"}, {}),
])
def test_a_waived_steelhead_stamp_is_never_also_needed(day, sid, holds, waived):
    got = R.requirements_in_force(_bundle(waives_the_stamp=True), sid, day)
    assert (got["holds"], got["waived"]) == (holds, waived)
