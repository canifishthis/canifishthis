"""THE CURATED LIST OF RIVERS WHOSE OUT-OF-PROVINCE FEEDERS ARE THEIR TRIBUTARIES (T1240, RULINGS T22;
`data/curated/waters/border_tributary_calls.json`). `graph.tributaries.border_mouths` links a stream FWA draws only to
the border to its parent only when the parent lies at or below one of these rivers' FWA codes. Two entries today: the
Similkameen (the owner's pick of 2026-11-28) and the Flathead (his yes of 2026-12-23); every other river waits for its
own yes (T1279)."""
from __future__ import annotations

import functools
import json
import re
from pathlib import Path
from typing import List

from pydantic import BaseModel, ConfigDict, Field


#: an FWA watershed code, trimmed: three digits, then groups of six (`300-432687-380566`)
CODE = re.compile(r"\d{3}(-\d{6})*")


class River(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    river: str
    wsc: str
    why: str
    source: str
    added_by: str
    added: str


class RiverList(BaseModel):
    model_config = ConfigDict(extra="forbid")
    about: str = Field(alias="_about")
    rivers: List[River]


@functools.lru_cache(maxsize=4)
def _load(path: str, mtime: float) -> frozenset[str]:
    from pipeline.common.utils import wsc as W
    doc = RiverList.model_validate(json.loads(Path(path).read_text(encoding="utf-8")))
    ids = [r.id for r in doc.rivers]
    if len(ids) != len(set(ids)):
        raise ValueError(f"{path}: a river id twice: {sorted(i for i in set(ids) if ids.count(i) > 1)}")
    codes = []
    for r in doc.rivers:
        c = W.trim_wsc(r.wsc.strip())
        if not c or W.is_unknown(c):
            raise ValueError(f"{path}: river {r.id!r} names no FWA watershed code ({r.wsc!r})")
        if not CODE.fullmatch(c):
            raise ValueError(f"{path}: river {r.id!r}: {r.wsc!r} is not an FWA watershed code (three digits, then "
                             f"groups of six: it would match nothing)")
        codes.append(c)
    return frozenset(codes)


def load(path: Path | None = None) -> frozenset[str]:
    """The listed rivers' FWA codes (trimmed). A missing file RAISES (AGENTS 37); an unknown field, an id twice or a
    river with no code is refused by name."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.waters.border_tributary_calls
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"the border tributary list {p} is missing")
    return _load(str(p), p.stat().st_mtime)
