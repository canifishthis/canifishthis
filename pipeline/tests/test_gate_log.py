"""(T1493 step 0) scripts/gate_log.py: one JSONL line per gate or CI job. Measurement only: a line that cannot be
written is said and never changes a verdict (tickets/T1493-files/spec-gate-log.md)."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import gate_log as GL  # noqa: E402

SCRIPT = ROOT / "scripts" / "gate_log.py"


def _line(tmp_path, *extra, env_log=None):
    log = tmp_path / "gate-log.jsonl" if env_log is None else env_log
    env = {"PATH": "/usr/bin:/bin", "HOME": str(tmp_path), "TMPDIR": str(tmp_path), "GATE_LOG": str(log)}
    return subprocess.run([sys.executable, str(SCRIPT), "line", "--stage", "before-pr:full", "--seconds", "12",
                           "--result", "PASS", "--detail", "app=0 tier=0", *extra], cwd=ROOT, env=env,
                          capture_output=True, text=True, timeout=60), log


def test_a_line_names_the_tree_its_time_and_the_machine_state(tmp_path):
    got, log = _line(tmp_path)
    assert got.returncode == 0, got.stderr
    row = json.loads(log.read_text().splitlines()[-1])
    assert row["stage"] == "before-pr:full" and row["seconds"] == 12 and row["result"] == "PASS"
    assert row["where"] == "mac" and len(row["tree"].removeprefix("dirty:")) == 40 and len(row["sha"]) == 40
    assert row["free_gb"] > 0 and row["tmpdir_gb"] is not None and row["detail"] == "app=0 tier=0"
    assert row["rerun"] is False


def test_a_second_line_on_the_same_clean_tree_is_a_rerun(tmp_path):
    log = tmp_path / "gate-log.jsonl"
    log.write_text(json.dumps({"stage": "s", "tree": "a" * 40}) + "\n")
    assert GL.is_rerun(log, "s", "a" * 40) and not GL.is_rerun(log, "t", "a" * 40)
    assert not GL.is_rerun(log, "s", "dirty:" + "a" * 40)                   # a dirty tree is never the same code


def test_an_empty_gate_log_keeps_no_line_and_a_broken_one_is_said_not_fatal(tmp_path):
    env = {"GATE_LOG": ""}
    assert GL.log_path(env) is None
    (tmp_path / "a-file").write_text("")
    got, _ = _line(tmp_path, env_log=tmp_path / "a-file" / "gate-log.jsonl")   # its folder is a file: cannot be written
    assert got.returncode == 0 and "gate-log: WARNING" in got.stderr     # said; the gate's verdict stands


def test_ci_rows_one_per_finished_job_then_the_run():
    env = {"GITHUB_RUN_ATTEMPT": "2", "GITHUB_RUN_ID": "7", "GITHUB_SHA": "s", "GITHUB_REF": "r",
           "GITHUB_EVENT_NAME": "pull_request", "GATE_TREE": "t"}
    jobs = [{"name": "tests (2/4)", "status": "completed", "conclusion": "success", "created_at": "2026-12-09T10:00:00Z",
             "started_at": "2026-12-09T10:00:10Z", "completed_at": "2026-12-09T10:05:10Z"},
            {"name": "check", "status": "completed", "conclusion": "failure", "created_at": "2026-12-09T10:00:00Z",
             "started_at": "2026-12-09T10:00:05Z", "completed_at": "2026-12-09T10:01:05Z"},
            {"name": "pipeline ok", "status": "in_progress", "conclusion": None}]
    rows = GL.ci_rows("pipeline", env, {"created_at": "2026-12-09T09:59:00Z"}, jobs, "2026-12-09T10:06:00Z")
    assert [r["stage"] for r in rows] == ["ci:pipeline:tests (2/4)", "ci:pipeline:check", "ci:pipeline:run"]
    assert [r["seconds"] for r in rows] == [300, 60, 420] and rows[0]["queued_s"] == 10
    assert [r["result"] for r in rows] == ["PASS", "FAIL", "FAIL"] and all(r["rerun"] for r in rows)
    assert rows[0]["timings"] == ["timings-pipeline-2-7"] and rows[1]["timings"] == []
    assert "ci:pipeline:check" in rows[-1]["detail"]


def test_slowest_reads_junit_and_vitest_json(tmp_path):
    xml = tmp_path / "junit.xml"
    xml.write_text('<testsuites><testsuite><testcase classname="a" name="fast" time="0.5"/>'
                   '<testcase classname="b" name="slow" time="9.25"/></testsuite></testsuites>')
    assert GL.slowest(xml, 1) == [(9.25, "b::slow")]
    js = tmp_path / "vitest.json"
    js.write_text(json.dumps({"testResults": [{"name": str(ROOT / "app" / "x.test.ts"), "assertionResults": [
        {"fullName": "x one", "duration": 1500}, {"fullName": "x two", "duration": 20}]}]}))
    assert GL.slowest(js, 2) == [(1.5, "app/x.test.ts > x one"), (0.02, "app/x.test.ts > x two")]
    assert "| 1.5 | `app/x.test.ts > x one` |" in GL.slowest_md(js, 5)


def test_ci_rows_log_the_commit_and_ref_the_workflow_names_over_the_runs_own():
    env = {"GITHUB_SHA": "branch-tip", "GITHUB_REF": "refs/heads/b", "GATE_SHA": "rc-commit", "GATE_REF": "refs/tags/v1-rc.1"}
    rows = GL.ci_rows("staging-deploy", env, {"created_at": "2026-12-09T09:59:00Z"}, [], "2026-12-09T10:06:00Z")
    assert rows[-1]["sha"] == "rc-commit" and rows[-1]["branch"] == "refs/tags/v1-rc.1"
    rows = GL.ci_rows("staging-deploy", {**env, "GATE_SHA": "", "GATE_REF": ""}, {"created_at": "2026-12-09T09:59:00Z"}, [], "2026-12-09T10:06:00Z")
    assert rows[-1]["sha"] == "branch-tip" and rows[-1]["branch"] == "refs/heads/b"
