"""(T1422) CI'S SHARDS OF THE PIPELINE SUITE: `pytest --shard i/N` collects only the test files of shard i.

(T1493 A2) BALANCED BY MEASURED TIME. Every test file under `pipeline/` and `tools/` (the universe, sorted) is placed
by longest-first greedy (LPT): files by their measured seconds, longest first (ties by path), each into the shard with
the least time so far (ties: the lowest shard). Times come from `shard_times.json` beside this file, the per-file sum of
CI's JUnit reports (`python -m pipeline.tests.shard --write <junit.xml>...`); a file it does not name counts the median
of those it does. The universe and the times are the tree's, so every runner computes the same plan, and every file is
in exactly one shard whatever N is. A path outside the universe (none in this repo) keeps the old rule, its CRC32.
The root conftest.py applies it; pipeline-ci.yml's `tests` job types N once, as the matrix length
(`strategy.job-total`). test_ci_shards.py pins both. Spec: tickets/T1493-files/spec-shard-balance.md."""
from __future__ import annotations

import heapq
import json
import re
import statistics
import sys
import xml.etree.ElementTree as ET
import zlib
from functools import lru_cache
from pathlib import Path

TIMES = Path(__file__).with_name("shard_times.json")
DIRS = ("pipeline", "tools")


def parse(value: str) -> tuple[int, int]:
    """`i/N` with 1 <= i <= N; anything else raises (a mistyped shard must never run as "no shard")."""
    m = re.fullmatch(r"(\d+)/(\d+)", value.strip())
    if not m or not 1 <= int(m[1]) <= int(m[2]):
        raise ValueError(f"--shard wants i/N with 1 <= i <= N, not {value!r}")
    return int(m[1]), int(m[2])


def universe(root: Path) -> tuple[str, ...]:
    """Every test file under root's DIRS, repo-relative posix, sorted (node_modules left out)."""
    return tuple(sorted(p.relative_to(root).as_posix() for d in DIRS if (root / d).is_dir()
                        for p in (root / d).rglob("test_*.py") if "node_modules" not in p.parts))


def load_times(path: Path = TIMES) -> dict[str, float]:
    return json.loads(path.read_text(encoding="utf-8"))["files"] if path.exists() else {}


def plan(files: tuple[str, ...], n: int, times: dict[str, float]) -> dict[str, int]:
    """{file: shard 1..n}, longest first into the least-loaded shard."""
    known = [times[f] for f in files if f in times]
    default = statistics.median(known) if known else 1.0
    order = sorted(files, key=lambda f: (-times.get(f, default), f))
    heap = [(0.0, i) for i in range(1, n + 1)]
    got = {}
    for f in order:
        load, i = heapq.heappop(heap)
        got[f] = i
        heapq.heappush(heap, (load + times.get(f, default), i))
    return got


@lru_cache(maxsize=None)
def _plan_for(root: str, n: int, app_only: bool = False) -> dict[str, int]:
    """(T1493) app_only: the plan of the files an app-only change runs (app_only.py), balanced among themselves"""
    files = universe(Path(root))
    if app_only:
        from pipeline.tests import app_only
        files = tuple(f for f in files if f in app_only.readers())
    return plan(files, n, load_times())


def shard_of(path: str, n: int, root: Path | None = None, app_only: bool = False) -> int:
    """The shard (1..n) of a repo-relative posix path under root (default: this repo)."""
    got = _plan_for(str(root or Path(__file__).resolve().parents[2]), n, app_only)
    return got[path] if path in got else zlib.crc32(path.encode("utf-8")) % n + 1


def ignored(collection_path, config) -> bool | None:
    """The root conftest.py's `pytest_ignore_collect`: True for a test file of another shard, else None (no say)."""
    value = config.getoption("--shard")
    if value is None or not (collection_path.name.startswith("test_") and collection_path.suffix == ".py"):
        return None
    i, n = parse(value)
    rel = collection_path.relative_to(config.rootpath).as_posix()
    only = bool(config.getoption("--app-only", default=False))
    return True if shard_of(rel, n, Path(config.rootpath), only) != i else None


def file_times(reports: list[Path], root: Path) -> dict[str, float]:
    """Per test file, the sum of its testcases' times over JUnit reports (pytest's `time` is setup + call + teardown).
    A testcase's classname is its module (and class): the longest dotted prefix that is a file under root names it."""
    got: dict[str, float] = {}
    for rep in reports:
        for case in ET.parse(rep).getroot().iter("testcase"):
            parts = (case.get("classname") or "").split(".")
            for k in range(len(parts), 0, -1):
                rel = "/".join(parts[:k]) + ".py"
                if (root / rel).is_file():
                    got[rel] = round(got.get(rel, 0.0) + float(case.get("time") or 0), 2)
                    break
    return dict(sorted(got.items()))


def main(argv: list[str]) -> int:
    if argv[:1] != ["--write"] or len(argv) < 2:
        print("usage: python -m pipeline.tests.shard --write <junit.xml>...", file=sys.stderr)
        return 2
    root = Path(__file__).resolve().parents[2]
    each = [file_times([Path(a)], root) for a in argv[1:]]
    twice = sorted(f for f in set().union(*each) if sum(f in e for e in each) > 1)
    if twice:       # (T1493) an app-only run's reports beside a full run's: the times would be added up
        print(f"shard: {len(twice)} test file(s) are in more than one report ({twice[0]}, ...): give one run's reports; "
              "nothing written", file=sys.stderr)
        return 1
    times = file_times([Path(a) for a in argv[1:]], root)
    if not times:
        print("shard: the reports name no test file under this repo: nothing written", file=sys.stderr)
        return 1
    TIMES.write_text(json.dumps({"_about": "GENERATED by `python -m pipeline.tests.shard --write <CI JUnit reports>`: "
                                 "seconds per test file, CI's no-data tier; the shards are balanced on it",
                                 "files": times}, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(f"shard: wrote {TIMES.name}: {len(times)} files, {sum(times.values()):.0f} s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
