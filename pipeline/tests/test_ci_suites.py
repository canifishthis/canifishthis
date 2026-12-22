"""(T1430, T1493 step 7) the long suites are left out only on a tree a fresh, same-repository green run already passed:
a merge queue group (the pull request's run) or a push to main (that, or the queue's run of the very commit). A
`release/**` push, an old, foreign or missing proof, an unanswered question: they run. `scripts/ci_paths.py` `suites`."""
from __future__ import annotations

import calendar
import importlib.util
import sys
import time

import pytest

from pipeline.common.curated import REPO_ROOT

spec = importlib.util.spec_from_file_location("t1430_ci_paths", REPO_ROOT / "scripts" / "ci_paths.py")
CP = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = CP
spec.loader.exec_module(CP)

NOW = calendar.timegm(time.strptime("2026-12-10 12:00:00", "%Y-%m-%d %H:%M:%S"))
ENV = {"EVENT_NAME": "merge_group", "HEAD_SHA": "abc", "GITHUB_REPOSITORY": "o/r"}
MAIN = {**ENV, "EVENT_NAME": "push", "GITHUB_REF": "refs/heads/main"}


def _art(name="green-app-T1", expired=False, head=1):
    return {"name": name, "expired": expired, "workflow_run": {"id": 7, "head_repository_id": head, "repository_id": 1}}


def _run(event="pull_request", conclusion="success", path=".github/workflows/app-ci.yml", age=600, sha="abc", head=1, id=7):
    return {"id": id, "event": event, "conclusion": conclusion, "path": path, "head_sha": sha,
            "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(NOW - age)),
            "head_repository": {"id": head}, "repository": {"id": 1}}


def _ask(arts=(), env=ENV, pr_run=None, queue_runs=()):
    """The artifacts the repo holds, the run behind them, the runs the workflow has at the sha."""
    def api(path, **kw):
        return {"workflow_runs": list(queue_runs)} if "/workflows/" in path else (pr_run or _run())
    return CP.suites("app", env, tree_of=lambda sha: "T1", artifacts=lambda repo, name: list(arts), api=api, now=NOW)


def test_only_this_tree_passed_by_this_repository_skips_the_suites():
    assert _ask([_art()])[0] is False
    assert _ask([])[0] is True
    assert _ask([_art(name="green-app-T2")])[0] is True
    assert _ask([_art(expired=True)])[0] is True
    assert _ask([_art(head=2)])[0] is True                  # a fork's run can name an artifact anything


def test_the_proof_names_its_workflow_run_and_age():
    skip, said = _ask([_art()])
    assert skip is False and "app-ci.yml run 7 (pull_request, 10 min old)" in said


@pytest.mark.parametrize("bad", [dict(age=25 * 3600), dict(age=-60), dict(conclusion="failure"), dict(event="push"),
                                 dict(path=".github/workflows/pipeline-ci.yml"), dict(head=2)])
def test_an_old_foreign_or_other_workflows_proof_fails_closed(bad):
    assert _ask([_art()], pr_run=_run(**bad))[0] is True


@pytest.mark.parametrize("event", ["pull_request", "workflow_dispatch", ""])
def test_only_a_merge_group_or_a_push_to_main_may_skip(event):
    assert _ask([_art()], {**ENV, "EVENT_NAME": event})[0] is True


@pytest.mark.parametrize("ref", ["refs/heads/release/0.12.0", "refs/heads/release/data-2026-12-10", "refs/heads/feature", ""])
def test_a_push_to_a_release_branch_always_runs_in_full(ref):
    """(G7) a cherry-picked tree has no pull request run behind it, and even one that has runs again."""
    assert _ask([_art()], {**MAIN, "GITHUB_REF": ref}, queue_runs=[_run("merge_group")])[0] is True


def test_a_push_to_main_skips_on_the_pull_request_run_or_the_queues_run_of_that_commit():
    assert _ask([_art()], MAIN)[0] is False
    skip, said = _ask([], MAIN, queue_runs=[_run("merge_group", id=9)])
    assert skip is False and "run 9 (merge_group" in said
    assert _ask([], MAIN, queue_runs=[_run("merge_group", conclusion="failure")])[0] is True
    assert _ask([], MAIN, queue_runs=[_run("merge_group", sha="other")])[0] is True
    assert _ask([], MAIN, queue_runs=[_run("merge_group", age=25 * 3600)])[0] is True
    assert _ask([], MAIN, queue_runs=[_run("push")])[0] is True          # only the queue's run counts
    assert _ask([], ENV, queue_runs=[_run("merge_group")])[0] is True    # a queue group asks for the PR's, not its own


def test_an_unanswered_question_runs_the_suites_and_says_so(capsys):
    def broken(repo, name):
        raise RuntimeError("gh api rc=1: HTTP 403")
    assert CP.suites("app", ENV, tree_of=lambda s: "T1", artifacts=broken, now=NOW)[0] is True
    assert "::warning" in capsys.readouterr().out
    assert CP.suites("app", ENV, tree_of=lambda s: "T1", artifacts=lambda r, n: [{"name": "green-app-T1"}], now=NOW)[0] is True


@pytest.mark.parametrize("env,name,paths,runs", [
    (ENV, "green-pipeline-app-T1", ["app/a.ts"], False),                            # the group is app-only too
    (ENV, "green-pipeline-app-T1", ["app/a.ts", "pipeline/x.py"], True),            # a PR stacked on an unproved change
    (MAIN, "green-pipeline-app-T1", ["app/a.ts"], True), (ENV, "green-pipeline-T1", ["app/a.ts", "pipeline/x.py"], False)])
def test_a_run_cut_to_the_app_only_tests_vouches_only_for_an_app_only_group(env, name, paths, runs):
    """Mutation: one artifact name for both, or no `scope` asked of the group -> the second case skips the suites."""
    pr = _run(path=".github/workflows/pipeline-ci.yml")
    got = CP.suites("pipeline", {**env, "BASE_SHA": "b"}, tree_of=lambda sha: "T1", now=NOW, paths_of=lambda b, h: paths,
                    artifacts=lambda repo, n: [_art(name)],
                    api=lambda path, **kw: {"workflow_runs": []} if "/workflows/" in path else pr)
    assert got[0] is runs, got
