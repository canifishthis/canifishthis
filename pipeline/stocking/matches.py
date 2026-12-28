"""WHICH LAKE EACH STOCKING RECORD BELONGS TO (T200): the reviewed match file, its checks, and the worker's copy of it.

    python -m pipeline.stocking.matches --check                  # the file holds its shape
    python -m pipeline.stocking.matches --check --release [DIR]  # and every lake it names is a water of the release

`CURATED.stocking.matches` holds one row per LAKE CODE (`00518COWN`, the Province's and GoFishBC's shared id for a stocked
lake), from the four-round review of December 2026 and the owner's answers on it (`tickets/T200-files/plan-2026-12-22.md`):

    {"name": "QUAMICHAN LAKE", "state": "proven", "items": ["wbk:329101303"], "proof": "…", "checked_by": "…",
     "gofishbc": {"number": 11353, "name": "QUAMICHAN", "town": "DUNCAN"}}

`state`     proven | likely (shown with a note, which says `called`) | held (shown nowhere; `why`)
`items`     the app's waters its stocking shows on, first the lake itself; empty when held
`absent`    the `items` the app has no water for yet: they show nothing until a data build adds them
`gofishbc`  how GoFishBC's list names it. No such block: not stocked since 2020, so its lake number was never seen; the
            worker holds a new row of it and tells the owner

`streams` are the stocked rivers by GoFishBC's lake number: known, and shown nowhere in the first version.

`for_worker()` is the feeds worker's copy (R2 `private/feeds/stocking/lakes.json`): it binds GoFishBC's rows by number AND
code AND name AND town, and holds the rest. The upload comes with the worker's job (T200): `sync-inputs.sh` refuses a file
the deployed worker does not read, and a refused input stops a release's upload.
Never re-made from a matcher: edit a row by hand through `pipeline.common.curated_write`, with its proof.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Iterable

from pipeline.common.curated import CURATED
from pipeline.common.feed_formats import FEED_FORMATS

FORMAT = "stocking-matches/1"
WORKER_FORMAT = FEED_FORMATS["stocking_lakes"]
STATES = ("proven", "likely", "held")
_CODE = re.compile(r"^(?:[0-9]{5}[A-Z]{4}|[A-Z]+[0-9]+)$")
_ITEM = re.compile(r"^wbk:-?[0-9]+$")          # below zero: a lake we drew ourselves (added_lakes.geojson)
_NEEDS = {"proven": {"name", "state", "items", "proof", "checked_by"},
          "likely": {"name", "state", "items", "proof", "checked_by", "called"},
          "held": {"name", "state", "items", "why"}}
_MAY = {"gofishbc", "absent"}


class MatchError(ValueError):
    """The match file, or one row of it, out of shape."""


def _named(v: object) -> bool:
    return isinstance(v, str) and bool(v.strip())


def _check_listed(who: str, g: object) -> None:
    if not isinstance(g, dict) or set(g) != {"number", "name", "town"} or type(g["number"]) is not int \
            or not _named(g["name"]) or not isinstance(g["town"], str):
        raise MatchError(f"{who}: `gofishbc` holds exactly number, name, town")


def check_row(code: str, row: dict) -> None:
    """One lake's row (the module note). Raises `MatchError` naming it."""
    if not _CODE.fullmatch(code):
        raise MatchError(f"{code}: not a lake code")
    if not isinstance(row, dict) or row.get("state") not in STATES:
        raise MatchError(f"{code}: `state` is {', '.join(STATES)}")
    needs = _NEEDS[row["state"]]
    if not needs <= set(row) or set(row) - needs - _MAY:
        raise MatchError(f"{code}: a {row['state']} row holds {', '.join(sorted(needs))} (and may hold {', '.join(sorted(_MAY))})")
    for k in needs - {"items", "state"}:
        if not _named(row[k]):
            raise MatchError(f"{code}: `{k}` is empty")
    items = row["items"]
    if not isinstance(items, list) or any(not isinstance(i, str) or not _ITEM.fullmatch(i) for i in items) \
            or len(set(items)) != len(items):
        raise MatchError(f"{code}: `items` are wbk: ids, each once")
    if bool(items) != (row["state"] != "held"):
        raise MatchError(f"{code}: a {row['state']} row names {'no' if row['state'] == 'held' else 'its'} lake")
    if "absent" in row and (not isinstance(row["absent"], list) or not row["absent"]
                            or [i for i in items if i in row["absent"]] != row["absent"]):
        raise MatchError(f"{code}: `absent` names some of its `items`, in their order, or is not there")
    if "gofishbc" in row:
        _check_listed(code, row["gofishbc"])


def check(doc: object, where: str = "the match file") -> dict:
    """The whole document, checked; -> it."""
    if not isinstance(doc, dict) or doc.get("format") != FORMAT or not isinstance(doc.get("lakes"), dict) \
            or not isinstance(doc.get("streams"), dict):
        raise MatchError(f"{where}: not a {FORMAT} file")
    if not doc["lakes"]:
        raise MatchError(f"{where}: no lakes")
    for code, row in doc["lakes"].items():
        check_row(code, row)
    if list(doc["lakes"]) != sorted(doc["lakes"]):
        raise MatchError(f"{where}: the lake codes are not in order")
    for number, s in doc["streams"].items():
        if not number.isdecimal() or not isinstance(s, dict) or set(s) != {"name", "town"} or not _named(s["name"]):
            raise MatchError(f"stream {number}: a lake number, its name and its town")
    numbers = [r["gofishbc"]["number"] for r in doc["lakes"].values() if "gofishbc" in r] + [int(n) for n in doc["streams"]]
    twice = sorted({n for n in numbers if numbers.count(n) > 1})
    if twice:
        raise MatchError(f"{where}: GoFishBC lake numbers listed twice: {twice}")
    return doc


def _once(pairs: list[tuple[str, object]]) -> dict:
    """A JSON object whose keys are each written once (`json` keeps the last of two and says nothing)."""
    out: dict = {}
    for k, v in pairs:
        if k in out:
            raise MatchError(f"{k} is written twice")
        out[k] = v
    return out


def check_text(text: str, where: str = "the match file") -> dict:
    """The `validate` of `curated_write.write`; -> the document."""
    return check(json.loads(text, object_pairs_hook=_once), where)


def load(path: Path | None = None) -> dict:
    """The match file, checked. A missing or malformed file RAISES (never "no stocked lakes")."""
    p = Path(path or CURATED.stocking.matches)
    return check_text(p.read_text(encoding="utf-8"), str(p))


def dumps(doc: dict) -> str:
    """The file's text: one lake a line, so a change is one line of a diff."""
    def rows(block: dict) -> str:
        return ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in block.items())
    return (f'{{\n "_about": {json.dumps(doc["_about"], ensure_ascii=False)},\n "format": {json.dumps(doc["format"])},\n'
            f' "streams": {{\n{rows(doc["streams"])}\n }},\n "lakes": {{\n{rows(doc["lakes"])}\n }}\n}}\n')


def release_problems(doc: dict, items: Iterable[str], release: str) -> list[str]:
    """Every lake the file names is a water of the release, save the ones it says the app lacks; -> [problem]."""
    have = set(items)
    return [f"{code} {row['name']}: {i} is not a water of {release}" for code, row in doc["lakes"].items()
            for i in row["items"] if i not in have and i not in row.get("absent", ())]


def now_there(doc: dict, items: Iterable[str]) -> list[str]:
    """The lakes marked `absent` that the release has: their stocking shows by itself; the mark can come off."""
    have = set(items)
    return [f"{code} {row['name']}: {i}" for code, row in doc["lakes"].items() for i in row.get("absent", ()) if i in have]


def for_worker(doc: dict) -> dict:
    """What the feeds worker reads: the lakes GoFishBC's list has named, by its lake number, and the numbers that show
    nothing on purpose. `called` stands on a likely lake only: the name its note says."""
    lakes, held = {}, []
    for code, row in doc["lakes"].items():
        g = row.get("gofishbc")
        if g is None:
            continue
        if row["state"] == "held":
            held.append(g["number"])
            continue
        lakes[str(g["number"])] = {"code": code, "name": g["name"], "town": g["town"], "items": row["items"],
                                   **({"called": row["called"]} if row["state"] == "likely" else {})}
    return {"format": WORKER_FORMAT, "lakes": {k: lakes[k] for k in sorted(lakes, key=int)}, "held": sorted(held),
            "streams": sorted(int(n) for n in doc["streams"])}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="check the file's shape (the default)")
    ap.add_argument("--release", nargs="?", const="", help="also check its lakes on this release (default: LATEST)")
    a = ap.parse_args(argv)
    doc = load()
    if a.release is not None:
        from pipeline.regs.inseason import resolve as R
        rel = R.read_release(R.release_dir(a.release or None))
        bad = release_problems(doc, rel.ord_of, rel.name)
        if bad:
            raise SystemExit("stocking.matches: refused —\n  " + "\n  ".join(bad))
        for line in now_there(doc, rel.ord_of):
            print(f"in {rel.name} now, take it off `absent`: {line}")
    n = {s: sum(r["state"] == s for r in doc["lakes"].values()) for s in STATES}
    print(f"{len(doc['lakes'])} stocked lakes: " + ", ".join(f"{v} {k}" for k, v in n.items())
          + f"; {len(for_worker(doc)['lakes'])} shown from GoFishBC's list; {len(doc['streams'])} streams")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
