"""THE READER OVER CURATED ROWS, WITH NO BUILD: a test's own small bundle, holding the `entry` and `rule` rows the bundle
builder writes (`rules._rule_row`, `bundle/schema.sql`) for the curated entries it names.

A test says which rows bind its water (a binding is the reach builder's answer, so it is the test's to state) and asks the
real reader. The lifts are resolved over the WHOLE corpus, printed and derived, so a lift the corpus makes is here too.
"""
from __future__ import annotations

import functools
import itertools
import sqlite3
from pathlib import Path

import pipeline.deliver.bundle as bundle_pkg
from pipeline.deliver.bundle import read as R
from pipeline.deliver.bundle.rules import lifts as L
from pipeline.deliver.bundle.rules.row import _rule_row
from pipeline.regs.parsing import io
from pipeline.regs.parsing.catalogue import CatalogueEntry
from pipeline.tests.test_bundle_rule_rows import _cols

#: the reader keeps a bundle's rules by path, and pytest gives a deleted folder's name again: no two files share a name
_NTH = itertools.count()
SCHEMA = Path(bundle_pkg.__file__).with_name("schema.sql")


@functools.lru_cache(maxsize=1)
def corpus() -> dict:
    """Every curated entry as `(raw, model)`, by id."""
    return {k: (e, CatalogueEntry.model_validate(e)) for k, e in io.read_entries_dir().items()}


def rule(entry_id: str, rule_id: str):
    """One curated rule, as the catalogue models it."""
    return next(r for r in corpus()[entry_id][1].rules if r.rule_id == rule_id)


def bundle(folder: Path, *entry_ids: str) -> str:
    """The path of a small bundle holding these entries' rows (no sections, no rule sets)."""
    ces = {k: m for k, (_, m) in corpus().items()}
    docs = list(ces.values())
    zones: dict = {}
    for k in ces:
        if k.startswith("z"):
            zones.setdefault(k.split(":", 1)[1], []).append(k)
    rules_of = {k: {r.rule_id: r for r in m.rules} for k, m in ces.items()}
    closures, blankets, caps = L.zone_closures(docs), L.blanket_closures(docs), L.region_caps(docs)
    path = folder / f"curated{next(_NTH)}.sqlite"
    db = sqlite3.connect(path)
    db.executescript(SCHEMA.read_text(encoding="utf-8"))
    cols = _cols()
    for k in entry_ids:
        raw, ce = corpus()[k]
        db.execute("INSERT INTO entry (entry_id, name) VALUES (?, ?)", (k, ce.name))
        for r in raw["rules"]:
            row = _rule_row(k, r, False, rules_of[k], zones, rules_of, entries=ces, closures=closures,
                            blankets=blankets, caps=L.row_caps(ce, caps, False))
            db.execute(f"INSERT INTO rule ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})", row)
    db.commit()
    db.close()
    return str(path)


def ask(path: str, bound, on, fish: str) -> dict:
    """The reader's whole answer (losers too) on a water bound to `bound` [(entry, rule)]: {"entry::rule": rule}."""
    got = R.effective_rules_bound([(e, r, "reach") for e, r in bound], False, on, fish, path, trace=True)
    return {R.rid(x): x for x in got}


def speakers(answer: dict) -> set:
    return {k for k, x in answer.items() if x["state"] in R.SPEAKER_STATES}
