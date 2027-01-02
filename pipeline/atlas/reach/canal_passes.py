"""THE CURATED LIST OF CANALS A TRIBUTARY WALK MAY CLIMB THROUGH (T2140, RULINGS T29;
`data/curated/waters/canal_passes.json`), by FWA blue line. `graph.tributaries.may_enter` walks a listed canal and never
collects it; every other canal still stops the walk. The same file lists the SIDE CHANNELS THAT GO WITH THEIR CREEK
THROUGH A LAKE (RULINGS T30, `load_side_channels`; `graph.tributaries._side_channel_seeds`), and two things the ATLAS
build reads (T2209, RULINGS T31): where a listed canal ENDS when its watershed code hides it (`into`, `load_ends`;
`graph.prune.join_canal_ends`) and the creeks that keep only their own mouth when the prune takes a ditch they also flow into (`own_mouth`, `load_own_mouth`;
`graph.prune.prune_mainstem_loops`)."""
from __future__ import annotations

import functools
import json
from pathlib import Path
from typing import List, NamedTuple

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


class Canal(Line):
    #: the blue line the canal ends on, only where the Atlas's codes hide that join (the graph gives the canal no outflow)
    into: str | None = Field(default=None, pattern=r"^\d{9}$")


class CanalList(BaseModel):
    model_config = ConfigDict(extra="forbid")
    about: str = Field(alias="_about")
    canals: List[Canal]
    about_side_channels: str = Field(alias="_about_side_channels")
    side_channels: List[Line]
    about_own_mouth: str = Field(alias="_about_own_mouth")
    own_mouth: List[Line]


class Lists(NamedTuple):
    canals: frozenset[str]
    side_channels: frozenset[str]
    ends: tuple[tuple[str, str], ...]
    own_mouth: frozenset[str]


@functools.lru_cache(maxsize=4)
def _load(path: str, mtime: float) -> Lists:
    doc = CanalList.model_validate(json.loads(Path(path).read_text(encoding="utf-8")))
    for key in ("id", "blk"):
        got = [getattr(c, key) for c in [*doc.canals, *doc.side_channels, *doc.own_mouth]]
        if len(got) != len(set(got)):
            raise ValueError(f"{path}: a line's {key} twice: {sorted(i for i in set(got) if got.count(i) > 1)}")
    return Lists(frozenset(c.blk for c in doc.canals), frozenset(c.blk for c in doc.side_channels),
                 tuple((c.blk, c.into) for c in doc.canals if c.into), frozenset(c.blk for c in doc.own_mouth))


def _read(path: Path | None) -> Lists:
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
    return _read(path).canals


def load_side_channels(path: Path | None = None) -> frozenset[str]:
    """The listed side channels' FWA blue lines, read and refused as `load`'s."""
    return _read(path).side_channels


def load_ends(path: Path | None = None) -> dict[str, str]:
    """{listed canal: the blue line it ends on}, for the canals whose join the Atlas's codes hide."""
    return dict(_read(path).ends)


def load_own_mouth(path: Path | None = None) -> frozenset[str]:
    """The creeks (blue lines) that the prune never joins to another water."""
    return _read(path).own_mouth
