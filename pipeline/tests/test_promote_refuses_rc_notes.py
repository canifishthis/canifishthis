"""(T1493 lane L, owner 2026-12-10: "Internal only, plain words") `make rc`'s what-to-test list is for Play internal and TestFlight
internal. A promote to closed testing refuses it and names the file; it needs a notes file the owner approved."""
from __future__ import annotations

import importlib.util
import subprocess
import sys
import types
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


def test_a_direct_upload_with_the_rc_list_refuses_too(tmp_path):
    f = tmp_path / "what-to-test.txt"
    f.write_bytes(b"\xef\xbb\xbf" + RC.encode())       # with a BOM: still found
    aab, m = tmp_path / "a.aab", tmp_path / "m.txt"
    aab.write_bytes(b"x"); m.write_bytes(b"x")
    r = subprocess.run([sys.executable, str(SCRIPT), "--aab", str(aab), "--mapping", str(m), "--package", "p", "--track", "alpha",
                        "--notes-file", str(f), "--key", str(tmp_path / "no-key.json")], capture_output=True, text=True)
    assert r.returncode != 0 and str(f) in r.stderr and "internal what-to-test list" in r.stderr
    assert "no service-account key" not in r.stderr


class _R:
    def __init__(self, body=None, status=200):
        self.status_code, self._b, self.content, self.text = status, body or {}, b"x", ""

    def json(self):
        return self._b


class _Session:
    """A fake Play: the source track holds the rc list as its en-US notes; records every call."""
    def __init__(self, notes):
        self.notes, self.calls = notes, []

    def post(self, url, **kw):
        self.calls.append(("POST", url)); return _R({"id": "e1"})

    def delete(self, url, **kw):
        self.calls.append(("DELETE", url)); return _R()

    def put(self, url, json=None, **kw):
        self.calls.append(("PUT", url)); return _R()

    def get(self, url, **kw):
        self.calls.append(("GET", url))
        return _R({"releases": [{"versionCodes": ["51"], "releaseNotes": [{"language": "en-US", "text": self.notes}]}]})


def _promote(monkeypatch, tmp_path, session, track):
    # stand-in Google libraries, as test_play_upload does (CI's pipeline venv has no google-auth; a skip is not allowed)
    sa = types.SimpleNamespace(Credentials=types.SimpleNamespace(from_service_account_file=lambda *a, **k: object()))
    fakes = {"google": types.ModuleType("google"), "google.auth": types.ModuleType("google.auth"),
             "google.auth.transport": types.ModuleType("google.auth.transport"),
             "google.auth.transport.requests": types.SimpleNamespace(AuthorizedSession=lambda creds: session),
             "google.oauth2": types.SimpleNamespace(service_account=sa), "google.oauth2.service_account": sa}
    for name, m in fakes.items():
        monkeypatch.setitem(sys.modules, name, m)
    key = tmp_path / "k.json"; key.write_text("{}")
    monkeypatch.setattr(sys, "argv", ["play-upload.py", "--package", "p", "--promote", "51", "--track", track, "--key", str(key)])
    PU.main()


def test_a_promote_without_a_notes_file_refuses_the_notes_taken_from_the_source_track(monkeypatch, tmp_path):
    s = _Session(RC)
    with pytest.raises(SystemExit, match=r"pass --notes-file <a file the owner approved>"):
        _promote(monkeypatch, tmp_path, s, "alpha")
    assert not [c for c in s.calls if c[0] == "PUT"] and any(c[0] == "DELETE" for c in s.calls)   # edit dropped, nothing set
    ok_s = _Session("Version 0.12.0 (51)\n- Spots show parking")
    _promote(monkeypatch, tmp_path, ok_s, "alpha")                                       # ordinary notes still promote
    assert any(c[0] == "PUT" for c in ok_s.calls)
