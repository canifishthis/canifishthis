"""Smoke tests for the dispatch fan-out loop — run with the real claude CLI stubbed out.

These exist because the loop shells out to `claude`, so it isn't otherwise unit-tested — and a missing
`as_completed` import once crashed the whole run AFTER the pool had queued every batch (the pool's
shutdown then drained them, burning credits). These assert the loop's control flow: happy path writes
run_state with all batches done; a CreditExhausted stops cleanly and cancels the rest.
"""

import json
from pathlib import Path

import pytest

import pipeline.regs.parsing.dispatch as d


def _work(tmp_path: Path, n_batches: int) -> Path:
    work = tmp_path / "parse"
    (work / "batches").mkdir(parents=True)
    for b in range(n_batches):
        (work / "batches" / f"batch_{b:03d}.prompt.txt").write_text("prompt", encoding="utf-8")
    (work / "manifest.json").write_text(json.dumps(
        {"batches": [{"id": b, "count": 1, "indices": [b]} for b in range(n_batches)]}), encoding="utf-8")
    return work


def test_dispatch_happy_path_writes_run_state(tmp_path, monkeypatch):
    work = _work(tmp_path, 3)

    def fake(prompt_path, response_path, **kw):            # stub the CLI: write a response, return rows
        response_path.parent.mkdir(parents=True, exist_ok=True)
        response_path.write_text("[]", encoding="utf-8")
        return []

    monkeypatch.setattr(d, "dispatch_prompt", fake)
    monkeypatch.setattr("sys.argv", ["dispatch", "--work-dir", str(work), "--concurrency", "2"])
    d.main()

    state = json.loads((work / "run_state.json").read_text())
    assert state["done"] == 3 and state["remaining"] == 0 and not state["credit_stop"]
    assert all(v["status"] == "done" for v in state["batches"].values())


def test_extract_json_obj():
    assert d._extract_json_obj(json.dumps({"result": '{"verdict":"pass","issues":[]}'})) == \
        {"verdict": "pass", "issues": []}
    assert d._extract_json_obj('```json\n{"a": 1}\n```') == {"a": 1}
    assert d._extract_json_obj("not json") == {}


def test_invalid_batch_ids_flags_bad_response(tmp_path, monkeypatch):
    # The ingest's registry is the default build's (T119); this judges the batch-id bookkeeping on
    # synthetic batches, so it gets an empty synthetic registry instead of a build.
    from pipeline.regs.parsing import ingest_catalogue
    monkeypatch.setattr(ingest_catalogue, "ingest_registry", lambda: {})
    manifest = {"batches": [{"id": 0, "indices": [0]}, {"id": 1, "indices": [1]}]}
    batches = tmp_path / "batches"
    responses = tmp_path / "responses"
    batches.mkdir()
    responses.mkdir()
    (batches / "batch_000.json").write_text(json.dumps({"items": [
        {"index": 0, "entry_id": "e0", "raw_regs": "No fishing.", "bindable_ids": [],
         "no_registry": True, "registry_note": "unmatched: x"}]}))
    (batches / "batch_001.json").write_text(json.dumps({"items": [
        {"index": 1, "entry_id": "e1", "raw_regs": "No fishing.", "bindable_ids": ["real_split"]}]}))
    closed = {"rule_id": "r", "type": "retention_limit", "verbatim": "No fishing.",
              "species": ["ALL_GAME_FISH"], "take": 0, "may_target": False}
    # batch 0: valid content-only entry
    (responses / "batch_000.json").write_text(json.dumps([{"index": 0, "entry": {
        "entry_id": "e0", "name": "A", "regs_verbatim": "x", "rules": [
            dict(closed, extents=[], review_reason="no registry match — attach an item")]}}]))
    # batch 1: binds a split id that isn't in bindable_ids -> invalid
    (responses / "batch_001.json").write_text(json.dumps([{"index": 1, "entry": {
        "entry_id": "e1", "name": "B", "regs_verbatim": "x", "rules": [
            dict(closed, extents=[{"op": "upstream_of", "splits": ["nope"]}])]}}]))
    assert d._invalid_batch_ids(manifest, batches, responses) == [1]


def test_covered_batch_ids(tmp_path):
    manifest = {"batches": [{"id": 0, "indices": [0, 1]}, {"id": 1, "indices": [2, 3]}]}
    batches = tmp_path / "batches"
    batches.mkdir()
    (batches / "batch_000.json").write_text(json.dumps({"items": [
        {"index": 0, "entry_id": "a"}, {"index": 1, "entry_id": "b"}]}))
    (batches / "batch_001.json").write_text(json.dumps({"items": [
        {"index": 2, "entry_id": "c"}, {"index": 3, "entry_id": "d"}]}))
    entries = tmp_path / "entries"
    entries.mkdir()
    # entries cover batch 0 fully (a, b); batch 1 only partially (c) -> not covered
    (entries / "region-1.json").write_text(json.dumps(
        {"region": "1", "entries": [{"entry_id": "a"}, {"entry_id": "b"}, {"entry_id": "c"}]}))
    assert d._covered_batch_ids(manifest, batches, entries) == {0}


def test_dispatch_skips_already_ingested_batches(tmp_path, monkeypatch):
    work = _work(tmp_path, 2)
    (work / "batches" / "batch_000.json").write_text(json.dumps({"items": [{"index": 0, "entry_id": "done0"}]}))
    (work / "batches" / "batch_001.json").write_text(json.dumps({"items": [{"index": 1, "entry_id": "todo1"}]}))
    entries = tmp_path / "entries"
    entries.mkdir()
    (entries / "region-1.json").write_text(json.dumps({"region": "1", "entries": [{"entry_id": "done0"}]}))

    dispatched: list[str] = []

    def fake(prompt_path, response_path, **kw):
        dispatched.append(prompt_path.name)
        response_path.parent.mkdir(parents=True, exist_ok=True)
        response_path.write_text("[]", encoding="utf-8")
        return []

    monkeypatch.setattr(d, "dispatch_prompt", fake)
    monkeypatch.setattr("sys.argv", ["dispatch", "--work-dir", str(work),
                                     "--entries-dir", str(entries), "--concurrency", "1"])
    d.main()
    assert dispatched == ["batch_001.prompt.txt"]         # batch 0 skipped (already ingested)
    state = json.loads((work / "run_state.json").read_text())
    assert state["batches"]["0"]["status"] == "ingested" and state["done"] == 2


def test_dispatch_credit_stop_halts_and_records(tmp_path, monkeypatch):
    work = _work(tmp_path, 4)

    def fake(prompt_path, response_path, **kw):
        raise d.CreditExhausted("usage limit")

    monkeypatch.setattr(d, "dispatch_prompt", fake)
    monkeypatch.setattr("sys.argv", ["dispatch", "--work-dir", str(work), "--concurrency", "1"])
    d.main()

    state = json.loads((work / "run_state.json").read_text())
    assert state["credit_stop"] is True
    assert state["done"] == 0                              # no response written on a credit stop


def test_a_row_is_ingested_only_when_the_catalogue_holds_its_words(tmp_path):
    """parsing-1: the yearly update keeps an entry's id when its words change. By id alone its batch was "already ingested",
    and the changed rule was never read."""
    batches, entries = tmp_path / "batches", tmp_path / "entries"
    batches.mkdir()
    entries.mkdir()
    manifest = {"batches": [{"id": i, "indices": [i]} for i in range(3)]}
    for i, (regs, marks) in enumerate((("Bait\nban.", []), ("Bait ban. No Fishing", []), ("Bait ban.", ["Incl. Tribs"]))):
        (batches / f"batch_{i:03d}.json").write_text(json.dumps({"items": [
            {"index": i, "entry_id": f"e{i}", "raw_regs": regs, "symbols": marks}]}))
    (entries / "region-1.json").write_text(json.dumps({"region": "1", "entries": [
        {"entry_id": f"e{i}", "regs_verbatim": "Bait ban."} for i in range(3)]}))
    assert d._covered_batch_ids(manifest, batches, entries) == {0}


def test_unanswered_sends_a_batch_that_is_in_the_catalogue_and_has_no_answer(tmp_path, monkeypatch):
    work = _work(tmp_path, 2)
    for b in (0, 1):
        (work / "batches" / f"batch_{b:03d}.json").write_text(json.dumps({"items": [{"index": b, "entry_id": f"e{b}"}]}))
    entries = tmp_path / "entries"
    entries.mkdir()
    (entries / "region-1.json").write_text(json.dumps({"region": "1", "entries": [{"entry_id": "e0"}, {"entry_id": "e1"}]}))
    (work / "responses").mkdir()
    (work / "responses" / "batch_000.json").write_text("[]")
    sent = []

    def fake(prompt_path, response_path, **kw):
        sent.append(prompt_path.name)
        response_path.write_text("[]")
        return []
    monkeypatch.setattr(d, "dispatch_prompt", fake)
    monkeypatch.setattr("sys.argv", ["dispatch", "--work-dir", str(work), "--entries-dir", str(entries), "--unanswered"])
    d.main()
    assert sent == ["batch_001.prompt.txt"]


def test_an_answer_of_another_shape_is_refused_when_it_arrives_and_kept_aside(tmp_path, monkeypatch):
    """parsing-6: it was saved as the batch's response, stopped the whole ingest, and the next parse deleted every answer."""
    prompt = tmp_path / "batches" / "batch_003.prompt.txt"
    prompt.parent.mkdir()
    prompt.write_text("p")
    said = json.dumps([{"index": "5", "entry": {}}])
    monkeypatch.setattr(d.subprocess, "run", lambda *a, **k: d.subprocess.CompletedProcess(a, 0, said, ""))
    with pytest.raises(ValueError) as e:
        d.dispatch_prompt(prompt, tmp_path / "responses" / "batch_003.json", claude_bin="x", cli_flags=[], cwd=tmp_path,
                          timeout=1)
    assert str(e.value) == ("batch_003.json: every row must be {\"index\": int, \"entry\": {...}} — got "
                            "\"{'index': '5', 'entry': {}}\"")
    assert not (tmp_path / "responses").exists()
    assert (tmp_path / "rejected" / "batch_003.txt").read_text() == said


def test_a_review_takes_its_entries_off_the_list_of_unchecked_ones(tmp_path, monkeypatch):
    """parsing-3: only the last run's batches are ever reviewed; the others are counted now."""
    from pipeline.regs.parsing import io
    work = _work(tmp_path, 1)
    (work / "batches" / "batch_000.json").write_text(json.dumps({"items": [{"index": 0, "entry_id": "seen"}]}))
    (work / "responses").mkdir()
    (work / "responses" / "batch_000.json").write_text("[]")
    io.note_unreviewed(work, add=["seen", "from_an_earlier_run"])
    monkeypatch.setattr("pipeline.regs.parsing.review_exporter.render_from_files", lambda *a: "p")

    def answer(text):
        monkeypatch.setattr(d.subprocess, "run", lambda *a, **k: d.subprocess.CompletedProcess(a, 0, text, ""))
        d._dispatch_reviews(work / "batches", work / "responses", work / "reviews", [0], claude_bin="x", cli_flags=[],
                            cwd=tmp_path, timeout=1, concurrency=1, force=True)
        return sorted(io.read_unreviewed(work))
    assert answer("not a verdict") == ["from_an_earlier_run", "seen"]
    assert answer('{"verdict": "pass", "issues": []}') == ["from_an_earlier_run"]
