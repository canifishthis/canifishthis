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
        'case "$2" in view) printf "100\\t%s\\t%s\\t%s\\t%s\\tci: a title\\t%s\\n" "$FAKE_STATE" "$FAKE_PR_HEAD" "$FAKE_BASE" "$FAKE_ARMED" "$FAKE_MERGE_STATE";;\n'
        '  merge) exit "$FAKE_MERGE_RC";; esac\n')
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
                "FAKE_STATE": "OPEN", "FAKE_PR_HEAD": HEAD, "FAKE_MERGE_RC": "0", "FAKE_DIRTY": "", "FAKE_BASE": "main", "FAKE_ARMED": "false",
                "FAKE_MERGE_STATE": "CLEAN",
                "BEFORE_PR_FAKE_GH": str(bin_dir / "gh"), **env,
                "PATH": os.pathsep.join([str(bin_dir), str(title_check_stand_in.bin_dir()), os.environ["PATH"]])}
        got = subprocess.run(["bash", str(ROOT / "scripts/before_pr.sh"), "--enqueue", *args], cwd=ROOT, env=full,
                             capture_output=True, text=True, timeout=60)
        return got, [c for c in calls.read_text().splitlines() if c.startswith("pr merge")]
    return go


OUTAGE = {"CI_OUTAGE": "github is down"}


def test_the_default_arms_the_merge_at_once_and_runs_no_suite(run):
    """(T1493 step 3, G18) CI is the authority: no suite, no guard, the merge armed on the PR's head."""
    got, merges = run("1 1", BEFORE_PR_SELFTEST_GUARDS="1")        # suites and guards that would FAIL are never run
    assert got.returncode == 0, got.stderr
    assert merges == [f"pr merge 100 --merge --auto --match-head-commit {HEAD}"]
    assert "selftest" not in got.stdout and "full gate" not in got.stdout
    assert got.stdout.strip().splitlines()[-1].startswith(
        f"before-pr: enqueued #100 at {HEAD[:12]}: GitHub merges it when ci ok passes (make why-red PR=100")


def test_a_conflicting_pr_is_refused_naming_make_sync(run):
    got, merges = run(FAKE_MERGE_STATE="DIRTY")
    assert got.returncode == 2 and "make sync" in got.stderr and not merges


def test_ci_outage_runs_the_stand_in_suites_first_and_an_empty_reason_is_refused(run):
    got, merges = run("0 0", **OUTAGE)
    assert got.returncode == 0 and "CI_OUTAGE: github is down" in got.stdout
    assert got.stdout.index("before-pr: the whole app suite") < got.stdout.index("before-pr: PASS") < got.stdout.index("enqueued")
    got, merges = run("1 0", **OUTAGE)
    assert got.returncode == 1 and not merges
    got, merges = run("0 0", CI_OUTAGE="")
    assert got.returncode == 2 and "needs a reason" in got.stderr and not merges


def test_a_pass_enqueues_the_checked_head(run):
    got, merges = run(**OUTAGE)
    assert got.returncode == 0, got.stderr
    assert merges == [f"pr merge 100 --merge --auto --match-head-commit {HEAD}"]
    assert got.stdout.index("before-pr: PASS") < got.stdout.index("before-pr: enqueued #100")


@pytest.mark.parametrize("env, said", [({"FAKE_PR_HEAD": "b" * 40}, "is not the PR's head"),
                                       ({"FAKE_DIRTY": " M x"}, "uncommitted"), ({"FAKE_STATE": "MERGED"}, "not OPEN"),
                                       ({"FAKE_BASE": "release/1.0.0"}, "no merge queue")])
def test_nothing_runs_unless_the_pr_is_open_at_a_clean_head(run, env, said):
    got, merges = run(**env, **OUTAGE)
    assert got.returncode == 2 and said in got.stderr and not merges and "selftest app" not in got.stdout


def test_a_failed_gate_never_enqueues_and_a_refused_merge_fails(run):
    got, merges = run("1 0", **OUTAGE)
    assert got.returncode == 1 and not merges and "before-pr: FAIL" in got.stderr
    got, merges = run(FAKE_MERGE_RC="1", **OUTAGE)
    assert got.returncode == 1 and merges and "NOT enqueued" in got.stderr


def test_the_title_is_the_prs_never_a_second_one(run):
    got, merges = run("0 0", "--title", "ci: other", **OUTAGE)
    assert got.returncode == 2 and not merges


def test_an_armed_auto_merge_is_turned_off_before_the_gate_runs(run, tmp_path):
    got, merges = run("1 0", FAKE_ARMED="true", **OUTAGE)
    assert got.returncode == 1 and merges == ["pr merge 100 --disable-auto"]
    got, merges = run(FAKE_ARMED="true", FAKE_MERGE_RC="1", **OUTAGE)
    assert got.returncode == 2 and "selftest app" not in got.stdout


def test_a_stand_in_never_reaches_the_real_gh(run):
    got, merges = run(BEFORE_PR_FAKE_GH="")
    assert got.returncode == 2 and "is refused with" in got.stderr and not merges


# ── the DEFAULT path (no CI_OUTAGE): the same refusals, and no suite ──────────────────────────────────────────────────

@pytest.mark.parametrize("env, said", [({"FAKE_PR_HEAD": "b" * 40}, "is not the PR's head"),
                                       ({"FAKE_DIRTY": " M x"}, "uncommitted"), ({"FAKE_STATE": "MERGED"}, "not OPEN"),
                                       ({"FAKE_BASE": "release/1.0.0"}, "no merge queue")])
def test_the_default_path_refuses_unless_the_pr_is_open_at_a_clean_head(run, env, said):
    got, merges = run(**env)
    assert got.returncode == 2 and said in got.stderr and not merges


def test_the_default_path_disarms_then_rearms_and_never_arms_after_a_failed_disarm(run):
    got, merges = run(FAKE_ARMED="true")
    assert got.returncode == 0 and merges == ["pr merge 100 --disable-auto",
                                              f"pr merge 100 --merge --auto --match-head-commit {HEAD}"]
    got, merges = run(FAKE_ARMED="true", FAKE_MERGE_RC="1")
    assert got.returncode == 2 and merges == ["pr merge 100 --disable-auto"]


def test_the_default_path_refuses_a_bad_title_and_a_refused_merge_fails(run, tmp_path):
    bad = tmp_path / "bin" / "gh"
    bad.write_text(bad.read_text().replace("ci: a title", "not conventional " + "x" * 120))
    got, merges = run()
    assert got.returncode == 1 and not merges and "title" in got.stderr
    bad.write_text(bad.read_text().replace("not conventional " + "x" * 120, "ci: a title"))
    got, merges = run(FAKE_MERGE_RC="1")
    assert got.returncode == 1 and merges and "NOT enqueued" in got.stderr
