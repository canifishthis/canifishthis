"""(T1493 A5) `atlas.forked.Forked`: a check run in a forked child ends as it would have in place — its files, its
words (printed at `join`), its SystemExit; anything else and the parent runs it itself."""
from __future__ import annotations

import os
import signal

import pytest

from pipeline.atlas import forked
from pipeline.atlas.forked import Forked


def _check(out_dir, fail=None):
    def fn():
        (out_dir / "gate.json").write_text('{"ok": 1}\n')
        print("  gate: 3 area(s) pass")
        if fail is not None:
            raise SystemExit(fail)
    return fn


@pytest.mark.parametrize("fork", [True, False])
def test_pass_prints_at_join_and_writes(tmp_path, capfd, fork):
    f = Forked(_check(tmp_path), fork=fork)
    if fork:
        assert f.pid is not None
    f.join()
    assert capfd.readouterr().out.count("gate: 3 area(s) pass") == 1
    assert (tmp_path / "gate.json").read_text() == '{"ok": 1}\n'


@pytest.mark.parametrize("code", ["atlas build: area-cut gate — G1 2", 3])
def test_systemexit_comes_back_at_join(tmp_path, capfd, code):
    f = Forked(_check(tmp_path, fail=code), fork=True)
    with pytest.raises(SystemExit) as e:
        f.join()
    assert e.value.code == code
    assert capfd.readouterr().out.count("gate: 3 area(s) pass") == 1


def test_the_child_sees_the_state_at_the_fork(tmp_path):
    state = {"n": 1}
    f = Forked(lambda: (tmp_path / "n").write_text(str(state["n"])), fork=True)
    state["n"] = 2                                     # the parent goes on changing what the check read
    f.join()
    assert (tmp_path / "n").read_text() == "1"


def test_another_exception_runs_the_check_here(tmp_path):
    pid = os.getpid()
    calls = []

    def fn():
        if os.getpid() != pid:
            raise RuntimeError("child broke")
        calls.append("parent")
        raise ValueError("the check's own error")
    f = Forked(fn, fork=True)
    with pytest.raises(ValueError, match="the check's own error"):
        f.join()
    assert calls == ["parent"]


def test_a_killed_child_runs_the_check_here(tmp_path, capfd):
    pid = os.getpid()

    def fn():
        if os.getpid() != pid:
            os.kill(os.getpid(), signal.SIGKILL)
        print("ran in the parent")
    Forked(fn, fork=True).join()
    assert "ran in the parent" in capfd.readouterr().out


def test_fork_off_runs_at_join(tmp_path, monkeypatch, capfd):
    monkeypatch.setattr(forked, "FORK", False)
    f = Forked(_check(tmp_path))
    assert f.pid is None and not (tmp_path / "gate.json").exists()
    f.join()
    assert (tmp_path / "gate.json").exists()


def test_large_output_does_not_block(tmp_path, capfd):
    Forked(lambda: print("x" * 500_000), fork=True).join()
    assert len(capfd.readouterr().out) == 500_001


def test_a_hung_child_is_killed_and_run_here(tmp_path, monkeypatch, capfd):
    """(second review) a child that never answers: killed after JOIN_TIMEOUT_S, the check runs in the parent."""
    import time
    monkeypatch.setattr(forked, "JOIN_TIMEOUT_S", 1.0)
    calls = []

    def fn():
        if os.getpid() != parent:
            time.sleep(60)
        calls.append(1)
        print("  gate: ran")
    parent = os.getpid()
    f = Forked(fn, fork=True)
    pid = f.pid
    t = time.monotonic()
    f.join()
    assert time.monotonic() - t < 10
    assert calls == [1]
    assert "gate: ran" in capfd.readouterr().out
    with pytest.raises(ChildProcessError):
        os.waitpid(pid, os.WNOHANG)


def test_cancel_kills_and_reaps_the_child(tmp_path):
    """(second review) the build failed before join: the child is gone and writes nothing after."""
    import time

    def fn():
        time.sleep(5)
        (tmp_path / "late.json").write_text("x")
    f = Forked(fn, fork=True)
    pid = f.pid
    f.cancel()
    assert f.pid is None
    with pytest.raises(ChildProcessError):
        os.waitpid(pid, os.WNOHANG)
    time.sleep(6)
    assert not (tmp_path / "late.json").exists()
    f.cancel()                                   # twice: nothing


def test_gc_is_frozen_only_while_the_child_runs(tmp_path):
    import gc
    gc.unfreeze()
    f = Forked(_check(tmp_path), fork=True)
    assert gc.get_freeze_count() > 0
    f.join()
    assert gc.get_freeze_count() == 0


@pytest.mark.parametrize("end", ["join", "cancel"])
def test_a_freeze_made_before_the_fork_stays(tmp_path, end):
    """(T1538) the atlas build freezes the collector once its graph is built; the A5 child's join or cancel leaves
    that freeze alone (unfreezing is the build's own step, at its end)."""
    import gc
    gc.unfreeze()
    gc.freeze()
    try:
        before = gc.get_freeze_count()
        f = Forked(_check(tmp_path), fork=True)
        getattr(f, end)()
        assert gc.get_freeze_count() >= before > 0
    finally:
        gc.unfreeze()
