"""(T1714) the release command says what is true of THIS run: what staging serves now, what this upload started, which
release a check is about, and which minimum app goes up. The `world` is `test_release_command`'s: nothing builds, uploads
or reaches git."""
from __future__ import annotations

import json

from pipeline import release as R
from pipeline.tests.test_release_command import (  # noqa: F401  (`world` is a fixture)
    LIVE, NEW, _latest, _names, _reach, _release, _staging, world)


def _rec(rid: str = NEW) -> dict:
    return json.loads(R.LEDGER.read_text())["releases"][rid]


# ── ops-2: "on staging" is asked of staging ──────────────────────────────────────────────────────────────────────────

def test_a_release_another_one_replaced_on_staging_is_sent_again(world, capsys):  # noqa: F811
    assert _staging() == 0
    led = json.loads(R.LEDGER.read_text())
    led["releases"][NEW]["replaced_by"] = "r-other"
    R.save_ledger(led)
    world["staging_serves"] = "r-other"
    world["calls"].clear()
    capsys.readouterr()
    assert _staging() == 0
    out = capsys.readouterr().out
    assert _names(world).count("upload") == 1 and "already on staging" not in out
    assert f"{NEW} was uploaded" in out and "and staging serves r-other now: it is sent again" in out
    assert "replaced_by" not in _rec() and _rec()["staged_at"]
    world["staging_serves"] = NEW                                      # and what it does serve is not sent twice
    world["calls"].clear()
    assert _staging() == 0 and "upload" not in _names(world)
    assert "already on staging" in capsys.readouterr().out


def test_a_staging_that_cannot_be_asked_stops_and_never_says_on_staging(world, monkeypatch, capsys):  # noqa: F811
    assert _staging() == 0
    capsys.readouterr()

    def unreadable():
        raise OSError("no route")
    monkeypatch.setattr(R, "staging_release", unreadable)
    assert _staging() == 1
    io = capsys.readouterr()
    assert "staging could not be asked what it serves now (OSError: no route)" in io.err
    assert "already on staging" not in io.out


# ── ops-3: the same data sent again from a newer commit still ships from its tag ─────────────────────────────────────

def test_reupload_from_a_newer_commit_keeps_the_commit_its_data_tag_names(world):  # noqa: F811
    assert _staging() == 0 and _rec()["ship_commit"] == "abc123"
    world["head"], world["commits"] = "def456", {"abc123", "def456"}
    assert R.main(["--staging", "--reupload"]) == 0
    r = _rec()
    assert r["ship_commit"] == "abc123" == world["remote_tags"][f"data/{NEW}"]
    assert r["uploaded_commit"] == "def456" == world["remote_tags"]["v0.9.0-rc.2"]


# ── r6-new-2: what an earlier upload started is not this one's ───────────────────────────────────────────────────────

def test_a_reupload_that_pushes_no_rc_says_no_site_deploy_runs(world, capsys):  # noqa: F811
    assert _staging(site_after_tag="hotspot") == 0
    assert _rec()["rc_pushed"] == "v0.9.0-rc.1"
    capsys.readouterr()
    assert R.main(["--staging", "--reupload", "--site-after-tag", "hotspot"]) == 0
    out = capsys.readouterr().out
    assert "WARNING: no new rc tag was pushed, so no staging-deploy run starts" in out
    assert "run in staging-deploy.yml on v0.9.0-rc.1" not in out and _rec()["rc_pushed"] is None


def test_a_reupload_forgets_the_last_uploads_smoke(world):  # noqa: F811
    assert _staging() == 0 and _rec()["smoked_at"]
    for failed, redone in (("smoke", ["smoke"]), ("upload", ["upload", "smoke"])):
        world["fail"] = {failed}
        assert R.main(["--staging", "--reupload"]) == 1
        assert not {"smoked_at", "staged_at"} & set(_rec())            # production asks for `staged_at`
        world["fail"] = set()
        world["calls"].clear()
        assert _staging() == 0                                         # and the rerun does what did not pass
        assert [n for n in _names(world) if n in ("upload", "smoke")] == redone and _rec()["smoked_at"]


# ── website-4: a new water's address is in the commit the rc names ───────────────────────────────────────────────────

def test_the_new_waters_addresses_are_committed_before_the_tests_and_the_tag(world, monkeypatch, capsys):  # noqa: F811
    real = R.run_cmd

    def run_cmd(cmd, **kw):
        if "--slugs-only" in cmd and world["wrote"]:
            world["slugs_changed"] = ["app/seo/slug-map.json"]
        return real(cmd, **kw)
    world["wrote"] = True
    monkeypatch.setattr(R, "run_cmd", run_cmd)
    world["fail"] = {"slugs"}
    assert R.main(["--staging", "--push"]) == 1
    assert "web addresses of r-new000000000's new waters could not be saved" in capsys.readouterr().err
    assert world["slugs_committed"] == [] and _latest(world) == LIVE
    assert R.main(["--staging", "--push"]) == 1                        # what the stopped run left is not committed blind
    assert "the web address map has an uncommitted edit (app/seo/slug-map.json)" in capsys.readouterr().err
    world["fail"], world["slugs_changed"] = set(), []
    world["calls"].clear()
    assert R.main(["--staging", "--push"]) == 0
    names = _names(world)
    assert world["slugs_committed"] == [NEW] and names.index("slugs") < names.index("follow-py") < names.index("upload")
    assert world["pushes"] == 1                                        # the release's own commit goes with its push
    world["calls"].clear()
    assert R.main(["--staging", "--push"]) == 0 and "slugs" not in _names(world)


# ── ops-6, r2-release-4: the minimum app ─────────────────────────────────────────────────────────────────────────────

def test_a_new_release_is_planned_with_the_codes_minimum_not_the_live_ones_record(world, capsys, monkeypatch):  # noqa: F811
    """caught: preflight planned the live release's own recorded minimum and never said which apps are left behind."""
    from pipeline.deliver.release import app_gate as AG
    apps = {**AG.table(), "0.6.0": {"water": ["water/1"], "salmon": ["salmon/5"]}}
    monkeypatch.setattr(AG, "table", lambda: apps)
    R.save_ledger({"releases": {LIVE: {"staged_at": "x", "checks": {"min_app_version": "0.5.0"}}}})
    world["code_files"] = {"salmon": {"format": "salmon/5"}}
    world["extra"] = {"salmon": {"url": "x", "format": "salmon/5"}}
    assert _staging() == 0
    out = capsys.readouterr().out
    assert "min app 0.6.0" in out and "RAISED" in out and "min app 0.5.0 (" not in out


def test_the_minimum_never_goes_down_past_a_release_that_was_promoted_and_not_uploaded(world):  # noqa: F811
    led = {"releases": {NEW: {"promoted_at": "x", "live_before": LIVE, "checks": {"min_app_version": "1.0.0"}}}}
    _release(world["root"], NEW, "reach-new", stamp=None)
    assert R.default_min_app(NEW, led) == "1.0.0"                      # what its checks passed with
    led["releases"][NEW].pop("checks")
    assert R.default_min_app(NEW, led) == "0.5.0"                      # else the release before it
    led["releases"][NEW]["uploaded_at"] = "x"
    assert R.said_min_app(led, NEW) is None                            # an uploaded one goes by its own manifest


# ── ops-8: a pass that left tests to the fresh copy ──────────────────────────────────────────────────────────────────

def test_a_fast_fail_that_left_tests_to_a_failed_fresh_copy_runs_again_without_it(world):  # noqa: F811
    world["fresh_copy_rc"] = 1
    assert _staging() == 1 and world["fast_fails"] == 1
    assert _staging() == 1 and world["fast_fails"] == 1                # the fresh copy still follows: not rerun
    assert _staging(no_fresh_copy="GitHub CI is green on it") == 0 and world["fast_fails"] == 2


def test_a_fast_fail_whose_fresh_copy_passed_stands_without_it(world):  # noqa: F811
    world["fail"] = {"build"}
    assert _staging() == 1 and world["fresh_copies"] == 1
    assert _staging(no_fresh_copy="it passed") == 1 and world["fast_fails"] == 1


# ── r2-release-1: a rollback keeps its way forward ───────────────────────────────────────────────────────────────────

def test_the_fix_release_after_a_rollback_still_has_its_baseline(world, capsys):  # noqa: F811
    assert _staging() == 0
    kept = R.HOME / "baseline"
    assert json.loads((kept / LIVE / "report.json").read_text())["digest"] == "reach-live"
    (world["root"] / "LATEST").write_text(LIVE + "\n")                 # the runbook's rollback
    capsys.readouterr()
    _staging()
    assert "baseline FAILED" not in capsys.readouterr().err


def test_a_missing_baseline_names_no_folder_that_is_not_there(world, capsys):  # noqa: F811
    _reach(world["reaches"], "reach-other")
    assert _staging() == 1
    err = capsys.readouterr().err
    assert "STOPPED at baseline" in err and "with --baseline DIR" in err and "full_prev" not in err
    assert _latest(world) == LIVE
