"""(T1493) the list of test files an app-only change runs, and the guard that keeps it true (app_only.py)."""
from __future__ import annotations

import subprocess
import sys

import pytest

from pipeline.common.curated import REPO_ROOT as ROOT
from pipeline.tests import app_only as A
from pipeline.tests import shard


def test_the_list_names_real_test_files_once_in_order():
    listed = A.json.loads(A.LIST.read_text(encoding="utf-8"))
    assert listed["files"] == sorted(set(listed["files"])) and listed["_about"] == A.ABOUT
    assert set(listed["files"]) <= set(shard.universe(ROOT)), "a listed file is gone or renamed: edit app_only.json"
    assert "pipeline/tests/test_app_only.py" in listed["files"]


R = "/r"


@pytest.mark.parametrize("event,args,says", [
    ("open", ("/r/app/x.ts", "r", 0), "touches app/x.ts (open)"), ("os.scandir", ("/r/app",), "touches app (os.scandir)"),
    ("os.listdir", ("/r/app/tools",), "touches app/tools (os.listdir)"),
    ("sqlite3.connect", ("file:/r/app/a.db?mode=ro",), "touches app/a.db (sqlite3.connect)"),
    ("open", ("/r/application/x", "r", 0), None), ("open", ("/r/pipeline/x.py", "r", 0), None), ("open", (3, "r", 0), None),
    ("os.scandir", ("/r",), None),
    ("subprocess.Popen", ("fc-list", ["fc-list", "--help"], "/r", None), None),            # matplotlib's first import
    ("subprocess.Popen", ("fc-list", ["fc-list", "/r/app"], "/r", None), "starts a child process inside the repo: fc-list /r/app"),
    ("subprocess.Popen", ("git", ["git", "ls-files"], "/r/pipeline", None), "starts a child process inside the repo: git ls-files"),
    ("subprocess.Popen", ("git", ["git", "-C", "/r", "ls-files"], "/tmp", None), "starts a child process that names the repo: git -C /r ls-files"),
    ("subprocess.Popen", ("bash", ["bash", "/r/scripts/x.sh"], "/tmp", None), "starts a child process that names the repo: bash /r/scripts/x.sh"),
    ("subprocess.Popen", ("/r/.venv/bin/python", ["/r/.venv/bin/python", "-c", "1"], "/tmp", None), None),
    ("subprocess.Popen", ("python", ["python", "-c", "1"], "/tmp", {"PYTHONPATH": "/x:/r", "PWD": "/r"}),
     "starts a child process with the repo on its PYTHONPATH: python -c 1"),
    ("os.symlink", ("/r/app", "/tmp/a", -1), "touches app (os.symlink)"), ("os.symlink", ("/r", "/tmp/a", -1), "links to the repo (os.symlink)"),
    ("subprocess.Popen", ("ls", "ls /tmp", "/tmp", {"PWD": "/r"}), None)])
def test_what_an_app_free_test_may_not_do(event, args, says):
    assert A.offence(event, args, R) == says


FREE = '''
import subprocess
from pathlib import Path
ROOT = Path(__file__).parent

def test_reads(): (ROOT / "app/x.json").read_text()
def test_swallows():
    try: (ROOT / "app/x.json").read_text()
    except BaseException: pass
def test_scans(): assert not list(ROOT.rglob("*.zzz"))
def test_child(): subprocess.run(["git", "--version"], cwd=ROOT)
def test_clean(tmp_path): (tmp_path / "app").write_text("x")
'''
IMPORTS = '''
from pathlib import Path
T = (Path(__file__).parent / "app/x.json").read_text()
def test_a(): pass
'''


def _run(tmp_path, *args, **files):
    """pytest over a small repo of its own: app/x.json, `files`, and a list that names only test_listed.py"""
    (tmp_path / "app").mkdir(exist_ok=True)
    (tmp_path / "app/x.json").write_text("{}")
    (tmp_path / "list.json").write_text('{"files": ["test_listed.py"]}')
    (tmp_path / "pytest.ini").write_text("[pytest]\n")
    (tmp_path / "conftest.py").write_text(
        "from pathlib import Path\nfrom pipeline.tests import app_only as A\n"
        "A.ROOT = Path(__file__).parent\nA.STATE.root = str(A.ROOT)\nA.readers.__wrapped__.__defaults__ = (A.ROOT / 'list.json',)\n"
        "pytest_plugins = ('pipeline.tests.app_only',)\n")
    for name, text in files.items():
        (tmp_path / f"{name}.py").write_text(text)
    return subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "--basetemp", str(tmp_path.parent / "bt"),
                           *args], cwd=tmp_path, capture_output=True, text=True,
                          env={"PYTHONPATH": str(ROOT), "PATH": "/usr/bin:/bin"}).stdout


def test_the_guard_fails_an_unlisted_file_that_reads_app(tmp_path):
    """Mutation: drop the hook -> all pass; drop `_fail` -> test_swallows passes."""
    out = _run(tmp_path, test_free=FREE, test_listed=FREE)
    assert "4 failed, 6 passed" in out, out
    assert "python -m pipeline.tests.app_only --add test_free.py" in out and "--add test_listed.py" not in out


def test_the_guard_sees_a_read_while_the_module_is_imported(tmp_path):
    out = _run(tmp_path, test_free=IMPORTS, test_listed=IMPORTS)
    assert "1 error" in out and "test_free.py touches app/x.json (open)" in out, out


def test_a_module_a_listed_file_imported_first_does_not_hide_its_read(tmp_path):
    """The second review's case: `helper` reads app/ at import, and test_listed.py sorts before test_z_free.py. Mutation:
    drop the sort of the folder's report -> test_z_free.py passes."""
    out = _run(tmp_path, helper=IMPORTS.replace("def test_a(): pass", ""), test_listed="import helper\ndef test_a(): pass\n",
               test_z_free="import helper\ndef test_a(): pass\n")
    assert "1 error" in out and "test_z_free.py touches app/x.json (open)" in out, out


def test_app_only_runs_the_listed_files_alone(tmp_path):
    out = _run(tmp_path, "--app-only", test_free="def test_a(): assert 0\n", test_listed="def test_a(): pass\n")
    assert "1 passed" in out and "failed" not in out, out


def test_the_unlisted_files_run_first():
    """A cached read must be met by an app-free test, never hidden by a listed one that ran before it."""
    items = [type("I", (), {"path": ROOT / p, "n": i})() for i, p in enumerate(
        ["pipeline/tests/test_app_only.py", "pipeline/tests/a.py", "pipeline/tests/test_ci_paths.py", "pipeline/tests/b.py"])]
    A.pytest_collection_modifyitems(None, items)
    assert [i.path.name for i in items][:2] == ["a.py", "b.py"]
