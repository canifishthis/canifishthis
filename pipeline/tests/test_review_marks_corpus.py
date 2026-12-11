"""THE OWNER'S MARKS SURVIVE A WHOLE-CORPUS REWRITE: the two tests of test_review_marks.py that read every entry of
the real catalogue (a renumber, a no-op rewrite), with their assertions unchanged.

(T1493 A2) Their own file so CI's workers (`--dist loadfile`) run them beside the rest of test_review_marks.py (together
about 41 s on one worker before). They stay in the no-data tier, never `slow`: no other CI step guards the marks
against a corpus edit. The helpers are test_review_marks.py's own.
"""
from __future__ import annotations

import json
import random

from pipeline.regs.parsing import io
from pipeline.regs.parsing.catalogue import CatalogueEntry
from pipeline.regs.review import fingerprint as F
from pipeline.tests import under_test
from pipeline.tests.test_review_marks import _shuffled, check_renumber, mark, states


def test_renumbering_every_rule_of_the_real_corpus_stales_no_mark():
    """Every entry of the catalogue, its rules numbered backwards and every reference rewritten:
    no entry mark and no rule mark goes stale."""
    entries = io.read_entries_dir(under_test.curated().regulations.synopsis)
    ctx = F.Context(splits=json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8")),
                    overrides=tuple(json.loads(under_test.curated().regulations.book_name_links.read_text(
                        encoding="utf-8"))))
    stale = check_renumber(entries, ctx)
    assert stale == {}, f"{len(stale)} marks stale after a renumber: {list(stale.items())[:5]}"


def test_a_noop_normalisation_of_the_whole_corpus_stales_no_mark(tmp_path):
    src = under_test.curated().regulations.synopsis
    ctx = F.Context(splits=json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8")),
                    overrides=tuple(json.loads(under_test.curated().regulations.book_name_links.read_text(
                        encoding="utf-8"))))
    before = io.read_entries_dir(src)
    ms = [mark(e, ctx) for e in before.values()]
    rnd = random.Random(7)
    for p in sorted(src.glob("region-*.json")):           # the pipeline's own writer, every file
        region = p.stem.split("region-", 1)[1]
        out = tmp_path / p.name
        out.write_bytes(p.read_bytes())
        io.write_entryfile(out, region, [CatalogueEntry.model_validate(_shuffled(e, rnd))
                                         for e in io.read_entryfile(p).values()])
    after = io.read_entries_dir(tmp_path)
    assert set(after) == set(before) and len(after) > 1000
    # and spelled differently still: every rule's keys shuffled, its defaults spelled out
    for e in after.values():
        e["rules"] = [_shuffled({"obligation": "must", **r}, rnd) for r in e.get("rules") or []]
    stale = {k: v for k, v in states(ms, after, ctx).items() if v}
    assert stale == {}, f"{len(stale)} marks stale after a no-op: {list(stale.items())[:5]}"
    # the check has teeth: one real edit in the same corpus stales exactly that mark
    eid = next(k for k, e in after.items() if e.get("rules"))
    after[eid]["rules"][0]["verbatim"] += " (edited)"
    assert {k: v for k, v in states(ms, after, ctx).items() if v} == {eid: ["rule changed"]}
