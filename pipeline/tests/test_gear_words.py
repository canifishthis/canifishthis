"""T1085: a terminal-attachment count says the Gear tab's words everywhere it is drawn.

The book (B.C. Synopsis p.8, "Allowable Fishing Methods") prints the angling line as "one hook, one artificial lure OR one
artificial fly" and the ice-fishing line as "one lure, artificial fly or other terminal attractor". The Gear tab said "One
hook, lure or fly"; the Methods tab "Hook, lure or fly per line"; the two rules' labels (their title on a Sources sheet
and on the rule's own sheet) said the slot's name, "at most 1 terminal attachment per line". One noun now
(`catalogue_parts.gear.ATTACHMENTS`): the labels read it, the Gear tab's sentence reads its member table, and the
Methods tab's line is emitted from it (`pipeline.tools.emit.gear_words`). The book's term stays in the rule's quoted
words (`verbatim`), which the rule's sheet prints under its title.

Rules built here, as the province's region file holds them (`terminal_tackle.r6`, `allowable_methods.r2b`).
"""
from __future__ import annotations

from pipeline.deliver.answers import gear as G
from pipeline.regs.parsing.catalogue import CatalogueRule, label
from pipeline.tools.emit import gear_words

R6 = {"rule_id": "terminal_tackle.r6", "type": "tackle_restriction",
      "verbatim": "to which only one hook, one artificial lure OR one artificial fly is attached",
      "gear": [{"slot": "terminal_attachments_per_line", "members": ["hook", "artificial_lure", "artificial_fly"],
                "max": 1.0}],
      "condition_of": "terminal_tackle.r7", "extents": [{"op": "within", "area_kind": "region"}]}
R2B = {"rule_id": "allowable_methods.r2b", "type": "method_rule",
       "verbatim": "ice fish with one line and one lure, artificial fly or other terminal attractor",
       "gear": [{"slot": "lines_per_angler", "max": 1.0},
                {"slot": "terminal_attachments_per_line",
                 "members": ["artificial_lure", "artificial_fly", "terminal_attractor"], "max": 1.0}],
       "condition_of": "allowable_methods.r2", "while": ["ice_fishing"],
       "extents": [{"op": "within", "area_kind": "region"}]}


def _label(x: dict) -> str:
    return label(CatalogueRule.model_validate(x))


def test_t1085_the_attachment_rules_labels_say_hook_lure_or_fly():
    """Mutation: without the label's noun (`labels._LABEL_NOUNS`) both read "at most 1 terminal attachment per line"."""
    assert _label(R6) == "At most 1 hook, lure or fly per line"
    # the ICE rule: the book says "one lure, artificial fly or other terminal attractor"; the owner chose the plainer
    # "hook, lure or fly" (2026-11-28, readers with English as a second language), one mapping line
    assert _label(R2B) == "At most 1 line (rod) per angler; at most 1 hook, lure or fly per line, while ice fishing"
    # the book's term is the rule's quoted words, untouched
    assert CatalogueRule.model_validate(R2B).verbatim.endswith("or other terminal attractor")
    # more than one, and no limit: the plural
    two = {**R6, "gear": [{**R6["gear"][0], "max": 2.0}]}
    assert _label(two) == "At most 2 hooks, lures or flies per line"
    nolim = {**R6, "gear": [{"slot": "terminal_attachments_per_line", "members": R6["gear"][0]["members"],
                             "unlimited": True}]}
    assert _label(nolim) == "Unlimited hooks, lures or flies per line"
    ice2 = {**R2B, "gear": [{**R2B["gear"][1], "max": 2.0}]}
    assert "At most 2 hooks, lures or flies per line" in _label(ice2)


def test_t1085_a_set_line_keeps_its_bare_line_but_not_the_slot_name():
    """A set line is no rod (`labels.COUNT_NOUNS`), so its line count keeps "line"; its rule names no members and the book
    says "one line with one hook", so its attachment is the hook, never the slot's name nor "hook, lure or fly"."""
    sl = {"rule_id": "set_lining.r9", "type": "tackle_restriction", "verbatim": "one line with one hook",
          "gear": [{"slot": "lines_per_angler", "max": 1.0}, {"slot": "terminal_attachments_per_line", "max": 1.0}],
          "while": ["set_lining"], "extents": [{"op": "within", "area_kind": "region"}]}
    assert _label(sl) == "At most 1 line per angler; at most 1 hook per line, while set lining"  # p.8: "one line with one hook"


def test_t1085_the_gear_tab_and_the_methods_tab_say_the_same_noun():
    """The Gear tab's sentence on the province's one-attachment rule, and the Methods tab's line (the emitted TypeScript),
    in the words of the label above. Mutation: a hand-typed SLOT_LABEL, or another noun in the emitter, fails here or in
    `emit --check`."""
    tackle = {"family": "gear_and_method", "type": "tackle_restriction"}
    rules = [G.Rule("zp:terminal_tackle::terminal_tackle.r1", 4, {**tackle, "gear": [
                 {"max": 1.0, "slot": "lines_per_angler"}]}),
             G.Rule("zp:terminal_tackle::terminal_tackle.r6", 4, {**tackle, "gear": R6["gear"]})]
    s = G.resolve(rules, "lake", ["angling"])["summary"]
    assert [p["says"] for p in s["parts"] if p["part"] == "attach"] == ["one hook, lure or fly"]
    assert s["says"] == "1 line with one hook, lure or fly."
    out = gear_words.render()
    assert 'export const ATTACHMENTS_PER_LINE = "Hook, lure or fly per line";' in out
    assert '"artificial_lure,artificial_fly,terminal_attractor": "Hook, lure or fly per line"' in out
    assert gear_words.main(["--check"]) == 0
