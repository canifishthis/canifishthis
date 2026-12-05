"""(T1422) the pipeline suite in CI's shards: every test file runs in exactly one, and the workflow asks for each."""
from __future__ import annotations

import subprocess
import sys

import pytest
import yaml

from pipeline.common.curated import REPO_ROOT
from pipeline.tests import shard

ROOT = REPO_ROOT


def _job():
    return yaml.safe_load((ROOT / ".github/workflows/pipeline-ci.yml").read_text())["jobs"]["tests"]


def test_the_workflow_runs_every_shard_and_the_ok_job_needs_them():
    """Mutation: drop a matrix leg, type N beside the matrix, or leave `tests` out of `ok` -> fails."""
    doc = yaml.safe_load((ROOT / ".github/workflows/pipeline-ci.yml").read_text())["jobs"]
    job = doc["tests"]
    legs = job["strategy"]["matrix"]["shard"]
    assert legs == list(range(1, len(legs) + 1)) and len(legs) >= 2
    assert job["strategy"]["fail-fast"] is False and set(job["strategy"]["matrix"]) == {"shard"}
    run = [s["run"] for s in job["steps"] if s.get("name") == "Tests"]
    assert len(run) == 1 and run[0].endswith("--shard ${{ matrix.shard }}/${{ strategy.job-total }}")
    assert "continue-on-error" not in job and not [s for s in job["steps"] if "continue-on-error" in s]
    assert "tests" in doc["ok"]["needs"]


def test_every_test_file_is_in_exactly_one_shard_and_none_is_empty():
    files = sorted(p.relative_to(ROOT).as_posix() for d in ("pipeline", "tools") for p in (ROOT / d).rglob("test_*.py")
                   if "node_modules" not in p.parts)
    n = len(_job()["strategy"]["matrix"]["shard"])
    by_shard = {i: [f for f in files if shard.shard_of(f, n) == i] for i in range(1, n + 1)}
    assert sorted(f for got in by_shard.values() for f in got) == files
    assert all(by_shard.values())


@pytest.mark.parametrize("bad", ["", "0/4", "5/4", "1", "1/0", "a/b"])
def test_a_mistyped_shard_is_refused(bad):
    with pytest.raises(ValueError):
        shard.parse(bad)


def test_pytest_collects_only_its_shard(tmp_path):
    """The option end to end: two shards of two files collect one each."""
    names = {}
    i = 0
    while len(names) < 2:
        name = f"pipeline/tests/test_x{i}.py"
        names.setdefault(shard.shard_of(name, 2), name)
        i += 1
    (tmp_path / "pipeline/tests").mkdir(parents=True)
    for name in names.values():
        (tmp_path / name).write_text("def test_a():\n    pass\n")
    (tmp_path / "pytest.ini").write_text("[pytest]\n")
    (tmp_path / "conftest.py").write_text(
        "from pipeline.tests.shard import ignored\n"
        "def pytest_addoption(parser):\n    parser.addoption('--shard')\n"
        "def pytest_ignore_collect(collection_path, config):\n    return ignored(collection_path, config)\n")
    for k, name in names.items():
        got = subprocess.run([sys.executable, "-m", "pytest", "--collect-only", "-q", "-p", "no:cacheprovider",
                              "--shard", f"{k}/2"], cwd=tmp_path, capture_output=True, text=True,
                             env={"PYTHONPATH": str(ROOT), "PATH": "/usr/bin:/bin"})
        assert f"{name}::test_a" in got.stdout and "1 test collected" in got.stdout, got.stdout + got.stderr
