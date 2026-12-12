"""(T1530 P2) `bundle.forked_tables`: a bundle phase run in a forked child writes the same rows, under the same rowids,
into the same bytes as the phase run in place; its words come back at `join`, its SystemExit is raised there, a read of
a table it did not write stops it, and the build's coverage keeps its order. The mini chain's bundle (built with the
gauge tables forked) is held byte for byte to one built with them in place, and its recorded code set to that run's."""
from __future__ import annotations

import hashlib
import os
import sqlite3
import subprocess
import sys
from pathlib import Path

import pytest

from pipeline.deliver.bundle import forked_tables as FT
from pipeline.deliver.bundle.build import Coverage

SCHEMA = """
CREATE TABLE before_fork (k INTEGER PRIMARY KEY, v TEXT);
CREATE TABLE g (station TEXT PRIMARY KEY, x REAL, b BLOB) WITHOUT ROWID;
CREATE TABLE s (sid INTEGER, station TEXT, n REAL);
CREATE TABLE lake (item TEXT, station TEXT, PRIMARY KEY (item, station)) WITHOUT ROWID;
CREATE TABLE frame (a REAL, b REAL);
CREATE TABLE after_fork (k INTEGER PRIMARY KEY, v TEXT);
"""


def _phase(db, cov):
    print("     gauges: 3 stations")
    db.executemany("INSERT INTO g (station, x, b) VALUES (?,?,?)",
                   [("08MH001", 0.1 + 0.2, b"\x00\x01"), ("07ED001", 1e-17, None), ("08GA010", -0.0, b"")])
    cov.filled("g", 3)
    got = sorted(st for (st,) in db.execute("SELECT station FROM g WHERE x > 0"))      # its own table: answered
    db.executemany("INSERT INTO s VALUES (?,?,?)", ((i, st, i / 3) for i, st in enumerate(got * 40)))
    db.executemany("INSERT OR IGNORE INTO lake VALUES (?,?)", [("l:1", "08MH001"), ("l:1", "08MH001"), ("l:0", "x")])
    db.execute("INSERT INTO frame VALUES (?,?)", (1.5, 2.25))
    cov.filled("s", 80)
    cov.skip("chart", "no fetch")


def _db(path: Path) -> sqlite3.Connection:
    db = sqlite3.connect(path)
    db.execute("PRAGMA journal_mode = OFF")
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript(SCHEMA)
    db.executemany("INSERT INTO before_fork VALUES (?,?)", [(1, "a"), (2, "b")])
    return db


def _run(path: Path, fork, phase=_phase):
    db, cov = _db(path), Coverage()
    cov.filled("before_fork", 2)
    t = FT.ForkedTables(phase, SCHEMA, db, cov, fork=fork)
    db.executemany("INSERT INTO after_fork VALUES (?,?)", [(1, "c")])      # the parent goes on meanwhile
    cov.filled("after_fork", 1)
    t.join(db, cov)
    t.join(db, cov)                                                        # a second join does nothing
    db.commit()
    db.execute("VACUUM")
    db.close()
    return hashlib.sha256(path.read_bytes()).hexdigest(), cov


@pytest.mark.parametrize("how", ["fork", "refused"])
def test_the_forked_phase_writes_the_bytes_of_the_phase_in_place(tmp_path, capfd, monkeypatch, how):
    plain, cov0 = _run(tmp_path / "plain.sqlite", fork=False)
    capfd.readouterr()
    if how == "refused":                                       # no fork on this platform: run at `join`, same path
        monkeypatch.delattr(os, "fork")
    got, cov = _run(tmp_path / "forked.sqlite", fork=True)
    assert got == plain
    assert capfd.readouterr().out.count("gauges: 3 stations") == 1
    assert list(cov.rows.items()) == list(cov0.rows.items()) == [("before_fork", 2), ("g", 3), ("s", 80),
                                                                  ("after_fork", 1)]
    assert cov.skipped == cov0.skipped == {"chart": "no fetch"}


def test_the_rows_are_the_phases_own_in_order(tmp_path):
    rec = FT.record(_phase, SCHEMA)
    assert [(m, sql.split()[2] if "OR" not in sql else sql.split()[4]) for m, sql, _ in rec["writes"]] == [
        ("executemany", "g"), ("executemany", "s"), ("executemany", "lake"), ("execute", "frame")]
    assert rec["writes"][1][2][:2] == [(0, "07ED001", 0.0), (1, "08MH001", 1 / 3)]


def test_a_read_of_a_table_written_before_the_fork_stops_the_build(tmp_path):
    def reads_old(db, cov):
        db.execute("SELECT v FROM before_fork").fetchall()
    with pytest.raises(FT.ForkedPhaseError, match="before_fork"):
        _run(tmp_path / "x.sqlite", fork=True, phase=reads_old)


def test_a_statement_other_than_insert_stops_the_build(tmp_path):
    with pytest.raises(FT.ForkedPhaseError, match="only INSERTs"):
        _run(tmp_path / "x.sqlite", fork=True, phase=lambda db, cov: db.execute("DELETE FROM g"))


def test_the_phases_systemexit_comes_back_at_join(tmp_path, capfd):
    def fails(db, cov):
        print("     gauge match: refused")
        raise SystemExit("section_gauge: the gauge match file holds no stations")
    db, cov = _db(tmp_path / "x.sqlite"), Coverage()
    t = FT.ForkedTables(fails, SCHEMA, db, cov, fork=True)
    with pytest.raises(SystemExit, match="holds no stations"):
        t.join(db, cov)
    assert "gauge match: refused" in capfd.readouterr().out
    assert db.execute("SELECT COUNT(*) FROM g").fetchone() == (0,)


def test_a_failed_child_is_replaced_by_the_phase_here(tmp_path, capfd):
    parent = os.getpid()

    def dies_in_the_child(db, cov):
        if os.getpid() != parent:
            os._exit(9)
        _phase(db, cov)
    plain, _ = _run(tmp_path / "plain.sqlite", fork=False)
    got, _ = _run(tmp_path / "forked.sqlite", fork=True, phase=dies_in_the_child)
    assert got == plain


def test_a_failed_build_cancels_the_child(tmp_path):
    """`bundle.build`'s wrapper: the build raises before `join`, the child is killed and reaped."""
    import importlib
    import time
    B = importlib.import_module("pipeline.deliver.bundle.build")
    seen = {}

    def slow(db, cov):
        time.sleep(30)

    @B._cancels_forks
    def build(_forks=None):
        db, cov = _db(tmp_path / "x.sqlite"), Coverage()
        t = FT.ForkedTables(slow, SCHEMA, db, cov, fork=True)
        _forks.append(t)
        seen["pid"] = t._forked.pid
        raise SystemExit("access: tiles cut from another atlas")
    t0 = time.monotonic()
    with pytest.raises(SystemExit, match="another atlas"):
        build()
    assert time.monotonic() - t0 < 10
    with pytest.raises(ChildProcessError):
        os.waitpid(seen["pid"], os.WNOHANG)


# ------------------------------------------------------------------------------------------ the mini chain's bundle

def _bundle_in_place(tmp_path: Path, built: Path, trace: Path) -> Path:
    """The mini chain's bundle step again, the gauge tables in place (`FORK` False), under the recorder."""
    from pipeline.tools import mini_release as M
    from pipeline.common.curated import REPO_ROOT
    cmd = dict(M.stage_commands(built, built / "inputs"))["bundle"]
    out = tmp_path / "bundle.sqlite"
    cmd[cmd.index("--out") + 1] = str(out)
    prog = ("import sys; from pipeline.deliver.bundle import forked_tables as F; F.FORK = False; "
            "from pipeline.deliver.__main__ import entry; sys.argv = ['pipeline.deliver', *sys.argv[1:]]; "
            "raise SystemExit(entry())")
    i = cmd.index("pipeline.deliver")
    run = [sys.executable, "-c", prog, *cmd[i + 1:]]
    rc = subprocess.run(run, cwd=REPO_ROOT, env=dict(M._env(), PIPELINE_TRACE=str(trace)),
                        capture_output=True, text=True)
    assert rc.returncode == 0, rc.stdout[-3000:] + rc.stderr[-3000:]
    return out


def test_the_mini_bundle_is_the_bundle_built_in_place(tmp_path_factory, tmp_path):
    """The chain's bundle (the gauge tables forked) is byte-equal to the same step with them in place, it holds gauge
    rows, and the bundle step's recorded code and reads are the same set (the child's imports and reads reached the
    step's trace: the step cache keys on them)."""
    from pipeline.common import stepcache
    from pipeline.tests import mini_chain
    built = mini_chain.built(tmp_path_factory)
    forked = built / "deliver" / "bundle.sqlite"
    plain = _bundle_in_place(tmp_path, built, tmp_path / "trace")
    assert hashlib.sha256(plain.read_bytes()).digest() == hashlib.sha256(forked.read_bytes()).digest()
    with sqlite3.connect(f"file:{forked}?mode=ro", uri=True) as c:
        for t in ("gauge", "gauge_clim", "section_panel", "section_down", "basin_grid"):
            assert c.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] > 0, t
    a = stepcache.Trace(mini_chain.traces(tmp_path_factory) / "bundle")
    b = stepcache.Trace(tmp_path / "trace")
    assert a.modules == b.modules
    assert any(m.endswith("pipeline/gauges/consume/panels.py") for m in a.modules)
    assert a.packages == b.packages and a.config == b.config

    def mine(reads, out):
        return {k for k in reads if not k.startswith((str(out), str(out.resolve())))}
    assert mine(a.reads, built / "deliver") == mine(b.reads, tmp_path)
