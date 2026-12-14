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


# (T1493) make rc runs build-apk with EXPO_PUBLIC_APP_RC, EXPO_PUBLIC_DATA_RID and BUILD_NUMBER set, and build-apk's
# fast-fail runs these tests: they make their own rc and PR builds, so the real run's values must not reach them
@pytest.fixture(autouse=True)
def _no_rc_run_env(monkeypatch):
    for k in ("EXPO_PUBLIC_APP_RC", "EXPO_PUBLIC_DATA_RID", "BUILD_NUMBER", "DRY"):
        monkeypatch.delenv(k, raising=False)

SHA = "a" * 40
PR = 735


class Gh:
    """The PR, its comments and what was posted / edited, in memory."""

    def __init__(self, **facts):
        self.facts = {"number": PR, "state": "OPEN", "baseRefName": "main", "headRefName": "feat/T9-x", "headRefOid": SHA,
                      "isCrossRepository": False, "title": "feat(T9): spots show parking (T10)", "url": "u",
                      "author": {"login": "owner", "is_bot": False}, **facts}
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
    monkeypatch.setattr(pb, "earlier_builds", lambda n, login: [dict(c) for c in g.comments])
    monkeypatch.setattr(pb, "me", lambda: "owner")
    monkeypatch.setattr(pb, "remove_stale_worktrees", lambda: None)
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
    notes = gh.wt.parent / "what-to-test.txt"                         # the temporary folder, removed with the worktree
    assert notes.read_text() == "What to test (PR build 0.12.1-pr735.1, pull request #735):\n- Spots show parking.\n"
    assert run.calls[-1][1] == ["node", "deploy/staging/testflight-distribute.mjs", "--internal-notes", str(notes),
                                "--version", "0.12.1", "--build", "61"]
    assert not re.search(r"--group|--notes-file|--production|\bgit tag\b|\bexternal\b", " ".join(" ".join(c[1]) for c in run.calls))


def test_the_count_k_comes_from_the_pr_s_own_build_comments(gh):
    gh.add("0.12.0-pr735.1", 55)
    gh.add("0.12.0-pr735.2", 56)                                         # an older version: k still counts on
    assert pb.next_label("0.12.1", PR, pb.earlier_builds(PR, "owner") + [{"label": "0.12.1-pr12.9"}]) == "0.12.1-pr735.3"
    assert pb.next_label("0.12.1", PR, []) == "0.12.1-pr735.1"
    assert pb.pr_build(PR, runner=Runner()) == 0
    assert gh.comments[-1]["label"] == "0.12.1-pr735.3"


@pytest.mark.parametrize("facts, why", [({"state": "MERGED"}, "is merged"), ({"baseRefName": "release/0.12.0"}, "make rc"),
                                        ({"isCrossRepository": True}, "fork"),
                                        ({"headRefName": "release/0.12.1"}, "a release branch's builds"),
                                        ({"author": {"login": "app/dependabot", "is_bot": True}}, "by a bot"),
                                        ({"author": {"login": "renovate[bot]", "is_bot": False}}, "by a bot")])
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


def test_a_rerun_takes_only_a_number_the_pr_s_own_comments_name_unless_its_escape_says_why(gh, capsys):
    with pytest.raises(pb.Stop, match=r"build 61 is named by none of PR #735's build comments.*UNRECORDED_BUILD="):
        pb.pr_build(PR, start="ios", number=61, runner=Runner())
    run = Runner()
    assert pb.pr_build(PR, start="ios", number=61, runner=run, unrecorded="the comment post failed") == 0
    assert "going on (UNRECORDED_BUILD): the comment post failed" in capsys.readouterr().out
    assert gh.comments[-1]["build"] == 61 and gh.comments[-1]["label"] == "0.12.1-pr735.1"   # recorded now


# ── the real gh parsing (only the gh CLI is a stand-in) and the real git fetch / worktree ──────────────────────────
def _fake_gh(tmp_path: Path, monkeypatch, pages_text: str) -> None:
    b = tmp_path / "bin"
    b.mkdir(exist_ok=True)
    (tmp_path / "pages.txt").write_text(pages_text)
    gh_ = b / "gh"
    gh_.write_text(f'#!/bin/sh\ncase "$*" in\n  "api user --jq .login") echo owner ;;\n'
                   f'  *issues/735/comments*) cat "{tmp_path / "pages.txt"}" ;;\n  *) echo "unexpected gh $*" >&2; exit 9 ;;\nesac\n')
    gh_.chmod(0o755)
    monkeypatch.setenv("PATH", f"{b}:{__import__('os').environ['PATH']}")


def test_earlier_builds_reads_every_page_and_only_our_own_markers(tmp_path, monkeypatch):
    mark = lambda label, n: f"<!-- pr-build label={label} build={n} sha={SHA} -->\nbody"  # noqa: E731
    page1 = [{"id": 1, "user": {"login": "owner"}, "body": mark("0.12.1-pr735.1", 61)},
             {"id": 2, "user": {"login": "stranger"}, "body": mark("0.12.1-pr735.9", 99)},    # a public repo: anyone
             {"id": 3, "user": {"login": "owner"}, "body": "a plain comment"}]
    page2 = [{"id": 4, "user": {"login": "owner"}, "body": mark("0.12.1-pr735.2", 62)}, {"id": 5, "user": None, "body": mark("x", 1)}]
    _fake_gh(tmp_path, monkeypatch, json.dumps(page1, indent=1) + "\n" + json.dumps(page2) + "\n")
    got = pb.earlier_builds(PR, pb.me())
    assert [(c["id"], c["label"], c["build"]) for c in got] == [(1, "0.12.1-pr735.1", 61), (4, "0.12.1-pr735.2", 62)]
    assert pb.next_label("0.12.1", PR, got) == "0.12.1-pr735.3"                              # not .10: the stranger's
    _fake_gh(tmp_path, monkeypatch, '{"message": "Not Found"}')
    with pytest.raises(pb.Stop, match="not a list"):
        pb.earlier_builds(PR, "owner")


def _git(cwd: Path, *a: str) -> str:
    import subprocess
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=cwd, check=True,
                          capture_output=True, text=True).stdout.strip()


@pytest.fixture()
def origin(tmp_path: Path, monkeypatch):
    """A clone whose origin holds refs/pull/735/head; its build scripts know --pr-build (or, `old`, do not)."""
    src, bare, clone = tmp_path / "src", tmp_path / "origin.git", tmp_path / "clone"
    src.mkdir()
    _git(src, "init", "-q", "-b", "main")

    def head(arm: bool) -> str:
        for s in pb.SCRIPTS:
            (src / s).parent.mkdir(parents=True, exist_ok=True)
            (src / s).write_text("case $a in\n" + ("  --pr-build=*) PR_LABEL=1 ;;\n" if arm else "") + "esac\n")
        (src / "scripts").mkdir(exist_ok=True)
        (src / "scripts/worktree-setup.sh").write_text("echo set up\n")
        _git(src, "add", "-A")
        _git(src, "commit", "-q", "--allow-empty", "-m", f"arm {arm}")
        return _git(src, "rev-parse", "HEAD")
    old, new = head(False), head(True)
    _git(tmp_path, "clone", "-q", "--bare", str(src), str(bare))
    _git(tmp_path, "clone", "-q", str(bare), str(clone))
    monkeypatch.setattr(pb, "REPO_ROOT", str(clone))
    tmpd = tmp_path / "tmp"
    tmpd.mkdir()
    monkeypatch.setattr(pb, "tmp_root", lambda: tmpd)

    def point(sha: str) -> None:
        _git(src, "push", "-q", "-f", str(bare), f"{sha}:refs/pull/{PR}/head")
    return clone, tmpd, old, new, point


def test_the_worktree_is_the_fetched_pr_head_and_its_scripts_must_know_pr_build(origin):
    clone, tmpd, old, new, point = origin
    point(new)
    wt = pb.make_worktree(PR, new)
    assert _git(wt, "rev-parse", "HEAD") == new and wt.parent.parent == tmpd
    pb.remove_worktree(wt)
    assert list(tmpd.iterdir()) == [] and str(wt) not in _git(clone, "worktree", "list")
    with pytest.raises(pb.Stop, match="the PR moved"):
        pb.make_worktree(PR, old)                                        # gh named another head than origin holds
    point(old)
    with pytest.raises(pb.Stop, match=r"build-apk.sh, deploy/staging/build-ios-testflight.sh without --pr-build"):
        pb.make_worktree(PR, old)                                        # an older head: its scripts would drop the flag
    assert list(tmpd.iterdir()) == [] and _git(clone, "worktree", "list").count("\n") == 0


def test_stale_pr_build_worktrees_go_and_a_failed_removal_never_raises(origin, capsys):
    import os
    clone, tmpd, old, new, point = origin
    point(new)
    stale, fresh = pb.make_worktree(PR, new), pb.make_worktree(PR, new)
    os.utime(stale.parent, (0, 0))
    pb.remove_stale_worktrees()
    assert not stale.parent.exists() and fresh.exists()
    pb.remove_worktree(tmpd / "pr-build-gone" / "wt")                   # nothing there: no raise
    pb.remove_worktree(fresh)
    assert list(tmpd.iterdir()) == []


# ── the build scripts' PR path past the lock (the soft-gate test's scratch tree, more stand-ins) ──────────────────
def _pr_tree(tmp_path: Path):
    """_tree plus what the inner run calls: pnpm, expo prebuild, gradlew, xcodebuild, pod, the node tools."""
    import os
    run = _tree(tmp_path)
    t, b, log = run.tree, tmp_path / "bin", tmp_path / "calls.log"

    def exe(p: Path, text: str) -> None:
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
        p.chmod(0o755)
    exe(t / ".venv/bin/python", f'#!/usr/bin/env bash\n[[ $1 == -c ]] && exit 0\n'
        f'[[ "$*" == *--max-version-code* ]] && {{ echo 5; exit 0; }}\n'
        f'[[ "$*" == *"build_counter check"* ]] && {{ echo "$4"; exit 0; }}\necho "play $*" >> "{log}"\n')
    exe(b / "pnpm", "#!/bin/sh\nexit 0\n")
    exe(b / "pod", "#!/bin/sh\nexit 0\n")
    exe(b / "npx", f'''#!/usr/bin/env bash
case "$*" in
  *whoami*) echo "You are logged in" ;;
  *"expo prebuild --platform android"*) mkdir -p android/app/build/generated/sourcemaps/react/release
    printf 'android {{\\n  versionCode 3\\n  versionName "9.9.9"\\n}}\\n' > android/app/build.gradle
    printf '#!/usr/bin/env bash\\necho "gradlew $*" >> "{log}"; cp app/build.gradle "{tmp_path}/built.gradle"
o=app/build/outputs; mkdir -p $o/bundle/release $o/mapping/release; echo m > $o/mapping/release/mapping.txt
echo cfg > $o/mapping/release/configuration.txt; cd "$(mktemp -d)" && mkdir -p base/lib/arm64-v8a && echo x > base/lib/arm64-v8a/libmapbox-maps.so
zip -qr "$OLDPWD/$o/bundle/release/app-release.aab" base; echo "BUILD SUCCESSFUL in 1s"\\n' > android/gradlew; chmod +x android/gradlew ;;
  *"expo prebuild --platform ios"*) mkdir -p ios/X.xcworkspace; printf 'PODS:\\n  - MapboxMaps (11.0.0)\\n' > ios/Podfile.lock ;;
  *) echo "wrangler $*" >> "{log}" ;;
esac
''')
    exe(b / "xcodebuild", f'''#!/usr/bin/env bash
echo "xcodebuild $1" >> "{log}"
while [[ $# -gt 0 ]]; do [[ $1 == -archivePath ]] && a=$2; shift; done
mkdir -p "$a/Products/Applications/X.app" "$a/dSYMs"; echo plist > "$a/Products/Applications/X.app/Info.plist"
''')
    for tool in ("app/tools/sourcemaps.mjs", "app/tools/check-built-plist.mjs"):
        exe(t / tool, "process.exit(0)\n")
    exe(t / "app/tools/r8-report.mjs", 'console.log("R8 optimization 80%, shrinking 80%")\n')
    exe(t / "app/tools/merged-manifest-check.mjs", 'console.log("merged-manifest-check: ok")\n')
    (t / "app/apps/mobile/android/app").mkdir(parents=True)
    (t / "app/apps/mobile/android/app/debug.keystore").write_text("k")
    home = tmp_path / "home/.canifishthis"
    (home / "ios-team-id").write_text("TEAM\n")
    (home / "k.p8").write_text("p8")
    (home / "asc-api-key.json").write_text(json.dumps({"key_id": "K", "issuer_id": "I", "key_path": str(home / "k.p8")}))
    import shutil
    shutil.copy2(Path(__file__).resolve().parents[2] / "deploy/staging/build-ios-testflight.sh", t / "deploy/staging/")
    head = _git(t, "rev-parse", "HEAD")
    env = {k: v for k, v in os.environ.items() if k not in ("CONFIRM_PROD", "HEAVY_HELD", "EXPO_PUBLIC_APP_RC")}
    # (T1547) a stand-in JDK Gradle can run, and no Android Studio JDK to fall back on: the same on every machine
    (tmp_path / "jdk").mkdir(exist_ok=True)
    (tmp_path / "jdk/release").write_text('JAVA_VERSION="21.0.5"\n')
    env.update(HOME=str(tmp_path / "home"), JAVA_HOME=str(tmp_path / "jdk"), JAVA_JBR=str(tmp_path / "no-jbr"),
               ANDROID_HOME=str(tmp_path / "sdk"),
               PATH=f"{b}{os.pathsep}{env['PATH']}", TMPDIR=str(tmp_path), GRADLE_POLL_S="0.1", GRADLE_DRAIN_S="1",
               BUILD_APK_INNER="1", BUILD_IOS_INNER="1", BUILD_PRECHECK_SHA=head, BUILD_NUMBER="8")

    def go(script: str, *args: str):
        import subprocess
        log.unlink(missing_ok=True)
        r = subprocess.run(["bash", str(t / "deploy/staging" / script), *args], env=env, capture_output=True, text=True,
                           timeout=120, cwd=t)
        return r, (log.read_text().splitlines() if log.exists() else [])
    return t, go


def test_a_pr_build_uploads_but_commits_tags_mails_and_writes_no_release_file(tmp_path):
    t, go = _pr_tree(tmp_path)
    before = _git(t, "rev-parse", "HEAD")
    r, log = go("build-apk.sh", "--play", "--pr-build=9.9.9-pr7.1")
    assert r.returncode == 0, r.stdout + r.stderr
    assert _git(t, "rev-parse", "HEAD") == before and _git(t, "tag") == ""             # no versionCode commit, no tag
    assert "versionCode 8 NOT committed" in r.stdout
    assert 'versionName "9.9.9-pr7.1"' in (tmp_path / "built.gradle").read_text()
    puts = [ln for ln in log if ln.startswith("wrangler")]
    assert len(puts) == 1 and "app/android/play/8.json" in puts[0], log                 # the per-build file only
    assert not any("app/android/play.json" in ln or "app/ios/" in ln or "notify" in ln for ln in log), log
    upload = next(ln for ln in log if "play-upload.py --aab" in ln)
    assert "--track internal" in upload
    assert not (t / "app/dist/apk/last-play-sha").exists()
    assert (tmp_path / "home/.canifishthis/play-last-version-code").read_text().strip() == "8"   # W48: it counts
    notes = next(t.glob("app/dist/aab/notes-8.txt")).read_text()
    assert notes.startswith("PR build 9.9.9-pr7.1 (8)") and "pull request #7" in notes


def test_a_pr_build_on_the_iphone_writes_no_version_file_and_no_last_sha(tmp_path):
    t, go = _pr_tree(tmp_path)
    r, log = go("build-ios-testflight.sh", "--no-distribute", "--pr-build=9.9.9-pr7.1", "--no-asc-floor=test: no Apple")
    assert r.returncode == 0, r.stdout + r.stderr
    assert "App Store Connect NOT asked (--no-asc-floor): test: no Apple" in r.stdout
    assert "uploaded PR build 9.9.9-pr7.1 as 9.9.9 (8)" in r.stdout
    assert [ln for ln in log if not ln.startswith("xcodebuild")] == [], log               # no wrangler put, no notify
    assert not (t / "app/dist/ios/last-sha").exists() and not (t / "app/dist/ios/appstore.json").exists()
    assert (tmp_path / "home/.canifishthis/testflight-last-build").read_text().strip() == "8"
