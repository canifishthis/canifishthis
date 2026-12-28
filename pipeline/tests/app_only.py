"""WHICH PIPELINE TESTS READ `app/` (T1493). A pull request that changes only `app/` runs only those test files
(`pytest --app-only`, chosen by scripts/ci_paths.py `scope`); every other run runs them all. A pytest plugin, registered by the
repo-root `conftest.py`, so the list below is held to the truth by every full run, whoever starts it.

THE LIST is `app_only.json` beside this file: the test files that may touch `app/`. A file it does not name is
APP-FREE: an app-only change does not run it, so it may not depend on `app/` at all.

THE GUARD. While a no-data test of an app-free file runs, and while its module is imported, an audit hook (PEP 578, as
in machine_state.py) refuses, and the test fails naming what it did,
  * an open, a listing (`glob`, `rglob`, `os.walk`: a scanner of the whole repo reads app/ too) or an sqlite connect under `app/`;
  * a child process that can see the repo (its working folder, an argument or its PYTHONPATH is inside it): what it reads
    is not visible here;
  * a symlink to `app/` or to the repo: a read through it would carry another path.
The fix it names is to add the file to the list: `python -m pipeline.tests.app_only --add <test file>`. A new test that
reads app/ comes with a pipeline change, so the full run that meets it first is its own pull request's.

APP-FREE FILES COME FIRST, imported and run. A module that reads app/ once and keeps the answer (at import, or in an
lru_cache) would hide the read from a later test file in the same process, so the app-free files are collected and run before
the listed ones, and xdist is told to keep that order.

KNOWN LIMITS, not refused: an `exists()` / `stat` probe (no audit event), native code (GDAL, PROJ), a `multiprocessing` spawn pool.
When the list was made the whole tier was run with app/ taken away and every file that failed was listed, and the
second review found no such probe in the rest; a new one is not seen. A push to a release branch, and any change
outside app/, still runs every test.
"""
from __future__ import annotations

import json
import os
import sys
import threading
from functools import lru_cache
from pathlib import Path

import pytest

from pipeline.tests import smoke

ROOT = Path(__file__).resolve().parents[2]
LIST = Path(__file__).with_name("app_only.json")
ABOUT = ("The pipeline test files that may read app/ or start a child process that sees the repo: all that an app-only "
         "change runs. Held by pipeline/tests/app_only.py; add one: python -m pipeline.tests.app_only --add <file>")
#: scanned for the repo's path in a child's environment (the others, PWD and PATH, name it without the child reading it)
_ENV = "PYTHONPATH"
#: the system's font listers matplotlib runs once on a machine with no font cache (Linux, macOS): they read no working folder,
#: and which test file starts them is whichever imports matplotlib first
_FONT_LISTS = frozenset({"fc-list", "system_profiler"})
_FILES = frozenset({"open", "os.listdir", "os.scandir", "sqlite3.connect", "os.symlink"})
_CHILD = frozenset({"subprocess.Popen", "os.posix_spawn", "os.exec", "os.system"})


@lru_cache(maxsize=None)
def readers(path: Path = LIST) -> frozenset[str]:
    return frozenset(json.loads(path.read_text(encoding="utf-8"))["files"])


class _State:
    def __init__(self) -> None:
        self.on = False                  # the hook is in (once per process: it cannot be taken out)
        self.where: str | None = None    # the app-free test (or module) running now
        self.found: list[str] = []
        self.root = str(ROOT)
        self.local = threading.local()


STATE = _State()


def _inside(path: str, base: str) -> bool:
    return path == base or path.startswith(base + os.sep)


def _text(a) -> str | None:
    if a is None or isinstance(a, int):
        return None
    try:
        return os.fsdecode(os.fspath(a))
    except TypeError:
        return None


def offence(event: str, args: tuple, root: str) -> str | None:
    """What this audit event does that an app-free test may not, or None."""
    if event in _FILES:
        s = _text(args[0] if args else None)
        if s is None:
            return None
        if event == "sqlite3.connect" and s.startswith("file:"):
            s = s[5:].split("?", 1)[0]
        path = os.path.abspath(s)
        if event == "os.symlink" and path == root:
            return "links to the repo (os.symlink)"
        return f"touches {os.path.relpath(path, root)} ({event})" if _inside(path, os.path.join(root, "app")) else None
    if event not in _CHILD:
        return None
    argv = args[1] if event != "os.system" else [args[0]]
    argv = [t for t in map(_text, [argv] if isinstance(argv, (str, bytes)) else argv or []) if t is not None]
    cwd = _text(args[2]) if event == "subprocess.Popen" and len(args) > 2 else None
    said = " ".join(argv)[:120]
    if argv and argv[0] in _FONT_LISTS and not any(root in t for t in argv):
        return None
    if _inside(os.path.abspath(cwd or os.getcwd()), root):
        return f"starts a child process inside the repo: {said}"
    # an interpreter kept in the repo (.venv) is a tool, not the repo's text
    if any(root in t for t in argv if not t.startswith(os.path.join(root, ".venv") + os.sep)):
        return f"starts a child process that names the repo: {said}"
    env = args[3] if event == "subprocess.Popen" and len(args) > 3 else None
    if root in str((os.environ if env is None else env).get(_ENV, "")).split(os.pathsep):
        return f"starts a child process with the repo on its {_ENV}: {said}"
    return None


def _hook(event: str, args: tuple) -> None:
    if STATE.where is None or (event not in _FILES and event not in _CHILD) or getattr(STATE.local, "busy", False):
        return
    STATE.local.busy = True
    try:
        what = offence(event, args, STATE.root)
        if what is None or STATE.where is None:
            return
        msg = (f"{STATE.where} {what}. An app-only change does not run this file, so it may not depend on app/. Fix: "
               f"python -m pipeline.tests.app_only --add {STATE.where.split('::')[0]}   (T1493, pipeline/tests/app_only.py)")
        if msg not in STATE.found:
            STATE.found.append(msg)
        raise pytest.fail.Exception(msg, pytrace=True)
    finally:
        STATE.local.busy = False


def _rel(path: Path, config) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return path.as_posix()


# -------------------------------------------------------------------------------------------------------- the plugin
def pytest_addoption(parser):
    parser.addoption("--app-only", action="store_true",
                     help="(T1493) only the test files that may read app/ (pipeline/tests/app_only.json): a change to app/ alone")


def pytest_configure(config):
    if hasattr(config.option, "loadscopereorder"):       # xdist: keep this order (app-free first), not longest first
        config.option.loadscopereorder = False
    if config.args_source is config.ArgsSource.TESTPATHS:
        config.args.sort(key=lambda a: _holds_listed(ROOT / a))
    if not STATE.on:
        STATE.on = True
        sys.addaudithook(_hook)


def pytest_ignore_collect(collection_path, config):
    if not config.getoption("--app-only") or not (collection_path.name.startswith("test_") and collection_path.suffix == ".py"):
        return None
    return None if _rel(collection_path, config) in readers() else True


@pytest.hookimpl(trylast=True)
def pytest_collection_modifyitems(config, items):
    listed = readers()
    items.sort(key=lambda i: _rel(i.path, config) in listed)       # stable: each half keeps its order


def _holds_listed(path: Path) -> bool:
    """a listed test file, or a folder with one below it"""
    s = path.as_posix()
    return any((r := (ROOT / f).as_posix()) == s or r.startswith(s + "/") for f in readers())


@pytest.hookimpl(wrapper=True)
def pytest_make_collect_report(collector):
    if isinstance(collector, pytest.Directory):            # app-free files are imported before the listed ones
        report = yield
        if report.passed:
            report.result.sort(key=lambda node: _holds_listed(node.path))
        return report
    if not isinstance(collector, pytest.Module) or not _guarded(_rel(collector.path, collector.config)):
        return (yield)
    STATE.where, STATE.found = _rel(collector.path, collector.config), []
    try:
        report = yield
    finally:
        STATE.where = None
    return _fail(report)


def _guarded(rel: str) -> bool:
    return not os.path.isabs(rel) and rel not in readers()


@pytest.hookimpl(wrapper=True)
def pytest_runtest_protocol(item, nextitem):
    if _guarded(_rel(item.path, item.config)) and not smoke.needs_data(item):
        STATE.where, STATE.found = item.nodeid, []
    try:
        return (yield)
    finally:
        STATE.where = None


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item, call):
    report = yield
    return _fail(report) if STATE.where == item.nodeid else report


def _fail(report):
    """A refusal the code under test swallowed still fails the test, saying why."""
    msg, STATE.found = "\n".join(STATE.found), []
    if msg and report.passed:
        report.outcome, report.longrepr = "failed", msg
    return report


def write(files, path: Path = LIST) -> None:
    path.write_text(json.dumps({"_about": ABOUT, "files": sorted(files)}, indent=1) + "\n", encoding="utf-8")


def main(argv: list[str]) -> int:
    if argv[:1] != ["--add"] or len(argv) < 2 or not all((ROOT / a).is_file() for a in argv[1:]):
        print("usage: python -m pipeline.tests.app_only --add <pipeline/tests/test_x.py>...", file=sys.stderr)
        return 2
    write(readers() | set(argv[1:]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
