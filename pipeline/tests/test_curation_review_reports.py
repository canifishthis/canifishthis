"""T237: the review app's Reports tab backend — READ ONLY. `GET /api/reports?source=` asks ONE feeds worker, production's
or staging's (T558 item 7: each with its own token file), says when its list is not whole (T609 W10), and says, per report, which water it names and — only when the report's tiles are this build's vintage — which section the
tapped handle is here. A report from another vintage is never resolved (its handle names another piece). Nothing is
written: the safety pins (`test_curation_review_safety`) hold with the module in place, and data/curated is unchanged."""
from __future__ import annotations

import http.client
import io
import json
import sqlite3
import sys
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

import pytest

from pipeline.tests import under_test
from pipeline.tests.conftest import ATLAS_HINT, BUNDLE_HINT, curated_root, need

REPO = Path(__file__).resolve().parents[2]
BACKEND = REPO / "tools" / "curation-review" / "backend"
_MODS = ("app", "reuse", "model_api", "answer", "synopsis_pages", "writes", "dfo", "review", "evidence",
         "inseason", "reports")


@pytest.fixture(scope="module")
def env(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("reports")
    mp = pytest.MonkeyPatch()
    curated_root(mp, tmp / "curated")                         # T422: the whole curated tree is a temp copy
    mp.setenv("CURATION_BACKUP_DIR", str(tmp / "backups"))
    mp.syspath_prepend(str(BACKEND))
    for mod in _MODS:
        sys.modules.pop(mod, None)
    import app as app_mod                                     # noqa: E402
    import reports                                            # noqa: E402
    from fastapi.testclient import TestClient
    tokens = {k: tmp / f"token-{k}" for k in ("prod", "staging")}
    for k, f in tokens.items():
        f.write_text(f"tok-{k}\n", encoding="utf-8")
    mp.setattr(reports, "WORKERS", {k: (f"https://{k}.invalid", f) for k, f in tokens.items()})
    # (T777) no route may write the real data/curated: the suite's guard refuses any test's write there
    # (pipeline/tests/machine_state.py), which replaced this file's before/after digest of the live tree
    yield {"client": TestClient(app_mod.app), "reports": reports, "mp": mp, "tokens": tokens}
    mp.undo()
    for mod in _MODS:
        sys.modules.pop(mod, None)


def _a_section(reports) -> tuple[int, str]:
    """A section handle the served bundle files under a named water, and that water."""
    bundle = under_test.bundle()
    assert reports._vintage() is not None, f"the served build {reports.reuse._BUILD} has no section handles — {ATLAS_HINT}"
    db = sqlite3.connect(f"file:{bundle}?mode=ro", uri=True)
    try:
        got = dict(db.execute("SELECT k, v FROM meta WHERE k = 'section_handles'")).get("section_handles")
        assert got == reports._vintage(), f"the bundle ({got}) is another vintage than the served build ({reports._vintage()})"
        sid, item = db.execute("SELECT x.sid, i.item_id FROM item_section x JOIN item i ON i.ord = x.ord "
                               "WHERE i.item_id LIKE 'gnis:%' ORDER BY x.sid LIMIT 1").fetchone()
    finally:
        db.close()
    return int(sid), item


def _report(**ctx):
    return {"format": "report/1", "id": "0123456789abcdef", "created": "2026-10-28T20:00:00Z",
            "received": "2026-10-28T20:00:05Z", "reason": "place", "text": "x", "email": None, "context": ctx}


class _Answer(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self, *a): self.close()


@pytest.mark.needs_bundle
@pytest.mark.needs_atlas
def test_the_list_asks_the_worker_with_the_token_and_resolves_this_vintage(env):
    reports = env["reports"]
    sid, item = _a_section(reports)
    tiles = f"{reports._vintage()}.abc"
    seen = {}

    def opener(req, timeout):
        seen["url"], seen["auth"] = req.full_url, req.headers.get("Authorization")
        return _Answer(json.dumps({"reports": [_report(section=sid, tiles=tiles),
                                               _report(section=sid, tiles="0000000000000000.x", water=item)]}).encode())
    env["mp"].setattr(urllib.request, "urlopen", opener)
    got = env["client"].get("/api/reports?source=staging&since=2026-10-01")
    assert got.status_code == 200, got.text
    assert seen == {"url": "https://staging.invalid/reports?since=2026-10-01&test=1", "auth": "Bearer tok-staging"}
    same, other = got.json()["reports"]
    assert same["section"]["vintage"] == "same" and same["section"]["node"] and item in same["section"]["items"]
    assert same["item"]["id"] == same["section"]["items"][0]          # no water named: the section's
    # another vintage: the handle is NOT resolved here (it would name a different piece)
    assert other["section"] == {"sid": sid, "node": None, "items": [], "vintage": "other"}
    assert other["item"]["id"] == item and other["item"]["known"] is True
    geo = env["client"].get(f"/api/reports/section?sid={sid}&tiles={tiles}").json()
    assert geo["vintage"] == "same" and geo["node"] == same["section"]["node"] and geo["features"]
    assert env["client"].get(f"/api/reports/section?sid={sid}&tiles=0000000000000000.x").json()["features"] == []


def _workers(monkeypatch, answers: dict, waits: list | None = None) -> list[tuple[str, str]]:
    """The two workers stood in at the network edge: {(worker, path): body or exception}; what was asked, with which token."""
    asked = []

    def opener(req, timeout):
        url = req.full_url
        host, path = url.split("/")[2].split(".")[0], url.split("/")[3].split("?")[0]
        asked.append((url, req.headers.get("Authorization")))
        if waits is not None:
            waits.append(timeout)
        got = answers[(host, path)]
        if isinstance(got, Exception):
            raise got
        return _Answer(json.dumps(got).encode())
    monkeypatch.setattr(urllib.request, "urlopen", opener)
    return asked


def test_each_source_is_asked_at_its_own_worker_with_its_own_token(env, monkeypatch):
    """(T558 item 7) production's token never goes to staging, nor staging's to production; the look-back is as long as
    the worker keeps a report."""
    waits = []
    asked = _workers(monkeypatch, waits=waits, answers={("prod", "reports"): {"reports": [_report(place="A")], "truncated": False, "skipped": 0},
                                   ("staging", "reports"): {"reports": [], "truncated": False, "skipped": 0}})
    since = (date.today() - timedelta(days=180)).isoformat()
    live = env["client"].get("/api/reports?source=production").json()
    test = env["client"].get("/api/reports?source=staging").json()
    assert asked == [(f"https://prod.invalid/reports?since={since}&test=1", "Bearer tok-prod"),
                     (f"https://staging.invalid/reports?since={since}&test=1", "Bearer tok-staging")]
    assert (live["source"], live["since"], [r["context"]["place"] for r in live["reports"]]) == ("production", since, ["A"])
    assert (test["source"], test["reports"]) == ("staging", [])
    assert "tok-" not in json.dumps([live, test])
    assert waits == [180, 180]                                # 30 s was too short for staging's 180 days (2026-12-22)


def test_the_look_back_is_what_the_worker_keeps(env):
    """The worker's own number (`RETENTION_DAYS`): a shorter look-back hides reports that still exist (it was 90)."""
    import re
    src = (REPO / "app/workers/feeds/src/reports.ts").read_text(encoding="utf-8")
    assert re.findall(r"export const RETENTION_DAYS = (\d+);", src) == [str(env["reports"].KEPT_DAYS)]
    index = (REPO / "app/workers/feeds/src/index.ts").read_text(encoding="utf-8")
    assert re.findall(r"listReportsCounted\(env\.BUCKET, since, new Date\(\), (\d+),", index) == [str(env["reports"].SENT_MAX)]


@pytest.mark.parametrize("listed, skipped, want", [(500, 0, None), (499, 1, None), (499, 0, False)])
def test_a_full_list_the_worker_calls_whole_is_not_known(env, monkeypatch, listed, skipped, want):
    """The worker stops reading days at 500 and then says `truncated: false`, though older days may hold more: taken as
    whole, the browser would drop the older reports it kept."""
    _workers(monkeypatch, {("prod", "reports"): {"reports": [_report()] * listed, "truncated": False, "skipped": skipped}})
    got = env["client"].get("/api/reports?source=production").json()
    assert (len(got["reports"]), got["truncated"], got["skipped"]) == (listed, want, skipped)


@pytest.mark.parametrize("said, want", [
    ({"truncated": True, "skipped": 0}, (True, 0)), ({"truncated": False, "skipped": 3}, (False, 3)),
    ({"truncated": False, "skipped": 0}, (False, 0)), ({}, (None, None))])
@pytest.mark.parametrize("path, what", [("/api/reports", "reports"), ("/api/reports/crashes", "crashes")])
def test_a_list_that_is_not_whole_says_so(env, monkeypatch, path, what, said, want):
    """(T609 W10) `truncated` / `skipped` reach the screen; a worker that says neither is "not known", never "whole"."""
    _workers(monkeypatch, {("prod", what): {what: [], **said}})
    got = env["client"].get(f"{path}?source=production").json()
    assert (got["truncated"], got["skipped"]) == want


def test_the_crashes_come_with_what_the_worker_left_out(env, monkeypatch):
    kind = {"hash": "0123456789abcdef", "count": 2, "sample": {"name": "TypeError"}}
    asked = _workers(monkeypatch, {("prod", "crashes"): {"crashes": [kind], "counts": {"defect": 1, "network": 4},
                                                         "truncated": False, "skipped": 0}})
    got = env["client"].get("/api/reports/crashes?source=production&since=2026-10-01").json()
    assert asked == [("https://prod.invalid/crashes?since=2026-10-01", "Bearer tok-prod")]
    assert got == {"crashes": [kind], "counts": {"defect": 1, "network": 4}, "source": "production",
                   "since": "2026-10-01", "truncated": False, "skipped": 0}


@pytest.mark.parametrize("path, what", [("/api/reports", "reports"), ("/api/reports/crashes", "crashes")])
def test_a_worker_that_cannot_be_asked_is_a_503_that_says_why(env, monkeypatch, path, what):
    """One worker down is that worker's 503; the other still answers."""
    _workers(monkeypatch, {("prod", what): urllib.error.URLError("offline"),
                           ("staging", what): {what: [], "truncated": False, "skipped": 0}})
    got = env["client"].get(f"{path}?source=production")
    assert (got.status_code, got.json()["detail"]) == (
        503, f"the production worker: https://prod.invalid/{what} could not be read (<urlopen error offline>)")
    assert env["client"].get(f"{path}?source=staging").status_code == 200
    _workers(monkeypatch, {("prod", what): http.client.IncompleteRead(b"{")})      # the line dropped mid-answer
    got = env["client"].get(f"{path}?source=production")
    assert (got.status_code, got.json()["detail"]) == (
        503, f"the production worker: https://prod.invalid/{what} could not be read (IncompleteRead(1 bytes read))")
    _workers(monkeypatch, {("prod", what): {"error": "x"}})
    got = env["client"].get(f"{path}?source=production")
    assert (got.status_code, got.json()["detail"]) == (503, f"the production worker's answer holds no list of {what}")
    assert env["client"].get(f"{path}?source=production&since=yesterday").status_code == 422
    assert env["client"].get(f"{path}?source=prod").json()["detail"] == "source must be one of production, staging"
    assert env["client"].get(path).status_code == 422


def test_a_token_that_is_missing_empty_or_broken_is_said_and_never_shown(env, monkeypatch, tmp_path):
    reports = env["reports"]
    f = tmp_path / "run-token"
    monkeypatch.setattr(reports, "WORKERS", {"prod": ("https://prod.invalid", f),
                                             "staging": ("https://staging.invalid", env["tokens"]["staging"])})
    asked = _workers(monkeypatch, {("staging", "reports"): {"reports": [], "truncated": False, "skipped": 0}})

    def detail():
        got = env["client"].get("/api/reports?source=production")
        assert got.status_code == 503
        return got.json()["detail"]
    assert detail() == f"no production run token: {f} is missing"
    f.write_text(" \n", encoding="utf-8")
    assert detail() == f"no production run token: {f} is empty"
    f.write_text("secret-one\nsecret-two\n", encoding="utf-8")
    assert detail() == f"the production run token {f} must hold one word, the token"
    assert asked == []                                        # and staging's token was never tried in its place
    assert env["client"].get("/api/reports?source=staging").status_code == 200


def test_the_reports_routes_only_read(env):
    import app as app_mod
    routes = {(m, r.path) for r in app_mod.app.routes for m in getattr(r, "methods", None) or ()
              if r.path.startswith("/api/reports")}
    assert routes == {("GET", "/api/reports"), ("GET", "/api/reports/crashes"), ("GET", "/api/reports/section")}


def test_a_reply_draft_only_when_the_reporter_allowed_contact(env):
    """(owner 2026-10-29) "Reply by email": a mailto: draft for the owner's own mail client — to the reporter, subject
    "Your report about <water> — canifishthis", their words quoted, a line for the question. Never without the tick."""
    from urllib.parse import parse_qs, unquote, urlsplit
    reports = env["reports"]
    r = {**_report(place="Vedder River"), "text": "Closure ends at the bridge.\nNot the forks.",
         "email": "angler+x@example.org", "contact": True}
    m = reports.reply_mailto(r, "Vedder River")
    u = urlsplit(m)
    assert u.scheme == "mailto" and unquote(u.path) == "angler+x@example.org"
    q = parse_qs(u.query)
    assert q["subject"] == ["Your report about Vedder River — canifishthis"]
    assert "%0D%0A" in m and "%0A%0A" not in m.replace("%0D%0A", "")
    assert [x.replace("\r\n", "\n") for x in q["body"]] == ["Hello,\n\nThank you for your report about Vedder River, sent 2026-10-28. You wrote:\n\n"
                         "> Closure ends at the bridge.\n> Not the forks.\n\n[your question here]\n\n— canifishthis\n"]
    assert reports.reply_mailto({**r, "contact": False}, "Vedder River") is None
    assert reports.reply_mailto({**r, "contact": None}, "Vedder River") is None
    assert reports.reply_mailto({**r, "email": None}, "Vedder River") is None
    assert "about the app" in parse_qs(urlsplit(reports.reply_mailto(r, None)).query)["subject"][0]


def test_t569_the_gauge_keys_of_a_conditions_report_reach_the_tab(env):
    """(T569) station / quantity / span / feed (report/2, sent from a water's Conditions) pass through enrich untouched,
    for the Reports tab's detail rows."""
    got = env["reports"].enrich(_report(screen="water", tab="conditions", station="08MF005", quantity="flow",
                                        span="7d", feed="2026-11-09T18:00:00Z"))
    assert {k: got["context"][k] for k in ("station", "quantity", "span", "feed")} == {
        "station": "08MF005", "quantity": "flow", "span": "7d", "feed": "2026-11-09T18:00:00Z"}
