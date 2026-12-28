"""OWNER CARRIES (owner 2026-11-17 08:37, on DFO marks that read "binding moved" after his own later decisions: "Why
would we have to do this ... they should all be good?") — a small curated list of DFO marks HELD over a move the owner
himself decided after making them, without touching a mark.

    data/curated/review/owner_carries.json   {"carries": [{scope, target, mark_date, mark, binding, decision, words}]}

An entry holds its mark exactly as a landed fix does (`proposals.applied_keys` -> `marks.status` `landed`), and only
while BOTH still stand:

    mark      the digest of the mark in force it was written for (`recheck.mark_digest`): a new save makes it inert
    binding   the place's binding print the decision produced (`dfo.prints` `binding`): any later move of the place
              (another extent, another water flag that it reads) reads stale again

    cuts      (T1606, optional) {split id: its anchor} for the cuts the place is bound by. The binding print names a cut,
              not where it stands, so an entry for a decision that moved a cut lists them: a cut moved again reads stale

`decision` names the owner decision that moved the place (ticket, item, commit, his words for it); `words` his words
asking for the carry. Entries are added on the owner's word only; the marks store is never edited.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Iterable, Mapping, Optional

FIELDS = ("scope", "target", "mark_date", "mark", "binding", "decision", "words")


def path() -> Path:
    """`CURATED.review.owner_carries` (moved with the whole tree by `CURATED_ROOT`); it may be absent"""
    from pipeline.common.curated import CURATED
    return Path(CURATED.review.owner_carries)


def load(p: Optional[Path] = None) -> list[dict]:
    """the entries as written; [] when there is no file. A malformed entry is refused (ValueError), never skipped."""
    p = p or path()
    if not p.exists():
        return []
    rows = json.loads(p.read_text(encoding="utf-8")).get("carries") or []
    for r in rows:
        missing = [k for k in FIELDS if not r.get(k)]
        if missing:
            raise ValueError(f"owner_carries.json: an entry for {r.get('target')!r} lacks {missing}")
        if r["scope"] != "dfo":
            raise ValueError(f"owner_carries.json: {r['target']!r} is a {r['scope']} mark; only a DFO place is carried")
    return list(rows)


def anchors(splits: Path) -> dict[str, dict]:
    """split id -> its anchor as the curated cuts file writes it (its `_` notes aside)"""
    return {sp["id"]: {k: v for k, v in (sp.get("anchor") or {}).items() if not k.startswith("_")}
            for wb in json.loads(Path(splits).read_text(encoding="utf-8")).get("waterbodies") or []
            for sp in wb.get("splits") or [] if isinstance(sp, dict) and sp.get("id")}


def held(entries: Iterable[Mapping], inforce: Mapping, binding_now: Mapping[str, Optional[str]],
         anchor_now: Optional[Mapping[str, Mapping]] = None) -> set:
    """THE KEYS OF THE MARKS AN ENTRY STILL HOLDS: the mark in force for its target is the one it was written for (by
    digest and date) and the place's binding print NOW is the one the decision produced. `inforce`: (scope, target) ->
    the mark in force; `binding_now`: target -> its binding print now (None: the place is gone), or the SET of prints
    that read the same place now (`dfo.same_place_bindings`: T807, a stored side-stream setting dropped because DFO's
    words say the same is not a move). `anchor_now`: split id -> its anchor now
    (`anchors`), for the entries that list `cuts`; without it such an entry holds nothing. Pure."""
    from pipeline.regs.review.recheck import mark_digest
    out: set = set()
    for e in entries:
        m = inforce.get((e["scope"], e["target"]))
        now = binding_now.get(e["target"])
        same = (e["binding"] in now) if isinstance(now, (set, frozenset)) else now == e["binding"]
        same = same and all((anchor_now or {}).get(i) == a for i, a in (e.get("cuts") or {}).items())
        if m is not None and m.date == e["mark_date"] and mark_digest(m) == e["mark"] and same:
            out.add(m.key)
    return out
