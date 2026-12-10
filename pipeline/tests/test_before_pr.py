"""`scripts/before_pr.sh` (T1041): the whole app suite and the no-data tier, once before the PR, both through heavy.sh,
ending in ONE verdict line with both exit codes. The suites are stood in for (BEFORE_PR_SELFTEST) — each is a real run
of minutes; the commands it runs are pinned from the script's text."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path

from pipeline.common.curated import REPO_ROOT
from pipeline.tests import title_check_stand_in

SCRIPT = Path(REPO_ROOT) / "scripts" / "before_pr.sh"


def title_of(n: int) -> str:
    """A Conventional Commits title of exactly n characters."""
    t = "ci: " + "a" * (n - 4)
    assert len(t) == n
    return t


def _run(codes: str, title: str = "ci: a title", *extra: str, env: dict | None = None) -> subprocess.CompletedProcess:
    # (T1281) a code path stands in for the diff: these tests are about the full gate, whatever this checkout changed
    env = {**os.environ, "BEFORE_PR_SELFTEST": codes, "BEFORE_PR_PATHS": "pipeline/x.py", **(env or {})}
    # the title check's node command is stood in for (pipeline CI has no app/node_modules): title_check_stand_in.py
    env["PATH"] = f"{title_check_stand_in.bin_dir()}{os.pathsep}{env['PATH']}"
    return subprocess.run(["bash", str(SCRIPT), "--title", title, *extra], cwd=REPO_ROOT, env=env,
                          capture_output=True, text=True, timeout=60)


def _fake_gh(tmp_path: Path, pr: str = "265", issue: str = "262", rc: int = 0) -> dict:
    """(T1144) A `gh` on PATH that answers `pr list` / `issue list` with these numbers (or fails with rc): the real gh
    is never called."""
    d = tmp_path / "bin"
    d.mkdir(exist_ok=True)
    gh = d / "gh"
    gh.write_text(f'#!/bin/sh\n[ {rc} -ne 0 ] && {{ echo "gh: no network" >&2; exit {rc}; }}\n'
                  f'case "$1" in pr) echo {pr};; issue) echo {issue};; esac\n')
    gh.chmod(0o755)
    return {"PATH": f"{d}{os.pathsep}{os.environ['PATH']}"}


def test_one_line_with_both_exit_codes_and_a_failure_fails():
    """Mutation: drop either rc from the PASS condition -> the matching FAIL case passes and this fails."""
    ok = _run("0 0", "ci: a title", "--number", "100")
    assert ok.returncode == 0 and ok.stdout.rstrip().splitlines()[-1].startswith(
        "before-pr: PASS (title 11/93 ok, app suite rc=0, pipeline tier rc=0, ")
    for codes, said in (("1 0", "app suite rc=1, pipeline tier rc=0"), ("0 5", "app suite rc=0, pipeline tier rc=5"),
                        ("2 3", "app suite rc=2, pipeline tier rc=3")):
        got = _run(codes, "ci: a title", "--number", "100")
        assert got.returncode == 1, codes
        assert f"before-pr: FAIL ({said}, " in got.stderr, (codes, got.stderr)
        # the failed suite's own output is shown, not only its code
        assert "FAILED (rc=" in got.stdout and "selftest" in got.stdout, codes


def test_it_runs_the_whole_suites_through_heavy_sh():
    text = SCRIPT.read_text()
    # (T1493 A item 4) through the one-rerun tool, as CI's legs: never a plain `vitest run`
    assert ('app_cmd=("${app_env[@]}" bash scripts/heavy.sh "before-pr-app-$here" 30 -- node '
            'app/tools/vitest-rpc-rerun.mjs)') in text
    # (T1384) the app suite takes any free slot unless BEFORE_PR_APP_LOCK pins one
    assert 'else app_env=(env -u HEAVY_LOCK); fi' in text and 'heavy-job-2.lock' not in text
    assert ('tier_cmd=(bash scripts/heavy.sh "before-pr-tier-$here" 30 -- bash scripts/pytest-chunked.sh --jobs 3 -- -q -m '
            '"$markers")') in text
    assert "markers=$(no_data_markers) || exit 1" in text            # CI's own marker expression
    assert os.access(SCRIPT, os.X_OK)


def test_the_app_suite_takes_a_third_of_the_cores_fewer_under_load():
    """(T1041) with cores - 1 workers the whole suite exited 1 with every test passed when other lanes shared the Mac
    ("[vitest-worker]: Timeout calling onTaskUpdate", L21/L22/L23 2026-11-23). (T1493 B1) half the cores did the same with
    two gates side by side: a third, and fewer under load (cores minus the 1-minute load average, at least 2). CI keeps its
    2. Mutation: back to the default (`{}` off CI) -> fails."""
    text = (Path(REPO_ROOT) / "app" / "vitest.config.ts").read_text()
    assert "maxWorkers: workers()," in text and "if (process.env.CI) return 2;" in text
    assert "return Math.min(Math.max(2, Math.floor(cores / 3)), Math.max(2, Math.floor(cores - loadavg()[0]!)));" in text
    assert 'import { availableParallelism, loadavg } from "node:os";' in text
    assert "dangerouslyIgnoreUnhandledErrors" not in text            # an unhandled error still fails the run


def test_the_title_is_checked_with_its_suffix_at_the_limit(tmp_path):
    """(T1144) CI checks the merge commit "<title> (#N)" at 100: 93 characters for a 3-digit number, 92 for 4 digits.
    Exactly at the limit passes; one over fails, says by how many, and runs nothing else (the selftest suites would
    otherwise print their lines). Mutation: check the bare title (drop --number) -> the over-limit cases pass, fail."""
    for number, limit in (("266", 93), ("1000", 92)):
        ok = _run("0 0", title_of(limit), "--number", number)
        assert ok.returncode == 0, (number, ok.stderr, ok.stdout)
        assert f"title {limit}/{limit} ok" in ok.stdout
        bad = _run("0 0", title_of(limit + 1), "--number", number)
        assert bad.returncode == 1, (number, bad.stdout)
        assert f"1 over the limit of {limit} for PR #{number}" in bad.stderr, bad.stderr
        assert "selftest" not in bad.stdout and "rc=" not in bad.stderr        # nothing heavy started


def test_the_next_number_is_the_highest_pr_or_issue_plus_one(tmp_path):
    env = _fake_gh(tmp_path, pr="998", issue="999")               # #1000 is the next: the 4-digit limit, 92
    assert _run("0 0", title_of(92), env=env).returncode == 0
    assert _run("0 0", title_of(93), env=env).returncode == 1
    env = _fake_gh(tmp_path, pr="265", issue="262")               # #266: 93
    got = _run("0 0", title_of(93), env=env)
    assert got.returncode == 0 and "title 93/93 ok" in got.stdout, got.stderr


def test_gh_cannot_answer_and_no_number_stops_saying_so(tmp_path):
    got = _run("0 0", "ci: a title", env=_fake_gh(tmp_path, rc=1))
    assert got.returncode == 2 and "gh could not tell the next PR number: pass --number N" in got.stderr
    assert "PASS" not in got.stdout
    assert _run("0 0", "ci: a title", "--number", "100", env=_fake_gh(tmp_path, rc=1)).returncode == 0   # --number needs no gh
    missing = subprocess.run(["bash", str(SCRIPT)], cwd=REPO_ROOT, capture_output=True, text=True, timeout=60,
                             env={**os.environ, "BEFORE_PR_SELFTEST": "0 0"})
    assert missing.returncode == 2 and "--title" in missing.stderr and "required" in missing.stderr


def test_a_docs_only_diff_runs_the_title_tickets_and_docs_tests_not_the_suites():
    """(T1281) every changed path in the docs area alone: one PASS line saying what ran; either leg failing fails it, and
    the failed leg's own output is shown. Mutation: drop either rc from the condition -> the matching FAIL case passes."""
    docs = {"BEFORE_PR_PATHS": "tickets/T1.md\ndocs/agents/STATUS.md"}
    ok = _run("0 0", "ci: a title", "--number", "100", env=docs)
    assert ok.returncode == 0, ok.stderr
    assert ok.stdout.rstrip().splitlines()[-1].startswith(
        "before-pr: PASS (docs-only: title 11/93 ok, tickets rc=0, docs tests rc=0, ")
    assert "app suite" not in ok.stdout and "pipeline tier" not in ok.stdout and "docs-only change" in ok.stdout
    for codes, said in (("1 0", "tickets rc=1, docs tests rc=0"), ("0 4", "tickets rc=0, docs tests rc=4")):
        got = _run(codes, "ci: a title", "--number", "100", env=docs)
        assert got.returncode == 1 and f"before-pr: FAIL (docs-only: {said}, " in got.stderr, (codes, got.stderr)
        assert "FAILED (rc=" in got.stdout and "selftest" in got.stdout
    # a stand-in that decided docs-only is named on the result line too (W47 reads only that line)
    assert ", stand-in BEFORE_PR_PATHS)" in ok.stdout.rstrip().splitlines()[-1]
    based = _run("0 0", "ci: a title", "--number", "100", env={**docs, "BEFORE_PR_BASE": "HEAD"})
    assert ", stand-in BEFORE_PR_PATHS, stand-in BEFORE_PR_BASE=HEAD)" in based.stdout.rstrip().splitlines()[-1]
    # the title is still checked first: a bad one stops before either leg
    bad = _run("0 0", title_of(94), "--number", "100", env=docs)
    assert bad.returncode == 1 and "over the limit" in bad.stderr and "selftest" not in bad.stdout


def test_anything_else_takes_the_full_gate_and_says_why():
    """(T1281) a mixed diff, an empty one and one that cannot be computed all run the two suites; the reason is printed
    and the result line is the normal one."""
    for paths, why in (("docs/x.md\nscripts/before_pr.sh", "scripts/before_pr.sh is in "), ("", "the diff is empty")):
        got = _run("0 0", "ci: a title", "--number", "100", env={"BEFORE_PR_PATHS": paths})
        assert got.returncode == 0 and "before-pr: full gate (" in got.stdout and why in got.stdout, got.stdout
        assert got.stdout.rstrip().splitlines()[-1].startswith("before-pr: PASS (title 11/93 ok, app suite rc=0, ")
    env = {**os.environ, "BEFORE_PR_SELFTEST": "0 0", "BEFORE_PR_BASE": "no-such-ref"}
    env.pop("BEFORE_PR_PATHS", None)
    env["PATH"] = f"{title_check_stand_in.bin_dir()}{os.pathsep}{env['PATH']}"
    got = subprocess.run(["bash", str(SCRIPT), "--title", "ci: a title", "--number", "100"], cwd=REPO_ROOT, env=env,
                         capture_output=True, text=True, timeout=60)
    assert "could not be computed" in got.stdout and "no-such-ref" in got.stdout, got.stdout     # said, not silent
    assert got.stdout.rstrip().splitlines()[-1].startswith("before-pr: PASS (title 11/93 ok, app suite rc=0, ")
