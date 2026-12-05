"""(T1429) `before_pr.sh --enqueue`: the open PR joins the merge queue only after a PASS of the very commit that is
its head. `gh` and `git` are stand-ins on PATH; the suites too (BEFORE_PR_SELFTEST)."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.tests import title_check_stand_in

ROOT = Path(REPO_ROOT)
HEAD = "a" * 40


@pytest.fixture
def run(tmp_path):
    bin_dir, calls = tmp_path / "bin", tmp_path / "gh-calls"
    bin_dir.mkdir()
    (bin_dir / "gh").write_text(
        '#!/bin/sh\necho "$*" >>"$FAKE/gh-calls"\n'
        'case "$2" in view) printf "100\\t%s\\t%s\\tci: a title\\n" "$FAKE_STATE" "$FAKE_PR_HEAD";; merge) exit "$FAKE_MERGE_RC";; esac\n')
    # git status / rev-parse answered from the environment; everything else is the real git
    real = subprocess.run(["which", "git"], capture_output=True, text=True, check=True).stdout.strip()
    (bin_dir / "git").write_text(
        '#!/bin/sh\ncase "$1 $2" in\n'
        '  "status --porcelain") printf "%s" "$FAKE_DIRTY";;\n'
        f'  "rev-parse HEAD") echo {HEAD};;\n'
        '  "rev-parse HEAD^{tree}") echo tree1;;\n'
        f'  *) exec {real} "$@";;\nesac\n')
    for f in bin_dir.iterdir():
        f.chmod(0o755)

    def go(codes="0 0", *args, **env):
        calls.write_text("")
        full = {**os.environ, "BEFORE_PR_SELFTEST": codes, "BEFORE_PR_PATHS": "pipeline/x.py", "FAKE": str(tmp_path),
                "FAKE_STATE": "OPEN", "FAKE_PR_HEAD": HEAD, "FAKE_MERGE_RC": "0", "FAKE_DIRTY": "", **env,
                "PATH": os.pathsep.join([str(bin_dir), str(title_check_stand_in.bin_dir()), os.environ["PATH"]])}
        got = subprocess.run(["bash", str(ROOT / "scripts/before_pr.sh"), "--enqueue", *args], cwd=ROOT, env=full,
                             capture_output=True, text=True, timeout=60)
        return got, [c for c in calls.read_text().splitlines() if c.startswith("pr merge")]
    return go


def test_a_pass_enqueues_the_checked_head(run):
    got, merges = run()
    assert got.returncode == 0, got.stderr
    assert merges == [f"pr merge 100 --merge --auto --match-head-commit {HEAD}"]
    assert got.stdout.index("before-pr: PASS") < got.stdout.index("before-pr: enqueued #100")


@pytest.mark.parametrize("env, said", [({"FAKE_PR_HEAD": "b" * 40}, "is not the PR's head"),
                                       ({"FAKE_DIRTY": " M x"}, "uncommitted"), ({"FAKE_STATE": "MERGED"}, "not OPEN")])
def test_nothing_runs_unless_the_pr_is_open_at_a_clean_head(run, env, said):
    got, merges = run(**env)
    assert got.returncode == 2 and said in got.stderr and not merges and "selftest app" not in got.stdout


def test_a_failed_gate_never_enqueues_and_a_refused_merge_fails(run):
    got, merges = run("1 0")
    assert got.returncode == 1 and not merges and "before-pr: FAIL" in got.stderr
    got, merges = run(FAKE_MERGE_RC="1")
    assert got.returncode == 1 and merges and "NOT enqueued" in got.stderr


def test_the_title_is_the_prs_never_a_second_one(run):
    got, merges = run("0 0", "--title", "ci: other")
    assert got.returncode == 2 and not merges
