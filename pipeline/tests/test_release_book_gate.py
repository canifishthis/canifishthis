"""(T2093) A RELEASE REFUSES A RULE BOOK THAT HAS NOT STARTED YET.

An app uses a release's rules from the moment it loads them, so the next book, released on March 25, would show the rules of
April 1 as today's. `deliver.release.book_gate` reads the first day off the cover of the PDF the release itself ships.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from datetime import date, datetime, timezone
from pathlib import Path

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.common.source_names import SYNOPSIS
from pipeline.common.synopsis_pages import default_pdf
from pipeline.deliver.release import book_gate as G

ROOT = Path(REPO_ROOT)
NEXT = "EFFECTIVE APRIL 1, 2027 THROUGH MARCH 31, 2029"


def _pdf(path: Path, words: str) -> None:
    import pikepdf
    pdf = pikepdf.new()
    page = pdf.add_blank_page()
    font = pikepdf.Dictionary(Type=pikepdf.Name.Font, Subtype=pikepdf.Name.Type1, BaseFont=pikepdf.Name.Helvetica)
    page.obj.Resources = pikepdf.Dictionary(Font=pikepdf.Dictionary(F1=font))
    page.obj.Contents = pdf.make_stream(f"BT /F1 12 Tf 40 400 Td ({words}) Tj ET".encode())
    pdf.save(path)


def _release(root: Path, words: str = NEXT) -> Path:
    """A release folder whose manifest names a book with `words` on its cover; the manifest's path."""
    (root / "synopsis").mkdir(parents=True)
    _pdf(root / "synopsis" / "book.pdf", words)
    m = root / "r-next" / "manifest.json"
    m.parent.mkdir()
    m.write_text(json.dumps({"data_release": "r-next", "synopsis": {"url": "synopsis/book.pdf"}}))
    return m


@pytest.mark.parametrize("day, refused", [("2027-03-25", True), ("2027-03-31", True), ("2027-04-01", False), ("2027-06-01", False)])
def test_the_next_book_is_refused_until_its_first_day(tmp_path, day, refused):
    got = G.problems(_release(tmp_path), date.fromisoformat(day))
    assert got == ([f"the {SYNOPSIS} of r-next starts on 2027-04-01 and today is {day} in B.C.: apps would show its rules as today's. "
                    "Release it to production on 2027-04-01 or later (docs/runbooks/annual-synopsis.md step 12)"] if refused else [])


@pytest.mark.parametrize("day, refused", [("2025-03-31", True), ("2025-04-01", False), ("2026-12-29", False), ("2027-03-31", False)])
def test_the_book_in_the_repo_is_accepted_from_its_own_first_day(tmp_path, day, refused):
    """The December 2026 print is a revision of the 2025-2027 book: its cover still says April 1, 2025."""
    m = _release(tmp_path)
    shutil.copy(default_pdf(), tmp_path / "synopsis" / "book.pdf")
    assert bool(G.problems(m, date.fromisoformat(day))) is refused


def test_the_day_is_british_columbias():
    """06:59 UTC on April 1 is still March 31 in B.C.; a minute later is April 1."""
    assert G.bc_day(datetime(2027, 4, 1, 6, 59, tzinfo=timezone.utc)) == date(2027, 3, 31)
    assert G.bc_day(datetime(2027, 4, 1, 7, 0, tzinfo=timezone.utc)) == date(2027, 4, 1)


@pytest.mark.parametrize("spoil, says", [
    (lambda m: m.write_text(json.dumps({"data_release": "r-next", "synopsis": None})), "names no book"),
    (lambda m: (m.parent.parent / "synopsis" / "book.pdf").unlink(), "not found"),
    (lambda m: _pdf(m.parent.parent / "synopsis" / "book.pdf", "no dates here"), "states no period"),
    (lambda m: (m.parent.parent / "synopsis" / "book.pdf").write_bytes(b"not a pdf"), "cannot tell"),
    (lambda m: m.write_text("{"), "cannot tell"),
])
def test_a_first_day_that_cannot_be_read_is_a_refusal_never_a_pass(tmp_path, spoil, says):
    m = _release(tmp_path)
    spoil(m)
    (got,) = G.problems(m, date(2030, 1, 1))
    assert got.startswith(f"cannot tell when the release's {SYNOPSIS} starts (") and says in got


@pytest.mark.parametrize("day, code", [(date(2027, 3, 31), 1), (date(2027, 4, 1), 0)])
def test_the_exit_code_the_upload_reads(tmp_path, monkeypatch, capsys, day, code):
    monkeypatch.setattr(G, "bc_day", lambda: day)
    assert G.main([str(_release(tmp_path))]) == code
    assert (f"upload: refused — the {SYNOPSIS} of r-next starts on 2027-04-01" in capsys.readouterr().err) is bool(code)


def _gate_block() -> str:
    """The production upload's own lines that ask the gate."""
    body = (ROOT / "deploy/prod/upload.sh").read_text()
    got = re.search(r"^if ! \.venv/bin/python -m pipeline\.deliver\.release\.book_gate .*?^fi$", body, re.M | re.S)
    assert got, "deploy/prod/upload.sh does not ask the book gate"
    first_copy = re.search(r"^\s*(?:cpr|cp_|rclone copy|rclone copyto) ", body, re.M)
    assert first_copy and got.start() < first_copy.start(), "asked before anything is sent"
    return got.group(0)


@pytest.mark.parametrize("bucket, gate, code", [("prod", 1, 1), ("prod", 0, 0), ("rehearsal", 1, 0), ("rehearsal", 0, 0)])
def test_the_production_upload_stops_on_it_and_a_rehearsal_only_says_so(tmp_path, bucket, gate, code):
    """A rehearsal bucket is read by no angler, so the steps after the gate can be rehearsed before the first day."""
    py = tmp_path / ".venv/bin/python"
    py.parent.mkdir(parents=True)
    py.write_text(f"#!/bin/bash\nexit {gate}\n")
    py.chmod(0o755)
    r = subprocess.run(["bash", "-c", f"set -euo pipefail\nPROD_BUCKET=prod BUCKET={bucket} M=m.json\n{_gate_block()}\necho went on"],
                       cwd=tmp_path, capture_output=True, text=True)
    assert (r.returncode, "went on" in r.stdout) == (code, not code)
    assert ("production would refuse this release" in r.stderr) is (bucket == "rehearsal" and gate == 1)


def test_the_yearly_steps_name_the_day():
    page = (ROOT / "docs/runbooks/annual-synopsis.md").read_text()
    assert "Production goes out on the new book's first day (April 1), never before" in page
