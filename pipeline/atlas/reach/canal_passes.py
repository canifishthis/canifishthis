"""THE CURATED LIST OF CANALS A TRIBUTARY WALK MAY CLIMB THROUGH (T2140, RULINGS T29;
`data/curated/waters/canal_passes.json`), by FWA blue line. `graph.tributaries.may_enter` walks a listed canal and never
collects it; every other canal still stops the walk."""
from __future__ import annotations

import functools
import json
from pathlib import Path
from typing import List

from pydantic import BaseModel, ConfigDict, Field


class Canal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    blk: str = Field(pattern=r"^\d{9}$")
    river: str
    why: str
    source: str
    added_by: str
    added: str


class CanalList(BaseModel):
    model_config = ConfigDict(extra="forbid")
    about: str = Field(alias="_about")
    canals: List[Canal]


@functools.lru_cache(maxsize=4)
def _load(path: str, mtime: float) -> frozenset[str]:
    doc = CanalList.model_validate(json.loads(Path(path).read_text(encoding="utf-8")))
    for key in ("id", "blk"):
        got = [getattr(c, key) for c in doc.canals]
        if len(got) != len(set(got)):
            raise ValueError(f"{path}: a canal's {key} twice: {sorted(i for i in set(got) if got.count(i) > 1)}")
    return frozenset(c.blk for c in doc.canals)


def load(path: Path | None = None) -> frozenset[str]:
    """The listed canals' FWA blue lines. A missing file RAISES (AGENTS 37); an unknown field, a repeat or a key that is
    no blue line is refused."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.waters.canal_passes
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"the canal pass list {p} is missing")
    return _load(str(p), p.stat().st_mtime)
