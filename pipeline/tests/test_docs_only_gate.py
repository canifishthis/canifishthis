"""(T1281) THE DOCS-ONLY GATE'S CLASSIFIER (scripts/ci_paths.py `docs_only`, `change_paths`): a branch whose every changed
path is in the docs area alone skips the two suites in scripts/before_pr.sh; anything else, an empty diff and a diff
that cannot be computed take the full gate. The areas are CI's own, so the laptop and CI agree."""
from __future__ import annotations

import importlib.util
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("ci_paths_t1281", ROOT / "scripts" / "ci_paths.py")
CP = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(CP)


def test_docs_only_is_every_path_in_the_docs_area_and_no_other():
    assert CP.docs_only(["tickets/T1281-x.md", "tickets/ids/T99999", "docs/agents/STATUS.md", "AGENTS.md",
                         "docs/seo/outreach/tracker.csv"])[0]
    for mixed in (["tickets/T1.md", "app/tools/ledger.mjs"], ["docs/x.md", "pipeline/x.py"], ["docs/x.md", "scripts/a.sh"],
                  ["docs/x.md", ".github/workflows/docs-ci.yml"], ["docs/x.md", "data/curated/x.json"],
                  ["docs/x.md", "config.yaml"], ["docs/runbooks/release.md"], ["README.md"], ["pipeline/regs/README.md"],
                  ["tools/curation-review/API.md"], ["docs/x.md", "app/packages/core/package.json"]):
        ok, why = CP.docs_only(mixed)
        assert not ok and "the full gate runs" in why, (mixed, why)


def test_a_new_unknown_top_level_file_and_an_empty_diff_take_the_full_gate():
    ok, why = CP.docs_only(["tickets/T1.md", "NEWTHING.txt"])
    assert not ok and "NEWTHING.txt is in no area" in why
    ok, why = CP.docs_only([])
    assert not ok and "empty" in why


def _git(root: Path, *args: str) -> str:
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *args], cwd=root, check=True,
                          capture_output=True, text=True).stdout


@pytest.fixture
def repo(tmp_path):
    _git(tmp_path, "init", "-q", "-b", "main")
    for rel in ("pipeline/code.py", "docs/a.md", "tickets/T1.md"):
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text("x\n")
    _git(tmp_path, "add", "-A")
    _git(tmp_path, "commit", "-qm", "base")
    _git(tmp_path, "update-ref", "refs/remotes/origin/main", "HEAD")
    _git(tmp_path, "checkout", "-qb", "work")
    return tmp_path


def _verdict(root: Path) -> tuple[bool, str]:
    return CP.docs_only(CP.change_paths("origin/main", root))


def test_the_diff_is_the_commits_the_working_tree_and_the_new_files(repo):
    (repo / "docs/a.md").write_text("y\n")
    _git(repo, "commit", "-qam", "docs")
    (repo / "tickets/T1.md").write_text("z\n")                      # uncommitted
    (repo / "docs/new.md").write_text("n\n")                        # untracked
    assert CP.change_paths("origin/main", repo) == ["docs/a.md", "docs/new.md", "tickets/T1.md"]
    assert _verdict(repo)[0]


def test_a_rename_from_code_to_docs_lists_both_paths_and_is_not_docs_only(repo):
    _git(repo, "mv", "pipeline/code.py", "docs/code.md")
    _git(repo, "commit", "-qm", "move")
    assert CP.change_paths("origin/main", repo) == ["docs/code.md", "pipeline/code.py"]
    ok, why = _verdict(repo)
    assert not ok and "pipeline/code.py is in pipeline" in why


def test_a_deleted_code_file_is_not_docs_only(repo):
    _git(repo, "rm", "-q", "pipeline/code.py")
    _git(repo, "commit", "-qm", "gone")
    (repo / "docs/a.md").write_text("y\n")
    assert not _verdict(repo)[0]


def test_a_new_unknown_top_level_file_is_not_docs_only(repo):
    (repo / "docs/a.md").write_text("y\n")
    (repo / "mystery.bin").write_text("?")
    ok, why = _verdict(repo)
    assert not ok and "mystery.bin is in no area" in why


def test_a_diff_that_cannot_be_computed_raises_naming_the_git_command(repo):
    with pytest.raises(SystemExit) as e:
        CP.change_paths("no-such-ref", repo)
    assert "git merge-base no-such-ref HEAD failed" in str(e.value)


def test_the_command_line_says_which_of_the_three(repo, monkeypatch):
    run = lambda *env: subprocess.run(["python3", str(ROOT / "scripts" / "ci_paths.py"), "docs-only"], cwd=repo,
                                      capture_output=True, text=True, env={**__import__("os").environ, **dict(env)})
    got = run(("BEFORE_PR_PATHS", "docs/a.md"))
    assert got.returncode == 0 and "docs-only" in got.stdout
    assert run(("BEFORE_PR_PATHS", "docs/a.md\nscripts/x.sh")).returncode == 1
    got = run(("BEFORE_PR_BASE", "no-such-ref"))
    assert got.returncode == 3 and "could not be computed" in got.stderr
