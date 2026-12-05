"""(T1422) CI'S SHARDS OF THE PIPELINE SUITE: `pytest --shard i/N` collects only the test files of shard i.

A file's shard is its repo path's CRC32, so every file is in exactly one of the N shards whatever N is, and the same
one on every runner. The root conftest.py applies it; pipeline-ci.yml's `tests` job types N once, as the matrix length
(`strategy.job-total`). test_ci_shards.py pins both."""
from __future__ import annotations

import re
import zlib


def parse(value: str) -> tuple[int, int]:
    """`i/N` with 1 <= i <= N; anything else raises (a mistyped shard must never run as "no shard")."""
    m = re.fullmatch(r"(\d+)/(\d+)", value.strip())
    if not m or not 1 <= int(m[1]) <= int(m[2]):
        raise ValueError(f"--shard wants i/N with 1 <= i <= N, not {value!r}")
    return int(m[1]), int(m[2])


def shard_of(path: str, n: int) -> int:
    """The shard (1..n) of a repo-relative posix path."""
    return zlib.crc32(path.encode("utf-8")) % n + 1


def ignored(collection_path, config) -> bool | None:
    """The root conftest.py's `pytest_ignore_collect`: True for a test file of another shard, else None (no say)."""
    value = config.getoption("--shard")
    if value is None or not (collection_path.name.startswith("test_") and collection_path.suffix == ".py"):
        return None
    i, n = parse(value)
    rel = collection_path.relative_to(config.rootpath).as_posix()
    return True if shard_of(rel, n) != i else None
