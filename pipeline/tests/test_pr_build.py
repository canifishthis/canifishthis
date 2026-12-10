"""(T1493 § 7.7) `make pr-build`: one PR's build on Play internal + TestFlight internal, one number, a label, no tag
(pipeline/pr_build.py; the build scripts' --pr-build)."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from pipeline import build_counter as bc
from pipeline import pr_build as pb
from pipeline.tests.test_soft_gate import _tree

SHA = "a" * 40
PR = 735


class Gh:
    """The PR, its comments and what was posted / edited, in memory."""

    def __init__(self, **facts):
        self.facts = {"number": PR, "state": "OPEN", "baseRefName": "main", "headRefName": "feat/T9-x", "headRefOid": SHA,
                      "isCrossRepository": False, "title": "feat(T9): spots show parking (T10)", "url": "u", **facts}
        self.comments: list[dict] = []
        self.edits: list[tuple[int, str]] = []

    def add(self, label: str, build: int, sha: str = SHA) -> None:
        self.comments.append({"id": 100 + len(self.comments), "label": label, "build": build, "sha": sha})

    def post(self, n: int, body: str) -> int:
        m = pb.MARK.search(body)
        self.add(m.group(1), int(m.group(2)), m.group(3))
        self.comments[-1]["body"] = body
        return self.comments[-1]["id"]


class Runner:
    def __init__(self, fail: str | None = None, ci: int = 0):
        self.calls: list[tuple[str, list[str], dict, str]] = []
        self.fail, self.ci = fail, ci

    def __call__(self, argv, env=None, cwd=None):
        j = " ".join(argv)
        name = next(s for s, frag in (("ci", "ci_status"), ("android", "build-apk"), ("ios", "build-ios"),
                                      ("notes", "testflight-distribute")) if frag in j)
        self.calls.append((name, argv, env or {}, str(cwd)))
        return self.ci if name == "ci" else 3 if name == self.fail else 0

    def names(self) -> list[str]:
        return [c[0] for c in self.calls]


@pytest.fixture()
def gh(tmp_path: Path, monkeypatch) -> Gh:
    g = Gh()
    sec, app = tmp_path / "secrets", tmp_path / "app.json"
    sec.mkdir()
    app.write_text(json.dumps({"expo": {"android": {"versionCode": 50}, "ios": {"buildNumber": "50"}}}))
    wt = tmp_path / "wt"
    (wt / "app/apps/mobile").mkdir(parents=True)
    (wt / "app/apps/mobile/app.json").write_text(json.dumps({"expo": {"version": "0.12.1"}}))
    g.worktrees: list[str] = []
    monkeypatch.setattr(pb, "REPO_ROOT", str(tmp_path / "repo"))
    monkeypatch.setattr(pb, "trunk", lambda: "main")
    monkeypatch.setattr(pb, "pr_facts", lambda n: dict(g.facts))
    monkeypatch.setattr(pb, "earlier_builds", lambda n: [dict(c) for c in g.comments])
    monkeypatch.setattr(pb, "post_comment", g.post)
    monkeypatch.setattr(pb, "edit_comment", lambda cid, body: g.edits.append((cid, body)))
    monkeypatch.setattr(pb, "make_worktree", lambda n, sha: g.worktrees.append(f"add {sha}") or wt)
    monkeypatch.setattr(pb, "remove_worktree", lambda w: g.worktrees.append("remove"))
    monkeypatch.setattr(bc, "secrets_dir", lambda: sec)
    monkeypatch.setattr(bc.claim, "__defaults__", (app, 0))
    monkeypatch.setattr(bc.peek, "__defaults__", (app, 0))
    monkeypatch.setattr(bc, "play_highest", lambda py: 60)
    monkeypatch.setattr(bc, "asc_highest", lambda node="node": 0)
    g.wt, g.sec = wt, sec
    return g


def test_the_steps_run_in_order_one_number_both_stores_the_label_stamped_the_comment_the_record(gh, capsys):
    run = Runner()
    assert pb.pr_build(PR, runner=run) == 0
    assert run.names() == ["ci", "android", "ios", "notes"]
    assert run.calls[0][1][1:] == ["scripts/ci_status.py", "--sha", SHA, "--branch", "feat/T9-x", "--strict"]
    builds = [(argv[1:], e["BUILD_NUMBER"], e["EXPO_PUBLIC_APP_RC"], cwd) for n, argv, e, cwd in run.calls if n in ("android", "ios")]
    assert builds == [(["deploy/staging/build-apk.sh", "--play", "--pr-build=0.12.1-pr735.1"], "61", "0.12.1-pr735.1", str(gh.wt)),
                      (["deploy/staging/build-ios-testflight.sh", "--no-distribute", "--pr-build=0.12.1-pr735.1"], "61",
                       "0.12.1-pr735.1", str(gh.wt))]
    assert (gh.sec / "build-counter").read_text() == "61\n"          # Play at 60: above it
    body = gh.comments[0]["body"]
    assert body.startswith(f"<!-- pr-build label=0.12.1-pr735.1 build=61 sha={SHA} -->\n")
    assert "build 61 from commit `aaaaaaaaaaaa`" in body and "No git tag" in body
    assert [cid for cid, _ in gh.edits] == [100] and "Play internal** and **TestFlight internal" in gh.edits[0][1]
    assert gh.worktrees == [f"add {SHA}", "remove"]
    notes = Path(pb.REPO_ROOT) / "app/dist/pr/0.12.1-pr735.1/what-to-test.txt"
    assert notes.read_text() == "What to test (PR build 0.12.1-pr735.1, pull request #735):\n- Spots show parking.\n"
    assert run.calls[-1][1] == ["node", "deploy/staging/testflight-distribute.mjs", "--internal-notes", str(notes),
                                "--version", "0.12.1", "--build", "61"]
    assert not re.search(r"--group|--notes-file|--production|\bgit tag\b|\bexternal\b", " ".join(" ".join(c[1]) for c in run.calls))


def test_the_count_k_comes_from_the_pr_s_own_build_comments(gh):
    gh.add("0.12.0-pr735.1", 55)
    gh.add("0.12.0-pr735.2", 56)                                         # an older version: k still counts on
    assert pb.next_label("0.12.1", PR, pb.earlier_builds(PR) + [{"label": "0.12.1-pr12.9"}]) == "0.12.1-pr735.3"
    assert pb.next_label("0.12.1", PR, []) == "0.12.1-pr735.1"
    assert pb.pr_build(PR, runner=Runner()) == 0
    assert gh.comments[-1]["label"] == "0.12.1-pr735.3"


@pytest.mark.parametrize("facts, why", [({"state": "MERGED"}, "is merged"), ({"baseRefName": "release/0.12.0"}, "make rc"),
                                        ({"isCrossRepository": True}, "fork")])
def test_refused_before_anything_for_a_closed_pr_another_base_or_a_fork(gh, facts, why):
    gh.facts.update(facts)
    run = Runner()
    with pytest.raises(pb.Stop, match=why):
        pb.pr_build(PR, runner=run)
    assert run.calls == [] and gh.worktrees == [] and not (gh.sec / "build-counter").exists()


def test_a_red_or_running_ci_stops_before_the_worktree_and_the_claim(gh):
    with pytest.raises(pb.Stop, match="CI is not green on aaaaaaaaaaaa.*nothing claimed"):
        pb.pr_build(PR, runner=Runner(ci=1))
    assert gh.worktrees == [] and not (gh.sec / "build-counter").exists() and gh.comments == []


def test_a_store_that_cannot_be_asked_claims_nothing_and_the_asc_escape_is_said(gh, monkeypatch, capsys):
    def refused(node="node"):
        raise bc.Refused("could not ask App Store Connect for its highest build number (exit 1: no key)")
    monkeypatch.setattr(bc, "asc_highest", refused)
    with pytest.raises(pb.Stop, match="could not ask App Store Connect.*nothing claimed"):
        pb.pr_build(PR, runner=Runner())
    assert not (gh.sec / "build-counter").exists() and gh.comments == [] and gh.worktrees[-1] == "remove"
    monkeypatch.setattr(bc, "asc_highest", lambda node="node": 90)
    assert pb.pr_build(PR, runner=Runner()) == 0 and gh.comments[-1]["build"] == 91    # App Store Connect above Play
    run = Runner()
    monkeypatch.setattr(bc, "asc_highest", refused)
    assert pb.pr_build(PR, runner=run, no_asc_floor="Apple is down") == 0
    assert "NOT asked for its highest build (--no-asc-floor): Apple is down" in capsys.readouterr().out
    assert [c[1][-1] for c in run.calls if c[0] == "ios"] == ["--no-asc-floor=Apple is down"]


def test_a_failed_build_stops_says_so_on_the_pr_and_the_rerun_keeps_its_number_and_label(gh):
    run = Runner(fail="android")
    with pytest.raises(pb.Stop, match=r"stopped at android \(exit 3\).*make pr-build PR=735 FROM=android BUILD_NUMBER=61"):
        pb.pr_build(PR, runner=run)
    assert run.names() == ["ci", "android"] and gh.worktrees[-1] == "remove"
    assert gh.edits[-1][0] == 100 and "**Stopped at android** (exit 3)" in gh.edits[-1][1]
    run = Runner()
    assert pb.pr_build(PR, start="android", number=61, runner=run) == 0
    assert len(gh.comments) == 1                                         # no second comment, no new claim
    assert [(e["BUILD_NUMBER"], e["EXPO_PUBLIC_APP_RC"]) for n, _, e, _ in run.calls if n in ("android", "ios")] == \
        [("61", "0.12.1-pr735.1")] * 2
    assert (gh.sec / "build-counter").read_text() == "61\n"


def test_a_rerun_after_the_pr_moved_is_refused_and_flags_go_together(gh):
    gh.add("0.12.1-pr735.1", 61, sha="b" * 40)
    with pytest.raises(pb.Stop, match="that number is spent"):
        pb.pr_build(PR, start="ios", number=61, runner=Runner())
    with pytest.raises(pb.Stop, match="goes with --from"):
        pb.pr_build(PR, number=61, runner=Runner())
    with pytest.raises(pb.Stop, match="goes with --from"):
        pb.pr_build(PR, start="ios", runner=Runner())


def test_the_dry_run_claims_posts_and_stamps_no_number_and_passes_each_script_its_own_dry_run(gh, capsys):
    run = Runner(ci=1)                                                   # red CI: said, the rehearsal goes on
    assert pb.pr_build(PR, dry=True, runner=run) == 0
    assert run.names() == ["ci", "android", "ios"]
    assert all(c[1][-1] == "--dry-run" and "BUILD_NUMBER" not in c[2] for c in run.calls[1:])
    assert not (gh.sec / "build-counter").exists() and gh.comments == [] and gh.edits == []
    out = capsys.readouterr().out
    assert "WOULD STOP: CI" in out and "build 51 (peeked), label 0.12.1-pr735.1" in out  # a dry run asks no store and "What to test (PR build" in out


def test_the_notes_are_the_internal_form_testflight_takes_never_the_external_one():
    text = pb.what_to_test("0.12.1-pr735.1", PR, "fix(T12)!: the bell clears")
    assert re.match(r"^\s*What to test \(", text)                        # testflight-distribute.mjs isRcNotes
    assert text.splitlines()[1] == "- The bell clears."


# ── the build scripts' --pr-build (the soft-gate test's scratch tree and stubs) ─────────────────────────────────────
@pytest.mark.parametrize("args, over, why", [
    (["--pr-build=9.9.8-pr7.1"], {}, "is not 9.9.9-pr<N>.<k>"),
    (["--pr-build=9.9.9-pr7"], {}, "is not 9.9.9-pr<N>.<k>"),
    (["--pr-build=9.9.9-pr7.1"], {}, "takes the BUILD_NUMBER make pr-build claimed"),
    (["--pr-build=9.9.9-pr7.1", "--production"], {"CONFIRM_PROD": "canifishthis.ca", "BUILD_NUMBER": "8"}, "never --production"),
    (["--pr-build=9.9.9-pr7.1"], {"PLAY_TRACK": "alpha", "BUILD_NUMBER": "8"}, "INTERNAL track only"),
    (["--pr-build=9.9.9-pr7.1"], {"EXPO_PUBLIC_APP_RC": "v9.9.9-rc.1", "BUILD_NUMBER": "8"}, "not the PR build's"),
])
def test_build_apk_refuses_a_pr_build_it_cannot_make(tmp_path, args, over, why):
    run = _tree(tmp_path)
    r, log = run(*args, **over)
    assert r.returncode == 2 and why in r.stderr, r.stdout + r.stderr
    assert log == []


def test_build_apk_s_pr_dry_run_skips_the_release_checks_and_names_what_it_will_not_write(tmp_path):
    run = _tree(tmp_path)
    r, log = run("--pr-build=9.9.9-pr7.1", "--dry-run")
    out = r.stdout
    assert r.returncode == 0, out + r.stderr
    for said in ("changelog: not asked (PR build 9.9.9-pr7.1", "release candidate: not asked (PR build 9.9.9-pr7.1",
                 "version: not compared with what Play builds read", "PR build 9.9.9-pr7.1 (EXPO_PUBLIC_APP_RC, versionName): "
                 "NO versionCode commit, no play.json, no last-play-sha, no email, no tag", "pull request #7"):
        assert said in out, said
    assert "rc-check" not in log and not any("notify" in ln for ln in log)
    assert "then bc-fishing-regulations-staging/app/android/play.json" not in out


def test_the_iphone_script_refuses_a_pr_build_for_the_external_group(tmp_path):
    run = _tree(tmp_path)
    import shutil
    import subprocess
    t = run.tree
    shutil.copy2(Path(__file__).resolve().parents[2] / "deploy/staging/build-ios-testflight.sh", t / "deploy/staging/")
    ios = lambda *a, **e: subprocess.run(["bash", str(t / "deploy/staging/build-ios-testflight.sh"), *a],  # noqa: E731
                                         capture_output=True, text=True, timeout=60, cwd=t, env={**__import__("os").environ, **e})
    r = ios("--pr-build=9.9.9-pr7.1", BUILD_NUMBER="8")
    assert r.returncode == 2 and "TestFlight INTERNAL only: --no-distribute is required" in r.stderr, r.stderr
    r = ios("--pr-build=9.9.9-pr7.1", "--no-distribute", "--unsigned", BUILD_NUMBER="8")
    assert r.returncode == 2 and "never with --production or --unsigned" in r.stderr, r.stderr
    r = ios("--pr-build=1.0.0-pr7.1", "--no-distribute", BUILD_NUMBER="8")
    assert r.returncode == 2 and "is not 9.9.9-pr<N>.<k>" in r.stderr, r.stderr
    r = ios("--no-asc-floor=", "--no-distribute")
    assert r.returncode == 2 and "--no-asc-floor= needs a reason" in r.stderr, r.stderr
