"""A WATER'S MAIN LINE: the one rule (T118), read by the bundle (`deliver.bundle.lines`, its only bundle caller) and the
atlas (`atlas.splits.border.river_loops`, T1240). Its tests: `test_lines.py`."""
from __future__ import annotations

from collections import defaultdict
from typing import Iterable, Optional, Tuple


def main_line(pieces: Iterable[Tuple[str, float]]) -> Optional[str]:
    """THE water's main line from its pieces `(blue line, length_m)`: the line carrying the most length (to the
    millimetre); a tie goes to the lowest line key. None for no pieces."""
    total: dict[str, float] = defaultdict(float)
    for blk, length in pieces:
        total[str(blk)] += float(length)
    if not total:
        return None
    return min(total.items(), key=lambda kv: (-round(kv[1], 3), kv[0]))[0]
