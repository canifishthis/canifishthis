"""(T1530 N2) The keeping engine remembers what an empty basket answers (`can_keep((), f)`), its lengths and its fish
lists: each is a pure function of the engine, so the remembered answer is the plain one. Held on random cap systems
(every fish asked both ways), on the region 2 fixture's cards, and on the whole card gate over the mini chain's shipped
answers (the gate's report with the memo is the report without it)."""
from __future__ import annotations

import random

import pytest

from pipeline.deliver.answers import card_check as CC
from pipeline.deliver.answers import engine as EN
from pipeline.tests import answers28_fixture as F
from pipeline.tests.test_answers_28_card_solver import SPECIES, _system


def _plain(monkeypatch):
    """The engine without the memo: every call worked out again."""
    monkeypatch.setattr(EN.Engine, "can_keep", EN.Engine._can_keep)
    monkeypatch.setattr(EN.Engine, "lengths", EN.Engine._lengths_now)
    monkeypatch.setattr(EN.Engine, "fish", lambda self, species, places=("here",), origins=("hatchery", "wild"):
                        self._fish_now(tuple(species), tuple(places), tuple(origins)))


def test_the_memo_answers_as_the_plain_call_on_random_cap_systems():
    rng = random.Random(1530)
    asked = kept = 0
    for _ in range(300):
        P = _system(rng)
        E = EN.Engine(P, P.cands[0].key, frozenset(r.key for r in P.cands if rng.random() < 0.3))
        for _round in range(2):                                    # the second round reads the memo
            assert E.lengths() == E._lengths_now()
            for places in (("here",), ("stream", "lake"), EN.PLACES):
                sp = rng.sample(SPECIES, rng.randint(1, 3))
                got = E.fish(sp, places)
                assert got == E._fish_now(tuple(sp), places, ("hatchery", "wild"))
                got.append(("XX", "wild", 1.0, "here"))           # a caller's copy: the memo is not touched
                assert ("XX", "wild", 1.0, "here") not in E.fish(sp, places)
            for f in E._fish_now(SPECIES, EN.PLACES, ("hatchery", "wild", "none")) + [
                    (S, o, L, p) for S in SPECIES for o in ("hatchery", "wild") for L in E.lengths() for p in EN.PLACES]:
                a, b = E.can_keep((), f), E._can_keep((), f)
                assert a == b and E.can_keep([], f) == b
                asked += 1
                kept += a
    assert asked > 10_000 and 0 < kept < asked


def test_the_fixture_cards_check_the_same_without_the_memo(monkeypatch):
    def run():
        out = []
        for w in (F.VEDDER, F.STREAM, F.LAKE):
            for md in ((10, 10), (7, 15), (5, 15), (6, 15)):
                o, P = F.card(w, md)
                out.append(CC.check_card(P, o))
        return out
    memo = run()
    _plain(monkeypatch)
    assert run() == memo


def test_the_gate_on_the_mini_chains_answers_is_the_same_without_the_memo(tmp_path_factory, monkeypatch):
    from pipeline.tests import mini_chain
    d = mini_chain.deliver(tmp_path_factory)

    def gate():
        got = CC.check_shipped(str(d / "bundle.sqlite"), d, log=lambda *a, **k: None)
        return CC.stamp_of(got), got
    memo = gate()
    assert memo[1]["keys_checked"] > 0
    _plain(monkeypatch)
    assert gate() == memo
