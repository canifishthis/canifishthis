"""T237: THE REPORTS TAB — problem reports the app sent (`POST /report` on the feeds worker), read back for review.

(T558 item 7, T609 W18) TWO workers hold reports: PRODUCTION's (the live app, so real anglers) and STAGING's (test
builds). Each has its own address and its own token file, the ones `python -m pipeline reports` reads
(`pipeline.reports.WORKERS`: production `app/workers/feeds/.run-token.prod`, staging `.run-token`, both git-ignored).
Each is asked on its own, so one that fails says why and never hides the other.

The reports live in the worker's bucket's PRIVATE part (`private/reports/<day>/<id>.json`); the worker serves them
to the run token only (`GET /reports?since=`). This module fetches them (no process is started: an HTTPS GET) and
says, for each, which water and which piece of it the report was about on THIS review app's build:

    fetch(source, since)    one worker's reports, newest first, and whether the list is WHOLE: `truncated` (the worker
                            has more than it sent) and `skipped` (records it could not read) (W10). Raises
                            ReportsUnavailable with the reason.
    fetch_crashes(source, since)   the same worker's crash kinds (`GET /crashes`: the defects), read only
    enrich(report)          + `item` (the water's name / kind from the registry), and, when the report's map tiles are
                            this build's vintage (the tiles id starts with the section-handle digest), the tapped
                            section's node id and the water(s) it belongs to. A report from another vintage says so:
                            its handle names a different piece here and is never resolved.
    section_geojson(sid, tiles)   the tapped section's geometry (the map's highlight), same vintage rule
    reply_mailto(report, water)   (owner 2026-10-29) a reporter who ticked "You may contact me": a mailto: draft the owner
                            opens in their OWN mail client (the worker never sends mail to a reporter — Cloudflare's
                            send_email reaches verified addresses only). None for anyone else.

READ ONLY: nothing is written here. The reviewer's status (new / looking / fixed / won't fix) is kept in the browser
(localStorage), per viewer — it is a to-do list, never a mark (AGENTS 66).
"""
from __future__ import annotations

import sqlite3
import urllib.parse
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import reuse
from pipeline.reports import WORKERS, SourceError, http_get_json

#: what the screen asks for -> `pipeline.reports.WORKERS`' name for it
SOURCES = {"production": "prod", "staging": "staging"}
#: how far back a list goes: as long as the worker keeps a report (`RETENTION_DAYS`, app/workers/feeds/src/reports.ts;
#: pinned to it by test_curation_review_reports). It was 90, so a report older than that was never shown.
KEPT_DAYS = 180
#: the most reports the worker sends (the `max` index.ts passes; pinned by the same test)
SENT_MAX = 500
#: seconds to wait for a worker. One from before T558 item 7's worker half reads 180 days day by day, which took longer
#: than the 30 s this waited on staging (the Mac, 2026-12-22), so its list never came.
WAIT_S = 180


class ReportsUnavailable(Exception):
    """The worker could not be asked (no token, offline, refused)."""


def _token(source: str) -> str:
    path = WORKERS[SOURCES[source]][1]
    try:
        token = path.read_text(encoding="utf-8").strip()
    except FileNotFoundError as e:
        raise ReportsUnavailable(f"no {source} run token: {path} is missing") from e
    except (OSError, UnicodeDecodeError) as e:
        raise ReportsUnavailable(f"the {source} run token {path} could not be read ({e})") from e
    if not token:
        raise ReportsUnavailable(f"no {source} run token: {path} is empty")
    if len(token.split()) != 1:                                # (urllib would refuse it and print it: never on a screen)
        raise ReportsUnavailable(f"the {source} run token {path} must hold one word, the token")
    return token


def _ask(source: str, what: str, since: str | None, opener, **query: str) -> dict:
    """One worker's `GET /<what>`: {<what>: [...], since, truncated, skipped, ...}. A worker that does not say
    whether its list is whole (older than T609 W10) leaves them None: not known, never "whole"."""
    since = since or (date.today() - timedelta(days=KEPT_DAYS)).isoformat()
    token = _token(source)
    url = f"{WORKERS[SOURCES[source]][0]}/{what}?{urllib.parse.urlencode({'since': since, **query})}"
    try:
        body = http_get_json(url, token, opener, timeout=WAIT_S)
    except SourceError as e:
        raise ReportsUnavailable(f"the {source} worker: {e}") from e
    if not isinstance(body, dict) or not isinstance(body.get(what), list):
        raise ReportsUnavailable(f"the {source} worker's answer holds no list of {what}")
    return {**body, "source": source, "since": since, "truncated": body.get("truncated"),
            "skipped": body.get("skipped")}


def fetch(source: str, since: str | None = None, opener=None) -> dict:
    """Every report the `source` worker holds since `since` (YYYY-MM-DD; default KEPT_DAYS back), newest first. (T291)
    Reports a tool sent come back too, flagged `test: true`: the Reports tab hides them by default and a toggle shows
    them. A FULL list the worker calls whole is "not known" (None): one from before T558
    item 7's worker half stops reading days at SENT_MAX, so it can hold exactly that many, have older ones, and still say
    `truncated: false`."""
    got = _ask(source, "reports", since, opener, test="1")
    if got["truncated"] is False and len(got["reports"]) + (got["skipped"] or 0) >= SENT_MAX:
        got["truncated"] = None
    return got


def fetch_crashes(source: str, since: str | None = None, opener=None) -> dict:
    """The `source` worker's crash kinds last seen since `since`, newest first: the DEFECTS (the worker's default);
    `counts` says how many kinds of the other classes it left out. Background closes and test crashes are never in the
    answer nor in `counts` (the screen says so)."""
    return _ask(source, "crashes", since, opener)


# ── the build this app serves: its section-handle vintage, and the bundle beside it ──────────────────────────────────

@lru_cache(maxsize=1)
def _vintage() -> str:
    """The served build's section-handle digest (the tiles id's prefix). (T994 #15) A build without its handle table
    raises FileNotFoundError (the 503 naming it): it was None, cached, and every report then read "another vintage"."""
    from pipeline.common.section_handles import digest_for
    return digest_for(reuse._BUILD)


def _same_vintage(tiles: str | None) -> bool:
    """Only a report that names its tiles asks the build's vintage."""
    return bool(tiles) and tiles.split(".", 1)[0] == _vintage()


def _node_of(sid: int) -> str | None:
    """The section a same-vintage handle names; None only for a handle outside the table (KeyError). (T994 #15) A
    missing table is no longer "no node": `read` says so (SystemExit, turned into the 503's FileNotFoundError)."""
    from pipeline.common.section_handles import id_at, read
    try:
        ids = read(reuse._BUILD)[0]
    except SystemExit as e:
        raise FileNotFoundError(str(e)) from e
    try:
        return id_at(ids, int(sid))
    except KeyError:
        return None


def _bundle_items(sid: int) -> list[str]:
    """The waters the bundle files this section under (the bundle shares the build's handle table)."""
    from pipeline.deliver.bundle import read as R
    # (T994 #15) a missing or unreadable bundle is said (503 / the sqlite error), never "files it under no water"
    if not Path(R.BUNDLE).exists():
        raise FileNotFoundError(f"no bundle at {R.BUNDLE} (python -m pipeline build)")
    from contextlib import closing
    with closing(sqlite3.connect(f"file:{R.BUNDLE}?mode=ro", uri=True)) as db:
        meta = dict(db.execute("SELECT k, v FROM meta WHERE k = 'section_handles'"))
        if meta.get("section_handles") != _vintage():
            raise FileNotFoundError(f"the bundle {R.BUNDLE} is handle vintage {meta.get('section_handles')}, the "
                                    f"served build {reuse._BUILD} is {_vintage()}: rebuild so they agree")
        return [r[0] for r in db.execute("SELECT i.item_id FROM item_section x JOIN item i ON i.ord = x.ord "
                                         "WHERE x.sid = ? ORDER BY i.item_id", (int(sid),))]


def _item_view(item_id: str | None) -> dict | None:
    if not item_id:
        return None
    it = reuse._registry().get(item_id)
    if it is None:
        return {"id": item_id, "name": None, "kind": None, "known": False}
    return {"id": item_id, "name": it.name, "kind": it.kind, "known": True}


def enrich(r: dict) -> dict:
    """The report, plus what this build says about where it points."""
    c = r.get("context") or {}
    sid = c.get("section")
    same = _same_vintage(c.get("tiles"))
    section = None
    if isinstance(sid, int):
        if same:
            section = {"sid": sid, "node": _node_of(sid), "items": _bundle_items(sid), "vintage": "same"}
        else:
            section = {"sid": sid, "node": None, "items": [],
                       "vintage": "unknown" if not c.get("tiles") else "other"}
    water = c.get("water") or (section["items"][0] if section and section["items"] else None)
    item = _item_view(water)
    return {**r, "item": item, "section": section,
            "reply": reply_mailto(r, (item or {}).get("name") or c.get("place"))}


def reply_mailto(r: dict, water: str | None) -> str | None:
    """The owner's reply draft: to the reporter, "Your report about <water> — canifishthis", their report quoted and a
    line for the owner's question. Only when the reporter allowed contact AND gave an email."""
    email = r.get("email")
    if not (r.get("contact") is True and isinstance(email, str) and email.strip()):
        return None
    about = water or "the app"
    day = str(r.get("created") or r.get("received") or "")[:10]
    quoted = "\n".join(f"> {line}" if line else ">" for line in str(r.get("text") or "").splitlines())
    body = (f"Hello,\n\nThank you for your report about {about}"
            + (f", sent {day}" if day else "") + f". You wrote:\n\n{quoted}\n\n"
            + "[your question here]\n\n— canifishthis\n")
    q = urllib.parse.urlencode({"subject": f"Your report about {about} — canifishthis", "body": body},
                               quote_via=urllib.parse.quote)
    # RFC 6068: a line break in a mailto body is %0D%0A (the app's mailtoUrl does the same)
    return f"mailto:{urllib.parse.quote(email.strip(), safe='@')}?{q.replace('%0A', '%0D%0A')}"


def section_geojson(sid: int, tiles: str) -> dict:
    """The tapped section as map geometry, or an empty collection when it is another vintage's handle."""
    if not _same_vintage(tiles):
        return {"type": "FeatureCollection", "features": [], "vintage": "other"}
    node = _node_of(sid)
    if not node:
        return {"type": "FeatureCollection", "features": [], "vintage": "same"}
    return reuse._json_safe({"type": "FeatureCollection", "features": reuse._sections_geojson([node], "preview"),
                             "vintage": "same", "node": node})
