"""(T1493 s13) `io.iter_rule_groups` is `iter_rule_sections` a rule at a time, and `intern_groups` is `intern_sets` from
it: the same rows, the same refusals, the same interned sets and numbering."""
from __future__ import annotations

import gzip
import json
import random

import pytest

from pipeline.atlas.reach.io import iter_rule_groups, iter_rule_sections, write_rule_sections
from pipeline.deliver.bundle.rules.tables import intern_groups, intern_sets


def _rows(seed: int):
    rnd = random.Random(seed)
    rows = []
    for e in range(rnd.randint(1, 12)):
        for r in range(rnd.randint(1, 5)):
            secs = sorted(rnd.sample([f"{rnd.randint(1, 60):04d}" for _ in range(40)], rnd.randint(1, 20)))
            secs = sorted(set(secs))
            for s in secs:
                rows.append((f"e{e:02d}", f"r{r}", s, rnd.choice(("reach", "trib"))))
    return rows


@pytest.mark.parametrize("seed", range(25))
def test_groups_are_the_rows(tmp_path, seed):
    p = tmp_path / "rule_section.jsonl.gz"
    write_rule_sections(p, _rows(seed))
    flat = [(e, r, s, "trib" if s in t else "reach") for e, r, secs, t in iter_rule_groups(p) for s in secs]
    assert flat == list(iter_rule_sections(p))
    dicts = [{"entry_id": e, "rule_id": r, "section_id": s, "scope": sc} for e, r, s, sc in iter_rule_sections(p)]
    assert intern_groups(iter_rule_groups(p)) == intern_sets(dicts)


def _gz(tmp_path, lines):
    p = tmp_path / "rule_section.jsonl.gz"
    with gzip.open(p, "wt", encoding="utf-8") as fh:
        for x in lines:
            fh.write(json.dumps(x) + "\n")
    return p


@pytest.mark.parametrize("lines", [
    [{"entry_id": "a", "rule_id": "r", "sections": ["2", "1"], "trib": []}],                 # out of order in a rule
    [{"entry_id": "a", "rule_id": "r", "sections": ["1", "1"], "trib": []}],                 # a row twice
    [{"entry_id": "b", "rule_id": "r", "sections": ["1"], "trib": []},
     {"entry_id": "a", "rule_id": "r", "sections": ["2"], "trib": []}],                      # rules out of order
    [{"entry_id": "a", "rule_id": "r", "sections": ["1", "3"], "trib": []},
     {"entry_id": "a", "rule_id": "r", "sections": ["2"], "trib": []}],                      # one rule split, behind
    [{"entry_id": "a", "rule_id": "r", "sections": ["1"], "trib": ["9"]}],                   # trib not bound
    [{"entry_id": "a", "rule_id": "r", "sections": ["1", "2"], "trib": ["2", "9"]}],         # (T1530) one trib not bound
    [{"entry_id": "a", "rule_id": "r", "sections": ["1", "3", "2"], "trib": []}],            # (T1530) out of order late
])
def test_the_same_refusals(tmp_path, lines):
    p = _gz(tmp_path, lines)
    with pytest.raises(ValueError) as a:
        list(iter_rule_sections(p))
    with pytest.raises(ValueError) as b:
        list(iter_rule_groups(p))
    assert str(a.value) == str(b.value)


def test_a_rule_split_in_order_reads_alike(tmp_path):
    p = _gz(tmp_path, [{"entry_id": "a", "rule_id": "r", "sections": ["1", "2"], "trib": ["2"]},
                       {"entry_id": "a", "rule_id": "r", "sections": ["3"], "trib": []}])
    flat = [(e, r, s, "trib" if s in t else "reach") for e, r, secs, t in iter_rule_groups(p) for s in secs]
    assert flat == list(iter_rule_sections(p))
