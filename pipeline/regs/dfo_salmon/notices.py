"""THE APPROVED FISHERY NOTICES (T1645): rules DFO prints in a fishery notice and leaves out of its region pages.

    python -m pipeline.regs.dfo_salmon.notices --check        # the file holds its shape

`CURATED.dfo_salmon.notices` is written by hand, each notice approved by the owner. `pipeline.deliver.sync_inputs` puts it
at R2 `private/feeds/dfo/notices.json`; the feeds worker (`app/workers/feeds/src/dfo/notices.ts`, the twin of this check)
shows each one, while it is in force, as the app's "A DFO rule to check on this water" banner on the items it names. No
water opens or closes by it: the page still reads what DFO's region page says.

A NOTICE: `fn` (FN0495), `doc_id` (its page at notices.dfo-mpo.gc.ca), `name`, `from` / `to` (its first and last day in
B.C., with the year), `area` and `rows` (DFO's words, never ours), `items` (registry ids: the waters it names that the app
gets wrong), `items_from` (how the ids were found), `approved` (the owner's words and the day).
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import date
from pathlib import Path

from pipeline.common.curated import CURATED
from pipeline.common.feed_formats import FEED_FORMATS

FORMAT = FEED_FORMATS["dfo_notices"]
FIELDS = ("fn", "doc_id", "name", "from", "to", "area", "rows", "items", "items_from", "approved")
_ITEM = re.compile(r"^(gnis|wbk|wsc|blk):[0-9-]+$")


class NoticeError(ValueError):
    """The notices file, or one notice, out of shape."""


def check_notice(n: dict) -> None:
    """One notice's shape (the module note). Raises `NoticeError` naming it."""
    who = n.get("fn") if isinstance(n, dict) else n
    if not isinstance(n, dict) or set(n) != set(FIELDS):
        raise NoticeError(f"{who}: a notice holds exactly {', '.join(FIELDS)}")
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
