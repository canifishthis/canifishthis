"""(T1538) the atlas build freezes the garbage collector once the graph is built (`build._freeze_gc`) and unfreezes
it when `main` ends, whether it ends well or fails: a caller that runs `main` in-process gets its collector back."""
from __future__ import annotations

import gc

import pytest

from pipeline.atlas import build


@pytest.fixture
def steps(monkeypatch):
    """`main` with every step stubbed: records the freeze count each step sees."""
    seen: dict[str, int] = {}

    class _Fwa:
        def __init__(self, *_a, **_k):
            pass

    monkeypatch.setattr(build, "FWADataAccessor", _Fwa)
    monkeypatch.setattr(build, "source_tree", lambda _s: None)
    monkeypatch.setattr(build, "_refuse_promoted", lambda _a: None)
    monkeypatch.setattr(build, "_bbox", lambda _a, _f: None)
    from pipeline.atlas import inputs
    monkeypatch.setattr(inputs, "digests", lambda _p: {})
    monkeypatch.setattr(inputs, "build_paths", lambda _a: [])
    monkeypatch.setattr(inputs, "git_state", lambda: None)
    monkeypatch.setattr(inputs, "clear_complete", lambda _o: None)
    monkeypatch.setattr(inputs, "record_code", lambda *_a: {"unrecorded": "test"})
    monkeypatch.setattr(inputs, "write_complete", lambda *_a: None)
    for name in ("load_fwa", "build_graph", "add_waters", "gauge_cuts", "prune_graph", "sectionize",
                 "build_registry", "write_graph", "write_sidecars"):
        monkeypatch.setattr(build, name, lambda _b, name=name: seen.__setitem__(name, gc.get_freeze_count()))
    gc.unfreeze()
    yield seen
    gc.unfreeze()


def test_frozen_from_the_graph_to_the_last_write(steps, tmp_path):
    build.main(["--out", str(tmp_path / "out")])
    assert steps["load_fwa"] == 0 and steps["build_graph"] == 0
    assert all(steps[s] > 0 for s in ("add_waters", "prune_graph", "sectionize", "build_registry", "write_graph",
                                      "write_sidecars"))
    assert gc.get_freeze_count() == 0


def test_a_failed_build_unfreezes(steps, monkeypatch, tmp_path):
    def boom(_b):
        raise RuntimeError("sectionize broke")
    monkeypatch.setattr(build, "sectionize", boom)
    with pytest.raises(RuntimeError, match="sectionize broke"):
        build.main(["--out", str(tmp_path / "out")])
    assert gc.get_freeze_count() == 0


def test_freeze_off_leaves_the_collector(steps, monkeypatch, tmp_path):
    monkeypatch.setattr(build, "FREEZE_GC", False)
    build.main(["--out", str(tmp_path / "out")])
    assert steps["sectionize"] == 0
