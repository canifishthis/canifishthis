"""T1066: two hidden failures in the feeds code, each now reported with its cause.

  * the HYDAT release check: a failed listing is `(None, cause)`, never the same answer as "no newer HYDAT";
    the run carries on, `index.json` `hydat.checkError` says why, and a standing notice is kept.
  * the DFO page-cache readers refuse a folder that is not there, naming the path and the command that makes it.

Anchor (a): every tree here is built in `tmp_path`; nothing reads the live cache and nothing touches the network.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone

import pytest

from pipeline.gauges.feed import publish as pub
from pipeline.regs.dfo_salmon import fetch as F
from pipeline.regs.dfo_salmon import splitwork as SW
from pipeline.regs.dfo_salmon import wording as W
from pipeline.regs.review import dfo as RD

NOW = datetime(2026, 12, 7, 18, 0, tzinfo=timezone.utc)


def _boom():
    raise RuntimeError("could not read the HYDAT listing: URLError: down")


def test_a_failed_release_check_reports_its_cause():
    latest, err = pub.check_hydat_release(_boom)
    assert latest is None
    assert err and "URLError: down" in err and "RuntimeError" in err


def test_no_newer_hydat_is_not_a_failed_check():
    assert pub.check_hydat_release(lambda: "20261020") == ("20261020", None)


def test_the_cause_reaches_the_index_and_the_summary(tmp_path, monkeypatch):
    monkeypatch.setattr(pub, "_get", lambda url: None)
    monkeypatch.setattr(pub, "_sleep", lambda s: None)
    _, err = pub.check_hydat_release(_boom)
    summary = pub.publish(tmp_path, [], now=NOW, latest_error=err)
    hydat = json.loads((tmp_path / "index.json").read_text())["hydat"]
    assert "URLError: down" in hydat["checkError"] and summary["latestError"] == err
    pub.publish(tmp_path, [], now=NOW)
    assert "checkError" not in json.loads((tmp_path / "index.json").read_text())["hydat"]


def test_a_failed_check_keeps_a_standing_notice():
    prev = [{"kind": "hydat", "since": "2026-12-01T00:00:00Z", "current": "20251020", "latest": "20261020", "action": "x"}]
    got = pub.maintenance_notices(release="20251020", latest=None, drift=None, previous=prev, at="2026-12-07T00:00:00Z")
    assert [n["latest"] for n in got if n["kind"] == "hydat"] == ["20261020"]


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


def test_saved_pages_refuses_a_repo_with_no_cache(tmp_path):
    with pytest.raises(FileNotFoundError) as e:
        W.saved_pages(tmp_path)
    assert F.FETCH_COMMAND in str(e.value)


def test_split_pages_refuse_a_missing_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(SW, "RAW", tmp_path / "raw")
    monkeypatch.setattr(SW, "HISTORY", tmp_path / "history")
    monkeypatch.setattr(SW, "_PAGES", {})
    with pytest.raises(FileNotFoundError) as e:
        SW._pages("1")
    _refused(e, tmp_path / "raw")
