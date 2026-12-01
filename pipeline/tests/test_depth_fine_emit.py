"""T1296: the shallow lakes' colour steps reach the app from their one Python source (AGENTS 40)."""
from __future__ import annotations

from pipeline.deliver.tiles import depth_fine
from pipeline.tools.emit import depth_fine as emit


def test_the_app_file_is_the_python_values_and_is_current():
    out = emit.render()
    assert "export const DEPTH_FINE_BELOW_M = 3.1;" in out
    assert "export const DEPTH_FINE_STEPS_M = [0, 0.5, 1, 1.5, 2, 2.5, 3] as const;" in out
    assert (depth_fine.FINE_BELOW_M, depth_fine.FINE_STEPS_M) == (3.1, (0, 0.5, 1, 1.5, 2, 2.5, 3))
    assert emit.main(["--check"]) == 0


def test_a_changed_step_makes_the_committed_file_stale(monkeypatch):
    monkeypatch.setattr(emit, "FINE_STEPS_M", (0, 1, 2, 3))
    assert emit.main(["--check"]) == 1
