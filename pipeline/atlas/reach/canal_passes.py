"""THE CURATED LIST OF CANALS A TRIBUTARY WALK MAY CLIMB THROUGH (T2140, RULINGS T29;
`data/curated/waters/canal_passes.json`), by FWA blue line. `graph.tributaries.may_enter` walks a listed canal and never
collects it; every other canal still stops the walk. The same file lists the SIDE CHANNELS THAT GO WITH THEIR CREEK
THROUGH A LAKE (RULINGS T30, `load_side_channels`; `graph.tributaries._side_channel_seeds`)."""
from __future__ import annotations

import functools
import json
from pathlib import Path
from typing import List

from pydantic import BaseModel, ConfigDict, Field


class Line(BaseModel):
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
    canals: List[Line]
    about_side_channels: str = Field(alias="_about_side_channels")
    side_channels: List[Line]


@functools.lru_cache(maxsize=4)
def _load(path: str, mtime: float) -> tuple[frozenset[str], frozenset[str]]:
    doc = CanalList.model_validate(json.loads(Path(path).read_text(encoding="utf-8")))
    for key in ("id", "blk"):
        got = [getattr(c, key) for c in [*doc.canals, *doc.side_channels]]
        if len(got) != len(set(got)):
            raise ValueError(f"{path}: a line's {key} twice: {sorted(i for i in set(got) if got.count(i) > 1)}")
    return frozenset(c.blk for c in doc.canals), frozenset(c.blk for c in doc.side_channels)


def _read(path: Path | None) -> tuple[frozenset[str], frozenset[str]]:
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.waters.canal_passes
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"the canal pass list {p} is missing")
    return _load(str(p), p.stat().st_mtime)


def load(path: Path | None = None) -> frozenset[str]:
    """The listed canals' FWA blue lines. A missing file RAISES (AGENTS 37); an unknown field, a repeat or a key that is
    no blue line is refused."""
    return _read(path)[0]


def load_side_channels(path: Path | None = None) -> frozenset[str]:
    """The listed side channels' FWA blue lines, read and refused as `load`'s."""
    return _read(path)[1]
