"""(T883) "HOW THIS WAS DECIDED" AS DATA: one `DecidedFlow` per fish answer, the same shape for a rows-frame answer
(`Decided.decided`, model/rows.py) and a trout row (`FishSheet.decided`, model/trout.py), built by
`answers/decided_steps.py`. The app draws it as given (`flow.ts` `flowOfDecided`): one line per step, in this order,
never sorted, cut or merged.

OPTIONAL and ABSENT where unset on both sides (never written as null), as `TRow.down` (T892): the installed apps
(0.11.x and before) ignore the key, the `rows` and `trout` versions stay, and an app from T883 reads a release without
it (today's data) through its old path.
"""
from __future__ import annotations

from typing import Annotated, Literal, Optional, Tuple

from pydantic import Field, StrictStr, model_validator

from pipeline.deliver.answers.model.base import Model, RuleIx

#: a step's role, the ticket's words (`decided_steps.ROLE` maps the stored `rows.eval_sp` roles onto them)
StepRole = Literal["sets", "counts", "narrows", "caps", "size", "also", "replaced", "lifted", "possession", "duty",
                   "yearly", "agrees", "moot", "falls"]
Words = Annotated[StrictStr, Field(min_length=1)]


class Step(Model):
    rule: RuleIx                        # the rule (opens its sheet; its pages from the rule's facts)
    role: StepRole
    level: Words                        # who says it: "Region 2 · base rule", "Mamquam River · this water’s rule"
    words: Words                        # the rule's one plain sentence (its display title)
    effect: Optional[Words]             # "Replaced by Cultus Lake", "Lowers the limit"; null on the rule that sets it
    by: Optional[RuleIx]                # the rule that replaced / lifted it; null for every other role

    @model_validator(mode="after")
    def _by_only_when_lost(self):
        if self.by is not None and self.role not in ("replaced", "lifted", "agrees", "moot", "falls"):
            raise ValueError(f"step of rule {self.rule}: a {self.role!r} step names no rule that beat it")
        return self


class DecidedFlow(Model):
    answer: Words                       # one sentence: "Release every one here." / "Keep up to 2 a day here, hatchery only."
    steps: Tuple[Step, ...] = Field(min_length=1)   # reading order (Python's), every step of the answer, uncut
    other: Tuple[Step, ...]             # possession, duties, yearly limit
    aside: Tuple[Step, ...]             # agrees / moot / falls / a rule replaced by one of the other rules

    @model_validator(mode="after")
    def _parts(self):
        if any(s.role in ("possession", "duty", "yearly") for s in self.steps):
            raise ValueError("a possession, duty or yearly step is one of the other rules, never a step of the answer")
        if any(s.role not in ("possession", "duty", "yearly") for s in self.other):
            raise ValueError("`other` holds possession, duty and yearly steps only")
        return self
