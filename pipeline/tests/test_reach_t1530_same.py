"""(T1530) The reach run's faster paths give what the plain ones gave: `write_run`'s rule table and `digest` the same
bytes as the per-row writer and the one-string hash they replaced (escaped, non-ASCII, repeated and unsorted sections,
a rule bound twice), `_json_strs` the text of `json.dumps`, and `lower_bound_cuts` with the graph frozen what it reads
node by node."""
from __future__ import annotations

import gzip
import hashlib
import json
import random
from itertools import groupby
from types import SimpleNamespace

import pytest

from pipeline.atlas.graph.tributaries import lower_bound_cuts
from pipeline.atlas.reach import io
from pipeline.atlas.reach.models import BuildReport, Outcome, Reason, RuleBinding
from pipeline.atlas.reach.water_kind import frozen

ODD = ["fwa:1", "fwa:2", "lake:3", 'q"uote', "back\\slash", "tab\there", "nl\nx", "é-accent", "日本", "\x7f", "z" * 30]


def _old_digest(result) -> str:
    payload = [[b.entry_id, b.rule_id, b.outcome.value, list(b.sections), b.reason.value if b.reason else None]
               for b in result.bindings]
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()).hexdigest()[:16]


def _old_rule_section_bytes(result) -> bytes:
    by_rule: dict = {}
    for b in result.bindings:
        if b.outcome is Outcome.bound:
            trib = frozenset(b.via_tributary)
            by_rule.setdefault((b.entry_id, b.rule_id), []).extend(
                (s, "trib" if s in trib else "reach") for s in b.sections)
    out = []
    rows = ((e, r, s, sc) for (e, r) in sorted(by_rule) for s, sc in sorted(by_rule[(e, r)]))
    for (eid, rid), grp in groupby(rows, key=lambda r: (r[0], r[1])):
        secs, trib = [], []
        for _, _, s, scope in grp:
            secs.append(s)
            if scope == "trib":
                trib.append(s)
        out.append(json.dumps({"entry_id": eid, "rule_id": rid, "sections": secs, "trib": trib}, sort_keys=True,
                              ensure_ascii=False, separators=(",", ":")) + "\n")
    return "".join(out).encode("utf-8")


def _bindings(seed: int) -> list[RuleBinding]:
    rnd = random.Random(seed)
    pool = ODD + [f"fwa:{i}" for i in range(200)]
    out = []
    for e in range(rnd.randint(1, 8)):
        for r in range(rnd.randint(1, 4)):
            for _ in range(rnd.choice((1, 1, 1, 2))):           # sometimes a rule bound twice
                secs = rnd.sample(pool, rnd.randint(1, 25))
                kind = rnd.random()
                if kind < 0.6:
                    secs = sorted(set(secs))                    # what `classify` hands over
                elif kind < 0.8:
                    secs = secs + secs[:2]                      # repeats, unsorted
                tribs = tuple(s for s in secs if rnd.random() < 0.4)
                outcome = Outcome.bound if rnd.random() < 0.85 else Outcome.unresolved
                eid = rnd.choice([f"e{e}", f"é{e}", f'e"{e}'])
                out.append(RuleBinding(eid, f"r{r}", outcome, tuple(secs) if outcome is Outcome.bound else (),
                                       None if outcome is Outcome.bound else Reason.unknown,
                                       via_tributary=tribs))
    rnd.shuffle(out)
    return out


def _result(bindings):
    return SimpleNamespace(bindings=bindings, diagnostics=[], report=BuildReport(), licensing=[],
                           licensing_diagnostics=[])


@pytest.mark.parametrize("seed", range(40))
def test_write_run_rule_table_and_digest_are_the_same_bytes(tmp_path, seed):
    res = _result(_bindings(seed))
    io.write_run(tmp_path, res, [])
    with gzip.open(tmp_path / io.RULE_SECTION_FILE, "rb") as fh:
        assert fh.read() == _old_rule_section_bytes(res)
    assert io.digest(res) == _old_digest(res)
    assert json.loads((tmp_path / "report.json").read_text())["digest"] == _old_digest(res)


def test_write_rule_sections_is_the_same_bytes(tmp_path):
    rows = sorted((f"e{e}", "r", s, "trib" if i % 3 else "reach") for e in range(3) for i, s in enumerate(ODD))
    io.write_rule_sections(tmp_path / "a.jsonl.gz", rows)
    want = "".join(json.dumps({"entry_id": e, "rule_id": r, "sections": [x[2] for x in g],
                               "trib": [x[2] for x in g if x[3] == "trib"]}, sort_keys=True, ensure_ascii=False,
                              separators=(",", ":")) + "\n"
                   for (e, r), g in ((k, list(v)) for k, v in groupby(rows, key=lambda x: x[:2])))
    with gzip.open(tmp_path / "a.jsonl.gz", "rb") as fh:
        assert fh.read() == want.encode("utf-8")
    with pytest.raises(ValueError):
        io.write_rule_sections(tmp_path / "b.jsonl.gz", [("e", "r", "s", "walk")])


@pytest.mark.parametrize("xs", [[], ["a"], ["a", "b"], ODD, ["a", 1], ["", ""], ('"', "x"), ("\\",), ("é",)])
@pytest.mark.parametrize("ascii_", [True, False])
def test_json_strs_is_json_dumps(xs, ascii_):
    assert io._json_strs(xs, ascii_) == json.dumps(list(xs), ensure_ascii=ascii_, separators=(",", ":"))


def test_lower_bound_cuts_frozen_is_the_node_walk():
    rnd = random.Random(5)
    nodes = {}
    for i in range(400):
        lb = None
        if rnd.random() < 0.7:
            lb = SimpleNamespace(route_measure=rnd.choice([None, float(rnd.randint(0, 50)), 12.5]))
        nodes[f"n{i}"] = SimpleNamespace(kind="stream", blk=rnd.choice(["", "b1", "b2", "b3"]), lower_bound=lb)
    g = SimpleNamespace(nodes=nodes)
    for _ in range(30):
        secs = rnd.sample(sorted(nodes) + ["missing"], rnd.randint(0, 120))
        plain = lower_bound_cuts(g, secs)
        with frozen(g, None):
            assert lower_bound_cuts(g, secs) == plain
            assert lower_bound_cuts(g, set(secs)) == plain


def test_json_strs_escapes_every_character_as_json_dumps():
    for c in [*range(0x800), 0x2028, 0x2029, 0xfeff, 0xffff, 0x10000, 0x10ffff]:
        xs = ["a" + chr(c), "b"]
        for ascii_ in (True, False):
            assert io._json_strs(xs, ascii_) == json.dumps(xs, ensure_ascii=ascii_, separators=(",", ":")), (c, ascii_)


def test_by_content_memos_return_what_the_plain_calls_return(monkeypatch):
    """`_waters`, `lower_bound_cuts` and `sorted_set` remembered by set content (threshold lowered so the small graph
    uses the memo): each call, a hit or a miss, equals the call with nothing frozen, and hands out its own list. Lengths
    are exact binary fractions: a set's float sum depends on its iteration order (PYTHONHASHSEED) with or without the
    memo, which is not what this pins."""
    from pipeline.atlas.reach import extent, water_kind
    monkeypatch.setattr(water_kind, "BY_CONTENT_MIN", 1)
    rnd = random.Random(11)
    nodes = {f"n{i}": SimpleNamespace(kind="stream", blk=rnd.choice(["b1", "b2"]), display_name=rnd.choice(
        ["A Creek", "B River", "", None, " C Lake "]), length_m=rnd.choice([None, 0.5, 0.25, 3.0, 1024.0]),
        lower_bound=SimpleNamespace(route_measure=float(rnd.randint(0, 9)))) for i in range(300)}
    g = SimpleNamespace(nodes=nodes)
    sets = [set(rnd.sample(sorted(nodes), rnd.randint(1, 200))) for _ in range(12)]
    plain = [(extent._waters(g, s), lower_bound_cuts(g, s), sorted(s)) for s in sets]
    with frozen(g, None):
        for _ in range(3):                                   # misses, then hits
            for s, want in zip(sets, plain):
                got = (extent._waters(g, set(s)), lower_bound_cuts(g, sorted(s)), water_kind.sorted_set(set(s)))
                assert got == want
                got[2].append("x")                           # a caller's edit never reaches the memo
    assert water_kind.sorted_set(sets[0]) == sorted(sets[0])  # nothing frozen: plain
