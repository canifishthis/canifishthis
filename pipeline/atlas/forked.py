"""(T1493 step 13, A5; owner 2026-12-11 "A5 only") A read-only check run in a forked child beside the build's later
steps, joined before the build writes anything that a failed check must stop.

The child sees the process as it was at the fork (copy-on-write): the graph the check reads is the graph of that moment,
whatever the parent changes after. It writes the files the check writes, captures what the check prints and sends it
back with how the check ended; the parent prints it at `join` and re-raises the check's `SystemExit` there, so a
failed check still stops the build before its outputs are written.

THE FALLBACK: a child that ends any other way (an exception that is not `SystemExit`, a signal, a fork the platform
refuses) is not trusted: the parent runs the check itself at `join`, so the outcome (its files, its words, its exception
and traceback) is the check's own, as when it ran in place.

THE RECORDER (`pipeline._trace`): the child inherits the recorder's open trace file and what it has seen, so what the
check imports or reads is appended to the same trace the build's code record is read from (`atlas.inputs.record_code`,
keyed, so order and repeats do not matter). The child leaves by `os._exit`: no atexit hook runs in it (the parent's
own removes the trace directory at its exit).

MEMORY (second review): the parent freezes the garbage collector's objects at the fork (`gc.freeze`) until `join`/`cancel`, so
no collection pass in either process writes to the pages of the objects both share; the child still copies the pages
the check touches (reference counts). A collector already frozen at the fork (the atlas build freezes it once the
graph is built, T1538) stays frozen at `join`/`cancel`: unfreezing is the freezer's own step. Measured on the full build: heavy.sh's group peak 29 GB against 25 GB without
the child (limit 48 GB).

A HUNG CHILD: `join` waits at most `JOIN_TIMEOUT_S`, then kills the child and runs the check in place.
A FAILED PARENT: the caller `cancel`s the child (killed, reaped) when the build fails before `join`, so no child
outlives the build or writes into the out folder of a build that died."""
from __future__ import annotations

import contextlib
import gc
import io
import json
import os
import select
import signal
import sys
import time
from typing import Callable, Optional

#: False runs every check in place (no child): the build as it was before A5
FORK = True
#: the longest `join` waits for the child (the area-cut gate takes about 2 minutes in place)
JOIN_TIMEOUT_S = 1800.0


class Forked:
    """`fn()` started in a forked child (or deferred to `join` when it cannot fork)."""

    def __init__(self, fn: Callable[[], object], fork: Optional[bool] = None):
        self.fn = fn
        self.pid: Optional[int] = None
        self._r: Optional[int] = None
        self._thaw = True
        if not (FORK if fork is None else fork) or not hasattr(os, "fork"):
            return
        sys.stdout.flush()                       # nothing buffered is written twice (once by each process)
        sys.stderr.flush()
        r, w = os.pipe()
        self._thaw = gc.get_freeze_count() == 0  # (T1538) unfreeze at the end only a freeze this made
        gc.freeze()                              # no GC pass copies the shared pages (unfrozen at join/cancel)
        try:
            pid = os.fork()
        except OSError:
            if self._thaw:
                gc.unfreeze()
            os.close(r)
            os.close(w)
            return
        if pid == 0:                             # THE CHILD: never returns
            status = 1
            try:
                os.close(r)
                buf = io.StringIO()
                kind, code = "ok", None
                with contextlib.redirect_stdout(buf):
                    try:
                        fn()
                    except SystemExit as e:
                        kind, code = "exit", e.code
                msg = json.dumps({"kind": kind, "code": code, "out": buf.getvalue()}).encode("utf-8")
                view = memoryview(msg)
                while view:
                    view = view[os.write(w, view):]
                os.close(w)
                status = 0
            except BaseException:                # anything else: the parent runs the check itself
                status = 1
            finally:
                os._exit(status)
        os.close(w)
        self.pid, self._r = pid, r

    def _reap(self, kill: bool) -> int:
        """End the child (killed first when `kill`), close the pipe, unfreeze the GC; the child's wait status."""
        pid, self.pid = self.pid, None
        if kill:
            with contextlib.suppress(ProcessLookupError):
                os.kill(pid, signal.SIGKILL)
        os.close(self._r)
        _, status = os.waitpid(pid, 0)
        if self._thaw:
            gc.unfreeze()
        return status

    def cancel(self) -> None:
        """The build failed before `join`: kill and reap the child (its check's result is dropped)."""
        if self.pid is not None:
            self._reap(kill=True)

    def _collect(self) -> Optional[dict]:
        """The child's report, or None when the child did not end cleanly or in `JOIN_TIMEOUT_S`."""
        chunks = []
        deadline = time.monotonic() + JOIN_TIMEOUT_S
        while True:
            left = deadline - time.monotonic()
            if left <= 0 or not select.select([self._r], [], [], left)[0]:
                print(f"  (forked check: no answer in {JOIN_TIMEOUT_S:.0f} s; killed, run in place)", file=sys.stderr)
                self._reap(kill=True)
                return None
            b = os.read(self._r, 1 << 16)
            if not b:
                break
            chunks.append(b)
        status = self._reap(kill=False)
        if not (os.WIFEXITED(status) and os.WEXITSTATUS(status) == 0):
            return None
        try:
            return json.loads(b"".join(chunks).decode("utf-8"))
        except ValueError:
            return None

    def join(self) -> None:
        """Wait for the child; print what the check printed; re-raise its SystemExit. A child that did not end cleanly,
        or none at all: run the check here."""
        rep = self._collect() if self.pid is not None else None
        if rep is None:
            self.fn()
            return
        sys.stdout.write(rep["out"])
        sys.stdout.flush()
        if rep["kind"] == "exit":
            raise SystemExit(rep["code"])
