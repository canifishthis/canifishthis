"""THE APPROVED FISHERY NOTICES (T1645): rules DFO prints in a fishery notice and leaves out of its region pages.

    python -m pipeline.regs.dfo_salmon.notices --check        # the file holds its shape

`CURATED.dfo_salmon.notices` is written by hand, each notice approved by the owner. `pipeline.deliver.sync_inputs` puts it
at R2 `private/feeds/dfo/notices.json`; the feeds worker (`app/workers/feeds/src/dfo/notices.ts`, the twin of this check)
shows each one, while it is in force, as the app's "A DFO rule to check on this water" banner on the items it names. By
the banner no water opens or closes: the page still reads what DFO's region page says.

A NOTICE: `fn` (FN0495), `doc_id` (its page at notices.dfo-mpo.gc.ca), `name`, `from` / `to` (its first and last day in
B.C., with the year), `area` and `rows` (DFO's words, never ours), `items` (registry ids: the waters it names that the app
gets wrong), `items_from` (how the ids were found), `approved` (the owner's words and the day).

(T1645 step 2) Optional `closes`: the notice is the ANSWER on a place of `notice_places.json`, not only a banner:
`{place, species, rows}`: the place's id, the fish it closes (DFO codes, or SA: all salmon) and which of its `rows` say so.

The file's `live`: {place id: null until the data release that holds the place is live, then the day it went live}. From
then the live feed says the closure; the banner stays too, for the phones whose app can't take that release. It is the
PLACE's day, so it stands beside the notices: a renewal, added or put in the old one's stead, never touches it.
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import date, timedelta
from pathlib import Path

from pipeline.common.curated import CURATED
from pipeline.common.feed_formats import FEED_FORMATS

FORMAT = FEED_FORMATS["dfo_notices"]
FIELDS = ("fn", "doc_id", "name", "from", "to", "area", "rows", "items", "items_from", "approved")
CLOSES = ("place", "species", "rows")
#: `<region>:<name>:notice`, the place of a notice (`notice_places.json`): a renewal keeps it
PLACE_ID = r"[0-9][ab]?:[a-z0-9-]+:notice"
#: the fish a notice may close, in DFO's order (`deliver.salmon.SPECIES`), or all of them
FISH = ("CH", "CO", "CM", "PK", "SK", "SA")
_ITEM = re.compile(r"^(gnis|wbk|wsc|blk):[0-9-]+$")


class NoticeError(ValueError):
    """The notices file, or one notice, out of shape."""


def check_notice(n: dict) -> None:
    """One notice's shape (the module note). Raises `NoticeError` naming it."""
    who = n.get("fn") if isinstance(n, dict) else n
    if not isinstance(n, dict) or set(n) - {"closes"} != set(FIELDS):
        raise NoticeError(f"{who}: a notice holds exactly {', '.join(FIELDS)} (and `closes`)")
    if not re.fullmatch(r"FN[0-9]{4}", str(n["fn"])) or not re.fullmatch(r"[0-9]+", str(n["doc_id"])):
        raise NoticeError(f"{who}: `fn` is FN and four digits, `doc_id` a number")
    for k in ("name", "area", "items_from", "approved"):
        if not isinstance(n[k], str) or not n[k].strip():
            raise NoticeError(f"{who}: `{k}` is empty")
    for k in ("rows", "items"):
        if not isinstance(n[k], list) or not n[k] or not all(isinstance(x, str) and x.strip() for x in n[k]):
            raise NoticeError(f"{who}: `{k}` is not a list of texts")
    try:
        days = [date.fromisoformat(n[k]) for k in ("from", "to")]
        if [d.isoformat() for d in days] != [n["from"], n["to"]]:       # Python also reads 20260401 and 2026-W14-3
            raise ValueError("write it YYYY-MM-DD")
    except (TypeError, ValueError) as ex:
        raise NoticeError(f"{who}: `from` / `to` is not a day ({ex})") from ex
    if days[0] > days[1]:
        raise NoticeError(f"{who}: it ends before it starts")
    bad = [i for i in n["items"] if not _ITEM.fullmatch(i)]
    if bad or n["items"] != sorted(set(n["items"])):
        raise NoticeError(f"{who}: `items` are registry ids, sorted, each once ({', '.join(bad[:3]) or 'order'})")
    if "closes" in n:
        _check_closes(who, n, days)


def _check_closes(who: str, n: dict, days: list[date]) -> None:
    c = n["closes"]
    if not isinstance(c, dict) or set(c) != set(CLOSES):
        raise NoticeError(f"{who}: `closes` holds exactly {', '.join(CLOSES)}")
    if not re.fullmatch(PLACE_ID, str(c["place"])):
        raise NoticeError(f"{who}: `closes.place` is <region>:<name>:notice")
    for k, of in (("species", FISH), ("rows", n["rows"])):
        if not isinstance(c[k], list) or not c[k] or any(x not in of for x in c[k]) or len(set(map(str, c[k]))) != len(c[k]):
            raise NoticeError(f"{who}: `closes.{k}` is some of {', '.join(of)}, each once")
    if n["to"] >= f"{days[0].year + 1}{n['from'][4:]}":       # its rule is read by day of the year
        raise NoticeError(f"{who}: a closing notice ends before its first day comes round again")


def _is_day(v) -> bool:
    try:
        return isinstance(v, str) and date.fromisoformat(v).isoformat() == v
    except ValueError:
        return False


def _one_fish_list_a_place(p: Path, notices: list[dict]) -> None:
    """The notices of one place close the same fish: one speaks for the place at a time, so another list would open a fish."""
    fish: dict[str, tuple] = {}
    for n in (n for n in notices if "closes" in n):
        mine = tuple(sorted(n["closes"]["species"]))
        if fish.setdefault(n["closes"]["place"], mine) != mine:
            raise NoticeError(f"{p}: the notices of {n['closes']['place']} close different fish: give each its own place")


def _check_live(p: Path, live, notices: list[dict]) -> None:
    """`live` names every place a notice closes: a place left out would never be answered, and nothing would say so."""
    if not isinstance(live, dict) or any(not re.fullmatch(PLACE_ID, k) or not (v is None or _is_day(v)) for k, v in live.items()):
        raise NoticeError(f"{p}: `live` holds a day or null for each place (<region>:<name>:notice)")
    missing = sorted({n["closes"]["place"] for n in notices if "closes" in n} - set(live))
    if missing:
        raise NoticeError(f"{p}: `live` does not name {', '.join(missing)}: null until the data release that holds the place is live")


def closing_rule(n: dict) -> dict:
    """THE CLOSURE of a notice, in the shape `typed` gives DFO's rows (the worker's `closingRule` the same)."""
    (_, m1, d1), (_, m2, d2) = ([int(x) for x in n[k].split("-")] for k in ("from", "to"))
    return {"rule_id": f"{n['closes']['place']}#{n['fn']}", "type": "retention_limit", "take": 0, "may_target": False,
            "species": list(n["closes"]["species"]), "verbatim": f"{'; '.join(n['closes']['rows'])} ({label(n)})",
            "when": {"dates": [{"from_month": m1, "from_day": d1, "to_month": m2, "to_day": d2}]}}


def ended_rule(n: dict) -> dict:
    """(T2147) "Check DFO" for the fish of a notice, at its place's second id: the days the notice does not cover are the
    ones after it runs out, and no notice for them is approved (the worker's `closingRule(n, true)` the same)."""
    return {**closing_rule(n), "ended": True, "check": f"this DFO fishery notice has ended and the app has no new one yet (it ended {n['to']})"}


def leaves_days(n: dict) -> bool:
    """The notice leaves days of the year out: from its last day to its first, a year on (`check_notice` keeps it under a
    year). The worker's `leavesDays` the same."""
    return (date.fromisoformat(n["to"]) + timedelta(days=1)).isoformat()[5:] != n["from"][5:]


def label(n: dict) -> str:
    return f"DFO fishery notice {n['fn']}, {n['from'][:4]}"


def notice_rows(n: dict) -> list[str]:
    """the notice's lines behind the answer (the card's Source)"""
    return [f"{label(n)}: {r}" for r in n["rows"]]


def load(path: Path | None = None) -> list[dict]:
    """Every notice, checked. A missing or malformed file RAISES (never "no notices")."""
    p = Path(path or CURATED.dfo_salmon.notices)
    doc = json.loads(p.read_text(encoding="utf-8"))
    if doc.get("format") != FORMAT or not isinstance(doc.get("notices"), list):
        raise NoticeError(f"{p}: not a {FORMAT} file")
    for n in doc["notices"]:
        check_notice(n)
    ids = [(n["fn"], n["from"][:4]) for n in doc["notices"]]
    if len(set(ids)) != len(ids):
        raise NoticeError(f"{p}: a notice is listed twice")
    _one_fish_list_a_place(p, doc["notices"])
    _check_live(p, doc.get("live"), doc["notices"])
    return doc["notices"]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="check the file's shape (the default)")
    ap.parse_args(argv)
    for n in load():
        print(f"{n['fn']} {n['from']} to {n['to']}: {n['name']} ({len(n['items'])} waters)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
