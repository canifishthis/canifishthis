"""Read only. From the repo root, on the branch claude/project-thread-58x8lu:
    python tickets/T1710-files/probe.py <promoted atlas dir>
Prints, per listed row, what the finished graph holds there. Every line should start with ok."""
import json, pickle, sys
from collections import Counter
from pathlib import Path
sys.path.insert(0, ".")
from pipeline.atlas.splits.splits import why_missed
from pipeline.common.models import AnchorType, SplitPoint
d = Path(sys.argv[1])
g = pickle.load(open(d / "graph.pkl", "rb"))
g = g["graph"] if isinstance(g, dict) else g[0] if isinstance(g, tuple) else g
rec = " ".join(r["reason"] for r in json.loads((d / "split_unplaced.json").read_text()))
rows = json.loads(Path("data/curated/waters/missed_point_calls.json").read_text())
n = Counter()
for r in rows["accepted"] + rows["proposed"]:
    why = why_missed(g, SplitPoint(r["split_id"], r["blk"], float(r["at_m"]), "", "", AnchorType.point))
    ok = why == r["why"] and f"blk {r['blk']} at {r['at_m']} m" in rec
    n[ok] += 1
    print("ok " if ok else "BAD", r["split_id"][:40], r["blk"], r["at_m"], "listed", r["why"], "measured", why)
print(dict(n))
