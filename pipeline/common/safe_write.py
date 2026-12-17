"""THE SAFE WRITE (T560 item 7): one file written so that a crash, a kill or a full disk never leaves half of it.

`atomic_write(path, data)` writes a temp file in the same folder, flushes it to disk, then `os.replace`s it onto the
path: a reader sees the old file or the new one, never a truncated one. Every program that writes a file people or the
app depend on (a published feed, a release pointer, a hand-checked file, a review input) writes through it; a CURATED
file goes through `pipeline.common.curated_write.write` instead, which validates, backs up and logs, then calls this.

The written file has the mode a plain `write_text` would give it: an existing file keeps its own, a new one takes the
process umask (a bare temp file is 0600, and `os.replace` would carry that onto a published file).

`pipeline/tests/test_safe_write.py` holds the guard: a module that writes files its own way where the helper is the
rule, or that grows its own temp-and-replace, fails until it moves here or says why it cannot.
"""
from __future__ import annotations

import os
import stat
import tempfile
from pathlib import Path


def _read_umask() -> int:
    """The process umask. Read by setting it and putting it straight back, the only portable way to read it: so it is
    read ONCE, at import, never while a writer's threads (`tiles.assets.fetch`) are creating files."""
    m = os.umask(0o022)
    os.umask(m)
    return m


_UMASK = _read_umask()


def atomic_write(path: Path, data: str | bytes) -> None:
    """Write `data` (text as UTF-8, or bytes) to `path` via a temp file in the same folder + `os.replace`, so a crash
    never leaves a half-written file. Makes the folder. THE one implementation of that dance.

    The temp file is hidden and names its target (`.<name>.<random>.tmp`): a folder's `*.json` never sees it, and one
    left by a killed process says whose it was."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o666 & ~_UMASK
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=f".{path.name}.", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data.encode("utf-8") if isinstance(data, str) else data)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(tmp, mode)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
