"""(T1422) the pipeline suite in CI's shards: every test file runs in exactly one, and the workflow asks for each."""
from __future__ import annotations

import json
import re
import subprocess
import sys

import pytest
import yaml

from pipeline.common.curated import REPO_ROOT
from pipeline.tests import app_only, shard

ROOT = REPO_ROOT


def _job():
    return yaml.safe_load((ROOT / ".github/workflows/pipeline-ci.yml").read_text())["jobs"]["tests"]


def _legs(app_only=False) -> list[int]:
    """The matrix's legs: 4 for every test, 2 for an app-only change; an answer other than `app` (none included) is all."""
    app, full = re.fullmatch(r"\$\{\{ fromJSON\(needs\.changes\.outputs\.scope == 'app' && '(\[[\d, ]+\])' \|\| '(\[[\d, ]+\])'\) \}\}",
                             _job()["strategy"]["matrix"]["shard"]).groups()
    return json.loads(app if app_only else full)


def test_the_workflow_runs_every_shard_and_the_ok_job_needs_them():
    """Mutation: drop a matrix leg, type N beside the matrix, or leave `tests` out of `ok` -> fails."""
    doc = yaml.safe_load((ROOT / ".github/workflows/pipeline-ci.yml").read_text())["jobs"]
    job = doc["tests"]
    for legs in (_legs(), _legs(app_only=True)):
        assert legs == list(range(1, len(legs) + 1)) and len(legs) >= 2
    assert job["strategy"]["fail-fast"] is False and set(job["strategy"]["matrix"]) == {"shard"}
    run = [s["run"] for s in job["steps"] if s.get("name") == "Tests"]
    assert len(run) == 1 and run[0].endswith(
        " ${{ needs.changes.outputs.scope == 'app' && '--app-only' || '' }} --shard ${{ matrix.shard }}/${{ strategy.job-total }}")
    assert "continue-on-error" not in job and not [s for s in job["steps"] if "continue-on-error" in s]
    assert "tests" in doc["ok"]["needs"]


def test_every_test_file_is_in_exactly_one_shard_and_none_is_empty():
    files = sorted(p.relative_to(ROOT).as_posix() for d in ("pipeline", "tools") for p in (ROOT / d).rglob("test_*.py")
                   if "node_modules" not in p.parts)
    n = len(_legs())
    by_shard = {i: [f for f in files if shard.shard_of(f, n) == i] for i in range(1, n + 1)}
    assert list(shard.universe(ROOT)) == files                              # the plan's universe is this list
    assert sorted(f for got in by_shard.values() for f in got) == files
    assert all(by_shard.values())


@pytest.mark.parametrize("bad", ["", "0/4", "5/4", "1", "1/0", "a/b"])
def test_a_mistyped_shard_is_refused(bad):
    with pytest.raises(ValueError):
        shard.parse(bad)


def test_pytest_collects_only_its_shard(tmp_path):
    """The option end to end: two shards of two files collect one each."""
    (tmp_path / "pipeline/tests").mkdir(parents=True)
    names = ["pipeline/tests/test_x0.py", "pipeline/tests/test_x1.py"]
    for name in names:
        (tmp_path / name).write_text("def test_a():\n    pass\n")
    by = {shard.shard_of(name, 2, tmp_path): name for name in names}
    assert set(by) == {1, 2}
    (tmp_path / "pytest.ini").write_text("[pytest]\n")
    (tmp_path / "conftest.py").write_text(
        "from pipeline.tests.shard import ignored\n"
        "def pytest_addoption(parser):\n    parser.addoption('--shard')\n"
        "def pytest_ignore_collect(collection_path, config):\n    return ignored(collection_path, config)\n")
    for k, name in by.items():
        got = subprocess.run([sys.executable, "-m", "pytest", "--collect-only", "-q", "-p", "no:cacheprovider",
                              "--shard", f"{k}/2"], cwd=tmp_path, capture_output=True, text=True,
                             env={"PYTHONPATH": str(ROOT), "PATH": "/usr/bin:/bin"})
        assert f"{name}::test_a" in got.stdout and "1 test collected" in got.stdout, got.stdout + got.stderr


def test_the_plan_puts_the_longest_first_into_the_least_loaded_shard():
    """(T1493 A2) LPT by measured time; a file the times do not name counts their median. Mutation: place by path
    order or by CRC32 again -> the loads below differ."""
    times = {"a": 10.0, "b": 7.0, "c": 6.0, "d": 4.0, "e": 3.0}
    assert shard.plan(("a", "b", "c", "d", "e"), 2, times) == {"a": 1, "b": 2, "c": 2, "d": 1, "e": 2}
    got = shard.plan(("a", "b", "new"), 2, {"a": 10.0, "b": 2.0})       # new counts the median, 6.0
    assert got == {"a": 1, "new": 2, "b": 2}


def test_the_committed_times_balance_ci_shards_within_15_percent():
    """(T1493 A2, plan step 2: shard spread < 15 %) the plan over this tree and the committed times; a stale times
    file (new slow files) fails here, its fix `python -m pipeline.tests.shard --write <CI JUnit reports>`."""
    times = shard.load_times()
    n = len(_legs())
    files = shard.universe(ROOT)
    assert times and len([f for f in files if f in times]) >= 0.8 * len(files), "shard_times.json is stale: --write it"
    known = sorted(times[f] for f in files if f in times)
    default = known[len(known) // 2]
    load = {i: 0.0 for i in range(1, n + 1)}
    for f, i in shard.plan(files, n, times).items():
        load[i] += times.get(f, default)
    assert (max(load.values()) - min(load.values())) / max(load.values()) < 0.15, load


def test_file_times_sum_each_files_cases_from_junit(tmp_path):
    rep = tmp_path / "junit.xml"
    rep.write_text('<testsuites><testsuite>'
                   '<testcase classname="pipeline.tests.test_ci_shards" name="a" time="1.5"/>'
                   '<testcase classname="pipeline.tests.test_ci_shards" name="b" time="2.25"/>'
                   '<testcase classname="pipeline.tests.no_such_file.TestX" name="c" time="9"/>'
                   '</testsuite></testsuites>')
    assert shard.file_times([rep], ROOT) == {"pipeline/tests/test_ci_shards.py": 3.75}


def test_an_app_only_run_splits_the_listed_files_and_only_them():
    listed, n = app_only.readers(), len(_legs(app_only=True))
    by_shard = {i: {f for f in listed if shard.shard_of(f, n, app_only=True) == i} for i in range(1, n + 1)}
    assert set().union(*by_shard.values()) == listed and all(by_shard.values())
    times = shard.load_times()
    load = [sum(times.get(f, 0) for f in got) for got in by_shard.values()]
    assert (max(load) - min(load)) / max(load) < 0.15, load


def test_reports_of_two_runs_are_refused_not_added_up(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(shard, "TIMES", tmp_path / "times.json")
    rep = tmp_path / "a.xml"
    rep.write_text('<testsuite><testcase classname="pipeline.tests.test_ci_shards" name="a" time="1.5"/></testsuite>')
    assert shard.main(["--write", str(rep), str(rep)]) == 1 and not shard.TIMES.exists()
    assert "1 test file(s) are in more than one report (pipeline/tests/test_ci_shards.py, ...)" in capsys.readouterr().err
    assert shard.main(["--write", str(rep)]) == 0 and shard.load_times(shard.TIMES) == {"pipeline/tests/test_ci_shards.py": 1.5}
