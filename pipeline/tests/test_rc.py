"""(T1493 step 8) `make rc`: the release path in order, stopped at the first failure, one build number (pipeline/rc.py)."""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

import pytest

from pipeline import build_counter as bc
from pipeline import feedback_fixed_in as ff
from pipeline import rc, release


# (T1493) make rc runs build-apk with EXPO_PUBLIC_APP_RC, EXPO_PUBLIC_DATA_RID and BUILD_NUMBER set, and build-apk's
# fast-fail runs these tests: they make their own rc and PR builds, so the real run's values must not reach them
@pytest.fixture(autouse=True)
def _no_rc_run_env(monkeypatch):
    for k in ("EXPO_PUBLIC_APP_RC", "EXPO_PUBLIC_DATA_RID", "BUILD_NUMBER", "DRY"):
        monkeypatch.delenv(k, raising=False)

PLAY_HIGHEST = rc.play_highest   # the real one; the fixture stands Play in at 0 for the other tests


def _git(repo: Path, *a: str) -> None:
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=repo, check=True, capture_output=True)


@pytest.fixture()
def repo(tmp_path: Path, monkeypatch) -> Path:
    """A release branch: v0.11.0, then commits, the last tagged as the release's stage 7 tags it."""
    r = tmp_path / "repo"
    r.mkdir()
    _git(r, "init", "-q", "-b", "release/0.12.0")
    (r / ff.LOG).parent.mkdir(parents=True)   # ff.LOG, never the literal: the docs-only path guard (test_workflow_pins)
    (r / ff.LOG).write_text("# log\n")
    (r / rc.APP_JSON).parent.mkdir(parents=True)
    (r / rc.APP_JSON).write_text(json.dumps({"expo": {"android": {"versionCode": 50}, "ios": {"buildNumber": "50"}}}))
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
    monkeypatch.setattr(release, "REPO_ROOT", str(r))
    monkeypatch.setattr(bc, "secrets_dir", lambda: sec)
    monkeypatch.setattr(bc.claim, "__defaults__", (app, 0))
    monkeypatch.setattr(bc.peek, "__defaults__", (app, 0))
    monkeypatch.setattr(rc, "play_highest", lambda py: 0)
    monkeypatch.setattr(bc, "asc_highest", lambda node="node": 0)
    monkeypatch.setattr(rc, "app_version", lambda: "0.12.0")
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


class Runner:
    def __init__(self, fail: str | None = None, on_release=None, on_android=None):
        self.calls: list[tuple[str, dict]] = []
        self.argvs: list[tuple[str, list[str]]] = []
        self.fail, self.on_release, self.on_android = fail, on_release, on_android

    def __call__(self, argv, env=None):
        name = next(s for s, frag in (("speed-report", "speed-report.mjs"), ("speed-cond", "cond-open"), ("speed-bench", "testbed/run.mjs"), ("play-notes", "play-upload"), ("tf-notes", "testflight-distribute"), ("feeds", "feeds.sh"), ("dataworker", "data.wrangler.toml"), ("release", "release"), ("site", "site-all"),
                                      ("android", "build-apk"), ("ios", "build-ios")) if frag in " ".join(argv))
        self.calls.append((name, env or {}))
        self.argvs.append((name, list(argv)))
        if name == "release" and self.on_release:
            self.on_release()
        if name == "android" and self.on_android:
            self.on_android()
        return 3 if name == self.fail else 0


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

    def runner(argv, env=None):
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
    assert [n for n, _ in run.calls] == ["feeds", "dataworker", "release", "site", "android", "ios", "play-notes", "tf-notes",
                                         "speed-bench", "speed-cond", "speed-report"]
    builds = [e for n, e in run.calls if n in ("android", "ios")]
    assert [(e["BUILD_NUMBER"], e["EXPO_PUBLIC_APP_RC"], e["EXPO_PUBLIC_DATA_RID"]) for e in builds] == \
        [("51", "v0.12.0-rc.2", "r-5fdc1a49235d")] * 2
    assert (repo / "app/dist/rc/v0.12.0-rc.2/what-to-test.txt").read_text().splitlines()[1:] == \
        ["- Spots show parking.", "- The bell clears.", "- Faster map."]
    assert "next: git push origin release/0.12.0" in capsys.readouterr().out
    # rc.2 keeps 0.12.0, which Play builds read from rc.1: only build-apk is told so, with its reason
    android = next(a for n, a in run.argvs if n == "android")
    assert android[-1] == "--same-version=v0.12.0-rc.2: a later rc of 0.12.0 keeps the version Play builds read from rc.1"
    assert not any(x.startswith("--same-version") for n, a in run.argvs if n != "android" for x in a)


def test_only_a_later_rc_passes_the_same_version_check():
    assert rc.same_version("v0.12.0-rc.1") == []
    assert rc.same_version(None) == [] and rc.same_version("v0.12.0") == [] and rc.same_version("data/r-1") == []
    assert rc.same_version("v0.12.0-rc.10")[0].startswith("--same-version=v0.12.0-rc.10: ")


def test_a_failed_step_stops_the_rest_and_names_the_rerun(repo):
    run = Runner(fail="android", on_release=lambda: _tag_rc(repo))
    with pytest.raises(rc.Stop, match=r"stopped at android \(exit 3\).*make rc FROM=android BUILD_NUMBER=51"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "dataworker", "release", "site", "android"]
    run = Runner()
    assert rc.rc(start="ios", number=51, runner=run) == 0                 # the rerun takes the number claimed before
    assert [(n, e["BUILD_NUMBER"]) for n, e in run.calls if n == "ios"] == [("ios", "51")]
    with pytest.raises(rc.Stop, match="a new rc claims its own"):
        rc.rc(start="release", number=51, runner=Runner())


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
    assert [n for n, _ in run.calls][:2] == ["dataworker", "release"]



def test_every_rc_deploys_the_data_worker_before_the_release_and_its_failure_names_the_rerun(repo, capsys):
    """caught (rc.3, 2026-12-14): the data worker was a hand step; the release smoked staging with the old one (T1478).
    (T1714, ops-9) Not only when it moved since the last tag: `release --staging` alone tags an rc and deploys no worker,
    so the next rc said "unchanged since" a tag whose worker never went out."""
    run = Runner(fail="site")                                             # each run stops at site: no tags needed
    with pytest.raises(rc.Stop, match="stopped at site"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "dataworker", "release", "site"]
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
    """(W69 review of #910) FROM=release and later start past the deploy."""
    run = Runner(fail="site")
    with pytest.raises(rc.Stop, match="stopped at site"):
        rc.rc(start="release", runner=run)
    assert [n for n, _ in run.calls] == ["release", "site"]


def test_a_first_rc_with_no_v_tag_deploys_the_feeds_worker_too(repo):
    """(W69 review of #910) no v* tag behind HEAD: nothing to compare the feeds worker with, so both workers deploy."""
    _git(repo, "tag", "-d", "v0.11.0")
    run = Runner(fail="site")
    with pytest.raises(rc.Stop, match="stopped at site"):
        rc.rc(runner=run)
    assert [n for n, _ in run.calls] == ["feeds", "dataworker", "release", "site"]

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
    assert rc.STEPS.index("dataworker") < rc.STEPS.index("release") < rc.STEPS.index("site")

def test_the_dry_run_claims_nothing_and_passes_each_script_its_own_dry_run(repo):
    run = Runner()
    assert rc.rc(dry=True, runner=run) == 0
    assert not (bc.secrets_dir() / "build-counter").exists()
    assert [n for n, _ in run.calls] == ["release", "site", "android", "ios"]   # feeds has no dry run: only said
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
    run = Runner()
    assert rc.rc(start="ios", number=51, runner=run) == 0                 # the rerun after the commit
    assert run.calls[0][1]["EXPO_PUBLIC_APP_RC"] == "v0.12.0-rc.2"
    assert notes.read_text().splitlines()[1:] == ["- Spots show parking.", "- The bell clears.", "- Faster map."]
    assert not (repo / "app/dist/rc/None").exists()


def test_two_store_builds_and_the_feedback_log_on_top_are_still_that_rc_and_anything_else_is_not(repo, monkeypatch):
    """(T1714, r2-release-2) each store build commits its build number: with two of them on v1.0.0-rc.1 (or the feedback
    log), `make rc FROM=ios` said "make rc again", which tagged nothing new and stopped the same way."""
    _tag_rc(repo)
    at = rc.git("rev-parse", "HEAD").strip()
    assert rc.rc_commit() == (at, "v0.12.0-rc.2", "r-5fdc1a49235d")
    _version_code_commit(repo, 51)
    _version_code_commit(repo, 52)
    (repo / ff.LOG).write_text("# log\nfixed in rc.2\n")
    _git(repo, "commit", "-aqm", "docs(T4): the feedback log")
    assert rc.rc_commit() == (at, "v0.12.0-rc.2", "r-5fdc1a49235d")
    # (review) the store builds' own check (build-links.sh `--rc-check`) reads it the same way, or make rc stops there
    monkeypatch.setattr(release, "app_version", lambda: "0.12.0")
    monkeypatch.setattr(release, "newest_rc", lambda version: ("v0.12.0-rc.2", at))
    monkeypatch.setattr(release, "remote_tag_commit", lambda tag: None)
    assert release.rc_check() == 0
    monkeypatch.setattr(rc, "app_version", lambda: "0.13.0")              # another version's rc is never taken
    assert rc.rc_commit()[1] is None
    monkeypatch.setattr(rc, "app_version", lambda: "0.12.0")
    (repo / "f0").write_text("a real change")
    _git(repo, "commit", "-aqm", "fix(T5): more than build numbers")
    assert rc.rc_commit() == (rc.git("rev-parse", "HEAD").strip(), None, None) and release.rc_check() == 1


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
    assert rc.STEPS[-3:] == ("notes", "fixedin", "speed")
    assert rc.rc(runner=run) == 0
    assert log.read_text().splitlines()[-1].endswith("| 0.12.0 (pending, in rc.2) |")
    assert "feedback-log.md changed too" in capsys.readouterr().out


def test_speed_step_benches_this_build_then_attaches_the_report_to_the_rc_tag(repo, capsys):
    """(T1524) the last step: the bench through heavy.sh on the fresh emulator, then the report for the rc tag, published;
    a failure stops naming the rerun; the dry run only says both commands (with the report's own --dry-run)."""
    _tag_rc(repo)
    run = Runner()
    assert rc.rc(start="speed", runner=run) == 0
    (bench_name, bench_env), (cond_name, cond_env), (rep_name, _) = run.calls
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
    assert [n for n, _ in warned.calls] == ["speed-bench", "speed-cond", "speed-report"]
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
