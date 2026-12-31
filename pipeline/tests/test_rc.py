"""(T1493 step 8) `make rc`: the release path in order, stopped at the first failure, one build number (pipeline/rc.py)."""
from __future__ import annotations

import json
import os
import re
import subprocess
import time
from pathlib import Path

import pytest

from pipeline import build_counter as bc
from pipeline import feedback_fixed_in as ff
from pipeline import rc


# (T1493) make rc runs build-apk with EXPO_PUBLIC_APP_RC, EXPO_PUBLIC_DATA_RID and BUILD_NUMBER set, and build-apk's
# fast-fail runs these tests: they make their own rc and PR builds, so the real run's values must not reach them
@pytest.fixture(autouse=True)
def _no_rc_run_env(monkeypatch):
    for k in ("EXPO_PUBLIC_APP_RC", "EXPO_PUBLIC_DATA_RID", "BUILD_NUMBER", "DRY"):
        monkeypatch.delenv(k, raising=False)

ROOT = Path(__file__).resolve().parents[2]
PLAY_HIGHEST = rc.play_highest   # the real one; the fixture stands Play in at 0 for the other tests


def _git(repo: Path, *a: str) -> None:
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=repo, check=True, capture_output=True)


@pytest.fixture()
def repo(tmp_path: Path, monkeypatch) -> Path:
    """A release branch: v0.11.0, then commits, the last tagged as the release's stage 7 tags it."""
    r = tmp_path / "repo"
    r.mkdir()
    _git(r, "init", "-q", "-b", "release/0.12.0")
    (r / ".git" / "info" / "exclude").write_text("app/dist/\napp/tools/testbed/out/\n")          # as the repo's .gitignore
    (r / ff.LOG).parent.mkdir(parents=True)   # ff.LOG, never the literal: the docs-only path guard (test_workflow_pins)
    (r / ff.LOG).write_text("# log\n")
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
    monkeypatch.setattr(rc, "play_highest", lambda py: 0)
    monkeypatch.setattr(bc, "asc_highest", lambda node="node": 0)
    monkeypatch.setattr(rc, "app_version", lambda: "0.12.0")
    monkeypatch.setattr(rc, "site_run", lambda tag: "77")
    monkeypatch.setattr(rc, "site_red", lambda tag: False)
    monkeypatch.setattr(rc, "HOLD_POLL", 0.01)
    return r


def _tag_rc(repo: Path) -> None:
    _git(repo, "tag", "v0.12.0-rc.1")
    _git(repo, "tag", "v0.12.0-rc.2")
    _git(repo, "tag", "data/r-5fdc1a49235d")


def _version_code_commit(repo: Path, n: int = 51, path: str = rc.APP_JSON) -> None:
    """What build-apk.sh --play does after a good AAB: one commit of app.json's new versionCode on top of the rc."""
    f = repo / path
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps({"expo": {"android": {"versionCode": n}, "ios": {"buildNumber": str(n)}}}))
    _git(repo, "add", "-A")
    _git(repo, "commit", "-q", "-m", f"chore(release): versionCode {n} for Google Play internal")


#: the script a command runs -> its name here, first match wins
NAMES = (("ci", "ci_status.py"), ("play-files", "--publish-only"), ("ios-files", "r2 object put"), ("speed-report", "speed-report.mjs"), ("speed-cond", "cond-open"), ("speed-bench", "testbed/run.mjs"), ("play-notes", "play-upload"),
         ("tf-notes", "testflight-distribute"), ("feeds", "feeds.sh"), ("dataworker", "data.wrangler.toml"), ("fast-fail", "fast-fail.sh"),
         ("gate", "release-gate.sh"), ("android", "build-apk"), ("ios", "build-ios"), ("site", "gh run watch"), ("release", "release"))


class Runner:
    """Records every command. A build behaves as the real scripts do under make rc: the iPhone's says it started, and both wait
    for the gate's verdict before their "upload" (`uploads`); a build is recorded without --precheck only."""
    def __init__(self, fail: str | tuple = (), on_release=None, on_android=None, on_gate=None, on_ff=None, stamp=None):
        self.calls: list[tuple[str, dict]] = []
        self.argvs: list[tuple[str, list[str]]] = []
        self.uploads: list[str] = []
        self.on_ff, self.stamp = on_ff, stamp or {}
        self.fail, self.on_release, self.on_android, self.on_gate = (fail,) if isinstance(fail, str) else fail, on_release, on_android, on_gate

    def __call__(self, argv, env=None, log=None):
        name = next(s for s, frag in NAMES if frag in " ".join(argv))
        if "--precheck" in argv:
            name += "-precheck"
        self.calls.append((name, env or {}))
        self.argvs.append((name, list(argv)))
        if log is not None:
            Path(log).write_text(f"{name} said this\n")
        if name == "release" and self.on_release:
            self.on_release()
        if name == "gate" and self.on_gate:
            self.on_gate(self)
        if name == "fast-fail" and self.on_ff:
            self.on_ff()
        if name == "gate":                                                 # session.sh's stamp of the APK the gate built
            f = Path(rc.REPO_ROOT) / rc.GATE_APK_STAMP
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(json.dumps({"commit": rc.git("rev-parse", "HEAD").strip(), "dirty": False, "dirty_files": [], **self.stamp}))
        if name in self.fail:
            return 3
        if name in ("android", "ios") and log is not None:
            if name == "ios":
                Path(env["RC_IOS_STARTED"]).write_text("")
            hold = Path(env["RC_GATE_HOLD"])
            for _ in range(2000):
                if hold.is_file():
                    break
                time.sleep(0.005)
            if not hold.is_file() or not hold.read_text().startswith("PASS "):
                return 1
            self.uploads.append(name)
        if name == "android" and self.on_android:
            self.on_android()
        return 0

    def names(self) -> list[str]:
        """The commands in order; the lanes that ran side by side in a fixed order (their real one is a race)."""
        lanes = {"gate": 0, "android": 1, "ios": 2}
        got = [n for n, _ in self.calls]
        at = [i for i, n in enumerate(got) if n in lanes]
        for i, n in zip(at, sorted((got[i] for i in at), key=lanes.get), strict=True):
            got[i] = n
        return got


PHONES = ["android-precheck", "ios-precheck", "ci", "fast-fail", "gate", "android", "ios"]


def test_what_to_test_keeps_what_a_tester_sees_once_with_its_ticket():
    text = rc.what_to_test(["feat(T1): spots show parking", "docs(T3): a page", "fix(T2)!: the bell clears",
                            "fix(T2)!: the bell clears", "perf: faster map", "chore(release): versionCode 53"], "v0.11.0")
    assert text.splitlines() == ["What to test (since v0.11.0):", "- Spots show parking.", "- The bell clears.",
                                 "- Faster map."]
    assert "Nothing an angler sees" in rc.what_to_test(["docs(T3): a page"], "v0.12.0-rc.1")


def test_the_testers_list_has_no_ticket_id_and_no_commit_prefix():
    """Owner 2026-12-10: plain words for ESL readers, internal testers only: no T-numbers, no feat(...): prefixes."""
    text = rc.what_to_test(["feat(T1493)!: the map key is shorter (T1500)", "fix(T12): the bell clears, T13 too",
                            "fix: the (T7, T8) list sorts"], "v0.11.0")
    assert not re.search(r"\bT\d+\b|feat|fix\(|perf|\(\)|!:", text)
    assert text.splitlines()[1:] == ["- The map key is shorter.", "- The bell clears, too.", "- The list sorts."]
    assert all(ln.endswith(".") and ln[2].isupper() for ln in text.splitlines()[1:])


def test_the_list_goes_to_play_internal_and_testflight_internal_only_never_a_closed_or_external_group(repo):
    _tag_rc(repo)
    sent = []

    def runner(argv, env=None, log=None):
        sent.append(argv)
        return 0
    assert rc.rc(start="notes", number=51, runner=runner) == 0
    f = str(repo / "app/dist/rc/v0.12.0-rc.2/what-to-test.txt")
    play, tf = sent[:2]                                                  # then the speed step (T1524)
    assert play[1:] == ["deploy/staging/play-upload.py", "--package", rc.PKG, "--promote", "51", "--track", "internal",
                        "--from-track", "internal", "--notes-file", f]
    assert tf == ["node", "deploy/staging/testflight-distribute.mjs", "--internal-notes", f, "--version", "0.12.0", "--build", "51"]
    assert not any(t in " ".join(play + tf) for t in ("closed", "alpha", "beta", "production", "--group"))
    with pytest.raises(rc.Stop, match="notes needs the claimed build number"):
        rc.rc(start="notes", runner=runner)


def test_a_failed_send_stops_naming_the_rerun(repo):
    _tag_rc(repo)
    with pytest.raises(rc.Stop, match=r"Play internal did not take the list.*make rc FROM=notes BUILD_NUMBER=51"):
        rc.rc(start="notes", number=51, runner=lambda argv, env=None: 3)


def test_the_steps_run_in_order_with_one_number_for_both_stores(repo, capsys):
    run = Runner(on_release=lambda: _tag_rc(repo))
    assert rc.rc(runner=run) == 0
    assert run.names() == ["feeds", "release", *PHONES, "play-notes", "tf-notes", "speed-bench", "speed-cond", "speed-report", "site"]
    assert next(a for n, a in run.argvs if n == "site") == ["gh", "run", "watch", "77", "--exit-status", "--interval", "60"]
    builds = [e for n, e in run.calls if n in ("android", "ios")]
    assert [(e["BUILD_NUMBER"], e["EXPO_PUBLIC_APP_RC"], e["EXPO_PUBLIC_DATA_RID"]) for e in builds] == \
        [("51", "v0.12.0-rc.2", "r-5fdc1a49235d")] * 2
    assert (repo / "app/dist/rc/v0.12.0-rc.2/what-to-test.txt").read_text().splitlines()[1:] == \
        ["- Spots show parking.", "- The bell clears.", "- Faster map."]
    assert "next: git push origin release/0.12.0" in capsys.readouterr().out
    # rc.2 keeps 0.12.0, which Play builds read from rc.1: only build-apk is told so, with its reason
    android = next(a for n, a in run.argvs if n == "android")
    assert android[-2] == "--same-version=v0.12.0-rc.2: a later rc of 0.12.0 keeps the version Play builds read from rc.1"
    assert not any(x.startswith("--same-version") for n, a in run.argvs if not n.startswith("android") for x in a)


def test_only_a_later_rc_passes_the_same_version_check():
    assert rc.same_version("v0.12.0-rc.1") == []
    assert rc.same_version(None) == [] and rc.same_version("v0.12.0") == [] and rc.same_version("data/r-1") == []
    assert rc.same_version("v0.12.0-rc.10")[0].startswith("--same-version=v0.12.0-rc.10: ")


def test_a_failed_step_stops_the_rest_and_names_the_rerun(repo):
    run = Runner(fail="android", on_release=lambda: _tag_rc(repo))
    with pytest.raises(rc.Stop, match=r"stopped at android \(exit 3\).*make rc FROM=gate BUILD_NUMBER=51"):
        rc.rc(runner=run)
    assert run.names() == ["feeds", "release", *PHONES] and run.uploads == ["ios"]
    run = Runner()                                                         # the rerun: only what did not finish, the same number
    assert rc.rc(start="gate", number=51, runner=run) == 0
    assert run.names()[:4] == ["android-precheck", "ci", "fast-fail", "android"] and run.uploads == ["android"]
    assert [e["BUILD_NUMBER"] for n, e in run.calls if n == "android"] == ["51"]
    run = Runner()                                                         # and once more: nothing left to build
    assert rc.rc(start="gate", number=51, runner=run) == 0
    assert run.names()[0] == "play-notes"
    with pytest.raises(rc.Stop, match="a new rc claims its own"):
        rc.rc(start="release", number=51, runner=Runner())


def test_nothing_is_uploaded_before_the_gate_passed_and_all_three_run_at_once(repo):
    """(T1493, owner 2026-12-31: "Keep all tests, run steps side by side")"""
    _tag_rc(repo)
    seen = {}

    def gate(run):
        for _ in range(2000):                                              # both builds start while the gate still runs
            if {"android", "ios"} <= {n for n, _ in run.calls}:
                break
            time.sleep(0.005)
        seen["running"] = {n for n, _ in run.calls}
        time.sleep(0.05)
        seen["uploads"] = list(run.uploads)
    run = Runner(on_gate=gate)
    assert rc.rc(start="gate", number=51, runner=run) == 0
    assert {"android", "ios"} <= seen["running"] and seen["uploads"] == [] and sorted(run.uploads) == ["android", "ios"]
    assert (repo / "app/dist/rc/v0.12.0-rc.2/gate.txt").read_text() == f"PASS {rc.git('rev-parse', 'HEAD').strip()}\n"


@pytest.mark.parametrize("start", ["gate", "android", "ios"])
def test_a_failed_gate_uploads_nothing_and_no_start_goes_round_it(repo, start):
    _tag_rc(repo)
    run = Runner(fail="gate")
    with pytest.raises(rc.Stop, match=r"stopped at gate \(exit 3\)"):
        rc.rc(start=start, number=51, runner=run)
    assert "gate" in run.names() and run.uploads == []
    assert (repo / "app/dist/rc/v0.12.0-rc.2/gate.txt").read_text().startswith("FAIL ")
    run = Runner()                                                         # the FAIL does not speak for the next run
    assert rc.rc(start=start, number=51, runner=run) == 0
    assert "gate" in run.names() and run.uploads


def test_a_gate_that_raises_still_gives_the_waiting_builds_a_verdict(repo):
    _tag_rc(repo)

    def boom(run):
        raise OSError("no bash")
    run = Runner(on_gate=boom)
    with pytest.raises(OSError):
        rc.rc(start="gate", number=51, runner=run)
    assert run.uploads == []


def test_an_older_rc_s_pass_does_not_count_for_this_one(repo):
    _tag_rc(repo)
    out = repo / "app/dist/rc/v0.12.0-rc.2"
    out.mkdir(parents=True)
    (out / "gate.txt").write_text(f"PASS {rc.git('rev-parse', 'HEAD~1').strip()}\n")
    run = Runner(fail="gate")
    with pytest.raises(rc.Stop, match="stopped at gate"):
        rc.rc(start="ios", number=51, runner=run)
    assert run.uploads == []


def test_one_fast_fail_covers_both_builds_and_its_failure_builds_nothing(repo):
    _tag_rc(repo)
    old, new = rc.git("rev-parse", "HEAD~3").strip(), rc.git("rev-parse", "HEAD~1").strip()
    for f, sha in (("apk/last-play-sha", new), ("ios/last-sha", old)):
        (repo / "app/dist" / f).parent.mkdir(parents=True, exist_ok=True)
        (repo / "app/dist" / f).write_text(sha + "\n")
    run = Runner()
    assert rc.rc(start="gate", number=51, runner=run) == 0
    assert [e.get("FAST_FAIL_BASE") for n, e in run.calls if n == "fast-fail"] == [old]       # the older one covers both
    said = [a[-1] for n, a in run.argvs if n in ("android", "ios")]
    assert len(said) == 2 and all(x.startswith("--no-fast-fail=make rc ran it once for both builds: passed at ") for x in said)
    assert not any(x.startswith("--no-ci-check") for _, a in run.argvs for x in a)
    (repo / "app/dist/ios/last-sha").unlink()                               # one unknown: the known one AND fast-fail's default
    assert rc.fast_fail_bases() == [new, None]
    (repo / "app/dist/ios/last-sha").write_text("0123456789012345678901234567890123456789\n")      # not in this clone: unknown too
    assert rc.fast_fail_bases() == [new, None]
    (repo / "app/dist/apk/last-play-sha").unlink()
    assert rc.fast_fail_bases() == [None]
    from pipeline import build_counter as bc                                # build-apk.sh's own fallback: the last build's versionCode commit
    (bc.secrets_dir() / bc.STORE_LAST["android"]).write_text("49\n")
    assert rc.fast_fail_bases() == [None]                                   # no such commit here
    _version_code_commit(repo, 49)
    bump = rc.git("rev-parse", "HEAD").strip()
    assert rc.fast_fail_bases() == [bump, None]
    _git(repo, "reset", "-q", "--hard", "HEAD~1")
    run = Runner(fail="fast-fail")
    with pytest.raises(rc.Stop, match=r"stopped at fast-fail \(exit 3\).*FROM=gate BUILD_NUMBER=52"):
        rc.rc(start="gate", number=52, runner=run)
    assert run.names() == PHONES[:4]


def test_the_test_phone_takes_nothing_left_over_from_another_session(repo, monkeypatch, capsys):
    """caught (1.1.0 rc.4): a leftover TESTBED_SERIAL / MAESTRO_BIN pointed the gate at the wrong phone, 79 minutes lost."""
    _tag_rc(repo)
    for k in ("TESTBED_SERIAL", "TESTBED_PORT", "MAESTRO_BIN", "GATE_DIR", "HEAVY_LOCK", "CANIFISHTHIS_NO_R8", "FAST_FAIL_ONLY"):
        monkeypatch.setenv(k, "left-over")
    monkeypatch.setenv("TESTBED_AVD", "n1_pixel_mapbox")
    run = Runner()
    assert rc.rc(start="gate", number=51, runner=run) == 0
    for n, e in run.calls:
        if n in PHONES:                                                    # one lane for all would never end (heavy.sh)
            assert "HEAVY_LOCK" not in e, n
        if n == "fast-fail":
            assert "FAST_FAIL_ONLY" not in e                               # it would check only a part
        if n in ("gate", "speed-bench", "speed-cond"):
            assert {k: v for k, v in e.items() if k.startswith(("TESTBED_", "MAESTRO_", "GATE_", "CANIFISHTHIS_NO"))} == {"TESTBED_AVD": "n1_pixel"}, n
    assert "ignores what this shell has set: CANIFISHTHIS_NO_R8, GATE_DIR, HEAVY_LOCK, MAESTRO_BIN, TESTBED_AVD, TESTBED_PORT, TESTBED_SERIAL" in capsys.readouterr().out


def _out(repo: Path) -> Path:
    return repo / "app/dist/rc/v0.12.0-rc.2"


@pytest.mark.parametrize("stamp, said", [({"commit": "f" * 40}, "of commit ffffffffffff"), ({"dirty": True, "dirty_files": ["app/x.ts"]}, "app/x.ts")])
def test_a_pass_on_another_tree_than_the_rc_s_is_no_pass(repo, stamp, said, capsys):
    """(W69 review) the gate builds from the live checkout: a commit or an edit made meanwhile would be what it tested."""
    _tag_rc(repo)
    run = Runner(stamp=stamp)
    with pytest.raises(rc.Stop, match=r"stopped at gate \(exit 1\)"):
        rc.rc(start="gate", number=51, runner=run)
    assert run.uploads == [] and (_out(repo) / "gate.txt").read_text().startswith("FAIL ") and said in capsys.readouterr().out


@pytest.mark.parametrize("passed", [False, True])
def test_the_play_upload_waits_until_the_iphone_build_has_taken_its_commit(repo, passed):
    """(W69 review) the Play upload's versionCode commit moves HEAD, also on a rerun whose gate has passed already."""
    _tag_rc(repo)
    if passed:
        _out(repo).mkdir(parents=True)
        (_out(repo) / "gate.txt").write_text(f"PASS {rc.git('rev-parse', 'HEAD').strip()}\n")
    seen = []

    class Slow(Runner):
        def __call__(self, argv, env=None, log=None):
            if log is not None and "build-ios" in " ".join(argv):
                time.sleep(0.4)                                            # in heavy.sh's line
            return super().__call__(argv, env, log)
    run = Slow(on_android=lambda: seen.append((_out(repo) / "ios.started").exists()))
    assert rc.rc(start="gate", number=51, runner=run) == 0
    assert seen[-1] is True and ("gate" in run.names()) is not passed


def test_head_moving_under_fast_fail_builds_nothing(repo):
    _tag_rc(repo)
    run = Runner(on_ff=lambda: _version_code_commit(repo, path="app/other.json"))
    with pytest.raises(rc.Stop, match="HEAD moved while fast-fail ran"):
        rc.rc(start="gate", number=51, runner=run)
    assert run.names() == PHONES[:4]


def test_a_stop_after_the_gate_tells_the_waiting_builds_no(repo, monkeypatch):
    _tag_rc(repo)

    def stop(tag):
        raise KeyboardInterrupt
    monkeypatch.setattr(rc, "site_red", stop)
    run = Runner()
    with pytest.raises(KeyboardInterrupt):
        rc.rc(start="gate", number=51, runner=run)
    assert run.uploads == [] and (_out(repo) / "go.txt").read_text().startswith("FAIL ")


def test_a_site_deploy_that_is_red_already_uploads_nothing(repo, monkeypatch):
    _tag_rc(repo)
    monkeypatch.setattr(rc, "site_red", lambda tag: True)
    run = Runner()
    with pytest.raises(rc.Stop, match="stopped at android .*ios "):
        rc.rc(start="gate", number=51, runner=run)
    assert run.uploads == [] and (_out(repo) / "gate.txt").read_text().startswith("PASS ")      # the gate itself is not done again


def test_only_a_finished_red_site_run_is_red(tmp_path, monkeypatch):
    monkeypatch.undo()
    gh = tmp_path / "gh"
    monkeypatch.setenv("PATH", f"{tmp_path}:{os.environ['PATH']}")
    for said, code, red in (("completed failure", 0, True), ("completed cancelled", 0, True), ("completed success", 0, False),
                            ("in_progress ", 0, False), ("", 0, False), ("completed failure", 1, False)):
        gh.write_text(f"#!/bin/sh\necho '{said}'\nexit {code}\n")
        gh.chmod(0o755)
        assert rc.site_red("v0.12.0-rc.2") is red, said


def test_asking_for_the_site_never_starts_an_rc(monkeypatch):
    monkeypatch.setattr(rc, "rc", lambda *a, **k: pytest.fail("a real rc"))
    monkeypatch.setattr(rc, "site_red", lambda tag: True)
    assert rc.main(["--site-red", "v0.12.0-rc.2"]) == 1
    for tag in ("", "rc"):
        with pytest.raises(SystemExit) as e:
            rc.main(["--site-red", tag])
        assert e.value.code == 2


def test_a_build_on_the_store_gets_only_its_version_files_again(repo):
    """(W69 review) an upload that worked and a version file that did not: the same number would be refused by the store's check."""
    _tag_rc(repo)
    _out(repo).mkdir(parents=True)
    head = rc.git("rev-parse", "HEAD").strip()
    (_out(repo) / "gate.txt").write_text(f"PASS {head}\n")
    for lane in ("android", "ios"):
        (_out(repo) / f"{lane}.up").write_text(f"{head} 51\n")
    run = Runner()
    with pytest.raises(rc.Stop, match="play.json is not this build's"):
        rc.rc(start="gate", number=51, runner=run)
    assert run.calls == []                                                 # Android's too: play.json is not there
    (repo / "app/dist/aab").mkdir(parents=True)
    (repo / "app/dist/aab/play.json").write_text(json.dumps({"build": 52}))
    with pytest.raises(rc.Stop, match="play.json is not this build's"):
        rc.rc(start="gate", number=51, runner=run)
    (repo / "app/dist/aab/play.json").write_text(json.dumps({"build": 51}))
    with pytest.raises(rc.Stop, match=r"stopped at android \(exit 3\).*FROM=gate BUILD_NUMBER=51"):
        rc.rc(start="gate", number=51, runner=Runner(fail="play-files"))
    with pytest.raises(rc.Stop, match="appstore.json is not this build's"):
        rc.rc(start="gate", number=51, runner=run)
    assert run.names() == ["play-files"]
    (repo / "app/dist/ios").mkdir(parents=True)
    (repo / "app/dist/ios/appstore.json").write_text(json.dumps({"version": "0.12.0", "build": 51}))
    run = Runner()
    assert rc.rc(start="gate", number=51, runner=run) == 0
    assert run.names()[:3] == ["ios-files", "ios-files", "play-notes"] and run.uploads == []       # android's was done the first time
    assert [a[a.index("--remote") + 1] for n, a in run.argvs if n == "ios-files"] == [
        f"bc-fishing-regulations-staging/app/ios/{f}" for f in ("0.12.0.json", "appstore.json")]


def test_an_upload_that_broke_off_asks_for_a_new_number(repo):
    _tag_rc(repo)
    from pipeline import build_counter as bc
    (bc.secrets_dir() / bc.STORE_LAST["android"]).write_text("51\n")         # build-apk writes it just before the upload
    with pytest.raises(rc.Stop, match=r"android: the upload of build 51 began.*make rc FROM=claim"):
        rc.rc(start="gate", number=51, runner=Runner(fail="android"))
    _version_code_commit(repo, 51)                                         # the one the broken upload left, and the new number's on top
    _version_code_commit(repo, 52)
    assert rc.rc_commit()[1] == "v0.12.0-rc.2"
    assert rc.rc(start="notes", number=52, runner=Runner()) == 0


def test_an_iphone_upload_that_broke_off_says_where_to_look(repo):
    _tag_rc(repo)

    class Broken(Runner):
        def __call__(self, argv, env=None, log=None):
            code = super().__call__(argv, env, log)
            if log is not None and "build-ios" in " ".join(argv):
                Path(log).write_text("build-ios-testflight: the release gate passed (abc): uploading\n")
                return 1
            return code
    with pytest.raises(rc.Stop, match=r"ios: the upload of build 51 began.*FROM=claim.*FROM=gate BUILD_NUMBER=51"):
        rc.rc(start="gate", number=51, runner=Broken())


def test_an_iphone_precheck_that_fails_names_a_rerun_with_android(repo):
    _tag_rc(repo)
    with pytest.raises(rc.Stop, match=r"stopped at ios \(exit 3\).*make rc FROM=gate BUILD_NUMBER=51"):
        rc.rc(start="gate", number=51, runner=Runner(fail="ios-precheck"))


def test_a_commit_landing_before_the_build_gets_no_pass_in_the_rc_s_name(repo):
    """(second W69 review) the gate would test that commit, and its PASS would stay on disk as the rc's."""
    _tag_rc(repo)

    class Lands(Runner):
        def __call__(self, argv, env=None, log=None):
            if "ci_status" in " ".join(argv):
                _version_code_commit(repo, path="app/other.json")
            return super().__call__(argv, env, log)
    run = Lands()
    with pytest.raises(rc.Stop, match="more than the versionCode commit past v0.12.0-rc.2"):
        rc.rc(start="gate", number=51, runner=run)
    assert "gate" not in run.names() and not (_out(repo) / "gate.txt").exists()


def test_records_without_a_pass_never_stand_for_one(repo):
    _tag_rc(repo)
    _out(repo).mkdir(parents=True)
    head = rc.git("rev-parse", "HEAD").strip()
    for lane in ("android", "ios"):
        (_out(repo) / f"{lane}.up").write_text(f"{head} 51\n")
    run = Runner(fail="gate")
    with pytest.raises(rc.Stop, match="stopped at gate"):                  # `up` with no PASS: the gate runs, no shortcut
        rc.rc(start="gate", number=51, runner=run)
    assert "gate" in run.names() and "play-files" not in run.names()
    for lane in ("android", "ios"):
        (_out(repo) / f"{lane}.done").write_text(f"{head} 51\n")
    with pytest.raises(rc.Stop, match="has no PASS for"):
        rc.rc(start="gate", number=51, runner=Runner())


def test_fewer_than_three_heavy_slots_are_refused(repo, monkeypatch):
    _tag_rc(repo)
    monkeypatch.setenv("HEAVY_MAX_SLOTS", "2")
    run = Runner()
    with pytest.raises(rc.Stop, match="three are needed"):
        rc.rc(start="gate", number=51, runner=run)
    assert run.calls == []
    monkeypatch.setenv("HEAVY_MAX_SLOTS", "3")
    assert rc.rc(start="gate", number=51, runner=Runner()) == 0


HOLD = 'source deploy/lib/build-links.sh; cd "$REPO"; hold_for_gate build-x "$SHA"; echo "rc=$?"'


def _hold(repo: Path, sha: str, **env: str) -> str:
    r = subprocess.run(["bash", "-c", HOLD], cwd=ROOT, capture_output=True, text=True, timeout=20,
                       env={**os.environ, "REPO": str(repo), "SHA": sha, "RC_HOLD_POLL": "0.05", "RC_PID": str(os.getpid()), **env})
    return r.stdout + r.stderr


def test_the_builds_own_wait_goes_on_only_for_a_pass_of_this_commit(repo, tmp_path):
    _tag_rc(repo)
    f, head = tmp_path / "gate.txt", rc.git("rev-parse", "HEAD").strip()
    assert "rc=0" in _hold(repo, head, RC_GATE_HOLD="")                      # a build started by hand: as before
    f.write_text(f"PASS {head}\n")
    assert "rc=0" in _hold(repo, head, RC_GATE_HOLD=str(f))
    _version_code_commit(repo)
    assert "rc=0" in _hold(repo, rc.git("rev-parse", "HEAD").strip(), RC_GATE_HOLD=str(f))    # the versionCode commit on top
    _version_code_commit(repo, path="app/other.json")
    assert "passed on" in (o := _hold(repo, rc.git("rev-parse", "HEAD").strip(), RC_GATE_HOLD=str(f))) and "rc=1" in o
    for text in (f"FAIL {head}\n", "PASS\n", "PASS 0123456789abcdef\n"):
        f.write_text(text)
        assert "nothing was uploaded" in (o := _hold(repo, head, RC_GATE_HOLD=str(f))) and "rc=1" in o, text
    f.unlink()
    gone = subprocess.Popen(["true"])
    gone.wait()
    assert "make rc is gone" in (o := _hold(repo, head, RC_GATE_HOLD=str(f), RC_PID=str(gone.pid))) and "rc=1" in o
    assert "no verdict" in (o := _hold(repo, head, RC_GATE_HOLD=str(f), RC_HOLD_MAX="0")) and "rc=1" in o


def test_both_builds_wait_before_anything_leaves_the_mac():
    apk, ios = ((ROOT / "deploy/staging" / f).read_text() for f in ("build-apk.sh", "build-ios-testflight.sh"))
    finish = apk[apk.index("play_finish() {"):]
    assert finish.index("hold_for_gate build-apk") < finish.index("  commit_bump\n") < finish.index("play-upload.py")
    assert ios.index(">\"$RC_IOS_STARTED\"") < ios.index("xcodebuild archive -workspace \"$WS\"") \
        < ios.index("hold_for_gate build-ios-testflight") < ios.index("\nxcodebuild -exportArchive -archivePath")
    assert finish.index("play-upload.py") < finish.index('rc_record android up "$CODE"') < finish.index("$WR r2 object put")
    assert ios.index("\nxcodebuild -exportArchive -archivePath") < ios.index('rc_record ios up "$BUILD_NO"') < ios.index("wrangler r2 object put --remote \"$BUCKET")
    assert "|| hold_for_gate build-ios-testflight \"$SHA_FULL\" || exit 1" in ios and "|| hold_for_gate build-apk \"$SHA_FULL\" || exit 1" in apk


def test_a_red_or_missing_site_run_stops_naming_what_to_do(repo, monkeypatch):
    _tag_rc(repo)
    with pytest.raises(rc.Stop, match=r"staging-deploy run 77 is not green.*gh run rerun 77 --failed.*make rc FROM=site"):
        rc.rc(start="site", runner=Runner(fail="site"))
    monkeypatch.setattr(rc, "site_run", lambda tag: None)
    with pytest.raises(rc.Stop, match=r"no staging-deploy run for v0\.12\.0-rc\.2.*gh workflow run staging-deploy.yml --ref v0\.12\.0-rc\.2 -f tag=v0\.12\.0-rc\.2"):
        rc.rc(start="site", runner=Runner())


def test_refused_off_a_release_branch_and_without_the_release_s_tags(repo):
    with pytest.raises(rc.Stop, match=r"carries no v\*-rc\.\* tag and no data/r-\* tag"):
        rc.rc(runner=Runner())                                             # the release tagged nothing
    _git(repo, "checkout", "-q", "-b", "main")
    with pytest.raises(rc.Stop, match="not release/<x.y.z>"):
        rc.rc(runner=Runner())


def test_an_app_only_rc_takes_the_data_tag_behind_it(repo):
    """A release rerun on the same data, with only code picked since, tags rc.4 on the new HEAD; the data tag stays on the
    commit its upload named. The builds get that r-id, and the versionCode commit on top still finds the rc."""
    _git(repo, "tag", "data/r-0000000000aa", "HEAD~2")
    _git(repo, "tag", "data/r-ffffffffff99", "HEAD~4")    # an older data release, further back (and later by name: nearest wins)
    _git(repo, "tag", "v0.12.0-rc.4")
    head = subprocess.run(["git", "rev-parse", "HEAD"], cwd=repo, capture_output=True, text=True).stdout.strip()
    assert rc.rc_commit() == (head, "v0.12.0-rc.4", "r-0000000000aa")
    run = Runner(on_android=lambda: _version_code_commit(repo))
    rc.rc(start="claim", runner=run)
    assert {(n, e["EXPO_PUBLIC_APP_RC"], e["EXPO_PUBLIC_DATA_RID"]) for n, e in run.calls if n in ("android", "ios")} == {
        ("android", "v0.12.0-rc.4", "r-0000000000aa"), ("ios", "v0.12.0-rc.4", "r-0000000000aa")}
    assert rc.rc_commit() == (head, "v0.12.0-rc.4", "r-0000000000aa")    # HEAD~1 under the versionCode commit


def test_an_rc_with_no_data_tag_anywhere_is_still_refused(repo):
    _git(repo, "tag", "v0.12.0-rc.4")
    with pytest.raises(rc.Stop, match=r"carries no data/r-\* tag"):
        rc.rc(start="claim", runner=Runner())


def test_feeds_is_skipped_when_the_worker_did_not_move(repo):
    _git(repo, "tag", "v0.12.0-rc.0")                                      # the previous rc, after the worker moved
    (repo / "x").write_text("x")
    _git(repo, "add", "-A")
    _git(repo, "commit", "-q", "-m", "fix(T4): x")
    run = Runner(on_release=lambda: _tag_rc(repo))
    rc.rc(runner=run)
    assert [n for n, _ in run.calls][0] == "release"



def _move_data_worker(repo: Path) -> None:
    f = repo / rc.DATA_WORKER[0]
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("// robots.txt + noindex (T1478)")
    _git(repo, "add", "-A")
    _git(repo, "commit", "-q", "-m", "feat(T1478): the data host keeps out of Google")


def test_a_moved_data_worker_deploys_before_the_release_and_its_failure_names_the_rerun(repo, capsys):
    """caught (rc.3, 2026-12-14): the data worker was a hand step; the release smoked staging with the old one (T1478)."""
    run = Runner(fail="release")                                             # each run stops at the release: no tags needed
    with pytest.raises(rc.Stop, match="stopped at release"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "release"]      # unchanged since v0.11.0: skipped, said
    assert "make rc: dataworker: the staging data worker unchanged since v0.11.0: skipped" in capsys.readouterr().out
    _move_data_worker(repo)
    run = Runner(fail="release")
    with pytest.raises(rc.Stop, match="stopped at release"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "dataworker", "release"]
    assert run.argvs[1][1] == ["npx", "--prefix", "app", "wrangler", "deploy", "-c", "deploy/staging/data.wrangler.toml"]
    run = Runner(fail="dataworker")
    with pytest.raises(rc.Stop, match=r"stopped at dataworker \(exit 3\).*make rc FROM=dataworker"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "dataworker"]
    run = Runner()
    rc.rc(dry=True, runner=run)
    assert "dataworker" not in [n for n, _ in run.calls]                   # no dry deploy: only said
    assert "dataworker: [dry-run] would run npx --prefix app wrangler deploy" in capsys.readouterr().out



def test_a_rerun_from_the_release_does_not_deploy_the_data_worker_again(repo):
    """(W69 review of #910) FROM=release and later start past the deploy, even when the worker moved."""
    _move_data_worker(repo)
    run = Runner(fail="release")
    with pytest.raises(rc.Stop, match="stopped at release"):
        rc.rc(start="release", runner=run)
    assert [n for n, _ in run.calls] == ["release"]


def test_a_first_rc_with_no_v_tag_deploys_the_data_worker(repo):
    """(W69 review of #910) no v* tag behind HEAD: nothing to compare with, so both workers deploy."""
    _git(repo, "tag", "-d", "v0.11.0")
    run = Runner(fail="release")
    with pytest.raises(rc.Stop, match="stopped at release"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "dataworker", "release"]

def test_the_noindex_checks_run_after_the_site_deploy_not_in_the_smoke_after_the_upload():
    """caught (rc.3, 2026-12-14): the release's smoke ran before the site and worker deploys and failed the three T1477 /
    T1478 checks. The smoke after the upload leaves the `noindex` group out; site.sh's smoke (no --only) runs it."""
    from pipeline import release
    root = Path(rc.REPO_ROOT)
    smoke = (root / "app/tools/smoke-staging.mjs").read_text()
    groups = set(re.findall(r"if \(ONLY\.includes\('(\w+)'\)\) await", smoke))
    assert {"http", "noindex", "browser", "desktop"} <= groups
    default = re.search(r"const ONLY = opt\('--only', '([^']+)'\)", smoke).group(1).split(",")
    assert "noindex" in default
    cmd = release.smoke_cmd()
    after_upload = cmd[cmd.index("--only") + 1].split(",")
    assert "noindex" not in after_upload and set(after_upload) == set(default) - {"noindex"}
    upload = (root / "deploy/staging/upload.sh").read_text()
    assert f"smoke-staging.mjs --only {release.SMOKE_AFTER_UPLOAD} " in upload
    site = next(ln for ln in (root / "deploy/staging/site.sh").read_text().splitlines() if "smoke-staging.mjs" in ln and "node" in ln)
    assert "--only" not in site                                            # the last deploy: the whole default set
    assert rc.STEPS.index("dataworker") < rc.STEPS.index("release") < rc.STEPS.index("site")   # the site: the rc tag's run

def test_the_dry_run_claims_nothing_and_passes_each_script_its_own_dry_run(repo):
    run = Runner()
    assert rc.rc(dry=True, runner=run) == 0
    assert not (bc.secrets_dir() / "build-counter").exists()
    assert [n for n, _ in run.calls] == ["release", "android", "ios"]   # feeds has no dry run: only said
    assert all("BUILD_NUMBER" not in e for _, e in run.calls)
    assert rc.plan(True, "py")["release"] == ["py", "-m", "pipeline", "release", "--staging", "--dry-run"]
    assert rc.plan(False, "py")["release"][-1] == "--push"


def test_build_apk_s_versioncode_commit_moves_head_and_the_rc_still_goes_on(repo):
    """HEAD really moves (a real commit in the temp repo): ios, a FROM=ios rerun and FROM=notes keep the rc's tags."""
    run = Runner(on_release=lambda: _tag_rc(repo), on_android=lambda: _version_code_commit(repo))
    assert rc.rc(runner=run) == 0
    assert [(n, e["EXPO_PUBLIC_APP_RC"], e["EXPO_PUBLIC_DATA_RID"]) for n, e in run.calls if n in ("android", "ios")] == \
        [("android", "v0.12.0-rc.2", "r-5fdc1a49235d"), ("ios", "v0.12.0-rc.2", "r-5fdc1a49235d")]
    notes = repo / "app/dist/rc/v0.12.0-rc.2/what-to-test.txt"
    assert notes.read_text().splitlines()[0] == "What to test (since v0.11.0):"
    notes.unlink()
    (notes.parent / "ios.done").unlink()                                   # as if the iPhone build had failed
    run = Runner()
    assert rc.rc(start="ios", number=51, runner=run) == 0                 # the rerun after the commit
    assert run.calls[0][1]["EXPO_PUBLIC_APP_RC"] == "v0.12.0-rc.2"
    assert notes.read_text().splitlines()[1:] == ["- Spots show parking.", "- The bell clears.", "- Faster map."]
    assert not (repo / "app/dist/rc/None").exists()


def test_a_commit_past_the_rc_that_is_more_than_app_json_is_refused_and_notes_never_write_an_untagged_folder(repo):
    _tag_rc(repo)
    _version_code_commit(repo, path="app/apps/mobile/other.json")
    for start in ("ios", "notes"):
        with pytest.raises(rc.Stop, match="carries no v"):
            rc.rc(start=start, number=51, runner=Runner())
    assert not (repo / "app/dist/rc").exists()


def _fake_py(tmp_path: Path, body: str) -> str:
    py = tmp_path / "fake-python"
    py.write_text(f"#!/bin/sh\n{body}\n")
    py.chmod(0o755)
    return str(py)


def test_the_claim_is_above_play_s_live_highest_and_stops_when_play_cannot_be_asked(repo, tmp_path, monkeypatch):
    monkeypatch.setattr(rc, "play_highest", PLAY_HIGHEST)
    _tag_rc(repo)
    run = Runner()
    assert rc.rc(start="claim", py=_fake_py(tmp_path, 'echo "$*" > "$0.args"; echo 70'), runner=run) == 0
    assert (tmp_path / "fake-python.args").read_text().split() == \
        ["deploy/staging/play-upload.py", "--package", "ca.canifishthis.app", "--max-version-code"]
    assert [e["BUILD_NUMBER"] for n, e in run.calls if n in ("android", "ios")] == ["71", "71"]          # Play at 70, every local source at 50
    counter = bc.secrets_dir() / "build-counter"
    with pytest.raises(rc.Stop, match=r"could not ask Play.*nothing claimed.*FROM=claim"):
        rc.rc(start="claim", py=_fake_py(tmp_path, "echo 'no service account' >&2; exit 1"), runner=Runner())
    assert counter.read_text() == "71\n"
    assert rc.rc(dry=True, start="claim", py=_fake_py(tmp_path, "exit 9"), runner=Runner()) == 0   # a dry run asks nobody


def test_the_claim_is_above_app_store_connect_s_highest_too_and_its_escape_is_said(repo, tmp_path, monkeypatch, capsys):
    """(T1493 § 7.7) the iPhone's floor: App Store Connect's highest build, any machine's upload; not asked = stop."""
    _tag_rc(repo)
    monkeypatch.setattr(bc, "asc_highest", lambda node="node": 80)
    run = Runner()
    assert rc.rc(start="claim", runner=run) == 0
    assert [e["BUILD_NUMBER"] for n, e in run.calls if n in ("android", "ios")] == ["81", "81"]

    def refused(node="node"):
        raise bc.Refused("could not ask App Store Connect for its highest build number (exit 1: no key)")
    monkeypatch.setattr(bc, "asc_highest", refused)
    with pytest.raises(rc.Stop, match=r"could not ask App Store Connect.*nothing claimed.*NO_ASC_FLOOR.*FROM=claim"):
        rc.rc(start="claim", runner=Runner())
    assert (bc.secrets_dir() / "build-counter").read_text() == "81\n"
    run = Runner()
    assert rc.rc(start="claim", runner=run, no_asc_floor="Apple is down") == 0
    assert "App Store Connect NOT asked for its highest build (--no-asc-floor): Apple is down" in capsys.readouterr().out
    assert rc.plan(False, "py", "Apple is down")["ios"][-1] == "--no-asc-floor=Apple is down"


def test_fixedin_step_runs_after_notes_and_says_the_log_goes_in_the_push(repo, capsys):
    """T1493 step 8: the last step sets "Fixed in" from the rc tag; the closing line names the changed file."""
    (repo / "tickets").mkdir()
    (repo / "tickets" / "T9-x.md").write_text("# T9\n\nStatus: DONE — abc\n")
    log = repo / ff.LOG
    log.write_text("| ID | Date | Channel | Tester | Version | Summary | Ticket | Status | Fixed in |\n|---|---|---|---|---|---|---|---|---|\n"
                   "| F01 | d | c | T-1 | 0.12.0 | s | T9 | fixed in main | 0.12.0 (pending) |\n")
    _git(repo, "add", "-A")
    _git(repo, "commit", "-q", "-m", "docs: log")
    run = Runner(on_release=lambda: _tag_rc(repo))
    assert rc.STEPS[-4:] == ("notes", "fixedin", "speed", "site")
    assert rc.rc(runner=run) == 0
    assert log.read_text().splitlines()[-1].endswith("| 0.12.0 (pending, in rc.2) |")
    assert "feedback-log.md changed too" in capsys.readouterr().out


def test_speed_step_benches_this_build_then_attaches_the_report_to_the_rc_tag(repo, capsys):
    """(T1524) the last step: the bench through heavy.sh on the fresh emulator, then the report for the rc tag, published;
    a failure stops naming the rerun; the dry run only says both commands (with the report's own --dry-run)."""
    _tag_rc(repo)
    run = Runner()
    assert rc.rc(start="speed", runner=run) == 0
    (bench_name, bench_env), (cond_name, cond_env), (rep_name, _), (site_name, _) = run.calls
    assert site_name == "site"
    assert (bench_name, cond_name, rep_name, bench_env["TESTBED_AVD"], cond_env["TESTBED_AVD"]) == (
        "speed-bench", "speed-cond", "speed-report", "n1_pixel", "n1_pixel")
    bench, cond, rep = rc.speed_cmds("v0.12.0-rc.2", False)
    assert bench[:3] == ["bash", "scripts/heavy.sh", "speed-v0.12.0-rc.2"] and bench[-2:] == ["--out", "app/dist/rc/v0.12.0-rc.2/speed"]
    assert rep[-3:] == ["--tag", "v0.12.0-rc.2", "--publish"]
    # (T1569) the Conditions open from a map tap: its own session on the bench's APK (no --build), into the same folder
    assert bench[bench.index("app/tools/testbed/run.mjs") + 1:bench.index("--no-r2")] == ["tab-times", "speed", "storage-size"]
    assert cond[cond.index("app/tools/testbed/run.mjs") + 1:cond.index("--no-r2")] == ["cond-open"]
    assert "--build" not in cond and cond[-2:] == bench[-2:]
    assert "--dry-run" in rc.speed_cmds("v0.12.0-rc.2", True)[2]
    # (T1569 review) a failed cond-open only WARNS: the report still runs, the rc is not stopped
    warned = Runner(fail="speed-cond")
    assert rc.rc(start="speed", runner=warned) == 0
    assert [n for n, _ in warned.calls] == ["speed-bench", "speed-cond", "speed-report", "site"]
    assert "WARNING: cond-open failed (exit 3)" in capsys.readouterr().out
    with pytest.raises(rc.Stop, match=r"stopped at speed: the bench failed \(exit 3\).*The builds are out: push now: git push "
                                      r"origin release/0\.12\.0 .*versionCode commit.*make rc FROM=speed"):
        rc.rc(start="speed", runner=Runner(fail="speed-bench"))
    with pytest.raises(rc.Stop, match=r"the report failed.*push now: git push origin release/0\.12\.0"):
        rc.rc(start="speed", runner=Runner(fail="speed-report"))
    capsys.readouterr()
    run = Runner()
    assert rc.rc(dry=True, start="speed", runner=run) == 0
    assert run.calls == []
    out = capsys.readouterr().out
    assert "[dry-run] would run (TESTBED_AVD=n1_pixel): bash scripts/heavy.sh speed-v0.12.0-rc.2" in out
    assert "speed-report.mjs --run app/dist/rc/v0.12.0-rc.2/speed --tag v0.12.0-rc.2 --publish --dry-run" in out


PHONE = 'log() { echo "$*"; }; SERIAL=emulator-5580 AVD=n1_pixel; source app/tools/testbed/lib/phone-ours.sh; phone_ours; echo "rc=$?"'


def test_a_running_emulator_that_is_not_this_run_s_is_refused(tmp_path):
    adb = tmp_path / "adb"
    for name, want in (("n1_pixel", "rc=0"), ("n1_pixel_mapbox", "rc=1"), ("", "rc=1")):
        adb.write_text(f"#!/bin/sh\nprintf '{name}\\r\\nOK\\r\\n'\n")
        adb.chmod(0o755)
        got = subprocess.run(["bash", "-c", PHONE], cwd=ROOT, capture_output=True, text=True, timeout=20,
                             env={**os.environ, "PATH": f"{tmp_path}:{os.environ['PATH']}"})
        assert want in got.stdout, (name, got.stdout, got.stderr)
    session = (ROOT / "app/tools/testbed/session.sh").read_text()          # asked before the APK build, and again at the boot
    assert session.count("phone_ours || exit 1") == 2
    assert session.index("phone_ours || exit 1") < session.index('log "building the APK"') < session.rindex("phone_ours || exit 1")
