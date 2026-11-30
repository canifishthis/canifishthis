"""(T1332) What a water-facts builder returns (`Built`) and how it opens a fetched source (`Sources`)."""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List

from pipeline.atlas.water_facts import schema as S
from pipeline.common.curated import SOURCE


@dataclass
class Built:
    tables: Dict[str, List[tuple]]
    #: coverage and every count the builder measured (dropped values by reason, matches by kind): report.json
    report: Dict[str, object] = field(default_factory=dict)


class Sources:
    """The fetched source files, by `schema.SOURCES` key. A missing file RAISES naming its fetch (AGENTS 37)."""

    def __init__(self, overrides: Dict[str, Path] | None = None):
        self.overrides = dict(overrides or {})
        bad = sorted(set(self.overrides) - set(S.SOURCE_BY_KEY))
        if bad:
            raise KeyError(f"water facts: --source for unknown source(s) {bad}")
        self.read: set[str] = set()

    def path(self, key: str) -> Path:
        s = S.SOURCE_BY_KEY[key]
        if key in self.overrides:
            p = Path(self.overrides[key])
        elif s.dest == S.FWA_GPKG:
            p = Path(SOURCE.fwa_gpkg)
        else:
            p = Path(SOURCE / s.dest)
        if not p.exists():
            raise FileNotFoundError(f"water facts: source {key!r} is missing: {p} — fetch it: "
                                    f"python data/fetch_data.py --layers {s.fetch}")
        self.read.add(key)
        return p

    def layer(self, key: str) -> str | None:
        return S.SOURCE_BY_KEY[key].layer
