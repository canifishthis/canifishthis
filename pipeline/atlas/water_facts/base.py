"""(T1332) What a water-facts builder returns (`Built`) and how it opens a fetched source (`Sources`)."""
from __future__ import annotations

import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List

from pipeline.atlas.water_facts import schema as S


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
        else:
            p = S.source_path(s)
        if not p.exists():
            raise FileNotFoundError(f"water facts: source {key!r} is missing: {p} — fetch it: "
                                    f"python data/fetch_data.py --layers {s.fetch}")
        self.read.add(key)
        return p

    def layer(self, key: str) -> str | None:
        return S.source_layer(S.SOURCE_BY_KEY[key])


def fold_accents(name: str) -> str:
    """(T1340) `name` with its accents dropped ("Hautête" -> "Hautete", "Tŝilhqox" -> "Tsilhqox"), so a name compares
    with the same name typed without them. A name matcher folds before it drops punctuation, which would otherwise
    split the word at the accented letter ("haut te")."""
    name = name.translate(_NO_DECOMPOSITION)
    return "".join(ch for ch in unicodedata.normalize("NFKD", name) if not unicodedata.combining(ch))


#: letters NFKD leaves whole (a stroke or a slash is not a combining mark); the glottal stop joins its word
_NO_DECOMPOSITION = str.maketrans({"ł": "l", "Ł": "L", "ø": "o", "Ø": "O", "đ": "d", "Đ": "D", "ʔ": "", "ʼ": ""})
