"""(T1493 step 1) the pytest quarantine (`quarantine.py`): guard 14's tests refused, the ticket claimed and open, the
mark turned into a non-strict xfail naming it."""
from __future__ import annotations

from pathlib import Path

import pytest

from pipeline.tests import quarantine as Q


def _repo(tmp_path: Path, claim: bool = True, open_: bool = True) -> Path:
    (tmp_path / "tickets" / "ids").mkdir(parents=True)
    if claim:
        (tmp_path / "tickets" / "ids" / "T9001").write_text("")
    if open_:
        (tmp_path / "tickets" / "T9001-quarantine-x.md").write_text("")
    return tmp_path


class _Item:
    def __init__(self, path: str, *args, **kwargs):
        self.path, self.nodeid, self.added = Path(path), f"{path}::test_x", []
        self._mark = pytest.mark.quarantine(*args, **kwargs).mark if (args or kwargs) else None

    def get_closest_marker(self, name):
        return self._mark if name == "quarantine" else None

    def add_marker(self, m):
        self.added.append(m.mark)


@pytest.mark.parametrize("path", ["pipeline/tests/test_answers_26.py", "pipeline/tests/test_dfo_wording.py",
                                  "pipeline/tests/test_dfo_vectors.py", "pipeline/tests/test_release_follows.py",
                                  "pipeline/tests/test_answers_r16_wording.py", "app/conformance/src/regs/golden.test.ts"])
def test_guard_14_tests_are_never_quarantined(tmp_path, path):
    with pytest.raises(pytest.UsageError, match="guard 14"):
        Q.apply([_Item(path, "T9001")], _repo(tmp_path))


def test_the_ticket_must_be_claimed_and_open(tmp_path):
    assert "not a ticket id" in Q.ticket_problem("1234", _repo(tmp_path))
    assert "no claim" in Q.ticket_problem("T9001", _repo(tmp_path / "a", claim=False))
    assert "not open" in Q.ticket_problem("T9001", _repo(tmp_path / "b", open_=False))
    with pytest.raises(pytest.UsageError, match="no claim"):
        Q.apply([_Item("pipeline/tests/test_x.py", "T9001")], _repo(tmp_path / "c", claim=False))


def test_a_quarantine_becomes_a_non_strict_xfail_naming_its_ticket(tmp_path):
    item, plain = _Item("pipeline/tests/test_flaky.py", "T9001"), _Item("pipeline/tests/test_flaky.py")
    Q.apply([item, plain], _repo(tmp_path))
    (m,) = item.added
    assert m.name == "xfail" and m.kwargs == {"reason": "quarantined T9001", "strict": False}
    assert plain.added == []


def test_the_refused_list_is_one_for_both_sides():
    # the vitest side (app/tools/quarantine.mjs) reads the same JSON
    assert "quarantine-refused.json" in (Q.ROOT / "app/tools/quarantine.mjs").read_text()
    assert set(Q.REFUSED["names"]) >= {"answers", "dfo", "wording", "golden", "follow"}
