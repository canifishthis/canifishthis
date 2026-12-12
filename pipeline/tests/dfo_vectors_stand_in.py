"""(T759, T1493 A2) THE DFO VECTORS' LIVE PART READ FROM THE COMMITTED FILE, for the mutation tests
(test_dfo_vectors_mutations.py). One home, so the two DFO vector test files share it."""
from __future__ import annotations

import json

import pytest

from pipeline.tools.emit import dfo_vectors as E


def committed() -> dict:
    return json.loads(E.OUT.read_text(encoding="utf-8"))


@pytest.fixture
def live_as_committed(monkeypatch):
    """(T759) The vectors' LIVE FEED part read from the committed file instead of re-run. A mutation test (test_dfo_vectors_mutations.py) proves a
    reader the other parts carry (they predate the live part, T676); re-running the live feed (a run per case, each
    twice) in every one of them took the CI tier past its time limit. The live part itself is proven by test_dfo_vectors.py,
    and `test_the_committed_live_part_stands_in_whole` proves this stand-in alone leaves the check passing — so a
    mutation test still fails only by its own change."""
    live = committed()["live"]
    base = {k: v for k, v in live.items() if k not in ("cases", "carry")}
    monkeypatch.setattr(E, "_live", lambda pages, case=None: base if case is None else live["cases"][case["name"]])
    monkeypatch.setattr(E, "_carry_case", lambda: live["carry"])
