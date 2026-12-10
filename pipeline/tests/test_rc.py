"""(T1493 step 8) `make rc`: the release path in order, stopped at the first failure, one build number (pipeline/rc.py)."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

import pytest

from pipeline import build_counter as bc
from pipeline import rc


def _git(repo: Path, *a: str) -> None:
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=repo, check=True, capture_output=True)


@pytest.fixture()
def repo(tmp_path: Path, monkeypatch) -> Path:
    """A release branch: v0.11.0, then commits, the last tagged as the release's stage 7 tags it."""
    r = tmp_path / "repo"
    r.mkdir()
    _git(r, "init", "-q", "-b", "release/0.12.0")
    for i, subject in enumerate(["chore(release): 0.11.0", "feat(T1): spots show parking", "fix(T2): the bell clears",
                                 "docs(T3): a page", "fix(T2): the bell clears", "perf: faster map"]):
        (r / "app" / "workers" / "feeds").mkdir(parents=True, exist_ok=True)
        (r / f"f{i}").write_text(subject)
        if i == 1:
            (r / "app" / "workers" / "feeds" / "w.js").write_text("// the worker moved")
        _git(r, "add", "-A")
        _git(r, "commit", "-q", "-m", subject)
        if i == 0:
            _git(r, "tag", "v0.11.0")
    sec, app = tmp_path / "secrets", tmp_path / "app.json"
    sec.mkdir()
    app.write_text(json.dumps({"expo": {"android": {"versionCode": 50}, "ios": {"buildNumber": "50"}}}))
    monkeypatch.setattr(rc, "REPO_ROOT", str(r))
    monkeypatch.setattr(bc, "secrets_dir", lambda: sec)
    monkeypatch.setattr(bc.claim, "__defaults__", (app, 0))
    monkeypatch.setattr(bc.peek, "__defaults__", (app, 0))
    return r


def _tag_rc(repo: Path) -> None:
    _git(repo, "tag", "v0.12.0-rc.1")
    _git(repo, "tag", "v0.12.0-rc.2")
    _git(repo, "tag", "data/r-5fdc1a49235d")


class Runner:
    def __init__(self, fail: str | None = None, on_release=None):
        self.calls: list[tuple[str, dict]] = []
        self.fail, self.on_release = fail, on_release

    def __call__(self, argv, env=None):
        name = next(s for s, frag in (("feeds", "feeds.sh"), ("release", "release"), ("site", "site-all"),
                                      ("android", "build-apk"), ("ios", "build-ios")) if frag in " ".join(argv))
        self.calls.append((name, env or {}))
        if name == "release" and self.on_release:
            self.on_release()
        return 3 if name == self.fail else 0


def test_what_to_test_keeps_what_a_tester_sees_once_with_its_ticket():
    text = rc.what_to_test(["feat(T1): spots show parking", "docs(T3): a page", "fix(T2)!: the bell clears",
                            "fix(T2)!: the bell clears", "perf: faster map", "chore(release): versionCode 53"], "v0.11.0")
    assert text.splitlines() == ["What to test (since v0.11.0):", "- spots show parking (T1)", "- the bell clears (T2)",
                                 "- faster map"]
    assert "nothing an angler sees" in rc.what_to_test(["docs(T3): a page"], "v0.12.0-rc.1")


def test_the_steps_run_in_order_with_one_number_for_both_stores(repo, capsys):
    run = Runner(on_release=lambda: _tag_rc(repo))
    assert rc.rc(runner=run) == 0
    assert [n for n, _ in run.calls] == ["feeds", "release", "site", "android", "ios"]
    builds = [e for n, e in run.calls if n in ("android", "ios")]
    assert [(e["BUILD_NUMBER"], e["EXPO_PUBLIC_APP_RC"], e["EXPO_PUBLIC_DATA_RID"]) for e in builds] == \
        [("51", "v0.12.0-rc.2", "r-5fdc1a49235d")] * 2
    assert (repo / "app/dist/rc/v0.12.0-rc.2/what-to-test.txt").read_text().splitlines()[1:] == \
        ["- spots show parking (T1)", "- the bell clears (T2)", "- faster map"]
    assert "next: git push origin release/0.12.0" in capsys.readouterr().out


def test_a_failed_step_stops_the_rest_and_names_the_rerun(repo):
    run = Runner(fail="android", on_release=lambda: _tag_rc(repo))
    with pytest.raises(rc.Stop, match=r"stopped at android \(exit 3\).*make rc FROM=android BUILD_NUMBER=51"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "release", "site", "android"]
    run = Runner()
    assert rc.rc(start="ios", number=51, runner=run) == 0                 # the rerun takes the number claimed before
    assert [(n, e["BUILD_NUMBER"]) for n, e in run.calls] == [("ios", "51")]
    with pytest.raises(rc.Stop, match="a new rc claims its own"):
        rc.rc(start="release", number=51, runner=Runner())


def test_refused_off_a_release_branch_and_without_the_release_s_tags(repo):
    with pytest.raises(rc.Stop, match=r"no v\*-rc\.\* tag and no data/r-\* tag"):
        rc.rc(runner=Runner())                                             # the release tagged nothing
    _git(repo, "checkout", "-q", "-b", "main")
    with pytest.raises(rc.Stop, match="not release/<x.y.z>"):
        rc.rc(runner=Runner())


def test_feeds_is_skipped_when_the_worker_did_not_move(repo):
    _git(repo, "tag", "v0.12.0-rc.0")                                      # the previous rc, after the worker moved
    (repo / "x").write_text("x")
    _git(repo, "add", "-A")
    _git(repo, "commit", "-q", "-m", "fix(T4): x")
    run = Runner(on_release=lambda: _tag_rc(repo))
    rc.rc(runner=run)
    assert [n for n, _ in run.calls][0] == "release"


def test_the_dry_run_claims_nothing_and_passes_each_script_its_own_dry_run(repo):
    run = Runner()
    assert rc.rc(dry=True, runner=run) == 0
    assert not (bc.secrets_dir() / "build-counter").exists()
    assert [n for n, _ in run.calls] == ["release", "site", "android", "ios"]   # feeds has no dry run: only said
    assert all("BUILD_NUMBER" not in e for _, e in run.calls)
    assert rc.plan(True, "py")["release"] == ["py", "-m", "pipeline", "release", "--staging", "--dry-run"]
    assert rc.plan(False, "py")["release"][-1] == "--push"
