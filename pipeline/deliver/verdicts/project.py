"""THE CLOSED PREDICATE over stored verdicts (DATAFLOW §1.3 G) — the status index's definition,
applied to the reader's stored answer instead of a fresh reader call:

    closed(key, reading) := for EVERY game fish, the verdict (origin none) holds a rule that
                            SPEAKS, is a FULL closure (`rule.closure_grade`), and is not partly
                            lifted.

Computed once, by the verdicts stage, into `reading.closed`; `check` recomputes it with this same
function from the stored frames (a check of the column, not a second definition).
"""
from __future__ import annotations

from typing import Callable, Dict, Iterable, List, Mapping, Optional

from pipeline.deliver import types as T
from pipeline.common import entry_id as EID

SPEAKS = T.code(T.RuleState.speaks)


def closes_here(speaks: bool, grade: Optional[str], partly_lifted) -> bool:
    """THE ONE "THIS RULE CLOSES THE WATER TO ITS FISH" (T125 item 1): it SPEAKS in the reader's
    answer, is a FULL closure (`rules.closure_grade`), and nothing lifts part of it. The stored
    verdicts ask it here (`closes`, `closing`) and the status index's direct reading asks it over
    `effective_rules` rows (`status_index.closes`) — two shapes of row, one predicate."""
    return bool(speaks) and grade == "full" and not partly_lifted


def closes(rows: Iterable[tuple], grade: Mapping[int, Optional[str]]) -> bool:
    """Does a verdict (its `VerdictRow`-shaped rows: rule, state code, reason, by, lifters) close
    the water to its fish? `grade` is every rule's stored `closure_grade` by `RuleIx`."""
    return any(closes_here(r[1] == SPEAKS, grade[r[0]], r[4]) for r in rows)


def closed(verdict_of: Callable[[str], Iterable[tuple]], grade: Mapping[int, Optional[str]]) -> bool:
    """Closed on a reading: every game fish's origin-none verdict closes (`verdict_of(fish)`)."""
    return all(closes(verdict_of(f), grade) for f in T.GAME_FISH)


def closing(verdict_of: Callable[[str], Iterable[tuple]],
            grade: Mapping[int, Optional[str]]) -> Dict[int, List[str]]:
    """WHICH RULES CLOSE (gap G1, answers 2.1): {rule: [game fish it closes]} — every rule that,
    in a game fish's origin-none verdict, speaks as a full closure not partly lifted (`closes`,
    rule by rule). `closed` holds exactly when every game fish is under one of them. The answers'
    `display` frame ships it; the page never re-derives it from the ladder."""
    out: Dict[int, List[str]] = {}
    for f in T.GAME_FISH:
        for r in verdict_of(f):
            if closes_here(r[1] == SPEAKS, grade[r[0]], r[4]):
                out.setdefault(r[0], []).append(f)
    return out


def beyond_base(rule: dict, via: str) -> bool:
    """Is this bound rule MORE than the base — a rule of a water table's row (`r<n>:` entries)?
    Everything a zone or provincial table writes (`z<n>:` / `zp:`) is the base, including the
    rules those tables write about named waters; a row reaching a tributary by the walk is the
    row's rule there too (`via` is accepted for symmetry and unused). (T1723) A superior authority's STANDING
    rule is not: a town's wharf or beach is one line on the page, and the lake keeps the base's rules. A key is `own` when any
    bound rule is (`key_meta.own`: the status index's floor, the water's "own regulations")."""
    if rule.get("standing") and rule.get("authority") == "superior":
        return False
    return not EID.is_table(str(rule["entry"]))
