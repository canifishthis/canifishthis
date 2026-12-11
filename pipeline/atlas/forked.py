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
own removes the trace directory at its exit)."""
from __future__ import annotations

import contextlib
import io
import json
import os
import sys
from typing import Callable, Optional

#: False runs every check in place (no child): the build as it was before A5
FORK = True


class Forked:
    """`fn()` started in a forked child (or deferred to `join` when it cannot fork)."""

    def __init__(self, fn: Callable[[], object], fork: Optional[bool] = None):
        self.fn = fn
        self.pid: Optional[int] = None
        self._r: Optional[int] = None
        if not (FORK if fork is None else fork) or not hasattr(os, "fork"):
            return
        sys.stdout.flush()                       # nothing buffered is written twice (once by each process)
        sys.stderr.flush()
        r, w = os.pipe()
        try:
            pid = os.fork()
        except OSError:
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

    def _collect(self) -> Optional[dict]:
        """The child's report, or None when the child did not end cleanly."""
        chunks = []
        while True:
            b = os.read(self._r, 1 << 16)
            if not b:
                break
            chunks.append(b)
        os.close(self._r)
        _, status = os.waitpid(self.pid, 0)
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
        self.pid = None
        if rep is None:
            self.fn()
            return
        sys.stdout.write(rep["out"])
        sys.stdout.flush()
        if rep["kind"] == "exit":
            raise SystemExit(rep["code"])
