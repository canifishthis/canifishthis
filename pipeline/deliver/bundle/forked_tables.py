"""(T1530 P2; owner 2026-12-11, the one process pool he approved: "P2 bundle gauges in a child") A phase of the bundle
that only WRITES its own tables, run in a forked child beside the later phases; its rows are written into the bundle at
`join`, before the first reader of those tables.

THE PHASE (`bundle.build`: the gauge tables, `gauges.consume.bundle_tables.write`) reads the atlas objects the parent
holds at the fork (copy-on-write: the graph of that moment) and its own files, and writes only tables nothing before it
wrote. In the child it writes into an in-memory copy of the schema (`record`), through `_Writes`, which keeps every
INSERT in order (statement and rows) and refuses a read of a table the phase did not write itself (a table written
before the fork is empty in the copy: it would read as nothing, so it stops the build instead). The parent replays the
statements at `join`, in their order, into tables nothing else wrote: each table gets the same rows under the same
rowids as when the phase ran in place, and the closing VACUUM lays the file out from the content alone, so the bundle's
bytes do not move (T1530 proof: bundle.sqlite sha256-equal against the build before).

THE CHILD is `pipeline.atlas.forked.Forked` (T1493 A5), unchanged: the GC frozen at the fork, what the phase prints
captured and printed at `join`, its `SystemExit` re-raised there, a child that ends any other way (or hangs past
`JOIN_TIMEOUT_S`, or a fork the platform refuses) replaced by the phase run in place at `join` (into the same in-memory
copy, so the replay is the one path), `cancel` when the build fails before `join`. The recorded statements come back
through an unlinked temp file (the child leaves as soon as the phase ends: its copied pages are freed while the parent
works on).

THE RECORDER (`pipeline._trace`, the step cache's code and read record): the child inherits it, its open trace file
(O_APPEND) and what it has seen, so the modules the phase imports and the files it reads in the child are appended to
the bundle step's own trace, as in place (`stepcache.Trace` keys them, so order and repeats do not matter). The temp
file is in the temp dir, which the recorder leaves out.

COVERAGE (`build.Coverage`, the run's closing table): the phase's `filled` / `skip` calls are recorded too and put back
at `join` in the place they held in place (after what was filled before the fork, before what the parent filled after).
"""
from __future__ import annotations

import os
import pickle
import re
import sqlite3
import tempfile
from typing import Callable, Optional

from pipeline.atlas.forked import Forked

#: False runs the phase in place, straight into the bundle, where it is started (no child, no recording): the bundle
#: build as it was before P2 (the reference `test_forked_tables` holds the forked build's bytes to)
FORK = True

_TABLE_READ = re.compile(r"\b(?:FROM|JOIN)\s+([A-Za-z_][A-Za-z0-9_]*)", re.I)
_TABLE_WRITTEN = re.compile(r"^\s*(?:INSERT|REPLACE)(?:\s+OR\s+\w+)?\s+INTO\s+([A-Za-z_][A-Za-z0-9_]*)", re.I)


class ForkedPhaseError(RuntimeError):
    """The phase did something a forked phase must not: read a table it did not write, or a statement not an INSERT."""


class _Writes:
    """The connection the phase is handed: every INSERT kept in order and run on the in-memory copy (so the phase's own
    reads of its own tables answer as in place); a SELECT answered by the copy, of the phase's own tables only."""

    def __init__(self, mem: sqlite3.Connection):
        self._mem = mem
        self.writes: list = []                 # [(method, sql, params)] in the order the phase ran them
        self._own: set = set()

    def _wrote(self, sql: str) -> None:
        m = _TABLE_WRITTEN.match(sql)
        if m is None:
            raise ForkedPhaseError(f"forked phase: only INSERTs are recorded, not {sql.strip()[:60]!r}")
        self._own.add(m.group(1).lower())

    def _reads(self, sql: str) -> None:
        if not sql.lstrip()[:6].upper() == "SELECT":
            raise ForkedPhaseError(f"forked phase: only INSERTs are recorded, not {sql.strip()[:60]!r}")
        other = sorted({t.lower() for t in _TABLE_READ.findall(sql)} - self._own)
        if other:
            raise ForkedPhaseError(f"forked phase: reads {', '.join(other)}, which it did not write (empty in the "
                                   "child's copy): run it in place, or hand it the rows")

    def execute(self, sql: str, params=()):
        if _TABLE_WRITTEN.match(sql):
            self._wrote(sql)
            params = tuple(params) if not isinstance(params, dict) else dict(params)
            self.writes.append(("execute", sql, params))
        else:
            self._reads(sql)
        return self._mem.execute(sql, params)

    def executemany(self, sql: str, seq):
        self._wrote(sql)
        rows = [tuple(r) if not isinstance(r, dict) else dict(r) for r in seq]
        self.writes.append(("executemany", sql, rows))
        return self._mem.executemany(sql, rows)


class _Cov:
    """`build.Coverage` as the phase calls it: the calls kept in order."""

    def __init__(self):
        self.calls: list = []

    def filled(self, table: str, n: int) -> None:
        self.calls.append(("filled", table, n))

    def skip(self, table: str, why: str) -> None:
        self.calls.append(("skip", table, why))


def record(phase: Callable[[object, object], None], schema: str) -> dict:
    """Run `phase(db, cov)` against an in-memory copy of `schema`: {"writes": its INSERTs in order, "cov": its
    coverage calls}."""
    mem = sqlite3.connect(":memory:")
    try:
        mem.execute("PRAGMA foreign_keys = ON")    # as `build._connect`
        mem.executescript(schema)
        db, cov = _Writes(mem), _Cov()
        phase(db, cov)
    finally:
        mem.close()
    return {"writes": db.writes, "cov": cov.calls}


def replay(db: sqlite3.Connection, writes: list) -> None:
    """The recorded INSERTs, in order, into the bundle."""
    for method, sql, params in writes:
        getattr(db, method)(sql, params)


class ForkedTables:
    """`phase(db, cov)` started in a forked child (`Forked`); `join(db, cov)` writes its rows and coverage.

    `fork`: None follows `FORK`; False runs the phase in place now (as before P2); True forks (`Forked`, which still
    runs it at `join` when the platform refuses a fork)."""

    def __init__(self, phase: Callable[[object, object], None], schema: str, db: sqlite3.Connection, cov,
                 fork: Optional[bool] = None):
        self._fd: Optional[int] = None
        if not (FORK if fork is None else fork):
            phase(db, cov)                       # in place, into the bundle: `join` has nothing to do
            return
        fd, path = tempfile.mkstemp(prefix="bundle-forked-")
        os.unlink(path)                          # no name: nothing to clean up, whoever ends first
        self._fd = fd
        self._rows0, self._skipped0 = dict(cov.rows), dict(cov.skipped)

        def run() -> None:                       # in the child; at `join` in place when the child failed
            got = pickle.dumps(record(phase, schema), protocol=pickle.HIGHEST_PROTOCOL)
            os.ftruncate(fd, 0)
            os.lseek(fd, 0, os.SEEK_SET)
            view = memoryview(got)
            while view:
                view = view[os.write(fd, view):]

        self._forked = Forked(run, fork=True)

    def _close(self) -> None:
        if self._fd is not None:
            os.close(self._fd)
            self._fd = None

    def cancel(self) -> None:
        """The build failed before `join`: the child killed and reaped, its rows dropped."""
        if self.joined:
            return
        try:
            self._forked.cancel()
        finally:
            self._close()

    @property
    def joined(self) -> bool:
        return self._fd is None

    def join(self, db: sqlite3.Connection, cov) -> None:
        """Wait for the child (its words printed, its SystemExit raised here, a failed child replaced by the phase in
        place), then write its rows into `db` and its coverage into `cov`. A second call does nothing."""
        if self.joined:
            return
        try:
            self._forked.join()
            os.lseek(self._fd, 0, os.SEEK_SET)
            chunks = []
            while True:
                b = os.read(self._fd, 1 << 24)
                if not b:
                    break
                chunks.append(b)
        finally:
            self._close()
        rec = pickle.loads(b"".join(chunks))
        replay(db, rec["writes"])
        # the coverage in its in-place order: what was there at the fork, then the phase's, then the parent's since
        rows, skipped = dict(self._rows0), dict(self._skipped0)
        for what, table, v in rec["cov"]:
            (rows if what == "filled" else skipped)[table] = v
        for k, v in cov.rows.items():
            if k not in self._rows0 or self._rows0[k] != v:
                rows[k] = v
        for k, v in cov.skipped.items():
            if k not in self._skipped0 or self._skipped0[k] != v:
                skipped[k] = v
        cov.rows.clear()
        cov.rows.update(rows)
        cov.skipped.clear()
        cov.skipped.update(skipped)
