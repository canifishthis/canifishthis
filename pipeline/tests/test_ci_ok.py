"""`ci ok`, the one required check (T1493 A3b, scripts/ci_ok.py; spec: tickets/T1493-files/spec-ci-ok.md): a commit
status that is green only when all four CI workflows are green at the commit, red as soon as one is red, and pending
otherwise. It must never be green early: a workflow that has not started, is still running, or ended in anything but
`success` keeps it from green."""
from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]


def _load():
    spec = importlib.util.spec_from_file_location("ci_ok", ROOT / "scripts" / "ci_ok.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


OK = _load()
SHA, OTHER = "a" * 40, "b" * 40


def run(wf, *, id=1, sha=SHA, event="pull_request", status="completed", conclusion="success"):
    return {"id": id, "path": f".github/workflows/{wf}", "head_sha": sha, "event": event, "status": status,
            "conclusion": conclusion, "html_url": f"https://github.com/x/actions/runs/{id}"}


def green(**k):
    return [run(wf, id=i, **k) for i, wf in enumerate(OK.CP.WORKFLOWS.values(), 1)]


def test_all_four_green_is_success():
    state, text, _ = OK.decide(green(), SHA, "pull_request")
    assert state == "success" and text.startswith("all four green"), text


@pytest.mark.parametrize("conclusion", ["failure", "cancelled", "timed_out", "neutral", "skipped", "action_required"])
def test_anything_but_success_is_red_and_named_with_its_run(conclusion):
    runs = green()
    runs[1] = run("app-ci.yml", id=42, conclusion=conclusion)
    state, text, url = OK.decide(runs, SHA, "pull_request")
    assert (state, url) == ("failure", "https://github.com/x/actions/runs/42") and f"app {conclusion}" in text


def test_red_wins_over_waiting_and_both_are_named():
    runs = [run("app-ci.yml", conclusion="failure"), run("pipeline-ci.yml", id=2, status="in_progress", conclusion=None)]
    state, text, _ = OK.decide(runs, SHA, "pull_request")
    assert state == "failure" and "app failure" in text and "pipeline in_progress" in text and "docs not started" in text


def test_running_or_missing_keeps_it_pending_never_green():
    runs = green()
    runs[0] = run("docs-ci.yml", status="in_progress", conclusion=None)
    assert OK.decide(runs, SHA, "pull_request")[0] == "pending"
    state, text, _ = OK.decide(green()[1:], SHA, "pull_request")             # docs never started (a YAML error)
    assert state == "pending" and "docs not started" in text
    assert OK.decide([], SHA, "pull_request")[0] == "pending"


def test_only_this_commit_and_this_event_count():
    """A green run at another commit, or a push run of this commit, says nothing about this pull request's commit."""
    runs = [*green(sha=OTHER), *green(event="push")]
    assert OK.decide(runs, SHA, "pull_request")[0] == "pending"
    assert OK.decide(green(event="merge_group"), SHA, "merge_group")[0] == "success"


def test_the_newest_run_of_a_workflow_decides():
    """A re-run is the same run (its newest attempt); a second run at the same commit (docs-ci's `edited`) is newer."""
    runs = [*green(), run("docs-ci.yml", id=99, conclusion="failure")]
    assert OK.decide(runs, SHA, "pull_request")[0] == "failure"
    runs = [run("docs-ci.yml", id=99), *[r if "docs" not in r["path"] else {**r, "conclusion": "failure"} for r in green()]]
    assert OK.decide(runs, SHA, "pull_request")[0] == "success"


def test_a_long_description_is_cut_to_githubs_limit():
    runs = [run(wf, id=i, conclusion="x" * 60) for i, wf in enumerate(OK.CP.WORKFLOWS.values(), 1)]
    assert len(OK.decide(runs, SHA, "pull_request")[1]) == OK.MAX_DESCRIPTION


def test_main_posts_one_status_and_a_push_gets_none(monkeypatch):
    calls = []
    monkeypatch.setattr(OK, "_gh", lambda args: calls.append(args) or ('{"workflow_runs": %s}' % __import__("json").dumps(green())))
    env = {"SHA": SHA, "EVENT": "pull_request", "GITHUB_REPOSITORY": "o/r", "RUN_URL": "https://run"}
    assert OK.main(env) == 0
    assert calls[0][1] == f"repos/o/r/actions/runs?head_sha={SHA}&event=pull_request&per_page=100"
    assert calls[1][:4] == ["api", "-X", "POST", f"repos/o/r/statuses/{SHA}"]
    assert {"state=success", "context=ci ok", "target_url=https://run"} <= set(calls[1])
    calls.clear()
    assert OK.main({**env, "EVENT": "push"}) == 0 and calls == []


def test_a_run_path_with_its_ref_is_still_its_workflow():
    """GitHub's run `path` can carry the ref (`…/docs-ci.yml@refs/pull/1/merge`): still docs-ci's run."""
    runs = [{**r, "path": r["path"] + "@refs/pull/1/merge"} for r in green()]
    assert OK.decide(runs, SHA, "pull_request")[0] == "success"


def _posted(monkeypatch, runs, env):
    calls = []
    monkeypatch.setattr(OK, "_gh", lambda args: calls.append(args) or ('{"workflow_runs": %s}' % __import__("json").dumps(runs)))
    assert OK.main(env) == 0
    return set(calls[1])


def test_main_posts_red_with_the_red_run_and_pending_with_its_own_run(monkeypatch):
    env = {"SHA": SHA, "EVENT": "merge_group", "GITHUB_REPOSITORY": "o/r", "RUN_URL": "https://run"}
    runs = green(event="merge_group")
    runs[3] = run("pipeline-ci.yml", id=7, event="merge_group", conclusion="failure")
    assert {"state=failure", "target_url=https://github.com/x/actions/runs/7"} <= _posted(monkeypatch, runs, env)
    runs[3] = run("pipeline-ci.yml", id=7, event="merge_group", status="queued", conclusion=None)
    assert {"state=pending", "target_url=https://run"} <= _posted(monkeypatch, runs, env)


def test_main_fails_when_it_cannot_read_and_leaves_pending_not_an_old_green(monkeypatch):
    """(W69 review) a failed read must not leave an earlier `success` standing: it posts pending, then exits 1."""
    calls = []
    def broken_read(args):
        calls.append(args)
        if "-X" not in args:
            raise RuntimeError("gh: not logged in")
        return ""
    monkeypatch.setattr(OK, "_gh", broken_read)
    assert OK.main({"SHA": SHA, "EVENT": "merge_group", "GITHUB_REPOSITORY": "o/r"}) == 1
    assert len(calls) == 2 and "state=pending" in calls[1] and "context=ci ok" in calls[1]
    def broken(args):
        raise RuntimeError("gh: not logged in")
    monkeypatch.setattr(OK, "_gh", broken)
    assert OK.main({"SHA": SHA, "EVENT": "merge_group"}) == 1
    assert OK.main({"EVENT": "pull_request"}) == 1
