"""(T1430) a merge queue group does not run the long suites again only for a tree a pull request run of this repository
passed; every other answer runs them. `scripts/ci_paths.py` `suites`."""
from __future__ import annotations

import importlib.util
import sys

import pytest

from pipeline.common.curated import REPO_ROOT

spec = importlib.util.spec_from_file_location("t1430_ci_paths", REPO_ROOT / "scripts" / "ci_paths.py")
CP = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = CP
spec.loader.exec_module(CP)

ENV = {"EVENT_NAME": "merge_group", "HEAD_SHA": "abc", "GITHUB_REPOSITORY": "o/r"}


def _art(name="green-app-T1", expired=False, head=1):
    return {"name": name, "expired": expired, "workflow_run": {"id": 7, "head_repository_id": head, "repository_id": 1}}


def _ask(arts, env=ENV):
    return CP.suites("app", env, tree_of=lambda sha: "T1", artifacts=lambda repo, name: arts)[0]


def test_only_this_tree_passed_by_this_repository_skips_the_suites():
    assert _ask([_art()]) is False
    assert _ask([]) is True
    assert _ask([_art(name="green-app-T2")]) is True
    assert _ask([_art(expired=True)]) is True
    assert _ask([_art(head=2)]) is True                     # a fork's run can name an artifact anything


@pytest.mark.parametrize("event", ["pull_request", "push", "workflow_dispatch", ""])
def test_only_a_merge_group_may_skip(event):
    assert _ask([_art()], {**ENV, "EVENT_NAME": event}) is True


def test_an_unanswered_question_runs_the_suites_and_says_so(capsys):
    def broken(repo, name):
        raise RuntimeError("gh api rc=1: HTTP 403")
    assert CP.suites("app", ENV, tree_of=lambda s: "T1", artifacts=broken)[0] is True
    assert "::warning" in capsys.readouterr().out
    assert _ask([{"name": "green-app-T1"}]) is True         # an answer of another shape
