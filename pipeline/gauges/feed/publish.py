"""The gauge feed publisher: ECCC readings in, `id -> data` out.

THE SPEC, NOT A PUBLISHER ANYONE IS SERVED (T557, 2026-11-10). The ONE gauge publisher is the feeds worker
(app/workers/feeds/src/gauges/publish.ts), which writes R2 `feeds/live/` every 30 minutes. This module is what the
worker is held to: `app/workers/feeds/test/gauges.parity.test.ts` runs both on one recording and requires the same
JSON (the worker's own robustness — carry, change-aware, obs.json, run guards — is declared there), and it builds the
LOCAL dev feed (`scripts/dev-build.sh`). No owner command and no workflow runs it against a served feed:
`scripts/update-hydat.sh` rebuilds clim.json only. A behaviour change goes into BOTH, in one commit, with the parity
test green.

    python -m pipeline.gauges.feed.publish --out app/packages/data/dev/feeds/gauge

WHAT MAKES THIS A FEED. It knows station ids and nothing else. No atlas, no graph, no
bundle, no matching — it fetches by id and writes files named for that id. That is the whole
contract, and it is what lets the same code run as a 30-minute cron against R2 and as a
one-shot command against a dev directory.

DEV AND PROD ARE THE SAME BYTES IN A DIFFERENT PLACE. This writes a directory. In dev that
directory is served by `app/tools/serve-tiles.mjs`; in production the cron syncs it to R2 and
the app reads the R2 origin. Nothing about the artifacts differs, so a bug cannot hide on one
side — and the local run is what stops us hammering ECCC from a browser.

TWO FILES PER STATION IS ONE TOO MANY, so there are not two:

    index.json        {station: {percentile, observedAt, forecast}}   — the map, one fetch
    {station}.json    now + 72 h fine + this year + last year daily   — the sheet, on tap

`index.json` is deliberately tiny (~35 KB for 450 stations) because it is fetched to paint
the map before anything is tapped. Everything a person only wants after tapping is in the
per-station file. See `pipeline/docs/15-live-data-flow.md`.

WHY THE PERCENTILE IS COMPUTED HERE. It needs today's discharge AND the envelope for today's
day-of-year. Doing it once in the publisher means every client agrees by construction, and
means a client can colour the map from a 35 KB file without opening a 63 MB bundle. The
envelope is read from `clim.json`, which the yearly HYDAT tier writes — this never reads the
bundle.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from pipeline.common.curated import CURATED, REPO_ROOT, SOURCE
from pipeline.common.feed_formats import FEED_FORMATS, FEED_MIN_APP
from pipeline.gauges.feed.climatology import PCTILES
from pipeline.gauges.feed.change import day_moves, day_picks, forecast_days
from pipeline.gauges.feed.change import model_name as _model_name
from pipeline.gauges.feed.change import stale as _stale_run, station_change
from pipeline.gauges.feed import skill as _skill
from pipeline.gauges.feed.forecast import ATTRIBUTION as FORECAST_ATTRIBUTION
from pipeline.gauges.feed.forecast import CENTRE_ZONE as _CENTRE_ZONE
from pipeline.gauges.feed.forecast import instant as _instant
from pipeline.gauges.liveness import STATION_LIST, listed_stations, roster_drift, stations_to_ask  # noqa: F401
from pipeline.common.safe_write import atomic_write

BASE = "https://dd.weather.gc.ca/today/hydrometric/csv/BC"
UA = "BC-FishRegs-Hydro/1.0"

# ECCC serves per station; there is no province-wide bulk file. v1 measured ~68 s for the
# full roster over 8 workers, which is comfortably inside a 30-minute tick.
WORKERS = 8
TIMEOUT = 30

# Column names in ECCC's own CSV. Kept as constants because the headers are bilingual and
# contain characters that make them easy to typo into a silent None.
_LEVEL = "Water Level / Niveau d'eau (m)"
_FLOW = "Discharge / Débit (cms)"

# WATER TEMPERATURE COMES FROM A DIFFERENT SERVICE, and it has to.
#
# The datamart CSV above carries level and discharge and nothing else — checked across the
# roster, there is no temperature column at all. The Water Office's real-time service does
# carry it, as parameter 5, and 274 of the 439 transmitting BC stations publish one.
#
# IT IS WORTH THE SECOND REQUEST. British Columbia closes rivers on temperature — the
# Thompson, the Nicola, the Cowichan — and a warm river is one where a released fish dies.
# For an angling app that is not a nice-to-have beside flow; in July it is the question.
# 24 stations were at or above 19 C on the afternoon this was written.
#
# ONE REQUEST FOR THE WHOLE ROSTER, not one per station: the service takes repeated
# `stations[]` parameters, so the entire province is a handful of batched calls rather
# than 439. Batched at 80 to keep each URL and each response a sane size.
_WATEROFFICE = "https://wateroffice.ec.gc.ca/services/real_time_data/csv/inline"
_TEMP_PARAM = "5"
_TEMP_BATCH = 80
# THE SERVICE ANSWERS BURSTS WITH A BARE 422 that succeeds on the next try (measured
# 2026-10-21: three of six batches, 146 of 270 temperatures gone from the map). So a batch
# is tried _TEMP_TRIES times, the wait doubling from _TEMP_BACKOFF_S.
_TEMP_TRIES = 4
_TEMP_BACKOFF_S = 5.0
_sleep = time.sleep

# ECCC's missing-value sentinel, 99999, is not documented in the CSV and is not blank: it reads as a perfectly valid float
# and renders as a hundred-thousand-degree river. `water_temperature` refuses it with every other number no water has.


def _get(url: str) -> str | None:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=TIMEOUT) as fh:
            return fh.read().decode("utf-8-sig", errors="replace")
    except (urllib.error.URLError, OSError, TimeoutError):
        return None                 # a station that did not answer is simply absent


def _num(v: str | None) -> float | None:
    try:
        return float(v) if v not in (None, "") else None
    except ValueError:
        return None


def fetch_station(station: str) -> dict | None:
    """One station's recent readings, or None if it did not answer.

    Returning None rather than an empty record is the point: a station that failed to
    respond must not end up in the index, because presence in the index is how the whole
    app decides a gauge is transmitting.
    """
    text = _get(f"{BASE}/hourly/BC_{station}_hourly_hydrometric.csv")
    return _parse_hourly(station, text) if text else None


# (T1836) NUMBERS NO GAUGE IN B.C. CAN SEND. On 2026-12-22 the Atlin gauge (09AA001) sent a level of 99999 m. Dawson, 2026-12-24: "We want
# to protect all gauges for numbers like this". The bounds are far past anything real, so a flood is never taken for a fault: the highest
# gauged lake stands under 2,000 m and none reads 100 m below its own zero, no water here moves 100 m within one file, the Fraser's largest
# flood was about 17,000 m3/s, and a flow over 3,000 m3/s does not stand beside a middle a hundredth of it (sizes: a tide turns a flow back).
LEVEL_MIN_M, LEVEL_MAX_M, LEVEL_JUMP_M = -100.0, 2000.0, 100.0
FLOW_MAX_M3S, FLOW_JUMP_TIMES, FLOW_JUMP_OVER = 50_000.0, 100.0, 3000.0


def _in_bounds(v: float, i: int) -> bool:
    return LEVEL_MIN_M <= v <= LEVEL_MAX_M if i == 1 else abs(v) <= FLOW_MAX_M3S


def _impossible(v: float, mid: float | None, i: int) -> bool:
    """Is `v` a number no water can have, beside `mid`, a usual number of the same gauge? `i`: 1 level, 2 flow."""
    if not _in_bounds(v, i):
        return True
    if mid is None:
        return False
    return abs(v - mid) > LEVEL_JUMP_M if i == 1 else abs(v) > FLOW_JUMP_OVER and abs(v) > FLOW_JUMP_TIMES * abs(mid)


def without_impossible(rows: list) -> tuple[list[tuple], list[list]]:
    """(T1836) One file's `[stamp, level, flow]` rows with such numbers taken out (a gap there), and which they were: [stamp, quantity,
    number]. The middle of the file's levels, and of the sizes of its flows, says what is usual."""
    def middle(i: int) -> float | None:
        xs = sorted(r[i] if i == 1 else abs(r[i]) for r in rows if r[i] is not None and _in_bounds(r[i], i))
        return xs[(len(xs) - 1) // 2] if xs else None

    mid, out, refused = {1: middle(1), 2: middle(2)}, [], []
    for r in rows:
        row = list(r)
        for i, what in ((1, "level"), (2, "discharge")):
            if r[i] is not None and _impossible(r[i], mid[i], i):
                refused.append([r[0], what, r[i]])
                row[i] = None
        out.append(tuple(row))
    return out, refused


def _kept_possible(rows: list[list]) -> list[list]:
    """(T1836) The kept daily record without the days an impossible number got into. A day is judged beside the day before AND the day after
    it, never beside the year: a gauge whose zero is moved by 100 m or more changes once and keeps every day. A bad day the archive still
    holds goes whole, so it is asked again (`daily_gaps`); an older one loses only the bad number."""
    def beside(at: int, i: int, step: int) -> float | None:
        """the nearest kept number on one side of day `at` (step -1: before, 1: after)"""
        ks = range(at + step, len(rows) if step > 0 else -1, step)
        return next((rows[k][i] for k in ks if len(rows[k]) > i and rows[k][i] is not None), None)

    out, newest = [], max((str(r[0]) for r in rows), default="")
    for at, r in enumerate(rows):
        bad = []
        for i in range(1, min(len(r), 3)):
            if r[i] is None:
                continue
            if not _in_bounds(r[i], i) or all((b := beside(at, i, step)) is not None and _impossible(r[i], b, i) for step in (-1, 1)):
                bad.append(i)
        if not bad:
            out.append(r)
        elif str(r[0]) < (date.fromisoformat(newest) - timedelta(days=ARCHIVE_DAYS)).isoformat():
            row = [None if i in bad else x for i, x in enumerate(r)]
            if any(x is not None for x in row[1:3]):
                out.append(row)
    return out


def _parse_hourly(station: str, text: str) -> dict | None:
    """`fetch_station` without the request: one hourly CSV, or None if it holds no reading."""
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r.get("Date")]
    if not rows:
        return None

    series, refused = without_impossible([(r["Date"], _num(r.get(_LEVEL)), _num(r.get(_FLOW))) for r in rows])
    series.sort()
    # The most recent row that actually carries a number. ECCC pads the head of the file
    # with rows that have a timestamp and no reading; taking the last row regardless would
    # report "no data" for a station that is reporting perfectly well.
    last = next((s for s in reversed(series) if s[1] is not None or s[2] is not None), None)
    if last is None:
        return None
    # (T1685) FLOW AND LEVEL EACH FROM ITS OWN NEWEST ROW, not both from that one: 40 stations' newest row lacks one of
    # the two while a row minutes older has it, and the app then said the gauge does not report it. Never one more than
    # `READING_MAX_AGE_HOURS` older than the newest row; one that is older than it carries its own stamp (`levelAt`).
    # The level is held to the station's rating with a flow of the SAME row (`pair`, null: no row has both), never one hours apart.
    (level, level_at), (discharge, discharge_at) = _newest_of(series, last, 1), _newest_of(series, last, 2)
    stamps = own_stamps(last[0], level_at, discharge_at)

    return {
        "station": station,
        "at": last[0],
        "level": level,
        "discharge": discharge,
        **stamps,
        **({"pair": _newest_pair(series, last)} if stamps else {}),
        **({"refused": refused} if refused else {}),
        # 5-minute native resolution is denser than anything can be drawn. Thin to the
        # half-hour, which is what v1 settled on after shipping raw 5-minute by accident.
        # (T554 item 1) ... and END on the newest reading: thinning from the head left the newest row up to 25 min (and
        # past a gap, hours) behind `at`, so obs.json and an alert's check read an older value than the card shows.
        "recent": _thinned(series, last),
    }


def _newest_of(series: list, last: tuple, i: int) -> tuple[float | None, str | None]:
    """(T1685) The newest number in column `i` (1 level, 2 flow) and its stamp, no older than the age limit before `last`."""
    if last[i] is not None:
        return last[i], last[0]
    until = _instant(last[0])
    for s in reversed(series):
        if s[i] is None:
            continue
        t = _instant(s[0])
        near = until is not None and t is not None and (until - t).total_seconds() <= READING_MAX_AGE_HOURS * 3600
        return (s[i], s[0]) if near else (None, None)
    return None, None


def _newest_pair(series: list, last: tuple) -> list | None:
    """(T1685) `[level, flow]` of the newest row that has both, no older than the age limit before `last`."""
    both = [(s[0], s[1], s[2]) for s in series if s[1] is not None and s[2] is not None]
    at = _newest_of(both, (last[0], None, None), 1)[1] if both else None
    return None if at is None else [both[-1][1], both[-1][2]]


def own_stamps(at: str, level_at: str | None, discharge_at: str | None) -> dict:
    """(T1685) `dischargeAt` / `levelAt`: a quantity's own stamp, only where it is not the reading's `at`."""
    return {k: v for k, v in (("dischargeAt", discharge_at), ("levelAt", level_at)) if v is not None and v != at}


def _thinned(series: list, last: tuple) -> list:
    """Every sixth row from the head, then the newest row carrying a number when thinning skipped it."""
    out = [[t, lv, q] for i, (t, lv, q) in enumerate(series) if i % 6 == 0]
    if not out or out[-1][0] < last[0]:
        out.append(list(last))
    return out


# WHO IS TRANSMITTING TODAY, from ECCC itself — the same file `data/fetch_data.py` reads to
# set the roster's `realtime` flag, but read EVERY RUN instead of once. The list, its parsing,
# which stations to ask and the drift live in `pipeline.gauges.liveness` (T122: the one place
# "live" is decided).
#
# The roster is a snapshot, and a snapshot drifts. Fetched 1 Sep 2026; by 22 Oct ECCC had
# dropped 13 of its 439 "live" stations (08EG012 Exchamsiks, 08LG028 Nicola at Douglas Lake,
# five Fraser mainstem level gauges...) and begun transmitting from six it marked silent
# (08NM139, 10CD005 among the matched). Driving the feed from the snapshot asked 13 stations
# for 404s every half hour and never asked the six. One request makes the feed's own answer
# to "who is live" as fresh as the readings in it.


# OWNER-RUN UPSTREAM UPDATES, SAID IN THE INDEX (owner 2026-10-22 late). Each run already learns two things only the
# owner can act on: a newer HYDAT on the listing, and ECCC's real-time list naming a station the roster has never seen
# (T847: only those; a known station joining or leaving the list is followed with no refresh). Both
# were console lines nobody reads on a cron. They are now `maintenance` notices in index.json — ONE list for every
# owner task, so another kind joins it without a new field — sent to the owner once (`pipeline.gauges.feed.notify`)
# and read by the app (the Data sources page's HYDAT line). Each names the exact command that clears it.
HYDAT_ACTION = "scripts/update-hydat.sh"
ROSTER_PATH = "data/source/eccc/hydrometric_stations.json"  # path-label: the name a notice prints in a repo-root command; roster_shown maps the file to it
ROSTER_ACTION = (f"rm {ROSTER_PATH} && "
                 "(cd data && PYTHONPATH=.. ../.venv/bin/python fetch_data.py --layers hydrometric_stations) && "
                 "scripts/heavy.sh build 40 -- .venv/bin/python -m pipeline build")


def roster_shown(path: Path) -> str:
    """The roster file as a notice names it: the repo-relative default when `path` IS the default roster."""
    try:
        if path.resolve() == Path(SOURCE.hydrometric_stations).resolve():
            return ROSTER_PATH
    except Exception:                                           # noqa: BLE001 — no data tree: name it as given
        pass
    return str(path)


def roster_action(roster: str) -> str:
    """The command that clears a `roster` notice for THIS roster file (T68: `--stations` named another file and the
    notice still told the owner to refresh the default one, which this feed never read). `fetch_data.py` writes only
    the default path, so another roster is refreshed by copying the fresh default over it."""
    if roster == ROSTER_PATH:
        return ROSTER_ACTION
    fetch, build = ROSTER_ACTION.rsplit(" && ", 1)
    return f"{fetch} && cp {ROSTER_PATH} {roster} && {build}"


def newest_forecast_issue(forecast: dict | None) -> str | None:
    """The newest run's `issuedAt` across every station and model, AS THE STATION FILES CARRY IT; None when no run has
    a readable one. The index's `forecastIssuedAt` (T68: the More tab's Forecasts line reads only the index)."""
    best: tuple[datetime, str] | None = None
    for runs in (forecast or {}).values():
        for run in (runs or {}).values():
            s = (run or {}).get("issuedAt")
            t = _instant(s) if isinstance(s, str) else None
            if t is not None and (best is None or t > best[0]):
                best = (t, s)
    return best[1] if best else None


def never_seen(latest: object) -> list[str]:
    """The station ids a `roster` notice's `latest` names (T847: space-separated). A token with a `+`/`-` sign is the
    pre-T847 joined/left text, not a never-seen station: dropped."""
    return [t for t in str(latest or "").split() if t[:1] not in "+-"]


def maintenance_notices(*, release: str | None, latest: str | None, drift: dict | None,
                        previous: list | None, at: str, roster: str = ROSTER_PATH,
                        check_error: str | None = None) -> list[dict]:
    """The owner tasks due this run, sorted by kind: `[{kind, since, current, latest, action}]`; empty when none.

    `since` is the first run that saw the SAME notice (kind and latest), carried from the previous index; a different
    latest is a new notice. A check that could not run this run (`latest` None: the HYDAT listing failed or was
    skipped; `drift` None: no station list) KEEPS the previous notice of its kind rather than calling the task done on
    one failed GET — except a HYDAT notice the envelope has since caught up with. No envelope (`release` None): no
    HYDAT claim either way, there is nothing in use to compare.

    THE ROSTER NOTICE (T847) is the stations ECCC lists that the roster holds no row for (`drift["unknown"]`), its
    `latest` their ids space-separated; known stations joining or leaving the list raise none. The worker tells each id
    once (`index.ts gaugeEvents`, key `roster:new:<id>`). A kept notice from before T847 (`+id`/`-id` tokens) keeps
    only its bare ids (`never_seen`): none, so it is dropped.

    THE HYDAT-CHECK NOTICE (T1066): a run whose listing check FAILED (`check_error`, the cause) raises `hydat-check`:
    `current` the release the feed holds ("none" without an envelope), `cause` the words, `since` the first run of this
    failure (carried while it lasts), `latest` "failed <since day>" so the told-once key (`kind:latest`) is one per
    failure, not one per changing cause. It is gone the first run the check answers. Mirrors `maintenanceNotices`
    (app/workers/feeds/src/gauges/publish.ts); both read test/fixtures/hydat-check-cases.json.
    """
    prev = {n.get("kind"): n for n in previous or [] if isinstance(n, dict)}

    def notice(kind: str, current: str, newest: str, action: str) -> dict:
        p = prev.get(kind)
        since = p["since"] if p and p.get("latest") == newest and p.get("since") else at
        return {"kind": kind, "since": since, "current": current, "latest": newest, "action": action}

    out: list[dict] = []
    if release:
        if latest:
            if latest != release:
                out.append(notice("hydat", release, latest, HYDAT_ACTION))
        elif (p := prev.get("hydat")) and p.get("latest") and p["latest"] != release:
            out.append(notice("hydat", release, p["latest"], HYDAT_ACTION))
    if check_error:
        p = prev.get("hydat-check")
        since = p["since"] if p and p.get("since") else at
        out.append({"kind": "hydat-check", "since": since, "current": release or "none", "latest": f"failed {since[:10]}",
                    "cause": check_error, "action": HYDAT_ACTION})
    if drift is not None:
        if drift.get("unknown"):
            out.append(notice("roster", roster, " ".join(drift["unknown"]), roster_action(roster)))
    elif (p := prev.get("roster")) and (kept := never_seen(p.get("latest"))):
        out.append(notice("roster", roster, " ".join(kept), roster_action(roster)))
    return sorted(out, key=lambda n: n["kind"])


def check_hydat_release(lister=None) -> tuple[str | None, str | None]:
    """(T1066) -> (latest release, None) when the HYDAT listing answered, (None, the cause) when the check FAILED. The
    two are never one answer: "no newer HYDAT" is `latest == the envelope's release`, a failed check has no `latest`.
    The run carries on either way (a 30-minute feed must not stop on one listing GET; `maintenance_notices` keeps a
    standing HYDAT notice) and `main` prints the cause and `publish` writes it to `index.json` `hydat.checkError`."""
    try:
        if lister is None:
            sys.path.insert(0, str(REPO_ROOT / "data"))      # (T1021) data/fetch_data.py, anchored at the repo root
            from fetch_data import hydat_listing_release as lister   # noqa: PLC0415
        return lister(), None
    except RuntimeError as exc:                               # the listing's own words (fetch_data.hydat_listing_release)
        return None, str(exc)
    except Exception as exc:                                  # noqa: BLE001 — reported, never dropped
        return None, f"{type(exc).__name__}: {exc}"


def shown_parameter(envelope: dict, discharge: float | None, level: float | None) -> str:
    """Which quantity a station's reading shows — the `parameter` its `percentile` is about (T106).

    THE AUTHORITY. The app never re-decides it (core `shownParameter` reads this). Discharge where the station
    has a discharge envelope and a discharge; else level where it has a level envelope and a level. Where no
    envelope can rank either, the quantity it reported — a level-only station with no record used to declare
    "discharge" with no discharge, and the sheet had nothing in the declared quantity to show.
    """
    if "discharge" in envelope and discharge is not None:
        return "discharge"
    if "level" in envelope and level is not None:
        return "level"
    return "level" if discharge is None and level is not None else "discharge"


def percentile_of(value: float | None, band: list[float | None] | None) -> float | None:
    """Where `value` sits in a p10..p90 band, as 0..1. None when either side is unknown.

    Linear between the published percentiles, clamped outside them. The band deliberately
    stops at p10/p90 because the extremes do not interpolate — a record maximum is one
    storm, not a function of day-of-year (82% error, measured; data contract §5). So a
    reading below p10 reports 0.05 and one above p90 reports 0.95: "at or beyond the
    bottom tenth", which is all the data supports.

    (T1685) A value MANY PAST YEARS SHARE ranks in the middle of them: a creek that is dry on this date in most years has
    a band of [0, 0, 0, 0.001, 0.003], and its usual 0 was ranked in the bottom tenth.
    """
    if value is None or not band or len(band) < 5 or any(b is None for b in band):
        return None
    ps = [p / 100 for p in PCTILES]         # the envelope's own knots (T125 item 6)
    vs = [float(b) for b in band]           # type: ignore[arg-type]
    tied = [i for i, v in enumerate(vs) if v == value]
    if len(tied) > 1:
        return (ps[tied[0]] + ps[tied[-1]]) / 2
    if value <= vs[0]:
        return 0.05
    if value >= vs[-1]:
        return 0.95
    for i in range(len(vs) - 1):
        lo, hi = vs[i], vs[i + 1]
        if lo <= value <= hi:
            span = hi - lo
            f = 0.0 if span == 0 else (value - lo) / span
            return ps[i] + f * (ps[i + 1] - ps[i])
    return None


# HOW FAR AHEAD THE MAP WILL LOOK.
#
# Not a horizon the models publish — CLEVER runs ten days hourly and ELF thirty daily — but
# the days a person plans a trip around. Emitted to the app as `FORECAST_DAYS`
# (`pipeline.tools.emit.gauge_policy`), which core's HORIZONS read (with 0 for now).
#
# TEN DAYS (owner, 2026-10-20). Past about five the bounds on both models are wide, and the
# answer often reads "normal for the season"; the owner wants the ten-day view on the map
# regardless, for planning a trip a week and a half out. +10 sits at CLEVER's edge, so it is
# usually ELF that answers it (`change.combine_day`: the flood models that reach it, else ELF),
# and where no run reaches ten days the horizon is ABSENT — the app reads that as no
# forecast, never as the +5 value.
# EVERY DAY (owner 2026-11-03, T375): the map's day chips name each day, so each is ranked — +2, +4 and +6 to +9 too.
HORIZONS = (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)

# (T557) THE FEED'S FORMAT, first in index.json and every station file (the worker writes obs.json too). The app refuses
# another (core `GAUGE_FEED_FORMAT`, `gaugeFeedRefusal`). (T556) Typed once, in pipeline/common/feed_formats.py, which
# the app's and the worker's value is generated from.
FEED_FORMAT = FEED_FORMATS["gauge_feed"]
MIN_APP = FEED_MIN_APP["gauge_feed"]   # (T676 item 2) the index's `minAppVersion`: the oldest app that reads it

# (T550) A READING OLDER THAN THIS, when the feed is written, IS NOT TODAY'S and is never ranked: its `percentile` is null
# and its per-quantity ranks are dropped, so no reader counts, weighs or colours it (`age_gate`). Its `observedAt` stays,
# so the app says when the gauge last reported. ECCC publishes hourly, about an hour behind; the worker carries a station
# that stopped answering for days (`stale`), and a CSV that stops moving answers 304 with its last row for days (08HB022,
# 37 h old on 2026-11-10, ranked as today's). The gauge alerts' gate is the same line. Emitted to the app as
# `READING_MAX_AGE_HOURS` (`pipeline.tools.emit.gauge_policy`); the worker reads core's copy.
READING_MAX_AGE_HOURS = 6
_ZONED = re.compile(r"(Z|[+-]\d\d:?\d\d)$", re.I)     # the zone suffix core `readingCurrent` tests for, the same


def reading_current(observed_at: object, now: datetime) -> bool:
    """Is a reading stamped `observed_at` still today's at `now` (`READING_MAX_AGE_HOURS`)? THE ONE AGE RULE.

    Only a zoned stamp is judged (ECCC writes every one with its offset); a naive or unreadable one is not refused here,
    exactly as core `readingCurrent` does, so the two publishers and the app cannot judge one stamp two ways.
    """
    if not isinstance(observed_at, str) or not _ZONED.search(observed_at.strip()):
        return True
    t = _instant(observed_at)                  # the one reading of a stamp (forecast.instant); zoned, so as stated
    if t is None:
        return True
    return (now - t).total_seconds() <= READING_MAX_AGE_HOURS * 3600


# (T1685) How many days back a flood asks whether the gauge's zero was still where it was (`level_on_rating`).
FLOOD_LOOKBACK_DAYS = 5


def level_on_rating(rating: list | None, discharge: float | None, level: float | None, pad: float | None,
                    day: str | None = None, daily: list | None = None) -> bool:
    """(T550 item 2) Is a live (flow, level) pair on the station's rating over its kept HYDAT years (`climatology.rating_of`)?

    The bin is the flow-decile knot span the flow falls in (below the first: the first; above the last: the last); off
    it by more than `pad` metres, the live gauge reads on another datum than the record (08HD006: 2.34 m at 118 m³/s
    where its record reads 7.2-7.6 m; 07FD001: 95.2 m against ~1 m) and its level is not ranked. No rating, or no pair
    to test (a level-only reading): nothing to say, the level ranks as before.

    (T1685) A BIG FLOOD IS NOT A MOVED GAUGE. The top bin's level comes from few days, so the crest of a flood stands above it
    (Squamish 08GA022, 2024-01-30: 7.11 m at 1,680 m3/s, limit 6.60 m; on its rating the day before and the day after), and the
    level lost its rank when the river was at its most dangerous. So with the flow in the highest tenth and the level ABOVE
    the bin, the gauge's own last days decide (`daily`: [day, level, flow] rows; `day`: the reading's): `_flood_since`.
    """
    if not rating or discharge is None or level is None:
        return True
    if not isinstance(pad, (int, float)):
        raise ValueError("clim.json carries ratings but no ratingPadM: rebuild it (pipeline.gauges.feed.climatology)")
    i = 0
    while i < len(rating) - 2 and discharge > rating[i + 1][0]:
        i += 1
    lo, hi = rating[i][1], rating[i][2]
    if lo - pad <= level <= hi + pad:
        return True
    if day is None or i < len(rating) - 2 or level < lo - pad:
        return False
    return _flood_since(rating, discharge, level, pad, day, daily or [])


def _flood_since(rating: list, discharge: float, level: float, pad: float, day: str, daily: list) -> bool:
    """(T1685) Did the river rise to this level since the gauge last agreed with its record?

    From the newest day within `FLOOD_LOOKBACK_DAYS` that is on the rating, every later day and the reading itself must have
    RISEN WITH THE FLOW: no more than the whole range of levels the rating holds for each e-fold of flow, plus the pad. The four
    floods of 2024-2025 rose 0.3 to 0.7 of that range an e-fold; a zero that moved jumps with the flow hardly changed.
    """
    since = (date.fromisoformat(day) - timedelta(days=FLOOD_LOOKBACK_DAYS)).isoformat()
    days = sorted((str(d), lv, q) for d, lv, q, *_ in daily if since <= str(d) < day and lv is not None and q is not None)
    good = next((k for k in range(len(days) - 1, -1, -1) if level_on_rating(rating, days[k][2], days[k][1], pad)), None)
    if good is None or days[good][2] <= 0:
        return False
    _, lv0, q0 = days[good]
    span = max(r[2] for r in rating) - min(r[1] for r in rating)
    top = rating[-2]
    return all(q >= top[0] and top[1] - pad <= lv <= lv0 + pad + span * math.log(q / q0)
               for _, lv, q in [*days[good + 1:], (day, level, discharge)])



def live_quantities(discharge: float | None, level: float | None, *, level_off_datum: bool) -> list[str]:
    """(T830) WHICH QUANTITIES THE STATION REPORTED LIVE THIS RUN that the feed stands behind: the index's `reports`.

    A rank says how a reading compares with the record; this says what the reading IS, so the app never reads "no
    level rank" as "no level". Capilano at Canyon (08GA031) reports a level on every row but has two years of HYDAT
    level (`record.MIN_RECORD_YEARS` is three), so no level band and no level rank: the app said "Reports flow only
    today, not water level" (16 stations on 2026-11-17). A level off the record's rating (T550, `level_on_rating`:
    another datum) is left out on purpose: its number is not the river's level on any datum the app shows.
    """
    out = []
    if discharge is not None:
        out.append("discharge")
    if level is not None and not level_off_datum:
        out.append("level")
    return out


def age_gate(entry: dict, now: datetime) -> dict:
    """An index entry whose reading is past `READING_MAX_AGE_HOURS`: no rank (`percentile` null, no `discharge`/`level`).

    (T1685) EACH QUANTITY BY ITS OWN STAMP: a flow or a level read longer ago than the newest row (`dischargeAt` / `levelAt`) is
    no longer reported once that stamp is past the limit, and a water temperature (`temperatureAt`) goes with its own.
    """
    if not reading_current(entry.get("temperatureAt"), now):
        entry = {k: v for k, v in entry.items() if k not in ("temperature", "temperatureBand", "temperatureC", "temperatureAt")}
    for q in ("discharge", "level"):
        if not reading_current(entry.get(f"{q}At"), now):
            entry = {k: v for k, v in entry.items() if k not in (q, f"{q}At")}
            if "reports" in entry:
                entry["reports"] = [x for x in entry["reports"] if x != q]
            if entry.get("parameter") == q:      # the station shows its other quantity, if that one is still reported
                other = "level" if q == "discharge" else "discharge"
                shows = other in entry.get("reports", ())
                entry["percentile"] = entry.get(other) if shows else None
                if shows:
                    entry["parameter"] = other
    if reading_current(entry.get("observedAt"), now):
        return entry
    out = {**entry, "percentile": None}
    out.pop("discharge", None)
    out.pop("level", None)
    return out

# WHICH MODELS ANSWER A DAY is not decided here: `change.combine_day` is the one combination (T177), asked by the
# horizons below, by every ranked day (`change.forecast_days`) and by the Change. The FLOOD models that answer the
# quantity — CLEVER, the short-range model calibrated against the observed hydrograph, and COFFEE (a peak model, put on
# the gauge's scale first: `change.gauge_scale`) — joined where both reach the day; else the thirty-day low-water model,
# which is the fallback, not the peer. +10 sits at CLEVER's very end and is answered by CLEVER only while the run is
# fresh enough to reach it.


def forecast_percentiles(runs: dict | None, envelopes: dict | None,
                         now: datetime, observed: dict | None = None) -> dict[str, dict]:
    """`{"1": {"discharge": 0.42, "model": <the run>}, ...}` — where the river is HEADING.

    THE SAME RANKING AS TODAY'S, AGAINST A DIFFERENT DAY. The whole point of a percentile
    for the date is that low in September is not low in June; a forecast three days out must
    therefore be ranked against the envelope for THAT day, not today's. `band_for` already
    interpolates between pentad centres, so this is one call per horizon with a moved clock.
    Getting this wrong is invisible — the number looks reasonable either way — which is why
    it is stated here rather than left to the reader of the call.

    PER QUANTITY, like everything else in this file: CLEVER publishes discharge only, ELF
    both, and a level forecast ranked against a discharge envelope is arithmetic across two
    units. A horizon with nothing to say is ABSENT rather than null-filled — the map draws
    ungauged grey for an absent one, which is the honest answer.

    THE FIRST MODEL THAT ANSWERS, PER QUANTITY (T143 review). The order is chosen once per
    quantity, not once per day: CLEVER answering a day's flow used to end the search, so the
    level ELF forecasts for the same day was never ranked — on the 2026-10-23 feed 310 of the
    372 forecast stations had no level at +1/+3/+5 while the Level chart drew ELF's stage
    forecast. `model` names the run behind the discharge (else the level); `levelModel` is
    written only where the level came from a different run, so a one-model day is unchanged.

    THE VALUE IS `change.combine_day`'s (T177): every fresh run's step for the day on the gauge's scale, CLEVER and
    COFFEE joined where both reach it (`model` reads `CLEVER+COFFEE`), ELF only where no flood model does — the same
    combination every ranked day (`forecast_days`) and the Change make, so a horizon, the strip's day and the Change
    agree on who forecast it. COFFEE's peaks are put on the gauge's scale first (`observed`, the station's reading now by
    quantity: `change.gauge_scale`), so without a reading COFFEE cannot answer and CLEVER (or ELF) speaks alone. The
    joined value is ranked once, against the day's envelope.
    """
    if not runs or not envelopes:
        return {}
    out: dict[str, dict] = {}
    # THE DAY'S MEAN, NOT ONE STEP (T1278): day N is `change.day_picks`' Centre day N after today, the same value as the
    # ranked days (`forecast_days`), ranked against the envelope at noon UTC of that day (the publisher's `rank_day`).
    picks = {q: day_picks(runs, now, (observed or {}).get(q), q) for q in ("discharge", "level")}
    # (T1299) the day's flow over the day before, beside a ranked flow only: an optional key, so an app from before it
    # reads the same feed (same format) and draws no arrows
    moves = day_moves(runs, now, (observed or {}).get("discharge"))
    for days in HORIZONS:
        got: dict = {}
        by: dict[str, str] = {}
        for q in ("discharge", "level"):
            first, day_list = picks[q]
            pick = day_list[days - 1]
            d = first + timedelta(days=days - 1)
            p = (percentile_of(pick[1], band_for(envelopes.get(q), datetime(d.year, d.month, d.day, 12, tzinfo=timezone.utc)))
                 if pick is not None else None)
            if pick is not None and p is not None:
                by[q], got[q] = _model_name(pick[0]), p
        if got:
            # WHICH MODEL SAID SO travels with the number. Two models disagreeing about
            # the same day is a real and frequent thing in the shoulder months, and a
            # percentile with no attribution cannot be checked against the chart the
            # sheet draws from the same run.
            model = by.get("discharge") or by["level"]
            move = moves[days - 1] if "discharge" in got else None
            out[str(days)] = {**got, "model": model,
                              **({"levelModel": by["level"]} if by.get("level", model) != model else {}),
                              **({"move": round(move, 4)} if move is not None else {})}
    return out


def fetch_temperatures(stations: list[str], hours: int = 24, now: datetime | None = None) -> dict[str, tuple[str, float]]:
    """station -> (timestamp, degrees C) for whoever is reporting one.

    A station absent from the result is a station with no temperature sensor, which is the
    normal case for 165 of the 439 — never an error, and never a reason to drop the station
    from the index.
    """
    now = now or datetime.now(timezone.utc)
    start = (now - timedelta(hours=hours)).strftime("%Y-%m-%d %H:%M:%S")
    end = now.strftime("%Y-%m-%d %H:%M:%S")
    out: dict[str, tuple[str, float]] = {}
    for i in range(0, len(stations), _TEMP_BATCH):
        batch = stations[i:i + _TEMP_BATCH]
        q = urllib.parse.urlencode(
            [("stations[]", s) for s in batch]
            + [("parameters[]", _TEMP_PARAM), ("start_date", start), ("end_date", end)])
        text = None
        for i in range(_TEMP_TRIES):
            if i:
                _sleep(_TEMP_BACKOFF_S * 2 ** (i - 1))
            if (text := _get(f"{_WATEROFFICE}?{q}")):
                break
        if not text:
            continue
        for row in csv.reader(io.StringIO(text)):
            # id, date, parameter, value, ...
            if len(row) < 4 or row[2].strip() != _TEMP_PARAM:
                continue
            v = _num(row[3])
            # (T1685) a number no river can have (a sensor in air or ice, or broken) is no reading: the map said -8.2 C
            if v is None or not water_temperature(v):
                continue
            stn, when = row[0].strip(), row[1].strip()
            # (T1685) "Water temperature now" is held to the limit flow and level are: one up to a day old was shown under it
            if not reading_current(when, now):
                continue
            # Last one wins; the service returns ascending time.
            if stn:
                out[stn] = (when, v)
    return out


# WHERE THE WATER STOPS BEING SAFE TO FISH, in degrees.
#
# THESE ARE POLICY, NOT PHYSICS, and they are a placeholder until curated. British Columbia
# issues in-season angling closures on water temperature — the Thompson, the Nicola, the
# Cowichan — and the trigger differs by river, by species and by year: a bull trout or
# steelhead river closes cooler than a general-interest one. The numbers below are a
# defensible general reading (mortality on release climbs steeply through the high teens),
# NOT a citation of any specific order, and the band must never be presented as one.
#
# When the real per-river thresholds are curated they belong beside the regulations, keyed
# by water, and this becomes their fallback.
# (T1685) WHAT A RIVER CAN BE, in degrees; outside it the sensor is not reading water. Policy too: the limits proposed
# with the bug and accepted with it (owner 2026-12-22).
TEMP_MIN_C, TEMP_MAX_C = -0.5, 35.0


def water_temperature(celsius: float) -> bool:
    """Can water in a river or lake have this temperature? (The missing-value sentinel, 99999, cannot either.)"""
    return TEMP_MIN_C <= celsius <= TEMP_MAX_C


_TEMP_BANDS = ((18.0, "cool"), (20.0, "warm"), (float("inf"), "critical"))


def temperature_band(celsius: float) -> str:
    """A class for a water temperature. See `_TEMP_BANDS` — policy, not physics."""
    for ceiling, name in _TEMP_BANDS:
        if celsius < ceiling:
            return name
    return "critical"


#: How many readings a pentad keeps. Five years of half-hourly runs would be 87,000 per
#: bucket and the file would be useless; 400 is well past what a percentile needs and keeps
#: the whole province under a megabyte.
TEMP_SAMPLES_PER_PENTAD = 400

TEMP_HISTORY = "temp_history.json"


def _stored_json(path: Path, shape: str | None = None):
    """(T994 #5) STORED FEED STATE: the JSON at `path`, or None ONLY when there is no file. One that cannot be read or
    does not parse RAISES naming the file, and so does one that is not an object when `shape` names what it must be —
    never an empty state, which the run then writes back (months of temperature samples, a station's year-to-date daily
    record, every maintenance notice's `since`). The worker's twin (`app/workers/feeds/src/gauges/publish.ts`
    `storedObject`, and `readStored` for the index) answers the same on the one shared fixture
    (`app/workers/feeds/test/fixtures/state-reads.json`)."""
    if not path.exists():
        return None
    text = path.read_text(encoding="utf-8")
    try:
        got = json.loads(text)
    except ValueError as exc:
        raise ValueError(f"{path.name} is stored but does not parse ({exc}); fix or delete it") from exc
    if shape is not None and not isinstance(got, dict):
        raise ValueError(f"{path.name} is not {shape}; fix or delete it")
    return got


def previous_station(out: Path, station: str) -> dict:
    """The station's last file (its year-to-date daily archive), `{}` when there is none; one that does not read raises
    (`_stored_json`; the worker's `stationFileOf`)."""
    return _stored_json(out / f"{station}.json", "a station file") or {}


def previous_maintenance(out: Path):
    """The last index's `maintenance` notices (each one's `since` is carried), None on a first run; an index that does not
    read raises (the worker reads it through `readStored`: a non-object index carries nothing, as there)."""
    got = _stored_json(out / "index.json")
    return got.get("maintenance") if isinstance(got, dict) else None


def accumulate_temperatures(out: Path, temps: dict[str, tuple[str, float]],
                            pent: int) -> dict:
    """Fold today's readings into a growing per-station, per-pentad record. Returns it.

    THIS EXISTS BECAUSE THERE IS NO HISTORY TO READ. HYDAT carries level, flow and
    sediment; it has no water temperature at all, so unlike every other quantity here
    there is no archive to rank a reading against and no envelope to publish. The only way
    to ever have one is to start keeping it.

    It costs one small file per run and nothing else, it is useless for a season and then
    it is the only temperature climatology in the app, so it starts now rather than when it
    is wanted. Until a pentad has enough samples the app must say degrees and no ranking —
    which is the right thing to say about temperature anyway.

    ONE SAMPLE PER STATION PER RUN, capped and FIFO. A station reporting every half hour
    would otherwise fill a bucket with one warm afternoon.
    """
    path = out / TEMP_HISTORY
    # (T994 #5) no file is a first run; one that does not read RAISES (`_stored_json`): read as {} and written back, it
    # erased the only temperature record there is
    hist = _stored_json(path, "{station: {pentad: [samples]}}")
    hist = {} if hist is None else hist
    key = str(pent)
    for station, (_at, c) in temps.items():
        buckets = hist.setdefault(station, {})
        vals = buckets.setdefault(key, [])
        vals.append(round(c, 2))
        if len(vals) > TEMP_SAMPLES_PER_PENTAD:
            del vals[:len(vals) - TEMP_SAMPLES_PER_PENTAD]
    atomic_write(path, json.dumps(hist, separators=(",", ":")))
    return hist


def temperature_envelope(hist: dict, min_obs: int = 10) -> dict:
    """`{station: {pentad: [p10, p25, p50, p75, p90]}}` from what has been accumulated.

    Same shape and the same 10-observation gate as the HYDAT envelopes, so a client that
    can read one can read the other without learning a second format. Empty for a long
    while, and that is not a failure state — it is the honest one.
    """
    out: dict[str, dict[str, list[float]]] = {}
    for station, buckets in hist.items():
        for pentad, vals in buckets.items():
            # (T1685) impossible ones kept before `water_temperature` was asked (nine near -96.7 at 08KH020) count for nothing
            xs = sorted(v for v in vals if water_temperature(v))
            if len(xs) < min_obs:
                continue
            def q(p: float) -> float:
                i = min(len(xs) - 1, max(0, int(round(p * (len(xs) - 1)))))
                return xs[i]
            out.setdefault(station, {})[pentad] = [q(0.10), q(0.25), q(0.50), q(0.75), q(0.90)]
    return out


def pentad_of(when: datetime) -> int:
    """0..72. Five-day buckets, which is what the envelope is sampled at."""
    return min(72, (when.timetuple().tm_yday - 1) // 5)


def band_for(bands: dict | None, when: datetime) -> list[float | None] | None:
    """The envelope for THIS DAY, interpolated between the two nearest pentad centres.

    THE OTHER HALF OF THE BIN-EDGE FIX. Widening the pooling window (see
    `climatology.WINDOW_DAYS`) makes neighbouring pentads similar; reading one of them
    still steps, because a pentad is a step function and the reader crosses its edge
    overnight. Between the centres the answer should move a fifth of the way each day, and
    here it does.

    A pentad's centre is day 2.5 of its five. So a reading on the first day of a pentad is
    mostly about the PREVIOUS one, which is exactly the asymmetry a hard lookup ignored.
    Wraps at the year boundary, because late December and early January are one season.
    """
    if not bands:
        return None
    yday = when.timetuple().tm_yday
    pos = (yday - 1) / 5.0 - 0.5          # position in pentad units, centres at integers
    lo = math.floor(pos)
    frac = pos - lo
    a = bands.get(str(lo % 73))
    b = bands.get(str((lo + 1) % 73))
    if a is None or b is None:
        return a or b                      # one side missing: the other is the best we have
    if len(a) != len(b):
        return a
    out: list[float | None] = []
    for x, y in zip(a, b):
        out.append(None if x is None or y is None else x + (y - x) * frac)
    return out


# The 30-day archive ECCC keeps beside the 2-day hourly file. Read for any station whose
# record is missing a day the archive still holds — see `daily_gaps`.
_DAILY = f"{BASE}/daily/BC_{{station}}_daily_hydrometric.csv"

# HOW FAR BACK THE ARCHIVE REACHES, in whole local days before today. The file holds thirty
# days ending yesterday (21 Sep .. 20 Oct, fetched 21 Oct); the oldest of them rolls off
# during the day, so the window trusts one fewer. A day older than this is beyond the
# feed's reach: reported by every run, never invented. (Older days: `year_backfill`.)
ARCHIVE_DAYS = 29

# The archive is static files on ECCC's datamart, but it is still somebody else's server:
# fewer hands than the hourly pull, and only for stations that have a hole to fill.
ARCHIVE_WORKERS = 4


def _record_start(today: date) -> date:
    """The first day the daily record keeps: 1 January, or 1 December while it is January (S1)."""
    return date(today.year - 1, 12, 1) if today.month == 1 else date(today.year, 1, 1)


def daily_gaps(rows: list[list], today: date) -> tuple[list[str], list[str]]:
    """`(inside, beyond)`: the days this year's record lacks, split at the archive's edge.

    `inside` is yesterday back through ARCHIVE_DAYS — the archive can refill those. `beyond`
    is everything older, back to the start of the record (`_record_start`), which only
    `year_backfill` can reach. Today is never a gap: it is still being written. A row that
    carries neither a level nor a discharge is a gap, not a day.
    """
    have = {str(r[0]) for r in rows or []
            if len(r) >= 3 and (r[1] is not None or r[2] is not None)}
    edge = today - timedelta(days=ARCHIVE_DAYS)
    inside: list[str] = []
    beyond: list[str] = []
    d = _record_start(today)
    while d < today:
        s = d.isoformat()
        if s not in have:
            (inside if d >= edge else beyond).append(s)
        d += timedelta(days=1)
    return inside, beyond


def day_runs(days: list[str]) -> list[list[str]]:
    """Consecutive days as `[[first, last], ...]` — a gap report a person can read."""
    out: list[list[str]] = []
    for s in sorted(days):
        d = date.fromisoformat(s)
        if out and date.fromisoformat(out[-1][1]) + timedelta(days=1) == d:
            out[-1][1] = s
        else:
            out.append([s, s])
    return out


def _local_day(at: str | None, fallback: date) -> date:
    """The station's own calendar day from a reading stamped in its local standard time."""
    try:
        return date.fromisoformat(str(at)[:10])
    except ValueError:
        return fallback


def rank_when(day: date) -> datetime:
    """(T550 item 5) The instant a reading is ranked at: noon UTC of the reading's OWN local date (`_local_day`), so
    `band_for` reads that date's day of year — the day the app's chart band and a percentile alert take from the same
    stamp (core `calendarDayOfYear`). Ranked on `now`'s UTC day, an evening reading (16:00-24:00 PST) was ranked on
    tomorrow's band. Pinned with the app in app/tools/one-formula.test.ts."""
    return datetime(day.year, day.month, day.day, 12, tzinfo=timezone.utc)


def daily_means(text: str) -> dict[str, tuple[float | None, float | None]]:
    """`{YYYY-MM-DD: (level, discharge)}` — the mean of every reading on each day.

    A DAILY MEAN, not the reading that happened to be last. A river can fall 20% between
    dawn and dusk, so "the value at 23:55" and "what the river did that day" are different
    numbers, and the envelope this gets compared against is built from HYDAT daily MEANS.
    Mixing the two would put an instantaneous value on a mean's scale.
    """
    acc: dict[str, list[list[float]]] = {}
    days: dict[str, list[tuple]] = {}
    for r in csv.DictReader(io.StringIO(text)):
        if day := (r.get("Date") or "")[:10]:
            days.setdefault(day, []).append((day, _num(r.get(_LEVEL)), _num(r.get(_FLOW))))
    # (T1836) each day beside itself: a gauge whose zero is moved within the file keeps the days on both sides
    for day, lv, q in (row for rows in days.values() for row in without_impossible(rows)[0]):
        cell = acc.setdefault(day, [[], []])
        if lv is not None:
            cell[0].append(lv)
        if q is not None:
            cell[1].append(q)
    return {d: (round(sum(a) / len(a), 4) if a else None,
                round(sum(b) / len(b), 4) if b else None)
            for d, (a, b) in acc.items()}


def merge_daily(previous: list[list], fresh: dict[str, tuple[float | None, float | None]],
                year: int, month: int = 12) -> list[list]:
    """This calendar year's daily record, grown one publish at a time.

    THE FEED IS ITS OWN ARCHIVE, and it has to be: HYDAT is the only published daily record
    and it lags a year, so the seasonal chart had an envelope built from decades and nothing
    at all for the year you are standing in. ECCC's own 30-day file backfills the first run;
    every run after that contributes the days it can see, and the file keeps them.

    Bounded to the calendar year on purpose. It resets in January rather than growing without
    limit, and "where this year sits against the record" is the question the chart asks.

    EXCEPT LAST DECEMBER, WHILE IT IS JANUARY. A spot's lead-up is the week before the visit
    (S1), so a visit on 3 January needs 27-31 December, and nothing else holds those days:
    HYDAT is a year behind. They ride along through January and drop on 1 February. Readers
    place them on last year's line (`gaugeSeries`), never on this year's.
    """
    keep = (str(year),) + ((f"{year - 1}-12",) if month == 1 else ())
    have = {str(row[0]): row for row in _kept_possible(previous or []) if str(row[0]).startswith(keep)}
    for day, (lv, q) in fresh.items():
        if not day.startswith(keep):
            continue
        # The freshest reading of a day wins: a day still in progress is re-averaged on
        # every tick until it is over, so the last write of the day is the complete one.
        have[day] = [day, lv, q]
    return [have[d] for d in sorted(have)]


def publish(out: Path, stations: list[str], clim: dict | None = None,
            forecast: dict | None = None, latest_release: str | None = None,
            latest_error: str | None = None,
            now: datetime | None = None, listed: set[str] | None = None,
            drift: dict | None = None, roster: str = ROSTER_PATH) -> dict:
    """Fetch every station and write the feed. Returns a small summary for the caller.

    `now` is the clock, injectable so a test can stand on a known day; a run uses the wall.
    `listed` is ECCC's real-time list this run (`listed_stations`); published in the index
    when known, so "not a real-time gauge" and "real-time but quiet today" can be told apart.
    `drift` is `roster_drift` this run (None: no list); its `unknown` stations (listed, never seen by the roster) are
    written as a `roster` maintenance notice naming `roster`, the roster file this run read (`roster_shown`).
    """
    out.mkdir(parents=True, exist_ok=True)
    # the previous index's notices, read before it is overwritten: each notice's `since` is carried from there.
    # (T994 #5) no index is a first run; one that does not read raises (it reset every notice's `since`)
    before = previous_maintenance(out)
    envelope = (clim or {}).get("stations", {})
    release = (clim or {}).get("release")
    forecast = forecast or {}
    now = now or datetime.now(timezone.utc)
    pent = pentad_of(now)

    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        got = [r for r in pool.map(fetch_station, sorted(stations)) if r]

    # WHAT THIS FEED ALREADY KNOWS. The per-station files are the archive of the current
    # year's daily record (see `merge_daily`), so a publish reads them before it overwrites
    # them. A missing file is a station starting from nothing; (T994 #5) an unreadable one raises (`previous_station`):
    # read as nothing, the year so far was rewritten from today's two days.
    prior = {r["station"]: previous_station(out, r["station"]) for r in got}

    # What the 2-hour window can see, as daily means — yesterday and today, usually.
    seen_by: dict[str, dict] = {}
    for r in got:
        seen_by[r["station"]] = daily_means("\n".join(
            [f"Date,{_LEVEL},{_FLOW}"] +
            [f"{t},{'' if lv is None else lv},{'' if q is None else q}"
             for t, lv, q in r["recent"]]))
    today_of = {r["station"]: _local_day(r["at"], now.date()) for r in got}

    # REFILL ANY HOLE THE ARCHIVE CAN STILL SEE (ticket 2026-10-21). This used to run only
    # for a station with no record at all, so a station that had ever been published never
    # refilled a night the publisher did not run — and lost that day for good once it aged
    # out of the archive. Now every run asks, but only for stations with a hole inside the
    # window: a complete record costs nothing. One request a station, ARCHIVE_WORKERS wide.
    def holes(st: str) -> list[str]:
        have = merge_daily(prior.get(st, {}).get("daily") or [], seen_by[st],
                           today_of[st].year, today_of[st].month)
        return daily_gaps(have, today_of[st])[0]

    gappy = [r["station"] for r in got if holes(r["station"])]
    backfill: dict[str, dict] = {}
    if gappy:
        def grab(st: str) -> tuple[str, dict]:
            text = _get(_DAILY.format(station=st))
            return st, (daily_means(text) if text else {})
        with ThreadPoolExecutor(max_workers=ARCHIVE_WORKERS) as pool:
            backfill = dict(pool.map(grab, sorted(gappy)))
        print(f"  daily    refilled {sum(1 for v in backfill.values() if v)} "
              f"of {len(gappy)} station records with a gap from ECCC's 30-day archive")
    beyond_window: dict[str, list[list[str]]] = {}

    # ONE EXTRA REQUEST FOR THE WHOLE PROVINCE, before the per-station loop. See
    # `fetch_temperatures`: it is a different service from the datamart CSV, because the
    # datamart does not carry a temperature column at all.
    temps = fetch_temperatures([r["station"] for r in got])
    # And keep them. There is no temperature history to read anywhere, so the only way to
    # have an envelope one day is to begin one — see `accumulate_temperatures`.
    t_hist = accumulate_temperatures(out, temps, pent)
    t_env = temperature_envelope(t_hist)
    print(f"  water temperature: {len(temps)} of {len(got)} stations"
          f"  ({len(t_env)} now have enough history for an envelope)")

    index: dict[str, dict] = {}
    newest: str | None = None           # the newest forecast run that answered an expected change (T52)
    for r in got:
        # AGAINST THE SAME QUANTITY THE ENVELOPE IS MADE OF. 237 BC stations measure stage
        # and never discharge — the Skagit at the International Boundary among them — so
        # their envelope is in metres. Comparing a discharge to it, or a level to a
        # discharge envelope, is a percentile computed across two different units: a number
        # that looks perfectly reasonable and means nothing.
        # DISCHARGE FIRST WHERE THERE IS ONE, and this is a judgement rather than a
        # default: "12 m3/s, 4th percentile" is a statement about the whole river, while a
        # stage percentile is about one cross-section and moves when the channel does. Level
        # is used where discharge cannot answer — 237 BC stations never measure it — and the
        # parameter travels with the number so nothing presents them as the same claim.
        have = envelope.get(r["station"]) or {}
        # (T550 item 2) a live level off the record's rating is on another datum: no level is ranked for this station
        # this run (today, ahead, or as its default), exactly as if it had no level envelope
        rated_level, rated_flow = r.get("pair", [r["level"], r["discharge"]]) or [None, None]   # (T1685) of ONE row
        off_datum = "level" in have and not level_on_rating((clim or {}).get("ratings", {}).get(r["station"]),
                                                            rated_flow, rated_level, (clim or {}).get("ratingPadM"),
                                                            today_of[r["station"]].isoformat(),
                                                            merge_daily(prior.get(r["station"], {}).get("daily") or [],
                                                                        seen_by[r["station"]], today_of[r["station"]].year,
                                                                        today_of[r["station"]].month))
        if off_datum:
            have = {k: v for k, v in have.items() if k != "level"}
        param = shown_parameter(have, r["discharge"], r["level"])
        ranked_at = rank_when(today_of[r["station"]])
        band = band_for(have.get(param), ranked_at)
        observed = r["level"] if param == "level" else r["discharge"]
        # BOTH PERCENTILES WHERE THERE ARE BOTH, each against its own envelope.
        #
        # The map can be coloured by flow or by level and they are different questions: a
        # regulated river can sit at its normal STAGE while its discharge is in the bottom
        # tenth, because the dam is holding the pond and letting nothing through. One
        # number per station made that switch impossible to offer honestly — the client
        # would have been recolouring the same value under two labels.
        t_at, t_c = temps.get(r["station"], (None, None))
        flow_env = have.get("discharge")
        # A FLOW ON A DAY, ranked against that day's discharge envelope: the Change's percentiles and every ranked
        # forecast day (`aheadDays`) are one ranking. None: no discharge envelope, nothing to rank against.
        rank_day = ((lambda v, d, env=flow_env: percentile_of(v, band_for(env, datetime(d.year, d.month, d.day, 12,
                                                                                         tzinfo=timezone.utc))))
                    if flow_env else None)
        changed = station_change(forecast.get(r["station"]), now, r["discharge"], rank_day)
        per = {}
        for q in ("discharge", "level"):
            v = r["level"] if q == "level" else r["discharge"]
            b = band_for(have.get(q), ranked_at)
            p_ = percentile_of(v, b)
            if p_ is not None:
                per[q] = p_
        # TEMPERATURE IS NOT A PERCENTILE, and cannot be one today.
        #
        # There is no historical water-temperature record to rank against: HYDAT carries
        # level, flow and sediment and nothing else. So there is no envelope, and a
        # percentile computed against a missing envelope would silently be nothing at all.
        #
        # It is also the wrong shape for the question. "Unusually warm for early September"
        # is a fact about the weather; "19 degrees" is a fact about whether a released fish
        # survives, and the second is what an angler acts on. The threshold is absolute and
        # biological, not relative and seasonal. So temperature ships as DEGREES, with a
        # class attached, and no ranking is implied.
        if t_c is not None:
            per["temperatureBand"] = temperature_band(t_c)
            # A ranking ONLY once this station has enough of its own accumulated history
            # for the day of year. Absent for a long while, and absent is correct.
            p_t = percentile_of(t_c, (t_env.get(r["station"]) or {}).get(str(pent)))
            if p_t is not None:
                per["temperature"] = p_t
        index[r["station"]] = {
            "percentile": percentile_of(observed, band),
            # Which quantity `percentile` above is about — the station's own default.
            "parameter": param,
            # (T830) what the reading carries, ranked or not (`live_quantities`): a level with no band is still a level
            "reports": live_quantities(r["discharge"], r["level"], level_off_datum=off_datum),
            **per,
            "observedAt": r["at"],
            **{k: r[k] for k in ("dischargeAt", "levelAt") if k in r},
            # THE DEGREES THEMSELVES, not only their percentile — and this is the one
            # quantity where that is true. A flow of 12 m3/s means nothing without its
            # record, but 19 C is a number an angler acts on directly: it is the threshold
            # the province closes rivers at, and a fish released into it often dies. So the
            # reading is published beside its ranking rather than behind it.
            **({"temperatureC": t_c, "temperatureAt": t_at} if t_c is not None else {}),
            # WHETHER there is a forecast, not the forecast itself. This file is fetched to
            # paint the map before anything is tapped, and the full model series is ~15 KB a
            # station — 6 MB to answer a question the map does not ask. The series lives in
            # the per-station file, which is opened on a tap.
            "forecast": any(run.get("series")
                            for run in (forecast.get(r["station"]) or {}).values()),
            # WHERE IT IS HEADING, at +1, +3, +5 and +10 days — one percentile per horizon per
            # quantity, and nothing else from the run. This is the same trade as `forecast`
            # above: the map wants to be paintable for a future day from the one file it
            # already fetches, and three numbers a station is affordable where three series
            # are not. Absent when no model reaches that far, which the map draws as
            # unmeasured rather than as normal.
            **({"ahead": ahead} if (ahead := forecast_percentiles(
                forecast.get(r["station"]), have, now,
                {"discharge": r["discharge"], "level": r["level"]})) else {}),
            # EVERY FORECAST DAY (T171): each of the next ten Centre days' discharge percentile — the model's DAILY MEAN,
            # ranked against that day's envelope (the same `rank` the Change uses), the model per day by the one rule
            # `ahead` asks. "Like your visit?" reads it, so +2 and +4 are no longer weather-only. In the index, not the
            # station file: the strip reads the cached index every surface reads (measured in the T171 ticket).
            **({"aheadDays": days} if (days := forecast_days(
                forecast.get(r["station"]), now, r["discharge"], rank_day)) else {}),
            # THE EXPECTED CHANGE (T52): the largest move a run expects over the next ten days, read day by day so a
            # one-day spike between the sampled horizons is seen (`pipeline.gauges.feed.change`). Beside `ahead`, not in
            # it: `ahead` is keyed by DAY and read by `String(day)`; this is no day. Flow only — `discharge` is the coded
            # ratio the donor panels combine; the rest is what the words need. Absent when no fresh run can say.
            # T144: the models behind it are `change.change_source`'s (CLEVER + COFFEE, else ELF marked low-water).
            **({"change": changed[2]} if changed[2] else {}),
        }
        index[r["station"]] = age_gate(index[r["station"]], now)
        # This year's daily record: whatever the file already held, plus every day the
        # 2-hour window can see, plus the archive where the record had a hole. The archive
        # wins inside its window: its day is the mean of every reading, while a day cut off
        # by a run that stopped is the mean of a morning.
        st = r["station"]
        seen = dict(seen_by[st])
        seen.update(backfill.get(st) or {})
        day = today_of[st]
        daily = merge_daily(prior.get(st, {}).get("daily") or [], seen, day.year, day.month)
        # WHAT NOTHING HERE CAN REACH is said, every run, and left empty: older than the
        # archive, so a line across it would be a line nobody measured.
        if (old := daily_gaps(daily, day)[1]):
            beyond_window[st] = day_runs(old)

        atomic_write(out / f"{r['station']}.json", json.dumps({
            "format": FEED_FORMAT,
            "minAppVersion": MIN_APP,      # (T676 item 2) every gauge file names the oldest app that reads it
            "fetchedAt": now.isoformat(timespec="seconds").replace("+00:00", "Z"),
            "station": r["station"],
            "now": {"discharge": r["discharge"], "level": r["level"], "at": r["at"],
                    **{k: r[k] for k in ("dischargeAt", "levelAt") if k in r},
                    "percentile": index[r["station"]]["percentile"],
                    # Which quantity the percentile is ABOUT. A client showing "p4th" beside
                    # a discharge when the percentile came from stage would be inventing a
                    # claim the data does not make.
                    "parameter": index[r["station"]]["parameter"]},
            "recent": r["recent"],
            # `[day, level, discharge]` for THIS CALENDAR YEAR, as daily means — the line the
            # seasonal chart draws across its envelope. Grown by this feed rather than read
            # from anywhere: HYDAT is the only published daily record and it lags a year.
            "daily": daily,
            # THE LAST COMPLETE YEARS, day by day, out of the same HYDAT release the
            # envelope came from: `{parameter: {year: [366 values]}}`. A band shows what is
            # normal and has no shape in time — it cannot show that last summer was dry too,
            # which is the question a person actually asks standing on a low river.
            "priorYears": (clim or {}).get("recentYears", {}).get(r["station"]),
            # EVERY MODEL RUNNING for this station, keyed by name. Keeping only the freshest
            # meant only CLEVER ever appeared: the freshet model publishes later in the
            # morning than the low-flow model, so it won the tie in September, when freshet
            # is months over. They answer different questions; the reader picks.
            # Each with its expected change beside it (T52, `change`) where the run can say one: the days, the peak and
            # the trough, each dated, for the panel to word per model.
            "forecasts": {m: ({**run, "change": changed[0][m]} if m in changed[0] else run)
                          for m, run in sorted((forecast.get(r["station"]) or {}).items())},
            # THE STATION'S CHANGE (T144, `change.change_source`): the days the map's colour and the panel's first line
            # are made of — CLEVER and COFFEE combined where both reach a day, else the one that does, else ELF marked
            # as a low-water model. Ratios to today (base 1). Absent when no fresh run can say.
            **({"change": changed[1]} if changed[1] else {}),
        }, separators=(",", ":")))
        stamps = [t for t in [newest] + [c.get("issuedAt") for c in changed[0].values()] if t]
        newest = max(stamps) if stamps else newest

    # KEEP EVERY RUN, SMALL, SO THE MODELS CAN BE SCORED (T177, `skill`): beside the feed directory, never in it. A
    # by-product: a failure here is printed and costs the feed nothing.
    try:
        archived = _skill.append_runs(out, forecast, now, {r["station"]: r["discharge"] for r in got})
    except Exception as exc:                                    # noqa: BLE001
        archived = {"added": 0, "error": str(exc)}
    print(f"  runs     {archived.get('added', 0)} new run(s) archived for scoring"
          + (f" ({archived['error']})" if archived.get("error") else ""))

    # PROVENANCE TRAVELS WITH THE NUMBERS. Every percentile in this file was computed
    # against one HYDAT release; saying which lets a reader — and a later bug hunt — know
    # what the number was measured against, and lets the app show the record length behind
    # "below normal for the date" instead of asserting it bare.
    stale = bool(latest_release and release and latest_release != release)
    fetched_at = now.isoformat(timespec="seconds").replace("+00:00", "Z")
    maintenance = maintenance_notices(release=release, latest=latest_release, drift=drift,
                                      previous=before, at=fetched_at, roster=roster,
                                      check_error=latest_error)
    atomic_write(out / "index.json", json.dumps({
        "format": FEED_FORMAT,
        "minAppVersion": MIN_APP,
        "fetchedAt": fetched_at,
        # (T68) the newest forecast run's issue time, feed-wide, for the More tab's Forecasts line; null: no run held
        "forecastIssuedAt": newest_forecast_issue(forecast),
        # `hydat` is this run's own check (kept for any reader of it); `maintenance` is what the owner must do — the
        # app's HYDAT line reads the notice, which survives a run whose listing check failed.
        "hydat": {"release": release, "latest": latest_release, "stale": stale,
                  **({"checkError": latest_error} if latest_error else {})},
        "maintenance": maintenance,
        # THE PROVINCE'S WORDS TRAVEL WITH ITS NUMBERS (T52): required verbatim wherever a forecast appears, so the app
        # reads them from the feed that carries the forecast rather than from a copy typed into the app. With the issue
        # time of the newest run behind an expected change (PST wall clock, as the Centre stamps it). Both absent when no
        # run answered.
        # (T557) `forecastIssuedAt` is written ONCE, above (the newest run feed-wide, T68): this used to name it again
        # (the newest run behind an expected change) and the second key silently won
        **({"forecastAttribution": FORECAST_ATTRIBUTION} if newest else {}),
        "stations": index,
        # WHICH STATIONS ECCC CALLS REAL-TIME this run. Absent from `stations` still means
        # nothing to show; this says why. Listed and absent: a live gauge silent this run.
        # Not listed: ECCC publishes no real-time data for it at all — a HYDAT-only or
        # seasonal station, or one retired since the bundle's roster. The key is left out
        # when the list could not be fetched: unknown, never "nobody".
        **({"listed": sorted(listed)} if listed is not None else {}),
    }, separators=(",", ":")))

    # NO stats.json (P20, owner Q16): nothing read it. A record length shown beside a percentile comes from the
    # bundle's climatology, never from a second file that can fall out of step with it.

    return {"asked": len(stations), "answered": len(got), "release": release,
            "stale": stale, "latest": latest_release, "latestError": latest_error, "maintenance": maintenance,
            "withPercentile": sum(1 for v in index.values() if v["percentile"] is not None),
            "archive": {"asked": len(gappy), "filled": sum(1 for v in backfill.values() if v)},
            "runArchive": archived,
            "gapsBeyondWindow": beyond_window}


def main() -> None:
    ap = argparse.ArgumentParser(description="Publish the gauge feed")
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--stations", type=Path,
                    default=SOURCE.hydrometric_stations)
    ap.add_argument("--clim", type=Path,
                    help="envelope from the HYDAT tier; percentiles are null without it")
    ap.add_argument("--limit", type=int, help="fetch only the first N — for a dev run")
    ap.add_argument("--no-release-check", action="store_true",
                    help="skip the HYDAT listing check (one HTTP GET)")
    ap.add_argument("--no-forecast", action="store_true",
                    help="skip the BC River Forecast Centre pull (three HTTP GETs)")
    args = ap.parse_args()

    roster = json.loads(args.stations.read_text(encoding="utf-8"))
    # Only stations ECCC lists as transmitting — TODAY, from ECCC's own list (see
    # STATION_LIST); the roster's snapshot flag only when that list cannot be had. Asking
    # the other ~1,885 is 1,885 requests for 1,885 404s.
    listed = listed_stations(_get(STATION_LIST))
    ids, source = stations_to_ask(roster, listed)
    drift = roster_drift(roster, listed)
    shown = roster_shown(args.stations)
    if source == "roster":
        print("  ⚠️  ECCC real-time station list unavailable; asking the roster's "
              f"{len(ids)} realtime stations", file=sys.stderr)
    if drift and (drift["joined"] or drift["left"]):
        print(f"  roster drift: ECCC now lists {len(drift['joined'])} station(s) the roster "
              f"calls silent ({', '.join(drift['joined'])}) and no longer lists "
              f"{len(drift['left'])} it calls live ({', '.join(drift['left'])}); the feed follows ECCC, nothing to do.")
    if drift and drift["unknown"]:
        print(f"  ⚠️  NEVER-SEEN STATIONS: ECCC lists {len(drift['unknown'])} station(s) the roster has no row for "
              f"({', '.join(drift['unknown'])}); no water can show them until they are matched. Refresh with:\n"
              f"       {roster_action(shown)}")
    if args.limit:
        ids = ids[: args.limit]

    clim = json.loads(args.clim.read_text(encoding="utf-8")) if args.clim else None

    # THE CHEAP HALF OF THE YEARLY JOB. One HTML GET, no download. If HYDAT has moved on
    # since the envelope was built, every run says so — which is how a yearly task gets
    # noticed without anybody remembering to look for it.
    latest, latest_error = None, None
    if not args.no_release_check:
        latest, latest_error = check_hydat_release()
        if latest_error:
            print(f"  ⚠️  HYDAT release check FAILED: {latest_error}. The run carries on; the kept notice (if any) "
                  "stands and index.json `hydat.checkError` says why.", file=sys.stderr)

    # THE FORECAST IS A DIFFERENT AGENCY AND A DIFFERENT KIND OF CLAIM — see
    # `pipeline.gauges.feed.forecast`. Three requests, seasonal, and frequently empty: outside
    # freshet, fall floods and low-flow season no model is running, which is normal and not
    # a failure. A forecast pull that fails costs the map nothing.
    fcast: dict = {}
    if not args.no_forecast:
        try:
            from pipeline.gauges.feed import forecast as _forecast   # noqa: PLC0415
            fcast = _forecast.fetch()
            # THE SERIES, not just the summary. One number per station drawn on a chart is a
            # single point, and a single point joined to today's reading is a triangle —
            # which is exactly what it looked like. Fetched only where the issue time has
            # moved since the last publish, so the steady state costs nothing.
            have: dict[str, dict[str, dict]] = {}
            for st in fcast:
                f = args.out / f"{st}.json"
                if not f.exists():
                    continue
                try:
                    prev = json.loads(f.read_text(encoding="utf-8")).get("forecasts") or {}
                except Exception:                               # noqa: BLE001
                    continue
                # THE WHOLE RUN, not just its issue time. `with_series` carries a
                # still-current run across into the new summary; given only a timestamp it
                # could decline to re-fetch but had nothing to carry, so the station file
                # was rewritten without the series it already had.
                have[st] = {m: run for m, run in prev.items() if run.get("series")}
            fcast = _forecast.with_series(fcast, stations=set(ids), keep=have,
                                          now=datetime.now(timezone.utc))
        except Exception as exc:                                # noqa: BLE001
            print(f"  forecast unavailable: {exc}", file=sys.stderr)

    summary = publish(args.out, ids, clim=clim, forecast=fcast, latest_release=latest, latest_error=latest_error,
                      listed=listed, drift=drift, roster=shown)
    print(f"  ✅ {args.out}  {summary['answered']}/{summary['asked']} answered, "
          f"{summary['withPercentile']} with a percentile")
    if fcast:
        runs = sum(len(v) for v in fcast.values())
        print(f"     {runs} model runs across {len(fcast)} stations "
              f"from the BC River Forecast Centre")
    if summary["gapsBeyondWindow"]:
        days = sum(date.fromisoformat(b).toordinal() - date.fromisoformat(a).toordinal() + 1
                   for runs in summary["gapsBeyondWindow"].values() for a, b in runs)
        print(f"     {len(summary['gapsBeyondWindow'])} station records lack {days} days older "
              f"than the {ARCHIVE_DAYS}-day archive — left empty; "
              f"`python -m pipeline.gauges.feed.year_backfill --out {args.out}` reaches them")
    if summary["release"]:
        print(f"     envelope from HYDAT {summary['release']}")
    for n in summary["maintenance"]:
        if n["kind"] == "hydat":
            print(f"  ⚠️  A NEWER HYDAT IS OUT: {n['latest']} (envelope is on {n['current']}, "
                  f"noticed {n['since']}). Refresh with:\n       {n['action']}")
    # TELL THE OWNER ONCE (FEED_NOTIFY_URL; off when unset). A failed send is retried next run; (T994 #26) a sent-keys
    # file that does not read fails the run, after the feed is written
    from pipeline.gauges.feed import notify as _notify        # noqa: PLC0415
    _notify.send_due_checked(summary["maintenance"], args.out)


if __name__ == "__main__":
    main()
