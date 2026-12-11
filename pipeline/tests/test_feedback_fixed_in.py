"""(T1493 step 8) feedback-log "Fixed in" from the tag (pipeline/feedback_fixed_in.py)."""
from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

from pipeline import feedback_fixed_in as ff

HEAD = "| ID | Date | Channel | Tester | Version | Summary | Ticket | Status | Fixed in |\n|---|---|---|---|---|---|---|---|---|\n"


def row(i: str, ticket: str, status: str, fixed: str) -> str:
    return f"| {i} | 2026-12-01 | in person | T-1 | 0.11.0 | Summary of {i} | {ticket} | {status} | {fixed} |\n"


ROWS = [
    row("F01", "T1", "fixed in main, shipping in 0.12.0", "0.12.0 (pending)"),       # closed: set
    row("F02", "T2, T3", "in progress", ""),                                          # both closed: set
    row("F03", "T2, T4", "in progress", ""),                                          # one open: listed
    row("F04", "T1426 #1", "fixed in main", "0.12.0 (pending)"),                      # sub-item: listed
    row("F05", "T5", "declined: no", "—"),                                            # declined: listed
    row("F06", "T6", "fixed", "0.11.0"),                                              # older value: silent
    row("F07", "T4", "open", "—"),                                                    # open ticket: silent
    row("F08", "T7", "fixed, owner read pending", "0.12.0 (pending, in rc.1)"),       # archived (closed.tsv)
    row("F09", "T8", "in progress", "feeds worker 2026-12-08"),                       # other value: silent
]


def _git(repo: Path, *a: str) -> None:
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=repo, check=True, capture_output=True)


def _ticket(repo: Path, n: int, status: str) -> None:
    (repo / "tickets" / f"T{n}-slug.md").write_text(f"# T{n} x\n\nStatus: {status} — abc\n")


@pytest.fixture()
def repo(tmp_path: Path) -> Path:
    r = tmp_path / "repo"
    (r / "tickets").mkdir(parents=True)
    (r / "docs" / "play-production-access").mkdir(parents=True)
    _git(r, "init", "-q", "-b", "main")
    for n in (1, 2, 3, 5, 8):
        _ticket(r, n, "DONE" if n != 8 else "IN PROGRESS")
    _ticket(r, 4, "OPEN")
    (r / "tickets" / "closed.tsv").write_text("T7\tarchived\tDONE\tabc\n")
    (r / ff.LOG).write_text("# log\n\n" + HEAD + "".join(ROWS) + "\nThe end.\n")
    _git(r, "add", "-A")
    _git(r, "commit", "-q", "-m", "x")
    _git(r, "tag", "v0.12.0-rc.2")
    _ticket(r, 4, "DONE")                      # closed only AFTER the tag: must not count at it
    _git(r, "add", "-A")
    _git(r, "commit", "-q", "-m", "y")
    _git(r, "tag", "v0.12.0")
    return r


def _cells(repo: Path, i: str) -> list[str]:
    line = next(l for l in (repo / ff.LOG).read_text().splitlines() if l.startswith(f"| {i} "))
    return [c.strip() for c in line.split("|")[1:-1]]


def test_rc_tag_sets_pending_in_rc(repo: Path) -> None:
    changed, left = ff.apply("v0.12.0-rc.2", str(repo))
    assert [c.split(" ")[0] for c in changed] == ["F01", "F02"]
    assert _cells(repo, "F01")[7:] == ["fixed in main, shipping in 0.12.0", "0.12.0 (pending, in rc.2)"]
    assert _cells(repo, "F02")[7:] == ["in progress", "0.12.0 (pending, in rc.2)"]     # status untouched on an rc
    assert _cells(repo, "F08")[8] == "0.12.0 (pending, in rc.1)"                       # an earlier rc stays
    assert _cells(repo, "F03")[8] == "" and _cells(repo, "F07")[8] == "—"              # T4 was open at the tag


def test_undecidable_rows_listed_and_untouched(repo: Path) -> None:
    before = (repo / ff.LOG).read_text()
    changed, left = ff.apply("v0.12.0-rc.2", str(repo))
    assert sorted(x.split(" ")[0] for x in left) == ["F03", "F04", "F05"]
    after = (repo / ff.LOG).read_text().splitlines()
    for old, new in zip(before.splitlines(), after):
        if old.startswith("| F") and old.split(" | ")[0] not in ("| F01", "| F02"):
            assert old == new
    assert len(after) == len(before.splitlines())
    assert after[-1] == "The end."


def test_changed_row_differs_only_in_its_two_cells(repo: Path) -> None:
    before = next(l for l in (repo / ff.LOG).read_text().splitlines() if l.startswith("| F02 "))
    ff.apply("v0.12.0-rc.2", str(repo))
    after = next(l for l in (repo / ff.LOG).read_text().splitlines() if l.startswith("| F02 "))
    b, a = before.split(" | "), after.split(" | ")
    assert b[:7] == a[:7] and len(a) == len(b) == 9
    assert a[7] == b[7] and a[8] == "0.12.0 (pending, in rc.2) |"


def test_release_tag_sets_version_and_status_fixed(repo: Path) -> None:
    ff.apply("v0.12.0", str(repo))
    assert _cells(repo, "F01")[7:] == ["fixed", "0.12.0"]
    assert _cells(repo, "F02")[7:] == ["fixed", "0.12.0"]
    assert _cells(repo, "F08")[7:] == ["fixed, owner read pending", "0.12.0"]          # owner's status word stays
    assert _cells(repo, "F07")[7:] == ["fixed", "0.12.0"]                              # T4 closed by the release tag
    assert _cells(repo, "F05")[7:] == ["declined: no", "—"]
    assert _cells(repo, "F06")[7:] == ["fixed", "0.11.0"]
    assert _cells(repo, "F09")[8] == "feeds worker 2026-12-08"
    assert _cells(repo, "F03")[7:] == ["fixed", "0.12.0"]                              # T2 and T4 both closed now


def test_rerun_changes_nothing_and_dry_run_writes_nothing(repo: Path) -> None:
    path = repo / ff.LOG
    start = path.read_text()
    changed, _ = ff.apply("v0.12.0-rc.2", str(repo), dry=True)
    assert changed and path.read_text() == start
    ff.apply("v0.12.0-rc.2", str(repo))
    once = path.read_text()
    changed, _ = ff.apply("v0.12.0-rc.2", str(repo))
    assert changed == [] and path.read_text() == once
    ff.apply("v0.12.0", str(repo))
    twice = path.read_text()
    assert ff.apply("v0.12.0", str(repo))[0] == [] and path.read_text() == twice


def test_bad_tag_refused(repo: Path) -> None:
    with pytest.raises(SystemExit):
        ff.apply("data/r-abc", str(repo))
