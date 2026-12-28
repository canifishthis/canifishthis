"""T2008: THE AGE-CLOSURE FILE (`pipeline/deliver/age_closed.py`), per section the days it is closed to anglers of an age.

  * only an `angler_closure` whose `closed_to` names an age counts, never one for a residency or a licence;
  * a day counts when the closure speaks at any moment of it;
  * age-closed/1 round-trips, and the app's decoder reads the very bytes this encoder writes (`app/fixtures/age-closed/`);
  * a store with angler closures and no age among them is refused (the field moved), one with none is an empty file.
"""
from __future__ import annotations

import json
import sqlite3
import types

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.deliver import age_closed as A

FIXTURE = REPO_ROOT / "app" / "fixtures" / "age-closed"
AGE = {"type": "angler_closure", "fields": {"closed_to": {"age": ["16_plus"]}}}
ALIEN = {"type": "angler_closure", "fields": {"closed_to": {"residency": ["non_resident_alien"]}}}
RELEASE = {"type": "retention", "fields": {}}


def test_only_a_closure_to_an_age_counts():
    assert [A.names_an_age(r) for r in (AGE, ALIEN, RELEASE, {"type": "angler_closure", "fields": {}})] == \
        [True, False, False, False]


@pytest.mark.parametrize("starts, speaks, spans", [
    ([1], [True], ((1, 366),)),
    ([1], [False], ()),
    ([1, 92, 275], [False, True, False], ((92, 274),)),
    ([1, 92, 275], [True, False, True], ((1, 91), (275, 366))),       # across New Year: two spans
    ([1, 92, 92, 200], [False, False, True, True], ((92, 366),)),     # at some moments of the day only; joined to the next
])
def test_a_keys_days(starts, speaks, spans):
    assert A.key_spans(starts, speaks) == spans


def test_segments_that_do_not_start_the_year_are_refused():
    with pytest.raises(SystemExit, match=r"age-closed: segments \[2\] do not start on day 1 or miss their verdicts"):
        A.key_spans([2], [True])


def _store(rules, verdicts, frames, cells, segs, akeys, sections):
    con = sqlite3.connect(":memory:")
    con.executescript("""CREATE TABLE rule (rix, j); CREATE TABLE ladder_verdict (id, j); CREATE TABLE ladder_frame (id, j);
        CREATE TABLE cell (akey, s, ladder); CREATE TABLE seglist (seg, starts); CREATE TABLE akey (akey, seg);""")
    for table, rows in (("rule", rules), ("ladder_verdict", verdicts), ("ladder_frame", frames)):
        con.executemany(f"INSERT INTO {table} VALUES (?, ?)", [(i, json.dumps(x)) for i, x in enumerate(rows)])
    con.executemany("INSERT INTO cell VALUES (?, ?, ?)", cells)
    con.executemany("INSERT INTO seglist VALUES (?, ?)", [(i, json.dumps(x)) for i, x in enumerate(segs)])
    con.executemany("INSERT INTO akey VALUES (?, ?)", akeys)
    return types.SimpleNamespace(con=con, meta={"section_handles": "0123456789abcdef"},
                                 val=lambda table, j: json.loads(j), section_akeys=lambda: sections)


def test_the_file_is_the_stored_verdicts_of_those_closures():
    # verdict 0 says nothing of the closure (rule 0); 1 has it speaking; 2 has it only "beside" (a part of the day it cannot place)
    verdicts = [[[2], [], [], [], [], []], [[0, 2], [], [], [], [], []], [[1], [0], [], [], [], []]]
    frames = [[0, [[0, 0]]], [0, [[0, 0], [1, 0, 0, 1]]], [2, [[0, 2]]]]   # frame 1: one origin of one fish hears it
    st = _store([AGE, ALIEN, RELEASE], verdicts, frames,
                [(1, 0, 0), (1, 1, 1), (1, 2, 0), (2, 0, 1), (3, 0, 2)], [[1, 92, 275], [1]], [(1, 0), (2, 1), (3, 1)],
                {7: 1, 8: 2, 9: 3, 10: 2})
    assert A.compute(st) == {"handles": "0123456789abcdef", "profiles": [((1, 366),), ((92, 274),)],
                             "sections": {7: 1, 8: 0, 10: 0}}


def test_a_moved_field_is_refused_and_a_book_without_such_closures_is_an_empty_file():
    one = dict(verdicts=[[[0], [], [], [], [], []]], frames=[[0, [[0, 0]]]], cells=[(1, 0, 0)], segs=[[1]], akeys=[(1, 0)],
               sections={7: 1})
    with pytest.raises(SystemExit, match="age-closed: none of the 1 angler closures names an age in fields.closed_to"):
        A.compute(_store([ALIEN], **one))
    assert A.compute(_store([RELEASE], **one)) == {"handles": "0123456789abcdef", "profiles": [], "sections": {}}


def test_the_app_reads_the_bytes_this_writes():
    want = json.loads((FIXTURE / "expected.json").read_text(encoding="utf-8"))
    m = {"handles": want["handles"], "profiles": [tuple(map(tuple, p)) for p in want["profiles"]],
         "sections": {int(s): p for s, p in want["sections"].items()}}
    data = (FIXTURE / "age-closed.bin").read_bytes()
    assert A.encode(m) == data
    assert A.decode(data) == m
    with pytest.raises(ValueError, match="age-closed: 1 trailing bytes"):
        A.decode(data + b"\0")
