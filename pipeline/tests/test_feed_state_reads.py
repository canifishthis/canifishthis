"""T994 #5 / #26: STORED FEED STATE THAT DOES NOT READ FAILS, NAMING THE FILE — never an empty state written back.

The owner-reminder dedupe (`notify.send_due`, the DFO feed's) read its sent keys in a bare `except`, so a torn file re-sent
every reminder. Absent is still a first run. (The gauge feed's own stored files are the feeds worker's to read: T1790.)

THE CASES ARE SHARED (AGENTS 40): `app/workers/feeds/test/fixtures/state-reads.json`, read here and by the worker's twin
`app/workers/feeds/test/state-reads.test.ts`, so the two languages cannot each hold a copy that drifts.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from pipeline.gauges.feed import notify

FIXTURE = Path(__file__).resolve().parents[2] / "app" / "workers" / "feeds" / "test" / "fixtures" / "state-reads.json"
F = json.loads(FIXTURE.read_text(encoding="utf-8"))


def _store(path: Path, stored: str | None) -> None:
    if stored is not None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(stored, encoding="utf-8")


@pytest.mark.parametrize("case", F["notified"]["cases"], ids=lambda c: c["name"])
def test_the_reminder_dedupe_sends_nothing_on_a_state_that_does_not_read(tmp_path, capsys, case):
    out = tmp_path / "feeds"
    path = notify.state_path(out)
    _store(path, case["stored"])
    sent: list[str] = []
    got = notify.send_due(F["notified"]["notices"], out, url="https://ntfy.sh/x", sender=lambda u, t: sent.append(t))
    assert (got["sent"], got["failed"]) == (case["sent"], case["failed"])
    assert len(sent) == len(case["sent"])
    if "error" in case:
        assert case["error"] in got["error"]
        assert case["error"] in capsys.readouterr().err
        assert path.read_text(encoding="utf-8") == case["stored"]
    else:
        assert "error" not in got
        assert json.loads(path.read_text(encoding="utf-8"))["sent"] == case["recorded"]


def test_the_sent_keys_are_written_atomically(tmp_path, monkeypatch):
    """A crash mid-write leaves the old file whole (temp file + os.replace), never a torn one."""
    out = tmp_path / "feeds"
    calls: list[Path] = []
    real = notify.atomic_write
    monkeypatch.setattr(notify, "atomic_write", lambda p, t: (calls.append(Path(p)), real(p, t)))
    notify.send_due(F["notified"]["notices"][:1], out, url="u", sender=lambda u, t: None)
    assert calls == [notify.state_path(out)]


@pytest.mark.parametrize("case", F["notified"]["cases"], ids=lambda c: c["name"])
def test_the_checked_form_fails_the_run_on_a_state_that_does_not_read(tmp_path, capsys, case):
    """(review) An `error` nobody reads stopped the reminders for good with one printed line: every feed calls
    `send_due_checked`, which raises naming the file (the feed is already written); the worker's `sendDueChecked`."""
    out = tmp_path / "feeds"
    _store(notify.state_path(out), case["stored"])
    go = lambda: notify.send_due_checked(F["notified"]["notices"], out, url="u", sender=lambda u, t: None)   # noqa: E731
    if "error" in case:
        with pytest.raises(notify.NotifyStateError) as e:
            go()
        assert case["error"] in str(e.value) and "The feed was written" in str(e.value)
    else:
        assert go()["sent"] == case["sent"]


def test_every_feed_calls_the_checked_form():
    root = Path(__file__).resolve().parents[2]
    for f in ("pipeline/regs/dfo_salmon/live.py",):
        src = (root / f).read_text(encoding="utf-8")
        assert "send_due_checked(" in src, f
        assert ".send_due(" not in src, f
