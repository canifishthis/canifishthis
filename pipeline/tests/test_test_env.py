"""THE TEST-ENVIRONMENT CONTRACT (T667 slice 7): the tier, not the runner, decides what a test sees
(`pipeline/tests/tiers.py`, the repo-root `conftest.py`), and the shell half has one home (`scripts/test-env.sh`)."""
from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

from pipeline.tests import tiers
from pipeline.tests.conftest import KINDS

ROOT = Path(__file__).resolve().parents[2]
RUNNERS = ("scripts/test-smoke.sh", "scripts/test-full.sh", "scripts/pytest-chunked.sh", "scripts/fast-fail.sh",
           "scripts/fresh-copy-tests.sh")


def _ci_markers() -> str:
    out = subprocess.run(["bash", "-c", ". scripts/test-env.sh && no_data_markers"], cwd=ROOT, capture_output=True,
                         text=True)
    assert out.returncode == 0, out.stderr
    return out.stdout.strip()


def _source(env_py: str | None, cwd: Path) -> subprocess.CompletedProcess:
    env = {k: v for k, v in os.environ.items() if k != "PIPELINE_PY"} | ({"PIPELINE_PY": env_py} if env_py else {})
    return subprocess.run(["bash", "-c", f'. "{ROOT}/scripts/test-env.sh" && echo "PY=$PY"'], cwd=cwd, env=env,
                          capture_output=True, text=True)


def test_the_interpreter_is_named_one_way_and_a_missing_one_stops(tmp_path):
    """PIPELINE_PY names it (CI sets it); unset, the checkout's .venv; neither runnable stops, naming the file and what
    to set — never whatever python is on PATH (CI red on b07996827: a hosted runner has no .venv)."""
    assert _source(sys.executable, tmp_path).stdout.strip() == f"PY={sys.executable}"
    if (ROOT / ".venv/bin/python").exists():
        assert _source(None, ROOT).stdout.strip() == "PY=.venv/bin/python"
    for py in (None, str(tmp_path / "no-such-python")):           # tmp_path has no .venv
        out = _source(py, tmp_path)
        assert out.returncode != 0 and "PY=" not in out.stdout, out.stdout
        assert "scripts/test-env.sh" in out.stderr and "PIPELINE_PY" in out.stderr, out.stderr


def test_ci_names_its_interpreter():
    import yaml
    jobs = yaml.safe_load((ROOT / ".github/workflows/pipeline-ci.yml").read_text(encoding="utf-8"))["jobs"]
    assert [jobs[j]["env"]["PIPELINE_PY"] for j in ("check", "tests")] == ["python", "python"]


def test_the_data_markers_are_slow_and_every_needs_kind():
    assert set(tiers.data_markers()) == {"slow"} | {f"needs_{k}" for k in KINDS}


@pytest.mark.parametrize("expr, no_data", [
    ("smoke", True),                                   # the smoke tier: a pick never carries needs_* / slow (smoke.py)
    ("not slow", False), ("", False), ("slow", False), ("needs_bundle", False), ("not slow or needs_atlas", False),
    ("not slow and not needs_bundle", False),          # mutation: one data kind short of CI's tier is a data run
])
def test_a_run_is_no_data_only_when_it_leaves_out_every_data_marker(expr, no_data):
    assert tiers.is_no_data(expr, tiers.data_markers()) is no_data


def test_ci_s_tier_is_a_no_data_run():
    expr = _ci_markers()
    assert tiers.is_no_data(expr, tiers.data_markers()), expr
    dropped = expr.replace(" and not needs_cache", "")
    assert dropped != expr and not tiers.is_no_data(dropped, tiers.data_markers())


@pytest.mark.smoke
def test_the_tier_not_the_runner_decides_whether_builds_are_hidden():
    """Real pytest runs (collection only): CI's tier, the smoke tier and (T1193) a plain run with no `-m` hide the builds
    with no plugin flag; `--with-data` sees them. The header line is what the root conftest decided."""
    me = Path(__file__).relative_to(ROOT).as_posix()

    def header(*m):
        out = subprocess.run([sys.executable, "-m", "pytest", "--collect-only", "-p", "no:cacheprovider", *m, me],
                             cwd=ROOT, capture_output=True, text=True)
        assert out.returncode == 0, out.stdout + out.stderr
        return [l for l in out.stdout.splitlines() if l.startswith("test tier:")]

    assert header("-m", _ci_markers()) == [tiers.HIDDEN]
    assert header("-m", "smoke") == [tiers.HIDDEN]
    assert header() == [tiers.HIDDEN]
    assert header("--with-data") == [tiers.VISIBLE]


def test_every_runner_takes_its_environment_from_the_one_script():
    for f in RUNNERS:
        sh = (ROOT / f).read_text(encoding="utf-8")
        code = "\n".join(l for l in sh.splitlines() if not l.lstrip().startswith("#"))
        assert re.search(r"^\s*\. scripts/test-env\.sh\b", code, re.M), f"{f} does not source scripts/test-env.sh"
        assert "pipeline.tests.ci_no_build" not in code, f"{f} passes the no-build plugin: the tier decides (tiers.py)"
        assert "PYTHONPYCACHEPREFIX=$(mktemp" not in code, f"{f} makes its own bytecode prefix: test_env_pycache"
        assert '"name") == "Tests"' not in code, f"{f} parses CI's Tests step itself: no_data_markers"


#: (T792 B) the chunked runner's rule, stated again here so the runner cannot drift from it: a test file naming any of
#: these starts a child process
_SPAWNS = re.compile(r"subprocess|multiprocessing|Popen|ProcessPoolExecutor|os\.(fork|system|spawn[a-z]*|popen)")


def test_a_file_that_starts_a_child_process_runs_in_a_process_of_its_own():
    """T792 B: a child forked from a process where an earlier test file loaded pyproj dies between fork and exec
    (SIGSEGV, PROJ's after-fork handler), so `scripts/pytest-chunked.sh` gives every such file a chunk of its own; the
    other files still share chunks (the runner is not one process per file)."""
    out = subprocess.run(["bash", "scripts/pytest-chunked.sh", "--dry-run"], cwd=ROOT, capture_output=True, text=True)
    assert out.returncode == 0, out.stderr
    chunks = [ln.split(": ", 1)[1].split() for ln in out.stdout.splitlines() if ln.startswith("  chunk ")]
    spawning = {f for c in chunks for f in c if _SPAWNS.search((ROOT / f).read_text(encoding="utf-8"))}
    assert len(spawning) >= 10, f"only {len(spawning)} test files start a child process: the rule reads nothing"
    shared = [c for c in chunks if len(c) > 1]
    assert shared, "no chunk holds two files: the runner went one process per file"
    assert not [f for c in shared for f in c if f in spawning], "a file that starts a child process shares a process"
    assert "alone: they start a child process" in out.stdout
