"""T1712: the review tool and the curated writer never lose, misplace or misreport a save. The server half and the
writers; the screens' rules are `tools/curation-review/frontend/tests/*.test.ts` (run by `test_review_dfo.py`)."""
from __future__ import annotations

import json
import sys
from functools import lru_cache
from pathlib import Path

import pytest

from pipeline.common import curated_write as W
from pipeline.common.curated import CURATED
from pipeline.regs.dfo_salmon import entries as DE
from pipeline.regs.parsing import io
from pipeline.regs.review import audit
from pipeline.regs.review import dfo as D
from pipeline.regs.review import marks as M
from pipeline.regs.review import proposals as P
from pipeline.tests.conftest import curated_root, generated_root
from pipeline.tests.test_dfo_salmon import _ef_with
from pipeline.tests.test_review_proposals import _mark

BACKEND = Path(__file__).resolve().parents[2] / "tools" / "curation-review" / "backend"
MODS = ("reuse", "writes", "inseason", "reports", "split_preview", "write_through", "tidal", "preverify", "answer",
        "model_api", "synopsis_pages")


@pytest.fixture
def backend(tmp_path, monkeypatch):
    """The review app's modules over a temp curated tree (its marks store empty) and a temp generated tree"""
    generated_root(monkeypatch, tmp_path / "generated")
    curated_root(monkeypatch, tmp_path / "curated")
    monkeypatch.setenv("CURATION_BACKUP_DIR", str(tmp_path / "backups"))
    monkeypatch.syspath_prepend(str(BACKEND))
    for m in MODS:
        sys.modules.pop(m, None)
    yield __import__
    for m in MODS:
        sys.modules.pop(m, None)


# --------------------------------------------------------------------------- the marks store

def test_a_pasted_line_break_leaves_a_mark_one_line_for_every_reader(tmp_path):
    note = "first\u2028second\u2029third\x85fourth\nfifth"
    mark = _mark(target="r1:x@1-1", note=note)
    store = tmp_path / "marks.jsonl"
    store.write_text(M.line(mark), encoding="utf-8")
    assert len(store.read_text(encoding="utf-8").splitlines()) == 1
    assert [m.note for m in M.load(store)] == [note]
    assert [m["note"] for _n, m in audit.read_marks(store)] == [note]
    # a line another program wrote with the character as it is still reads
    store.write_text(json.dumps(json.loads(M.line(mark)), ensure_ascii=False) + "\n", encoding="utf-8")
    assert [m.note for m in M.load(store)] == [note] and audit.read_marks(store)[0][1]["note"] == note


# --------------------------------------------------------------------------- an extent fix never drops what it cannot say

@pytest.fixture
def src(tmp_path):
    cat, dfo = tmp_path / "cat", tmp_path / "dfo"
    cat.mkdir()
    dfo.mkdir()
    (tmp_path / "splits.json").write_text(json.dumps({"waterbodies": []}))
    return P.Sources(entries_dir=cat, dfo_dir=dfo, splits_path=tmp_path / "splits.json", build=tmp_path)


@pytest.mark.parametrize("extents, why", [
    ([{"op": "whole", "within_area": "area:region:7a"}],
     "entry: extent 1 (whole) holds within_area, which an extent fix cannot express: a hand edit"),
    ([{"op": "whole", "item_id": "gnis:1"}, {"op": "whole", "item_id": "gnis:2"}],
     "entry: it has 2 extents and a fix says one: a hand edit"),
    ([{"op": "whole", "item_id": "gnis:1"}], ""),
])
def test_a_fix_on_an_entry_is_refused_when_it_would_drop_part_of_the_extent(src, extents, why):
    entry = {"entry_id": "r1:x@1-1", "extents": extents, "rules": []}
    (src.entries_dir / "region-1.json").write_text(json.dumps({"region": "1", "entries": [entry]}))
    [p] = P.build([_mark(target="r1:x@1-1", extent_fix=[{"scope": "entry", "op": "whole", "items": ["gnis:9"],
                                                        "points": []}])], src)
    assert [x for x in p["problems"] if "extent" in x] == ([why] if why else [])
    assert p["edits"][0]["before"] == extents


PLACE = "1:test-river:from-the-bridge"


def _place(src, item: str, tributaries=None) -> tuple[dict, dict]:
    loc = {"location_id": PLACE, "water_id": "test-river", "kind": "water", "water": "Test River",
           "source_text": {"specific_area": "from the bridge"},
           "binding": {"extents": [{"op": "whole", "item_id": item}], "tributaries": tributaries}}
    water = {"water_id": "test-river", "name": "Test River", "item_ids": ["gnis:1"], "tributaries": None}
    (src.dfo_dir / "region-1.json").write_text(json.dumps({"region": "1", "waters": [water], "locations": [loc]}))
    return loc, water


def test_a_later_hand_edit_wins_over_an_older_mark_and_the_difference_is_said(src):
    loc, water = _place(src, "gnis:1")
    seen = D.geography(loc, water)
    mark = _mark(scope="dfo", target=PLACE, date="2026-11-02",
                 prints={"text": "t", "records": [{"key": "entry", "meaning": "m", "binding": D._h(seen)}]},
                 extent_fix=[{"scope": "entry", "op": "whole", "items": ["gnis:2"], "points": []}])
    said = ("entry: the place was edited after this mark of 2026-11-02, and the two differ: the edit stands; mark the "
            "place again to change it")
    [p] = P.build([mark], src)
    assert said not in p["problems"], "nobody edited it since: the mark lands"
    _place(src, "gnis:3")
    src = P.Sources(entries_dir=src.entries_dir, dfo_dir=src.dfo_dir, splits_path=src.splits_path, build=src.build)
    [p] = P.build([mark], src)
    assert said in p["problems"] and not p["applicable"]


# --------------------------------------------------------------------------- a drawn place leads its group

def _drawn(loc):
    loc.binding.extents = [DE.Extent(op="whole", item_id="gnis:1")]


@pytest.mark.parametrize("own", [_drawn, lambda loc: setattr(loc, "tidal_water", True),
                                 lambda loc: setattr(loc, "reviewed_by", "owner"), lambda loc: setattr(loc, "locked", True)])
def test_a_reworded_line_becomes_a_variant_of_the_drawn_place_never_the_other_way(own):
    ef = _ef_with([("within a 400 m radius of the mouth of Pinkut Creek", "dormant"),
                   ("within a 400 m radius of the mouth of the Pinkut Creek", "active")])
    own(ef.locations[0])
    [(primary, group)] = DE.propose_groups(ef)
    assert primary == ef.locations[0].location_id and [v for v, _s in group] == [ef.locations[1].location_id]
    assert ef.locations[0].duplicate_of is None


# --------------------------------------------------------------------------- one program's edit is never lost under another's

def test_a_file_changed_after_it_was_read_is_not_overwritten(tmp_path, monkeypatch):
    curated_root(monkeypatch, tmp_path / "curated")
    path = sorted(Path(CURATED.regulations.synopsis).glob("region-1.json"))[0]
    was = W.sha_of(path)
    mine, theirs = io.read_entryfile(path), io.read_entryfile(path)
    first, second = list(mine)[:2]
    theirs[first]["scope_note"] = "their edit"
    io.write_entryfile(path, "1", theirs.values(), was=was)
    mine[second]["scope_note"] = "my edit"
    with pytest.raises(W.CuratedWriteRefused, match="another program changed this file after it was read"):
        io.write_entryfile(path, "1", mine.values(), was=was)
    assert io.read_entryfile(path)[first]["scope_note"] == "their edit"
    # outside the curated tree the same rule holds
    side = tmp_path / "side.json"
    side.write_text("{}\n")
    with pytest.raises(W.CuratedWriteRefused, match="another program changed this file"):
        W.write_any(side, "[]\n", was="0" * 64)


def test_a_dfo_file_changed_after_it_was_loaded_is_not_overwritten(tmp_path, monkeypatch):
    curated_root(monkeypatch, tmp_path / "curated")
    d = Path(CURATED.dfo_salmon.places)
    one, two = DE.load("1", d), DE.load("1", d)
    one.locations[0].duplicate_confirmed = False
    DE.save(one, d)
    one.locations[0].duplicate_confirmed = None
    DE.save(one, d)                                     # its own second save is no other program's
    two.locations[1].duplicate_confirmed = False
    one.locations[0].duplicate_confirmed = False
    DE.save(one, d)
    with pytest.raises(W.CuratedWriteRefused, match="another program changed this file"):
        DE.save(two, d)


# --------------------------------------------------------------------------- the app's server

def test_a_refusal_of_one_domain_is_not_said_on_a_save_of_another(backend, tmp_path):
    WT = backend("write_through")
    dfo = {"scope": "dfo", "target": PLACE, "rule_id": None}

    def runner(events):
        return lambda domains, marks: {"rc": 2, "files": [], "events": events}
    refused = {"domain": "tidal", "status": "refused", "why": "tidal_limits.json has uncommitted changes", "marks": []}
    landed = {"domain": "dfo", "status": "applied", "why": "ok", "sha": "abc1234", "marks": [dfo]}
    k, t = WT.key("dfo", PLACE, None), WT.key("tidal", "t1", None)
    wt = WT.WriteThrough(tmp_path / "marks.jsonl", enabled=True, runner=runner([refused, landed]))
    wt._run(["dfo", "tidal"], {"dfo": [k], "tidal": [t]})
    assert (wt.outcomes[k]["state"], wt.outcomes[k]["sha"], wt.domains["dfo"]["state"]) == ("saved", "abc1234", "done")
    assert (wt.outcomes[t]["state"], wt.outcomes[t]["why"]) == ("refused", refused["why"])
    assert (wt.domains["tidal"]["state"], wt.domains["dfo"]["why"]) == ("refused", None)
    # the marks' decisions conflict: nothing ran, so every save says so
    wt = WT.WriteThrough(tmp_path / "marks.jsonl", enabled=True,
                         runner=runner([{"domain": "export", "status": "refused", "why": "two marks conflict", "marks": []}]))
    wt._run(["dfo", "tidal"], {"dfo": [k], "tidal": [t]})
    assert {wt.outcomes[x]["why"] for x in (k, t)} == {"two marks conflict"}


def test_a_new_build_drops_the_reports_and_cut_preview_caches(backend, monkeypatch):
    reuse, reports, preview = backend("reuse"), backend("reports"), backend("split_preview")
    build = ["old"]
    monkeypatch.setattr(reports, "_vintage", lru_cache(maxsize=1)(lambda: build[0]))
    monkeypatch.setattr(preview, "_live_blks", lru_cache(maxsize=1)(lambda: frozenset(build)))
    assert (reports._vintage(), preview._live_blks()) == ("old", {"old"})
    build[0] = "new"
    reuse.invalidate_caches()
    assert (reports._vintage(), preview._live_blks()) == ("new", {"new"})


GONE = "is-aaaaaaaaaaa1"


def test_a_match_whose_notice_left_the_feed_can_be_cleared_and_not_set(backend, monkeypatch):
    I = backend("inseason")
    from pipeline.regs.inseason import matches as IM
    match = IM.Match(region="1", water="Gone Creek", note="old", by="t", at="x",
                     extents=[{"op": "whole", "item_id": "gnis:1", "splits": []}])
    doc = IM.parse_curated(IM.dumps_curated(IM.Matches(format=IM.FORMAT, matches={GONE: match})))
    wrote = []
    monkeypatch.setattr(I, "load_feed", lambda: {"rows": [], "removed": []})
    monkeypatch.setattr(I, "_load_matches", lambda: doc)
    monkeypatch.setattr(I, "split_ids", set)
    monkeypatch.setattr(I, "row", lambda rid: None)
    monkeypatch.setattr(I.writes, "commit", lambda files, action: wrote.extend(files))
    with pytest.raises(I.Refused, match="no such in-season row in the feed"):
        I.save_match(GONE, [{"op": "whole", "item_id": "gnis:1", "splits": []}], None, "again")
    with pytest.raises(I.Refused, match="is not matched: nothing to clear"):
        I.save_match("is-aaaaaaaaaaa2", None, None, "clear")
    I.save_match(GONE, None, None, "the notice is gone")
    assert GONE not in json.loads(wrote[0][1])["matches"]


ENTRY = {"entry_id": "r1:test_river@1-1", "source_pages": [], "matched": ["gnis:1"],
         "extents": [{"op": "whole", "item_id": "gnis:1"}, {"op": "whole", "item_id": "gnis:2"}],
         "rules": [{"rule_id": "test_river.r1", "extents": []}]}


def test_a_mark_is_refused_on_an_entry_that_changed_after_it_was_opened(backend, monkeypatch):
    reuse = backend("reuse")
    from pipeline.regs.review import fingerprint as F
    now = [ENTRY]
    monkeypatch.setattr(reuse, "_find", lambda _id: ("1", now[0]))
    monkeypatch.setattr(reuse, "_review_context", lambda: None)
    monkeypatch.setattr(reuse, "check_entry", lambda e: {"errors": []})
    monkeypatch.setattr(reuse, "entry_vintage", lambda e, on=None: {"state": "current", "reasons": [], "commands": []})
    monkeypatch.setattr(reuse, "_pdf_sha256", lambda: "0" * 64)
    monkeypatch.setattr(reuse, "_prints", lambda e: None)
    monkeypatch.setattr(F, "entry_fingerprints", lambda e, ctx, rule_id=None: {
        "text": "t", "records": [{"key": "entry", "meaning": "m", "binding": "b"}]})
    monkeypatch.setattr(reuse, "_mark_view", lambda m, now: {"verdict": m.verdict})
    body = {"scope": "entry", "target": ENTRY["entry_id"], "verdict": "unsure", "reviewer": "tester", "note": "n",
            "answers": {"T": "y", "R": "y", "P": "?", "A": "y"}}
    store = Path(reuse.marks_path())
    with pytest.raises(ValueError, match="names the entry it was made on"):
        reuse.post_mark(body)
    seen = {**body, "entry_before": io.entry_digest(ENTRY)}
    # a fix that would drop the second extent is refused at the save, with the reason the screen shows
    fix = {"scope": "entry", "op": "whole", "items": ["gnis:3"], "points": []}
    with pytest.raises(ValueError, match="entry: this extent cannot be fixed here: it has 2 extents and a fix says one"):
        reuse.post_mark({**seen, "extent_fix": [fix]})
    assert store.read_text() == ""
    assert reuse.post_mark(seen) == {"verdict": "unsure"}
    assert [m.target for m in M.load(store)] == [ENTRY["entry_id"]]
    now[0] = {**ENTRY, "scope_note": "edited, and rebuilt"}
    with pytest.raises(ValueError, match="this entry changed since you opened it: reload the page and look again"):
        reuse.post_mark(seen)
    assert len(M.load(store)) == 1


def test_an_open_tidal_candidate_says_why_it_needs_a_follow_up(backend, monkeypatch):
    tidal = backend("tidal")
    monkeypatch.setattr(tidal.T, "candidate", lambda cid: {"id": cid, "water": "Test River", "blk": "1", "enters": "ocean"})
    for name in ("_states", "points", "alternates"):
        monkeypatch.setattr(tidal, name, lambda *a: {} if not a else [])
    monkeypatch.setattr(tidal, "followups", lambda: ({"t1": "no tidal limit until a Place y mark"}, None))
    monkeypatch.setattr(tidal, "_row", lambda r, m, why=None: {"id": r["id"], "followup_why": why})
    assert tidal.detail("t1")["row"] == {"id": "t1", "followup_why": "no tidal limit until a Place y mark"}
    assert tidal.detail("t2")["row"]["followup_why"] is None
