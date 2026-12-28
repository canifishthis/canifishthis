"""T1066: hidden failures in the feeds code, each now reported with its cause.

  * the HYDAT listing read: a failed listing raises with its cause, never the same answer as "no newer HYDAT". It is read
    in two languages (data/fetch_data.py and the feeds worker), so ONE committed fixture pins both (AGENTS 40):
    `hydat-check-cases.json`, read here and by app/workers/feeds/test/gauges.hydat-check.test.ts, which also holds what
    the feed's run does with a failed check.
  * the DFO page-cache readers refuse a folder that is not there, naming the path and the command that makes it.

Anchor (a)/(b): every tree here is built in `tmp_path` or is the frozen fixture above; nothing reads the live cache and
nothing touches the network (urlopen is stubbed).
"""
from __future__ import annotations

import io
import json
import urllib.error
from pathlib import Path

import pytest

from pipeline.gauges.feed import notify as N
from pipeline.regs.dfo_salmon import entries as EN
from pipeline.regs.dfo_salmon import fetch as F
from pipeline.regs.dfo_salmon import splitwork as SW
from pipeline.regs.dfo_salmon import validate as VA
from pipeline.regs.dfo_salmon import wording as W
from pipeline.regs.review import dfo as RD

ROOT = Path(__file__).resolve().parents[2]
CASES = json.loads((ROOT / "app/workers/feeds/test/fixtures/hydat-check-cases.json").read_text(encoding="utf-8"))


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


def test_the_notice_is_worded_for_the_owner():
    n = CASES["notices"][0]["want"][0]
    assert "release check failed" in N.message(n) and "HTTP 500" in N.message(n) and n["action"] in N.message(n)
    assert N.key(n) == "hydat-check:failed 2026-12-07"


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
