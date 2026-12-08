"""T1066: hidden failures in the feeds code, each now reported with its cause.

  * the HYDAT release check: a failed listing is `(None, cause)`, never the same answer as "no newer HYDAT"; the run
    carries on, prints the cause, a `hydat-check` notice tells the owner once, `index.json` `hydat.checkError` holds it.
    The rule runs in two languages, so ONE committed fixture pins both (AGENTS 40): `hydat-check-cases.json`, read here
    and by app/workers/feeds/test/gauges.hydat-check.test.ts.
  * the DFO page-cache readers refuse a folder that is not there, naming the path and the command that makes it.

Anchor (a)/(b): every tree here is built in `tmp_path` or is the frozen fixture above; nothing reads the live cache and
nothing touches the network (urlopen is stubbed).
"""
from __future__ import annotations

import io
import json
import sys
import urllib.error
from datetime import datetime, timezone
from pathlib import Path

import pytest

from pipeline.gauges.feed import notify as N
from pipeline.gauges.feed import publish as pub
from pipeline.regs.dfo_salmon import entries as EN
from pipeline.regs.dfo_salmon import fetch as F
from pipeline.regs.dfo_salmon import splitwork as SW
from pipeline.regs.dfo_salmon import validate as VA
from pipeline.regs.dfo_salmon import wording as W
from pipeline.regs.review import dfo as RD

ROOT = Path(__file__).resolve().parents[2]
CASES = json.loads((ROOT / "app/workers/feeds/test/fixtures/hydat-check-cases.json").read_text(encoding="utf-8"))
NOW = datetime(2026, 12, 7, 18, 0, tzinfo=timezone.utc)


@pytest.fixture
def fetch_data(monkeypatch):
    monkeypatch.syspath_prepend(str(ROOT / "data"))
    import fetch_data as FD
    return FD


def _serve(monkeypatch, fetch_data, case):
    """Stub urlopen to answer the case's page: its status (0: the network is down) and body."""
    def urlopen(req, *a, **k):
        url = req.full_url if hasattr(req, "full_url") else req
        if case["status"] == 0:
            raise urllib.error.URLError("connection refused")
        if case["status"] != 200:
            raise urllib.error.HTTPError(url, case["status"], "x", {}, io.BytesIO(b""))
        return io.BytesIO(case["body"].encode())
    monkeypatch.setattr(fetch_data.urllib.request, "urlopen", urlopen)


def _boom():
    raise RuntimeError("could not read the HYDAT listing: URLError: down")


@pytest.mark.parametrize("case", CASES["listing"], ids=lambda c: c["name"])
def test_the_listing_read_answers_the_shared_cases(fetch_data, monkeypatch, case):
    _serve(monkeypatch, fetch_data, case)
    want = case["want"]
    if "latest" in want:
        assert fetch_data.hydat_listing_release() == want["latest"]
        assert fetch_data.hydat_latest_release() == want["latest"]
        return
    with pytest.raises(RuntimeError) as e:
        fetch_data.hydat_listing_release()
    assert str(e.value).startswith(want["errorStartsWith"]) and want["errorContains"] in str(e.value)
    assert fetch_data.hydat_latest_release() is None              # the None wrapper stays for the callers that say so


@pytest.mark.parametrize("case", CASES["notices"], ids=lambda c: c["name"])
def test_the_notices_are_the_shared_cases(case):
    i = case["input"]
    got = pub.maintenance_notices(release=i["release"], latest=i["latest"], drift=None, previous=i["previous"],
                                  at=i["at"], check_error=i["checkError"])
    assert got == case["want"]


def test_check_hydat_release_through_the_real_import_path(fetch_data, monkeypatch):
    """`lister=None`: the function imports fetch_data itself; the network is stubbed, the cause comes out as its words."""
    _serve(monkeypatch, fetch_data, CASES["listing"][1])
    latest, err = pub.check_hydat_release()
    assert latest is None and err.startswith("could not read the HYDAT listing ") and "HTTP 500" in err
    _serve(monkeypatch, fetch_data, CASES["listing"][0])
    assert pub.check_hydat_release() == ("20251020", None)


def test_main_prints_the_failed_check_on_stderr(fetch_data, monkeypatch, tmp_path, capsys):
    _serve(monkeypatch, fetch_data, CASES["listing"][1])
    monkeypatch.setattr(pub, "_get", lambda url: None)
    monkeypatch.setattr(pub, "_sleep", lambda s: None)
    roster = tmp_path / "roster.json"
    roster.write_text("[]", encoding="utf-8")
    seen = {}

    class Stop(Exception):
        pass

    def fake_publish(*a, **k):
        seen.update(k)
        raise Stop

    monkeypatch.setattr(pub, "publish", fake_publish)
    monkeypatch.setattr(sys, "argv", ["publish", "--out", str(tmp_path / "o"), "--stations", str(roster), "--no-forecast"])
    with pytest.raises(Stop):
        pub.main()
    err = capsys.readouterr().err
    assert "HYDAT release check FAILED: could not read the HYDAT listing" in err and "HTTP 500" in err
    assert seen["latest_error"].startswith("could not read the HYDAT listing") and seen["latest_release"] is None


def test_the_notice_is_worded_for_the_owner():
    n = CASES["notices"][0]["want"][0]
    assert "release check failed" in N.message(n) and "HTTP 500" in N.message(n) and n["action"] in N.message(n)
    assert N.key(n) == "hydat-check:failed 2026-12-07"


def test_a_failed_release_check_reports_its_cause():
    latest, err = pub.check_hydat_release(_boom)
    assert latest is None and err == "could not read the HYDAT listing: URLError: down"
    latest, err = pub.check_hydat_release(lambda: (_ for _ in ()).throw(OSError("disk")))
    assert latest is None and err == "OSError: disk"


def test_no_newer_hydat_is_not_a_failed_check():
    assert pub.check_hydat_release(lambda: "20261020") == ("20261020", None)


def test_the_cause_reaches_the_index_and_the_summary(tmp_path, monkeypatch):
    monkeypatch.setattr(pub, "_get", lambda url: None)
    monkeypatch.setattr(pub, "_sleep", lambda s: None)
    _, err = pub.check_hydat_release(_boom)
    summary = pub.publish(tmp_path, [], now=NOW, latest_error=err)
    hydat = json.loads((tmp_path / "index.json").read_text())["hydat"]
    assert "URLError: down" in hydat["checkError"] and summary["latestError"] == err
    assert [n["kind"] for n in json.loads((tmp_path / "index.json").read_text())["maintenance"]] == ["hydat-check"]
    pub.publish(tmp_path, [], now=NOW)
    assert "checkError" not in json.loads((tmp_path / "index.json").read_text())["hydat"]


# --- the DFO cache readers --------------------------------------------------------------------------------------------

def _refused(exc: pytest.ExceptionInfo, folder) -> None:
    msg = str(exc.value)
    assert str(folder) in msg and F.FETCH_COMMAND in msg


def test_load_cached_refuses_a_missing_page(tmp_path):
    with pytest.raises(FileNotFoundError) as e:
        F.load_cached("1", cache_dir=tmp_path / "gone")
    _refused(e, tmp_path / "gone" / "raw" / "region1-eng.html")


def test_wordings_refuses_a_missing_history_folder(tmp_path):
    RD._wordings.cache_clear()
    with pytest.raises(FileNotFoundError) as e:
        RD.wordings(tmp_path / "nohistory")
    _refused(e, tmp_path / "nohistory")


def test_wordings_of_an_empty_history_folder_is_an_honest_empty_answer(tmp_path):
    RD._wordings.cache_clear()
    (tmp_path / "history").mkdir()
    assert RD.wordings(tmp_path / "history") == {}


def test_split_pages_refuse_a_missing_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(SW, "RAW", tmp_path / "raw")
    monkeypatch.setattr(SW, "HISTORY", tmp_path / "history")
    monkeypatch.setattr(SW, "_PAGES", {})
    with pytest.raises(FileNotFoundError) as e:
        SW._pages("1")
    _refused(e, tmp_path / "raw")


def test_seed_from_history_and_validate_history_refuse_a_missing_folder(tmp_path):
    with pytest.raises(FileNotFoundError) as e:
        EN.seed_from_history("1", object(), tmp_path / "nohist")
    _refused(e, tmp_path / "nohist")
    with pytest.raises(FileNotFoundError) as e:
        VA.validate_history(tmp_path / "nohist")
    _refused(e, tmp_path / "nohist")
    (tmp_path / "hist").mkdir()
    assert VA.validate_history(tmp_path / "hist") == []             # present and empty is an honest answer


def test_saved_pages_says_once_that_the_cache_is_absent(tmp_path, capsys):
    W.saved_pages(tmp_path)
    assert "no DFO page cache at" in capsys.readouterr().err
