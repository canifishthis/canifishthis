"""THE AGE-CLOSURE FILE (T2008): which sections are closed to anglers of an AGE, and on which days of the year — the Rules
map's red stripes on the Youth/Disabled Accompanied Waters (the book, p.4: closed to anglers 16 and over, except some).

    python -m pipeline.deliver.age_closed [--store FILE | --release DIR]        (prints what the file holds)

ONE SOURCE, NOTHING DECIDED HERE. The water's page draws a red warning for such a closure (T1750, `caveats.anglerOf`): a rule
of type `angler_closure` whose stored `closed_to` names an age, on a day the stored verdicts say it SPEAKS. This file is a
projection of the same verdicts through the regs store, for every section, so the map and the page cannot disagree. A closure
to a residency or a licence (no age) is not here: the page says it as a plain note.

A day is listed when the closure speaks at ANY moment of it (an hours window, some weekdays), as the page's own year does
(@app/core `closedToAge`, over its days). Whether the water is closed to EVERYONE that day is the status index's answer, not this file's.

THE FORMAT (`age-closed/1`), varints unsigned LEB128 (`pipeline.deliver.binary`):

    "BCAG"      4 bytes magic
    version     1 byte (= 1)
    handles     8 bytes: the regs store's `meta.section_handles` (16 hex digits) as raw bytes
    nProfiles   then each profile: nSpans, then nSpans x (first day - the day after the last span's end, length - 1); days
                1 (Jan 1) .. 366 (Dec 31) on the catalogue's leap calendar (Feb 29 is day 60), the status index's days
    nSections   then TWO COLUMNS: gap[] (sid - the last sid - 1, the first from -1), profile[]

A FILE OF ITS OWN, and OPTIONAL: the paint is refused by an installed app when its version moves, an unknown file is not.
"""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Set, Tuple

from pipeline.deliver.binary import read_varint, varint

FORMAT = "age-closed/1"
FILE = "age-closed"
MAGIC = b"BCAG"
VERSION = 1
DAYS = 366

#: a profile: its spans of days, [(first, last), ...] ascending, both ends in
Spans = Tuple[Tuple[int, int], ...]


class AgeClosedError(SystemExit):
    pass


def names_an_age(rule: dict) -> bool:
    """Is this stored rule a closure to an age (@app/core `closedToAge`)?"""
    return rule.get("type") == "angler_closure" and bool(((rule.get("fields") or {}).get("closed_to") or {}).get("age"))


def key_spans(starts: Sequence[int], speaks: Sequence[bool]) -> Spans:
    """A key's days from its segments' start days (repeated once per moment group) and whether the closure speaks in each."""
    if not starts or starts[0] != 1 or len(starts) != len(speaks):
        raise AgeClosedError(f"age-closed: segments {list(starts)!r} do not start on day 1 or miss their verdicts")
    distinct = sorted(set(starts))
    out: List[Tuple[int, int]] = []
    for i, first in enumerate(distinct):
        last = distinct[i + 1] - 1 if i + 1 < len(distinct) else DAYS
        if not any(sp for s, sp in zip(starts, speaks) if s == first):
            continue
        if out and out[-1][1] == first - 1:
            out[-1] = (out[-1][0], last)
        else:
            out.append((first, last))
    return tuple(out)


def compute(st) -> dict:
    """{handles, profiles, sections {sid: profile index}} from a regs store: an open `Store`, or a connection to one."""
    if isinstance(st, sqlite3.Connection):
        from pipeline.deliver.store.decode import Store
        st = Store(None, verify=False, con=st)
    handles = st.meta.get("section_handles")
    if not handles:
        raise AgeClosedError("age-closed: the regs store records no meta.section_handles")
    closures = {rix: r for rix, r in ((rix, st.val("rule", j)) for rix, j in st.con.execute("SELECT rix, j FROM rule"))
                if r.get("type") == "angler_closure"}
    ages = {rix for rix, r in closures.items() if names_an_age(r)}
    if closures and not ages:
        # the book has had these waters in every edition this repo holds: a moved field, never a book without them
        raise AgeClosedError(f"age-closed: none of the {len(closures)} angler closures names an age in fields.closed_to")
    speaking: Set[int] = {i for i, j in st.con.execute("SELECT id, j FROM ladder_verdict")
                          if ages.intersection(st.val("ladder_verdict", j)[0])}

    def frame_speaks(frame) -> bool:
        common, rows = frame                    # a row is [fish, verdict] or [fish, none, hatchery, wild]
        return common in speaking or any(v in speaking for row in rows for v in row[1:])
    frames = {i for i, j in st.con.execute("SELECT id, j FROM ladder_frame") if frame_speaks(st.val("ladder_frame", j))}
    cells: Dict[int, List[bool]] = defaultdict(list)
    for a, s, ladder in st.con.execute("SELECT akey, s, ladder FROM cell ORDER BY akey, s"):
        if s != len(cells[a]):
            raise AgeClosedError(f"age-closed: akey {a}'s cells are out of sequence")
        cells[a].append(ladder in frames)
    segs = {s: json.loads(t) for s, t in st.con.execute("SELECT seg, starts FROM seglist")}
    by_key = {a: key_spans(segs[seg], cells[a]) for a, seg in st.con.execute("SELECT akey, seg FROM akey")
              if any(cells[a])}
    kept = {sid: by_key[a] for sid, a in sorted(st.section_akeys().items()) if a in by_key}
    profiles = sorted(set(kept.values()))
    ix = {p: i for i, p in enumerate(profiles)}
    return {"handles": handles, "profiles": profiles, "sections": {sid: ix[p] for sid, p in kept.items()}}


def encode(m: dict) -> bytes:
    h = bytes.fromhex(m["handles"])
    if len(h) != 8:
        raise ValueError(f"handles {m['handles']!r} is not 16 hex digits")
    out = bytearray(MAGIC)
    out.append(VERSION)
    out += h
    out += varint(len(m["profiles"]))
    for spans in m["profiles"]:
        out += varint(len(spans))
        end = 0
        for first, last in spans:
            if not end < first <= last <= DAYS:
                raise ValueError(f"age-closed: spans {spans!r} are not ascending days 1..{DAYS}")
            out += varint(first - end - 1) + varint(last - first)
            end = last
    sids = sorted(m["sections"])
    out += varint(len(sids))
    out += b"".join(varint(s - p - 1) for p, s in zip([-1, *sids], sids))
    out += b"".join(varint(m["sections"][s]) for s in sids)
    return bytes(out)


def decode(data: bytes) -> dict:
    """The file read back: what `compute` gave (the app's decoder is @app/core `decodeAgeClosed`)."""
    if data[:4] != MAGIC or data[4] != VERSION:
        raise ValueError(f"not an {FORMAT} file")
    pos = 13

    def v() -> int:
        nonlocal pos
        n, pos = read_varint(data, pos)
        return n
    profiles: List[Spans] = []
    for _ in range(v()):
        spans, end = [], 0
        for _ in range(v()):
            first = end + 1 + v()
            end = first + v()
            spans.append((first, end))
        if end > DAYS:
            raise ValueError("age-closed: a span runs past day 366")
        profiles.append(tuple(spans))
    n, sids, last = v(), [], -1
    for _ in range(n):
        last += 1 + v()
        sids.append(last)
    sections = {s: v() for s in sids}
    if pos != len(data):
        raise ValueError(f"age-closed: {len(data) - pos} trailing bytes")
    if any(p >= len(profiles) for p in sections.values()):
        raise ValueError("age-closed: a section names no profile")
    return {"handles": data[5:13].hex(), "profiles": profiles, "sections": sections}


def main(argv: Optional[Sequence[str]] = None) -> int:
    from pipeline.common.curated import GENERATED
    from pipeline.deliver.store.decode import Store
    from pipeline.deliver.store.release import province_store
    ap = argparse.ArgumentParser(prog="pipeline.deliver.age_closed", description=__doc__.split("\n\n")[0])
    ap.add_argument("--store", type=Path, default=GENERATED.bundle / "regs.sqlite")
    ap.add_argument("--release", type=Path, default=None, help="a release directory, instead of a store")
    a = ap.parse_args(argv)
    m = compute(province_store(a.release) if a.release else Store(a.store))
    data = encode(m)
    print(f"age-closed: {len(m['sections']):,} sections, {len(m['profiles'])} years of days, {len(data):,} bytes")
    for i, p in enumerate(m["profiles"]):
        print(f"  days {', '.join(f'{x}-{y}' for x, y in p)}: {sum(q == i for q in m['sections'].values()):,} sections")
    return 0


if __name__ == "__main__":
    sys.exit(main())
