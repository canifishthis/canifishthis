"""T556 / T676 / T759: THE DFO PARITY VECTORS' MUTATION TESTS: each change on the Python side alone fails the check.

(T1493 A2) Moved whole from test_dfo_vectors.py (the full check stays there), so CI's workers run the two files side
by side; the assertions are the same. The stand-in fixture is `dfo_vectors_stand_in.live_as_committed`.
"""
from __future__ import annotations

from pipeline.regs.dfo_salmon import locations as LOC
from pipeline.tests.dfo_vectors_stand_in import committed, live_as_committed  # noqa: F401  (a fixture)
from pipeline.tools.emit import dfo_vectors as E


def test_the_committed_live_part_stands_in_whole(live_as_committed):
    assert E.main(["--check"]) == 0


def test_a_synonym_added_on_the_python_side_only_fails_the_check(monkeypatch, capsys, live_as_committed):
    """The ticket's example (a synonym edited on one side): every place printing it is re-keyed here; the worker would
    still mint the old key, and its rows would fall to unplaced."""
    monkeypatch.setattr(LOC, "_SYNONYMS", [(r"\bhwy\.?\b", "road"), *LOC._SYNONYMS])
    assert E.main(["--check"]) == 1
    assert "is stale" in capsys.readouterr().err
    before = {c["fingerprint"] for c in committed()["text"]}
    assert {c["fingerprint"] for c in E.build()["text"]} != before


def test_a_row_typed_differently_fails_the_check(monkeypatch, live_as_committed):
    from pipeline.regs.dfo_salmon import typed as T
    monkeypatch.setattr(T, "TBD", "DFO will say later")
    assert E.main(["--check"]) == 1


def test_a_missing_file_is_stale_never_passed(monkeypatch, tmp_path, live_as_committed):
    monkeypatch.setattr(E, "OUT", tmp_path / "absent.json")
    assert E.main(["--check"]) == 1


def test_t676_a_reconcile_change_on_the_python_side_only_fails_the_check(monkeypatch, live_as_committed):
    from pipeline.regs.dfo_salmon import entries as ENT
    monkeypatch.setattr(ENT, "PAGE_DEFAULT", "no-such-kind")   # the T349 guard dropped: the page default goes dormant
    assert E.main(["--check"]) == 1


def test_t676_a_header_change_on_the_python_side_only_fails_the_check(monkeypatch, live_as_committed):
    from pipeline.regs.dfo_salmon import header as H
    monkeypatch.setattr(H, "digest", lambda notes: "0" * 64)
    assert E.main(["--check"]) == 1


def test_t676_a_date_reader_change_on_the_python_side_only_fails_the_check(monkeypatch, live_as_committed):
    from pipeline.regs.dfo_salmon import dates as D
    monkeypatch.setattr(D, "_FULL", [*D._FULL[:8], "sept", *D._FULL[9:]])   # "September" spelled only as "sept"
    assert E.main(["--check"]) == 1
