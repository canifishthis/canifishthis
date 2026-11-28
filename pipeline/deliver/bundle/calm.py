"""A SIDE CHANNEL THE MAP DRAWS ONLY FROM z12 MUST ANSWER EXACTLY LIKE ITS RIVER (T1241).

The tiles first draw a side channel bound like its river at z12 (`tiles/calm.py`) and list every piece they raised,
with the river piece it answers like (`layers/calm.json`). The tiles are cut from the reach run's BINDINGS, before
any bundle exists; this is where the claim meets the answers. `check` proves, on the bundle being built, from the rows
just written, that every listed piece carries its river piece's whole ANSWER KEY (`answer_key`), read from the
groupings the bundle already made (it groups nothing itself, `test_dataflow_gates` gate 3):
  * the same PART of the same water (`part_section`): the export's and the answers' one grouping of a water's sections
    into runs of one rule set, licensing set, province exceptions, steelhead water and presence, home regions, tidal,
    no-access and DFO salmon chain (`derived.part_rows`) — or, for a nameless piece, the same UNNAMED PART (`up`: the
    same of all of those but the chain and no-access, compared on their own below);
  * the same reader key and rule set (`section_ruleset`: the verdicts are stored once per key, every fish, origin, day
    and hour, gear and requirement included), DFO salmon chain, MOSTLY in no-access land (the map's fourth colour) or
    not, outside B.C. or not, and section note.
A piece that differs on any of them is a channel the map would hide while it answers otherwise: the build is REFUSED,
naming it. The fix is a tile rebuild on this reach run (`python -m pipeline build --force tiles`), never a skip.

TILES THAT RAISED NOTHING state no `calm` in `atlas.meta.json` (they predate T1241); a tile set whose sidecar says it
raised pieces must carry the file."""
from __future__ import annotations

import json
import sqlite3
from collections import defaultdict
from pathlib import Path
from typing import Callable

#: the fields of `answer_key`, in order: a refusal names the ones that differ
KEY_FIELDS = ("part", "unnamed part", "reader key", "rule set", "DFO chain", "no access", "outside B.C.", "note")


def load(tiles: Path) -> tuple[list[tuple[int, int, int]], str | None]:
    """([(piece, river piece, its zoom before)], the reach digest they were cut from); ([], None) for tiles that
    raised nothing."""
    from pipeline.deliver.tiles.calm import CALM_FILE

    meta = json.loads((Path(tiles) / "atlas.meta.json").read_text(encoding="utf-8"))
    p = Path(tiles) / "layers" / CALM_FILE
    if "calm" not in meta:
        return [], None
    if not p.exists():
        raise SystemExit(f"calm: {tiles}/atlas.meta.json says {meta['calm']} side-channel pieces are first drawn at "
                         f"z12, and {p} is missing — copy the tile set's layers/{CALM_FILE} with it")
    got = json.loads(p.read_text(encoding="utf-8"))
    rows = [(int(a), int(b), int(z)) for a, b, z in got["pieces"]]
    if len(rows) != meta["calm"]:
        raise SystemExit(f"calm: {p} lists {len(rows)} pieces, atlas.meta.json {meta['calm']} — the two come from "
                         "different tile builds")
    return rows, got.get("reach_digest")


def answer_key(db: sqlite3.Connection) -> Callable[[int], tuple]:
    """sid -> its whole answer key in this bundle (`KEY_FIELDS`)."""
    from pipeline.deliver.bundle.access import MOSTLY_INSIDE_PERMILLE

    q = db.execute
    parts = defaultdict(set)
    for o, s, p in q("SELECT ord, sid, part_ix FROM part_section"):
        parts[s].add((o, p))
    rs = {s: (u, k, a) for s, a, k, u in q("SELECT sid, set_id, key_ix, up FROM section_ruleset")}
    chain = dict(q("SELECT sid, chain FROM salmon_section"))
    noacc = {s for s, p in q("SELECT sid, permille FROM section_no_access") if p > MOSTLY_INSIDE_PERMILLE}
    outside = {s for (s,) in q("SELECT sid FROM outside_bc")}
    note = dict(q("SELECT sid, note FROM section_note"))

    def key(s: int) -> tuple:
        u, k, a = rs.get(s, (None, None, None))
        return (tuple(sorted(parts.get(s, ()))), u, k, a, chain.get(s, 0), s in noacc, s in outside, note.get(s))
    return key


def problems(db: sqlite3.Connection, pieces: list[tuple[int, int, int]]) -> list[str]:
    """Why a piece the tiles first draw at z12 must not be hidden, one line each (empty: every one answers like its
    river)."""
    if not pieces:
        return []
    known = {s for (s,) in db.execute("SELECT sid FROM section_ruleset")} | \
            {s for (s,) in db.execute("SELECT sid FROM outside_bc")}
    key = answer_key(db)
    out = []
    for s, r, _z in pieces:
        if s not in known or r not in known:
            out.append(f"section {s} (river {r}) is not in this bundle — tiles and bundle from different atlases")
            continue
        a, b = key(s), key(r)
        if a != b:
            diff = [f for f, x, y in zip(KEY_FIELDS, a, b) if x != y]
            out.append(f"section {s} differs from its river {r} by {', '.join(diff)}")
        elif not a[0] and a[1] is None:
            out.append(f"section {s} is in no part and no unnamed part — nothing to answer like")
    return out


def check(db: sqlite3.Connection, tiles: Path, cov=None, reach_digest: str | None = None) -> int:
    """Refuse a bundle whose tiles first draw at z12 a side channel that answers otherwise than its river; returns how
    many pieces the tiles raised."""
    pieces, cut_from = load(Path(tiles))
    bad = problems(db, pieces)
    if bad:
        raise SystemExit(f"calm: {len(bad)} side-channel piece(s) the tiles first draw at z12 do not answer like "
                         f"their river (T1241; tiles cut from reach run {cut_from}, bundle from {reach_digest}):\n  "
                         + "\n  ".join(bad[:20]) + "\n  rebuild the tiles on this reach run: "
                         "python -m pipeline build --force tiles")
    if cov is not None and pieces:
        stale = "" if cut_from == reach_digest else f" (cut from reach run {cut_from}, this bundle {reach_digest})"
        print(f"     calm: {len(pieces):,} side-channel piece(s) first drawn at z12, each answering like its "
              f"river{stale}")
    return len(pieces)


def closed_problems(status_index: bytes, pieces: list[tuple[int, int, int]]) -> list[str]:
    """(T1241, `tiles.calm.KEEP_CLOSED_CHANNELS`) A hidden piece the reader closes on any day, one line each, from the
    status index itself (its `closed` code: every game fish closed that day). Empty when the flag is off."""
    from pipeline.deliver.status_index import CLOSED, Index
    from pipeline.deliver.tiles.calm import KEEP_CLOSED_CHANNELS
    if not KEEP_CLOSED_CHANNELS or not pieces:
        return []
    idx = Index(status_index)
    out = []
    for s, _r, _z in pieces:
        pi = idx.sections.get(s)
        if pi is not None and CLOSED in idx.profiles[pi]:
            days = sum(1 for c in idx.profiles[pi] if c == CLOSED)
            out.append(f"section {s} is closed on {days} day(s) of the year and the tiles hide it below z12")
    return out


def check_closed(status_index: Path, tiles: Path) -> int:
    """Refuse a release whose tiles hide below z12 a side channel the status index closes on any day (the ticket's
    acceptance: "No closed ... channel is ever hidden"); returns how many hidden pieces were checked. Run by the
    release step, the first that holds both the status index and the tiles it names."""
    pieces, cut_from = load(Path(tiles))
    bad = closed_problems(Path(status_index).read_bytes(), pieces)
    if bad:
        raise SystemExit(f"calm: {len(bad)} side-channel piece(s) the tiles first draw at z12 are closed on some day "
                         f"(T1241: a closed channel is drawn at every zoom; tiles cut from reach run {cut_from}):\n  "
                         + "\n  ".join(bad[:20]) + "\n  cut the tiles again on this status index: "
                         "python -m pipeline build --force tiles")
    if pieces:
        print(f"calm: {len(pieces):,} side-channel piece(s) hidden below z12, none closed on any day")
    return len(pieces)

