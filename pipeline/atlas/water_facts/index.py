"""(T1332) What the water-facts builders link against: the atlas's waters, read once from its registry and section
handles. Lead-owned: the builders read it and never re-derive it (AGENTS 56); a builder needing more asks the lead, or
keeps a private helper in its own module.

Only WATERS (`registry_kinds.is_water`: stream, lake, wetland) are linkable, the set the bundle numbers (`item.ord`).
A stream section is `blk:measure` (it runs to the next section's measure on the same line, the last one to the line's
end); a lake section is `lake:<n>`. Stream items may own `lake:` sections too (a river's polygon, a lake on its line).
"""
from __future__ import annotations

import bisect
import json
from dataclasses import dataclass
from functools import cached_property
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from pipeline.atlas.graph.fwa_corrections import government_spans
from pipeline.common.registry_kinds import is_water
from pipeline.common.section_handles import FILENAME, digest_for, registry_digest_for, split_section_id


@dataclass(frozen=True)
class Water:
    item_id: str
    name: str
    kind: str                     # stream | lake | wetland
    part_of: Optional[str]
    section_ids: Tuple[str, ...]
    ref_ids: Tuple[str, ...]


class AtlasIndex:
    """The waters of one atlas build. `build_dir` holds `registry.json` and `section_handles.txt`."""

    def __init__(self, build_dir: Path):
        self.build_dir = Path(build_dir)
        reg = self.build_dir / "registry.json"
        if not reg.exists():
            raise FileNotFoundError(f"water facts: no {reg} — build the atlas (python -m pipeline build --atlas)")
        items = json.loads(reg.read_text(encoding="utf-8"))["items"]
        self.waters: Dict[str, Water] = {}
        for i in items:
            if not is_water(i):
                continue
            if i["id"] in self.waters:
                raise ValueError(f"water facts: {i['id']} twice in {reg}")
            self.waters[i["id"]] = Water(i["id"], i["name"], i["kind"], i.get("part_of"),
                                         tuple(i.get("section_ids") or ()), tuple(i.get("ref_ids") or ()))
        self.kind: Dict[str, str] = {k: w.kind for k, w in self.waters.items()}

    # ---- the atlas digests the sidecar is stamped with (the deliver step refuses another atlas's facts) ----------
    @cached_property
    def section_handles(self) -> str:
        return digest_for(self.build_dir)

    @cached_property
    def registry(self) -> str:
        return registry_digest_for(self.build_dir)

    # ---- streams: blue line + measure -> item ----------------------------------------------------------------------
    @cached_property
    def _line_starts(self) -> Dict[int, List[float]]:
        """Every stream section's start measure per blue line, from the section handle table (all sections, any
        owner), sorted: a section ends where the next one on its line starts."""
        out: Dict[int, List[float]] = {}
        for line in (self.build_dir / FILENAME).read_text().split():
            s = split_section_id(line)
            if s is None:
                continue
            out.setdefault(int(s[0]), []).append(float(s[1]))
        for v in out.values():
            v.sort()
        return out

    def _own_sections(self, w: Water) -> List[Tuple[int, float, Optional[float]]]:
        """[(blue line, from_m, to_m or None = the line's end)] of a water's stream sections, in the atlas's numbering."""
        out = []
        for sid in w.section_ids:
            s = split_section_id(sid)
            if s is None:
                continue
            blk, m = int(s[0]), float(s[1])
            st = self._line_starts.get(blk)
            if not st:
                raise ValueError(f"water facts: section {sid} of {w.item_id} is not in {FILENAME}")
            j = bisect.bisect_right(st, m)
            out.append((blk, m, st[j] if j < len(st) else None))
        return out

    @cached_property
    def _spans(self) -> Dict[int, List[Tuple[float, Optional[float], str]]]:
        """blk -> [(from_m, to_m or None = the line's end, item_id)] of the stream sections WATERS own, by from_m.
        IN THE GOVERNMENT'S NUMBERING (T1807): the water facts read the Province's own rows and measures, so a section
        on a corrected line (`fwa_corrections`) is said as the government stretches it is made of."""
        out: Dict[int, List[Tuple[float, Optional[float], str]]] = {}
        for w in self.waters.values():
            for blk, m, end in self._own_sections(w):
                for g, a, b in government_spans(blk, m, end):
                    out.setdefault(g, []).append((a, b, w.item_id))
        for v in out.values():
            v.sort()
        return out

    def stream_spans(self, item_id: str) -> Dict[int, List[Tuple[float, Optional[float]]]]:
        """The item's own stream sections, per blue line: {blk: [(from_m, to_m or None), ...]} by from_m."""
        out: Dict[int, List[Tuple[float, Optional[float]]]] = {}
        for blk, spans in self._spans.items():
            for a, b, iid in spans:
                if iid == item_id:
                    out.setdefault(blk, []).append((a, b))
        return out

    @cached_property
    def stream_spans_by_item(self) -> Dict[str, Dict[int, List[Tuple[float, Optional[float]]]]]:
        """`stream_spans` for every water at once (one pass)."""
        out: Dict[str, Dict[int, List[Tuple[float, Optional[float]]]]] = {}
        for blk, spans in self._spans.items():
            for a, b, iid in spans:
                out.setdefault(iid, {}).setdefault(blk, []).append((a, b))
        return out

    @cached_property
    def corrected_spans_by_item(self) -> Dict[str, Dict[int, List[Tuple[float, Optional[float]]]]]:
        """`stream_spans_by_item` in THE ATLAS'S OWN numbering (T1807): what is measured along the water (its main stem, its
        length, a distance from its mouth) is read here, on `streams_lines.corrected` lines. The two differ only on the
        lines of `fwa_corrections`."""
        out: Dict[str, Dict[int, List[Tuple[float, Optional[float]]]]] = {}
        for w in self.waters.values():
            for blk, a, b in self._own_sections(w):
                out.setdefault(w.item_id, {}).setdefault(blk, []).append((a, b))
        for by in out.values():
            for v in by.values():
                v.sort()
        return out

    def item_at(self, blk: int, m: float) -> Optional[str]:
        """The water owning the stream section at measure `m` (metres) of blue line `blk`, or None (a line or a part
        of one no water owns, e.g. an unnamed creek)."""
        spans = self._spans.get(int(blk))
        if not spans:
            return None
        j = bisect.bisect_right([s[0] for s in spans], m) - 1
        if j < 0:
            return None
        a, b, iid = spans[j]
        return iid if (b is None or m < b) else None

    def blks(self) -> List[int]:
        """Every blue line a water owns a section of, sorted."""
        return sorted(self._spans)

    # ---- lakes ------------------------------------------------------------------------------------------------------
    @cached_property
    def lakes_by_wbk(self) -> Dict[int, List[str]]:
        """FWA WATERBODY_KEY -> the lake / wetland items carrying it (`ref_ids` `wbk:<key>`), sorted. A key may name
        several items (a lake cut into parts names its parent through `part_of`)."""
        out: Dict[int, List[str]] = {}
        for w in self.waters.values():
            if w.kind == "stream":
                continue
            for r in w.ref_ids:
                if r.startswith("wbk:"):
                    out.setdefault(int(r[4:]), []).append(w.item_id)
        return {k: sorted(set(v)) for k, v in out.items()}
