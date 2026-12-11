"""(T1493 step 3) `scripts/secrets_scan.py`: each pattern hits, a value is never printed, a clean diff passes.
The fixtures are built from pieces so this file never holds a token itself (the scan would flag its own push)."""
from __future__ import annotations

import importlib.util
import io
import subprocess
import sys
from pathlib import Path

import pytest

from pipeline.common.curated import REPO_ROOT

ROOT = Path(REPO_ROOT)
spec = importlib.util.spec_from_file_location("secrets_scan", ROOT / "scripts" / "secrets_scan.py")
SS = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = SS
spec.loader.exec_module(SS)

CASES = {
    "private key header": "-----BEGIN " + "RSA PRIVATE KEY-----",
    "AWS access key id": "id = AK" + "IA" + "ABCDEFGHIJKLMNOP",
    "R2 access key id": 'R2_ACCESS_KEY_ID = "' + "0123456789abcdef" * 2 + '"',
    "R2 access key id (64 hex)": 'R2_SECRET_ACCESS_KEY="' + "0123456789abcdef" * 4 + '"',
    "GitHub fine-grained token": "github" + "_pat_" + "A1b2C3d4E5" * 3 + "_x",
    "Anthropic API key": "sk" + "-ant-" + "api03-" + "Zz9" * 10,
    "GitHub token": "token gh" + "p_" + "a1B2" * 9,
    "Mapbox secret token": "sk." + "eyJ1" + "x" * 20 + "." + "y" * 12,
    "REPORT_SALT / CONFIRM_PROD assignment": "REPORT_SALT=" + "hunter2value",
}


def _diff(line: str, path: str = "x/y.txt") -> str:
    return f"diff --git a/{path} b/{path}\n--- a/{path}\n+++ b/{path}\n@@ -0,0 +7,2 @@\n+ok line\n+{line}\n"


def _name(case: str) -> str:
    return case.split(" (")[0] if case.startswith("R2 access key id (") else case


@pytest.mark.parametrize("name", CASES)
def test_each_pattern_hits_at_its_file_and_line(name):
    assert SS.scan_diff(_diff(CASES[name])) == [("x/y.txt", 8, _name(name))]


@pytest.mark.parametrize("name", CASES)
def test_a_hit_prints_the_place_and_never_the_value(name, capsys):
    rc = SS.main(["--stdin"], stdin=io.StringIO(_diff(CASES[name])))
    err = capsys.readouterr()
    assert rc == 1 and "x/y.txt:8" in err.err and _name(name) in err.err
    secret = CASES[name].split("=")[-1].strip(' "') if "=" in CASES[name] else CASES[name]
    assert secret not in err.err + err.out


def test_a_clean_diff_passes_and_only_added_lines_count():
    clean = _diff("CONFIRM_PROD=<r-id> deploy/prod/x.sh  # a command line, not an assignment")
    assert SS.scan_diff(clean) == []
    removed = f"+++ b/f\n@@ -1 +1,0 @@\n-{CASES['GitHub token']}\n"
    assert SS.scan_diff(removed) == []
    assert SS.main(["--stdin"], stdin=io.StringIO(clean)) == 0


def test_a_range_reads_the_added_lines_of_a_real_diff(tmp_path, monkeypatch):
    git = ["git", "-c", "user.email=t@t", "-c", "user.name=t"]

    def run(*a):
        return subprocess.run([*git, *a], cwd=tmp_path, check=True, capture_output=True, text=True).stdout.strip()
    run("init", "-q")
    (tmp_path / "a.txt").write_text("fine\n")
    run("add", ".")
    run("commit", "-qm", "one")
    base = run("rev-parse", "HEAD")
    (tmp_path / "a.txt").write_text("fine\n" + CASES["GitHub token"] + "\n")
    run("commit", "-qam", "two")
    monkeypatch.setattr(SS, "ROOT", tmp_path)
    assert SS.main(["--range", f"{base}..HEAD"]) == 1
    assert SS.main(["--range", f"{base}..{base}"]) == 0


def test_nothing_to_scan_or_a_git_failure_is_never_a_pass(tmp_path, monkeypatch):
    assert SS.main([]) == 2
    monkeypatch.setattr(SS, "ROOT", tmp_path)
    assert SS.main(["--range", "nope..nada"]) == 2


def test_a_trailing_comment_does_not_hide_a_salt_and_a_command_line_is_still_clean():
    assert [h[2] for h in SS.scan_diff(_diff("REPORT_SALT=hunter2value  # the prod one"))] == [
        "REPORT_SALT / CONFIRM_PROD assignment"]
    assert SS.scan_diff(_diff("CONFIRM_PROD=canifishthis.ca deploy/prod/site.sh  # prod")) == []


def test_an_added_line_that_looks_like_a_file_header_is_still_scanned_and_keeps_the_path():
    """A diff line `+++ x` inside a hunk is the added line `++ x`. Mutation: header test without the hunk state."""
    diff = _diff("++ " + CASES["GitHub token"])
    assert SS.scan_diff(diff) == [("x/y.txt", 8, "GitHub token")]
    diff += "diff --git a/other.txt b/other.txt\n--- a/other.txt\n+++ b/other.txt\n@@ -0,0 +1 @@\n+" + CASES["Anthropic API key"] + "\n"
    assert SS.scan_diff(diff)[-1] == ("other.txt", 1, "Anthropic API key")


def test_a_secret_added_then_removed_in_one_push_is_still_flagged(tmp_path, monkeypatch):
    git = ["git", "-c", "user.email=t@t", "-c", "user.name=t"]

    def run(*a):
        return subprocess.run([*git, *a], cwd=tmp_path, check=True, capture_output=True, text=True).stdout.strip()
    run("init", "-q")
    (tmp_path / "a.txt").write_text("fine\n")
    run("add", ".")
    run("commit", "-qm", "one")
    base = run("rev-parse", "HEAD")
    (tmp_path / "a.txt").write_text("fine\n" + CASES["GitHub token"] + "\n")
    run("commit", "-qam", "adds")
    (tmp_path / "a.txt").write_text("fine\n")
    run("commit", "-qam", "removes")
    assert run("diff", "--stat", base, "HEAD") == ""          # the net diff is empty: only the history holds it
    monkeypatch.setattr(SS, "ROOT", tmp_path)
    assert SS.main(["--range", f"{base}..HEAD"]) == 1
