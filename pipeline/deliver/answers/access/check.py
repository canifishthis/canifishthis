"""(T1357) THE WHOLE-RELEASE CHECK of the access tags: the shipped `access-tags` file against its bundle.

    python -m pipeline.deliver.answers.access.check --bundle FILE (--release DIR | --file access-tags.bin[.gz])

It decodes the file (`release/access_tags.decode`) and proves, naming the first failures of each kind:
  * it was cut from this bundle (section handles, core's items digest);
  * EVERY part of every water has its row, and every span of two or more pieces the map can join (`tags.chains`, the
    adjacency `mergeNav` uses): the app's lookup by (item, pieces) can never miss;
  * every part touching land (any `section_access` row on its sections) has tags, and no part touching none has any;
  * every unnamed section touching land has its row, and no other section has one;
  * every frame is the composer's (`tags.build`) for that subject, whole: tags, order, words, names, sentence.
Then it prints the counts and, for a PROVINCE-WIDE release, refuses a count far (over 10%) from the owner's sheet of
2026-12-01 (`SHEET`; its reserve count follows his T1647 pick): a count that moves that much is his to see, never shipped quietly.

WHICH RELEASE IS PROVINCE-WIDE (`province_wide`): the sheet's counts measure the whole province, so they describe only a
release built from the whole book. The bundle says which book it was built from: the zone rules of every region (the
base every water reads, entries `z<region>:…`) for all nine regulation regions. The mini release (an invented world of
two regions, `pipeline/tools/mini_release.py`) or any partial side build lacks them, and comparing it with the
province's counts says nothing; its rows are still checked whole. No flag turns the comparison off: the bundle's own
contents decide it.
"""
from __future__ import annotations

import argparse
import gzip
import json
import sqlite3
import sys
from pathlib import Path
from typing import Dict, List, Optional, Sequence

from pipeline.deliver.answers.access import tags as T

#: parts carrying each tag on the sheet the owner picked from (2026-12-01, measured on that day's bundle), except
#: `reserve`: 910 on that sheet, ABOUT 1,200 since he picked the federal map of the reserves (T1647, 2026-12-23, "All
#: reserves get the tint and the tag"). It was worked out from release r-82fc4a03690c's own parts and the federal shapes
#: (the same method gives 900 for that release's old shapes, which shipped 909): AN ESTIMATE. The first data build with the
#: new shapes measures it: write that count here and tell the owner.
SHEET: Dict[str, int] = {"no_access": 150, "permit": 31, "reserve": 1200, "private": 6521}
#: where each count is from, for the message: the owner's sheet, except the estimate above
SHEET_FROM: Dict[str, str] = {"reserve": "the T1647 estimate for the federal reserves is"}
#: how far a count may move from the sheet before the check stops for the owner
FAR = 0.10


def _load(release: Optional[Path], file: Optional[Path]) -> bytes:
    from pipeline.deliver.release.access_tags import FILE
    if file is None:
        m = json.loads((release / "manifest.json").read_text())
        if FILE not in m["files"]:
            raise SystemExit(f"access tags check: {release} ships no {FILE} file (built by python -m pipeline.deliver "
                             "release since T1357)")
        file = release.parent / m["files"][FILE]["url"]
    raw = Path(file).read_bytes()
    return gzip.decompress(raw) if str(file).endswith(".gz") else raw


def province_wide(db: sqlite3.Connection) -> bool:
    """Whether the bundle was built from the whole book: it holds the zone rules (`z<region>:…` entries) of every one of
    the nine regulation regions (module docstring)."""
    from pipeline.deliver.release.shards import REGIONS
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'entry'").fetchone():
        return False
    zones = {e.split(":", 1)[0][1:] for (e,) in db.execute("SELECT entry_id FROM entry WHERE entry_id LIKE 'z%:%'")}
    return set(REGIONS) <= zones


def problems(db: sqlite3.Connection, data: bytes, limit: int = 10) -> List[str]:
    """Every way the file differs from what the composer writes for this bundle (module docstring); [] when it holds."""
    from pipeline.deliver import water_facts as WF
    from pipeline.deliver.release.access_tags import decode
    d = decode(data)
    out: List[str] = []
    meta = dict(db.execute("SELECT k, v FROM meta WHERE k = 'section_handles'"))
    if d["handles"] != meta.get("section_handles"):
        out.append(f"cut for section handles {d['handles']}, the bundle's are {meta.get('section_handles')}")
    digest = WF.items_digest([i for i, _ in WF.bundle_items(db)])
    if d["items_digest"] != digest:
        out.append(f"cut for items digest {d['items_digest']}, the bundle's is {digest}")
    want = T.build(db)
    frames = d["frames"]
    got_parts = {k: frames[v] for k, v in d["parts"].items()}
    got_secs = {k: frames[v] for k, v in d["sections"].items()}

    def some(xs: Sequence) -> str:
        return f"{len(xs)}, e.g. {list(xs)[:limit]}"

    parts = db.execute("SELECT ord, part_ix FROM part").fetchall()
    missing = sorted((o, (ix,)) for o, ix in parts if (o, (ix,)) not in got_parts)
    if missing:
        out.append(f"parts with no row: {some(missing)}")
    marks = [(o, dn, json.loads(u)) for o, dn, u in db.execute("SELECT ord, down_part, up_parts FROM part_mark")]
    spans = [(o, s) for o, ss in T.chains(db.execute("SELECT ord, part_ix, grp, run, tidal FROM part"), marks).items()
             for s in ss]
    gone = sorted(k for k in spans if k not in got_parts)
    if gone:
        out.append(f"joinable spans with no row: {some(gone)}")
    extra = sorted(set(got_parts) - set(want.parts))
    if extra:
        out.append(f"part rows the composer does not write: {some(extra)}")
    touching = {o_ix for o_ix in db.execute(
        "SELECT DISTINCT ps.ord, ps.part_ix FROM part_section ps JOIN section_access sa ON sa.sid = ps.sid")}
    bare = sorted(k for k in touching if not got_parts.get((k[0], (k[1],)), {"tags": [1]})["tags"])
    if bare:
        out.append(f"parts touching land with no tags: {some(bare)}")
    stray = sorted(k for k, f in got_parts.items() if len(k[1]) == 1 and f["tags"] and (k[0], k[1][0]) not in touching)
    if stray:
        out.append(f"parts touching no land with tags: {some(stray)}")
    if set(got_secs) != set(want.sections):
        out.append(f"unnamed sections: {len(set(want.sections) - set(got_secs))} touching land with no row, "
                   f"{len(set(got_secs) - set(want.sections))} rows the composer does not write")
    differ = sorted(k for k in set(got_parts) & set(want.parts) if T.frame_json(got_parts[k]) != T.frame_json(want.parts[k]))
    if differ:
        k = differ[0]
        out.append(f"part frames not the composer's: {some(differ)}; first {k}: shipped "
                   f"{T.frame_json(got_parts[k])} / composed {T.frame_json(want.parts[k])}")
    sdiff = sorted(k for k in set(got_secs) & set(want.sections)
                   if T.frame_json(got_secs[k]) != T.frame_json(want.sections[k]))
    if sdiff:
        out.append(f"unnamed section frames not the composer's: {some(sdiff)}")
    c = T.counts(T.Tags(got_parts, got_secs))
    for tier, n in (SHEET.items() if province_wide(db) else ()):
        if abs(c.get(tier, 0) - n) > FAR * n:
            said = SHEET_FROM.get(tier, "the owner's sheet said")
            out.append(f"{c.get(tier, 0)} parts carry the {tier} tag, "
                       f"{said} {n} (over {FAR:.0%} off): "
                       "his to see before it ships")
    return out


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--bundle", type=Path, required=True)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--release", type=Path)
    g.add_argument("--file", type=Path)
    a = ap.parse_args(argv)
    from pipeline.deliver.release.access_tags import decode
    data = _load(a.release, a.file)
    with sqlite3.connect(f"file:{a.bundle}?mode=ro", uri=True) as db:
        bad = problems(db, data)
        wide = province_wide(db)
    d = decode(data)
    frames = d["frames"]
    c = T.counts(T.Tags({k: frames[v] for k, v in d["parts"].items()}, {k: frames[v] for k, v in d["sections"].items()}))
    print(json.dumps({"counts": c, "sheet": SHEET, "province_wide": wide, "frames": len(frames)}, sort_keys=True))
    for p in bad:
        print(f"FAIL {p}")
    print("access tags: " + ("FAIL" if bad else "ok"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
