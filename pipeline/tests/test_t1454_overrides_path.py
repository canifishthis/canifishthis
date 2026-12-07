"""T1454: the book-name overrides path follows the curated root at CALL time.

A module constant fixed it at first import, so a process whose curated root moved afterwards (the review app's
sandbox, a test's `curated_root`) read the other tree's file: run after `test_dfo_closures.py`, two
`test_dfo_salmon.py` tests read a sandbox copy.
"""
from __future__ import annotations

import importlib

from pipeline.common.curated import CURATED


def test_the_overrides_path_follows_a_root_that_moves_after_import(tmp_path, monkeypatch):
    from pipeline.tests.conftest import curated_root
    import pipeline.atlas.reach.covered as covered

    before = covered.default_overrides()
    assert before == CURATED.regulations.book_name_links

    root = curated_root(monkeypatch, tmp_path / "curated")
    after = covered.default_overrides()
    assert after == CURATED.regulations.book_name_links
    assert after != before
    assert after.resolve().is_relative_to(root.resolve())


def test_a_fresh_import_under_a_sandbox_does_not_pin_the_sandbox(tmp_path, monkeypatch):
    """The order that broke: the FIRST import happens under a sandbox root, then the root goes back."""
    from pipeline.tests.conftest import curated_root
    import pipeline.atlas.reach.covered as covered

    with monkeypatch.context() as mp:
        curated_root(mp, tmp_path / "curated")
        importlib.reload(covered)
        assert covered.default_overrides().resolve().is_relative_to((tmp_path / "curated").resolve())
    # the root is back to this process's own tree: the module must follow it, not the tree it was loaded under
    assert covered.default_overrides() == CURATED.regulations.book_name_links
    assert not covered.default_overrides().resolve().is_relative_to((tmp_path / "curated").resolve())
    importlib.reload(covered)


def test_no_module_holds_the_overrides_path_as_a_constant():
    import pipeline.atlas.reach.covered as covered
    from pathlib import Path

    pinned = [k for k, v in vars(covered).items()
              if isinstance(v, Path) or (isinstance(v, str) and v.endswith("book_name_links.json"))]
    assert pinned == [], f"covered.py holds a path fixed at import: {pinned}"
