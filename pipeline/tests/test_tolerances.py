"""Tolerances that must agree are declared once (plan 2.10): `pipeline/common/tolerances.py`.

Pins the values (unchanged from the copies they replaced), that every former copy IS the shared value, that no
former home declares its own literal again, that no module gives a shared NAME another meaning (T560 item 8), and
`at_cut`'s edge. No data.
"""

from __future__ import annotations

import ast
import importlib
import re
from pathlib import Path

import pytest

from pipeline.common import tolerances as T

ROOT = Path(__file__).resolve().parents[2]

#: (module, its name for it, the shared name)
COPIES = [
    ("pipeline.atlas.splits.sectionizer", "SAME_PLACE_M", "SAME_PLACE_M"),
    ("pipeline.atlas.splits.clean_cut", "SAME_PLACE_M", "SAME_PLACE_M"),
    ("pipeline.atlas.splits.sliver_gate", "SLIVER_M", "SLIVER_M"),
    ("pipeline.atlas.splits.sectionizer", "AUTHORED_MERGE_M", "SLIVER_M"),
    ("pipeline.atlas.splits.sectionizer", "SAME_SPOT_M", "AT_CUT_M"),
    ("pipeline.atlas.splits.clean_cut", "DIP_M", "SLIVER_M"),
    ("pipeline.atlas.splits.clean_cut", "EDGE_M", "AREA_EDGE_M"),
    ("pipeline.atlas.splits.clean_cut", "MIN_PIECE_M", "AREA_MIN_PIECE_M"),
    ("pipeline.atlas.splits.area_cut_gate", "DEEP_M", "SLIVER_M"),
    ("pipeline.atlas.splits.area_cut_gate", "FLOOR_SLACK_M", "AT_CUT_M"),
    ("pipeline.atlas.splits.area_cut_gate", "RUN_WHOLLY_INSIDE_M", "RUN_WHOLLY_INSIDE_M"),
    ("pipeline.atlas.reach.extent", "WATERSHED_AT_CUT_M", "WATERSHED_AT_CUT_M"),
    ("pipeline.deliver.bundle.spans", "_AT_M", "AT_CUT_M"),
    ("pipeline.deliver.bundle.topology", "TOUCH_M", "TOUCH_M"),
    ("pipeline.tools.audit.water_map_export", "TOUCH_M", "TOUCH_M"),
    ("pipeline.atlas.graph.tributaries", "CONFLUENCE_NEAR_M", "CONFLUENCE_NEAR_M"),
    ("pipeline.deliver.bundle.continuation", "STUB_M", "STUB_M"),
    ("pipeline.deliver.bundle.continuation", "CONFLUENCE_M", "CONFLUENCE_M"),
    ("pipeline.deliver.bundle.continuation", "OWN_M", "OWN_M"),
    # T560 item 8
    ("pipeline.atlas.splits.anchors", "SAME_ENTRY_M", "SLIVER_M"),
    ("pipeline.atlas.splits.braid_sweep", "_SELF_M", "SLIVER_M"),
    ("pipeline.atlas.splits.coast", "END_M", "SLIVER_M"),
    ("pipeline.regs.review.marks", "SAME_CUT_M", "SAME_PROPOSED_CUT_M"),
    ("pipeline.regs.review.proposals", "TIDAL_REUSE_M", "REUSE_CUT_M"),
    ("pipeline.regs.dfo_salmon.suggest", "REUSE_CUT_M", "REUSE_CUT_M"),
    ("pipeline.atlas.splits.sectionizer", "PROPOSAL_M", "REANCHOR_OFFER_M"),
]


def test_the_values_are_the_ones_the_copies_held():
    assert (T.SAME_PLACE_M, T.SLIVER_M, T.AT_CUT_M, T.WATERSHED_AT_CUT_M, T.TOUCH_M) == (1e-6, 5.0, 1.0, 5.0, 60.0)
    assert (T.CONFLUENCE_NEAR_M, T.STUB_M, T.CONFLUENCE_M, T.OWN_M) == (150.0, 100.0, 200.0, 1000.0)
    # T1199 (owner 2026-11-26, rule C2 at 50 / 100): new, not a former copy
    assert (T.AREA_EDGE_M, T.AREA_MIN_PIECE_M, T.RUN_WHOLLY_INSIDE_M) == (50.0, 100.0, 0.5)
    # T560 item 8: "the same cut", three questions
    assert (T.SAME_PROPOSED_CUT_M, T.REUSE_CUT_M, T.REANCHOR_OFFER_M) == (10.0, 25.0, 25.0)


@pytest.mark.parametrize("module,name,shared", COPIES)
def test_every_former_copy_is_the_shared_value(module, name, shared):
    assert getattr(importlib.import_module(module), name) == getattr(T, shared)


@pytest.mark.parametrize("module,name,shared", COPIES)
def test_no_former_home_declares_a_literal_again(module, name, shared):
    src = (ROOT / (module.replace(".", "/") + ".py")).read_text(encoding="utf-8")
    assert not re.search(rf"^{re.escape(name)}\s*=\s*[\d.]", src, re.M), f"{module}.{name} is a literal again"


def number_bindings(src: str) -> dict[str, float]:
    """Module-level `NAME = <number>` (or `NAME: float = <number>`) bindings of a module."""
    out = {}
    for n in ast.parse(src).body:
        targets = n.targets if isinstance(n, ast.Assign) else [n.target] if isinstance(n, ast.AnnAssign) else []
        v = getattr(n, "value", None)
        if isinstance(v, ast.UnaryOp) and isinstance(v.op, ast.USub):
            v = v.operand
        if isinstance(v, ast.Constant) and isinstance(v.value, (int, float)) and not isinstance(v.value, bool):
            out.update({t.id: v.value for t in targets if isinstance(t, ast.Name)})
    return out


def test_no_module_gives_a_shared_name_its_own_number():
    """(T560 item 8) A module-level `TOUCH_M = 1.0` beside the shared `TOUCH_M = 60` reads as the same tolerance and is
    not: a shared name is the shared value (import it) or the module names its own question (`ENDS_MEET_M`)."""
    shared = {n for n in vars(T) if n.isupper() and n.endswith("_M")}
    bad = []
    for p in sorted((ROOT / "pipeline").rglob("*.py")):
        rel = p.relative_to(ROOT).as_posix()
        if "/tests/" in rel or p.name == "tolerances.py":
            continue
        bad += [f"{rel}: {k}" for k in sorted(number_bindings(p.read_text(encoding="utf-8")).keys() & shared)]
    assert bad == [], "a shared tolerance name bound to a number of its own: import it or rename the local one"


def test_mutation_the_name_guard_sees_a_literal():
    assert number_bindings("TOUCH_M = 1.0\nX: float = 2\nY = _tol.TOUCH_M\n") == {"TOUCH_M": 1.0, "X": 2}


def test_at_cut_is_strictly_closer_than_the_tolerance():
    assert T.at_cut(10.0, 10.0) and T.at_cut(10.0, 10.999) and T.at_cut(10.999, 10.0)
    assert not T.at_cut(10.0, 11.0) and not T.at_cut(11.0, 10.0)
    assert T.at_cut(0.0, 4.9, tol_m=5.0) and not T.at_cut(0.0, 5.0, tol_m=5.0)
