"""(T1493 / T1265 1, T1300 B) the review backend and its tests start git by posix_spawn, never fork: with PROJ loaded,
a forked child crashed before exec on macOS (`pipeline/common/git_spawn.py`)."""
from __future__ import annotations

import ast
import subprocess
from pathlib import Path

import pytest

from pipeline.common import git_spawn

ROOT = Path(__file__).resolve().parents[2]
#: the files whose git calls ran in the crashing process (the review app and its write-through tests)
CALLERS = ("pipeline/regs/review/apply.py", "pipeline/regs/review/apply_proposals.py",
           "pipeline/regs/review/commit_marks.py", "pipeline/tests/test_review_write_through.py")


@pytest.fixture()
def no_fork(monkeypatch):
    """subprocess's fork path refuses: a call that would fork raises instead"""
    def refuse(*a, **k):
        raise AssertionError("forked")
    monkeypatch.setattr(subprocess, "_fork_exec", refuse)


def test_git_runs_without_fork(no_fork, tmp_path):
    got = git_spawn.git(tmp_path, "init", "-q", check=True)
    assert got.returncode == 0 and (tmp_path / ".git").is_dir()
    assert git_spawn.git(tmp_path, "rev-parse", "--is-inside-work-tree").stdout.strip() == "true"


def test_the_refusal_is_real(no_fork, tmp_path):
    # mutation pin: the old call shape (a bare "git", cwd=) forks, and the fixture catches it
    with pytest.raises(AssertionError, match="forked"):
        subprocess.run(["git", "init", "-q"], cwd=tmp_path, capture_output=True)


@pytest.mark.parametrize("rel", CALLERS)
def test_no_git_call_forks_in_the_review_backend(rel):
    tree = ast.parse((ROOT / rel).read_text(encoding="utf-8"))
    bad = [n.lineno for n in ast.walk(tree) if isinstance(n, ast.Call) and ast.unparse(n.func) in (
        "subprocess.run", "subprocess.check_output", "subprocess.Popen", "subprocess.call", "subprocess.check_call")
        and n.args and isinstance(n.args[0], ast.List) and n.args[0].elts
        and isinstance(n.args[0].elts[0], ast.Constant) and n.args[0].elts[0].value == "git"]
    assert bad == [], f"{rel}: git started by fork at lines {bad}: use pipeline.common.git_spawn.git"
