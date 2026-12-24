"""(T1685) A request that failed is not "ECCC does not say": it was saved as null and never asked again."""
from __future__ import annotations

import io
import json
import sys
import urllib.error

from pipeline.gauges.generate import waterbody_type as wt

PAGE = b'<div id="water-body"><b>Type of water body:</b></div><div aria-labelledby="water-body" class="col-xs-6">River</div>'


def _run(tmp_path, monkeypatch, answers: dict) -> tuple[int, dict]:
    roster, out = tmp_path / "roster.json", tmp_path / "types.json"
    roster.write_text(json.dumps([{"station": s} for s in answers]))

    def urlopen(req, timeout):
        a = answers[req.full_url.split("stn=")[1]]
        if isinstance(a, Exception):
            raise a
        return io.BytesIO(a)

    monkeypatch.setattr(wt.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(sys, "argv", ["waterbody_type", "--stations", str(roster), "--out", str(out), "--delay", "0"])
    return wt.main(), json.loads(out.read_text())["stations"]


def _http(code: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError("https://example.invalid", code, "no", {}, None)


def test_a_failed_request_is_not_saved_and_the_run_says_so(tmp_path, monkeypatch, capsys):
    code, saved = _run(tmp_path, monkeypatch, {"08AA001": PAGE, "08AA002": TimeoutError("timed out"), "08AA003": _http(503)})
    assert code == 1
    assert saved == {"08AA001": "River"}
    assert capsys.readouterr().err == ("2 of 3 requests FAILED and nothing was saved for them: 08AA002, 08AA003. "
                                       "Run this again: it asks for them.\n")


def test_no_page_and_a_page_without_the_field_are_answers(tmp_path, monkeypatch):
    code, saved = _run(tmp_path, monkeypatch, {"08AA001": _http(404), "08AA002": b"<p>Discontinued</p>"})
    assert (code, saved) == (0, {"08AA001": None, "08AA002": None})
