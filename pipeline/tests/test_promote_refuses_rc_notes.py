"""(T1493 lane L, owner 2026-12-10: "Internal only, plain words") `make rc`'s what-to-test list is for Play internal and TestFlight
internal. A promote to closed testing refuses it and names the file; it needs a notes file the owner approved."""
from __future__ import annotations

import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "deploy/staging/play-upload.py"
spec = importlib.util.spec_from_file_location("play_upload", SCRIPT)
PU = importlib.util.module_from_spec(spec)
spec.loader.exec_module(PU)

RC = "What to test (since v0.11.0):\n- Spots show parking.\n"


def test_the_marker_is_the_one_rc_py_writes():
    from pipeline import rc
    assert rc.what_to_test(["feat(T1): a thing"], "v0.11.0").startswith(PU.RC_NOTES_HEAD)


@pytest.mark.parametrize("track", ["alpha", "beta", "production", "closed"])
def test_a_promote_past_internal_refuses_the_rc_list_naming_the_file(track, capsys):
    with pytest.raises(SystemExit, match=r"app/dist/rc/v1/what-to-test.txt is the rc's internal what-to-test list"):
        PU.refuse_rc_notes(track, "app/dist/rc/v1/what-to-test.txt", RC)
    with pytest.raises(SystemExit, match=r"pass --notes-file <a file the owner approved>"):
        PU.refuse_rc_notes(track, None, RC)


def test_internal_and_an_approved_file_pass():
    PU.refuse_rc_notes("internal", "x.txt", RC)                                       # make rc itself
    PU.refuse_rc_notes("alpha", "approved.txt", "Version 0.12.0: spots show parking.")  # the owner's words
    PU.refuse_rc_notes("alpha", None, "Version 0.12.0 (51)\n- Spots show parking")      # the changelog bullets build-apk sends


def test_the_command_refuses_before_any_play_call(tmp_path):
    f = tmp_path / "what-to-test.txt"
    f.write_text(RC)
    r = subprocess.run([sys.executable, str(SCRIPT), "--package", "p", "--promote", "51", "--track", "alpha",
                        "--notes-file", str(f), "--key", str(tmp_path / "no-key.json")], capture_output=True, text=True)
    assert r.returncode != 0 and str(f) in r.stderr and "internal what-to-test list" in r.stderr
    assert "no service-account key" not in r.stderr          # refused before Google was touched
    g = tmp_path / "gone.txt"
    r = subprocess.run([sys.executable, str(SCRIPT), "--package", "p", "--promote", "51", "--track", "alpha",
                        "--notes-file", str(g)], capture_output=True, text=True)
    assert r.returncode != 0 and f"no notes file at {g}" in r.stderr
