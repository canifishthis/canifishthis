"""(T1493 step 8) one build number for both stores, only rising (pipeline/build_counter.py; W48)."""
from __future__ import annotations

import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest

from pipeline import build_counter as bc
from pipeline.common.curated import REPO_ROOT


@pytest.fixture()
def env(tmp_path: Path) -> tuple[Path, Path]:
    sec = tmp_path / "secrets"
    sec.mkdir()
    app = tmp_path / "app.json"
    app.write_text(json.dumps({"expo": {"android": {"versionCode": 50}, "ios": {"buildNumber": "50"}}}))
    (sec / "play-last-version-code").write_text("52\n")
    (sec / "testflight-last-build").write_text("51\n")
    return sec, app


def test_a_new_counter_is_seeded_above_every_source_and_says_so(env):
    sec, app = env
    n, note = bc.peek(sec, app)
    assert n == 53 and "is new" in note and "play-last-version-code 52" in note
    assert not (sec / "build-counter").exists()           # a peek changes nothing
    assert bc.claim(sec, app) == (53, note)
    assert (sec / "build-counter").read_text() == "53\n"


def test_claims_only_rise_and_a_live_floor_lifts_them(env):
    sec, app = env
    assert [bc.claim(sec, app)[0] for _ in range(3)] == [53, 54, 55]
    assert bc.claim(sec, app, floor=70) == (71, None)      # Play answered 70: above it
    assert bc.peek(sec, app) == (72, None)


def test_parallel_claims_never_share_a_number(env):
    sec, app = env
    with ThreadPoolExecutor(8) as ex:
        got = list(ex.map(lambda _: bc.claim(sec, app)[0], range(16)))
    assert sorted(got) == list(range(53, 69))


@pytest.mark.parametrize("bad", ["", "abc", "0", "52 53", "-4"])
def test_a_counter_that_is_not_one_positive_integer_is_refused_never_reseeded(env, bad):
    sec, app = env
    (sec / "build-counter").write_text(bad)
    with pytest.raises(bc.Refused, match="not one positive integer"):
        bc.claim(sec, app)
    assert (sec / "build-counter").read_text() == bad


def test_check_takes_only_a_claimed_number_above_that_store(env):
    sec, app = env
    n, _ = bc.claim(sec, app)                              # 53, for both stores
    bc.check(n, "android", sec, floor=52)
    bc.check(n, "ios", sec)
    with pytest.raises(bc.Refused, match="never claimed"):
        bc.check(n + 1, "ios", sec)
    with pytest.raises(bc.Refused, match="only go up"):
        bc.check(52, "android", sec)                       # Play's last upload
    with pytest.raises(bc.Refused, match="only go up"):
        bc.check(n, "android", sec, floor=53)              # Play holds 53 already
    (sec / "testflight-last-build").write_text("53\n")    # the iPhone upload of 53 done: a rerun needs a new claim
    with pytest.raises(bc.Refused, match="only go up"):
        bc.check(n, "ios", sec)


def test_the_cli_prints_the_number_and_refuses_with_exit_1(tmp_path):
    home = tmp_path / "home"
    (home / ".canifishthis").mkdir(parents=True)
    run = lambda *a: subprocess.run([sys.executable, "-m", "pipeline.build_counter", *a], cwd=REPO_ROOT,  # noqa: E731
                                    capture_output=True, text=True, env={**os.environ, "HOME": str(home)})
    app = json.loads(bc.APP_JSON.read_text())["expo"]
    first = max(app["android"]["versionCode"], int(app["ios"]["buildNumber"])) + 1
    out = run("claim", "--floor", "0")
    assert out.returncode == 0 and out.stdout == f"{first}\n" and "is new" in out.stderr
    assert run("check", str(first), "--platform", "ios").stdout == f"{first}\n"
    bad = run("check", str(first + 1), "--platform", "android")
    assert bad.returncode == 1 and "never claimed" in bad.stderr and bad.stdout == ""


def _fake(tmp_path: Path, name: str, body: str) -> str:
    p = tmp_path / name
    p.write_text(f"#!/bin/sh\necho \"$*\" > \"$0.args\"\n{body}\n")
    p.chmod(0o755)
    return str(p)


def test_the_stores_live_highest_is_read_or_refused_never_taken_as_zero(tmp_path):
    """(T1493 § 7.7) Play's highest versionCode and App Store Connect's highest build: the claim's floor."""
    assert bc.play_highest(_fake(tmp_path, "py", "echo 70")) == 70
    assert (tmp_path / "py.args").read_text().split() == \
        ["deploy/staging/play-upload.py", "--package", "ca.canifishthis.app", "--max-version-code"]
    assert bc.asc_highest(_fake(tmp_path, "node", "echo 64")) == 64
    assert (tmp_path / "node.args").read_text().split() == ["deploy/staging/testflight-distribute.mjs", "--max-build"]
    for body in ("echo 'no asc-api-key.json' >&2; exit 1", "echo", "echo 1.2"):
        with pytest.raises(bc.Refused, match="could not ask App Store Connect"):
            bc.asc_highest(_fake(tmp_path, "node", body))
    with pytest.raises(bc.Refused, match=r"could not ask Play .*no service account"):
        bc.play_highest(_fake(tmp_path, "py", "echo 'no service account' >&2; exit 1"))
