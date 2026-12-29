"""THE GEAR RESOLVER — which gear rule wins, per (rule key, segment). Consumer Stage 7.1-7.6.

TWO STEPS, AND ONLY THE SECOND IS NEW.

1. WHICH GEAR RULES ARE IN FORCE is the reference reader's answer (`read.effective_rules_bound`,
   traced) for the key's gear bindings (`states`): its lifts (the Quatse's dated bait ban
   replacing Region 1's all-year one), `beside` for a rule held some hours or on one side of the
   channel, `not_yet_mapped` for one in an undrawn part, and its (type, dimension) competition. A
   gear or conduct rule's dimension carries its clause conditions, its means (`while`) and its
   acts (`catalogue.CatalogueRule.dimension`, 2026-10-06), so the competition only ever sets the
   same subject at two rungs against each other: Kootenay Lake's boat-only "unlimited rods" no
   longer removes the province's "1 line" from shore, and a region's set-line or ice-hut duty no
   longer removes "no gear in the water during a closure". A gear rule names no fish (0 of 1,347
   gear, conduct and vessel rules carry `species`); each is read for the first fish it speaks for
   ("RB", or a `when_targeting` target).

2. HOW THE IN-FORCE CLAUSES RESOLVE is the page's `settleGear` (v35), ported:
     * a clause whose `when.water` is the other kind of water drops out;
     * its CIRCUMSTANCE is the rule's `while`, the methods of the rule it is a proviso of
       (`condition_of`), and the clause's `when.method` / `when.angler` / `when.gear_in_use`;
       with a circumstance, a target or a note it is CIRCUMSTANTIAL, else MAIN;
     * COUNTS (`max` / `min` / `unlimited`) by slot: closest rank, then the more specific rule,
       then the smaller max — the first wins, the rest are overruled;
     * SPECS (`must_be` / `requires`) by slot, all of them;
     * ELEMENTS, per slot and member: the main clause saying something about it (a `ban` naming
       it or a parent, minus `except`; an `allow` or `only` naming it or a parent; an `only`
       naming a sibling bans it), closest rank first, a ban before an allow at equal rank.
   Then the derived answers the tiles read: the hook, bait per element (worms follow only a
   whole-bait ban), ways to fish against the province's lawful methods, conduct by moment.

Decisions where the page is silent or the book says otherwise are listed in `DECISIONS`.
"""
from __future__ import annotations

import json
from typing import Callable, Dict, Iterable, List, Optional, Sequence, Tuple

from pipeline.deliver.answers.common import AnswersError, Bundle, RuleKey, dumps, \
    expand, join, lc_names, rule_id, water_kind
from pipeline.deliver.calendar import month_day
from pipeline.deliver import types as T
from pipeline.deliver.bundle import read
from pipeline.deliver.bundle.rules import closure_grade
from pipeline.deliver.verdicts import project
from pipeline.common import entry_id as EID
#: a terminal attachment's noun (`terminal_attachments_per_line` members): (T1085) the catalogue's one table, which the
#: rules' labels and the Methods tab's line read too
from pipeline.regs.parsing.catalogue_parts.gear import ATTACHMENT_NOUNS

GEAR_FAMILIES = ("gear_and_method", "conduct", "vessel")

#: The element tree (consumer 7.1 step 6, the page's PARENT): a member's parent is the wider
#: member a clause may name instead ("bait ban" is `ban: [any_bait]`).
PARENT = {"angling": "any_method", "fly_fishing": "any_method", "ice_fishing": "any_method",
          "set_lining": "any_method", "spear_fishing": "any_method",
          "crayfish_trapping": "any_method", "netting": "any_method", "snagging": "any_method",
          "chumming": "any_method", "roe": "any_bait", "invertebrate": "any_bait",
          "fin_fish": "any_bait", "dead_fin_fish": "fin_fish", "live_fin_fish": "fin_fish",
          "artificial_fly": "any_lure", "artificial_lure": "any_lure", "barbed": "any_barb",
          "barbless": "any_barb"}

METHODS = ("angling", "fly_fishing", "ice_fishing", "set_lining", "spear_fishing",
           "crayfish_trapping", "netting", "snagging", "chumming")

#: The members each set slot is answered for (the page's tiles ask exactly these).
ELEMENT_SLOTS = (("bait", ("roe", "invertebrate", "fin_fish")),
                 ("lure", ("artificial_fly", "artificial_lure")),
                 ("barb", ("barbed",)),
                 ("method", METHODS))

#: The tokens of a circumstance that are a way of fishing or a device (the page's METHOD_TOKENS):
#: a count held only while doing one of these is that method's, not the line's.
METHOD_TOKENS = ("fly_fishing", "ice_fishing", "set_lining", "spear_fishing", "crayfish_trapping",
                 "netting", "snagging", "chumming", "downrigger", "light", "ice_hut")

#: Conduct acts by MOMENT, with the page's short phrase (consumer 7.6). The order inside each
#: moment is the page's card order. An act in none of them goes under "also" with the model's own
#: sentence (`catalogue.CONDUCT_ACTS`, shipped as `guide.gear.conduct.acts[].means`).
MOMENTS: Tuple[Tuple[str, Tuple[Tuple[str, str], ...]], ...] = (
    ("release", (("release_immediately", "Right away, where you caught it"),
                 ("return_unfit_fish_gently", "Gently, back in the water"),
                 ("do_not_release_harmfully", "Without harming it"))),
    ("keep", (("do_not_high_grade", "It stays kept: no swapping for a bigger one"),
              ("do_not_waste_catch", "Don’t waste it"),
              ("do_not_keep_catch_alive", "Don’t hold it alive (no stringer or livewell)"),
              ("leave_head_tail_and_fins_until_residence", "Leave head, tail and fins on until home"),
              ("do_not_can_bottle_or_fillet_away_from_residence",
               "No canning or filleting until home"),
              ("do_not_freeze_in_unrecognizable_block",
               "Don’t freeze fish into one block: each must stay countable"),
              ("keep_catch_identifiable", "Each fish must stay identifiable and measurable"))),
    ("carry", (("transport_no_more_than_legal_limit", "Never more than your legal limit"),
               ("keep_licence_handy_while_travelling", "Licence at hand while you travel with fish"),
               ("produce_licence_on_request", "Show your licence when an officer asks"),
               ("carry_paper_licence", "Carry your paper licence"),
               ("carry_signed_letter_when_transporting_for_another",
                "Carrying someone else’s fish? Have their signed letter"),
               ("show_letter_when_exporting", "Taking fish out of B.C.? Show the letter if asked"),
               ("keep_signed_letter_for_gifted_fish",
                "Given fish? Keep the signed letter until eaten"))),
    ("never", (("do_not_buy_sell_or_barter_catch", "Sell, buy or trade your catch"),
               ("do_not_possess_or_move_live_fish", "Keep or move live fish or crayfish"),
               ("do_not_release_aquarium_fish", "Release aquarium fish"),
               ("no_gear_in_water_during_closure", "Put gear in the water during a closure"),
               ("do_not_interfere_with_furbearer_trap", "Interfere with a fur trap"),
               ("do_not_enter_land_without_permission",
                "Cross private, posted or reserve land without permission"))),
)

#: The page's order of the "Always" acts before they are dealt into moments.
ALWAYS_ORDER = ("return_unfit_fish_gently", "release_immediately", "do_not_release_harmfully",
                "do_not_high_grade", "do_not_waste_catch",
                "leave_head_tail_and_fins_until_residence", "transport_no_more_than_legal_limit",
                "do_not_keep_catch_alive", "do_not_enter_land_without_permission")

DECISIONS = [
    "G1 A rule-level `when_targeting` (white sturgeon's 'dead fin fish may be used', 3 rules) "
    "makes its clauses circumstantial ('when fishing for white sturgeon'); the page reads only a "
    "CLAUSE's `when.targeting` and would show it as a main clause.",
    "G2 Which gear rules are in force is the reader's traced answer for the key's gear bindings "
    "(lifts, beside, not_yet_mapped, competition). The (type, dimension) competition used to drop "
    "whole rules where only some clauses lose (Kootenay Lake's shore line count, the "
    "no-gear-during-closure duty); fixed at the source (gear and conduct dimensions carry their "
    "conditions, means and acts), so the rule-by-rule workaround is gone. A rule the reader lifts "
    "or displaces is listed under `overruled` with its state, reason and `by`; precedence among "
    "the rules in force is per slot and member (step 2), as the page does.",
    "G3 (T1249) Every key has a water kind, the bundle's (`common.water_kind`, `rule_key.kind`: the "
    "named water's, else its unnamed sections'): a clause's `when.water` holds on that kind and drops "
    "on the other. A key of no kind is refused (it used to keep the clause as a circumstance "
    "`water=<kind>`, so an unnamed stream read the province's '2 while alone in a boat on a lake').",
    "G4 Within one rule, clauses on one slot are 'first match wins, no `when` is the last word' "
    "(guide.gear.reading). A circumstantial clause never answers the main slot, so this agrees "
    "with the page while the angler is unknown.",
    "G5 Worms have no element: they follow a whole-bait ban (`ban: [any_bait]`) only (page 7.3).",
    "G6 A method no clause answers: 'not allowed here' when the province allows it (an `allow` "
    "on `method` in a `zp:` rule with no `while`), else 'not a lawful way to sport fish'.",
    "G7 (T1050, owner 2026-11-24 'Only what differs') Ice fishing's `while` leaves out a count equal to the slot's "
    "main count (the Gear tab's); the clause stays in `circumstantial`. The page listed every one.",
]


# --------------------------------------------------------------------------------------------
# The element tree
# --------------------------------------------------------------------------------------------

def ancestors(e: str) -> List[str]:
    out = [e]
    while PARENT.get(out[-1]):
        out.append(PARENT[out[-1]])
    return out


def siblings_of(e: str) -> List[str]:
    return [k for k, p in PARENT.items() if p == PARENT.get(e)]


def says_about(c: dict, el: str) -> Optional[str]:
    """What a set clause says about one member: 'ban', 'allow' or None (page `saysAbout`). A method the clause names after
    "unless" is none of its business (RULINGS G4: Nilkitkwa Lake's "fly fishing only", `unless` set lining, neither bans
    set lines nor allows them: the region's own rule answers)."""
    anc = ancestors(el)
    if any(u.get("method") in anc for u in c.get("unless") or []):
        return None
    if c.get("ban") and any(x in anc for x in c["ban"]):
        return None if any(x in anc for x in c.get("except") or []) else "ban"
    if c.get("allow") and any(x in anc for x in c["allow"]):
        return "allow"
    if c.get("only"):
        if any(x in anc for x in c["only"]):
            return "allow"
        if any(el in siblings_of(x) for x in c["only"]):
            return "ban"
    return None


def province_methods(rules: Iterable[dict]) -> List[str]:
    """The ways the PROVINCE allows you to sport fish: an `allow` on the `method` slot in a `zp:`
    rule with no `while` (`guide.gear.methods.allowed_by_the_province`, the same predicate)."""
    return sorted({m for x in rules if EID.is_province(str(x.get("entry_id")))
                   and not x.get("while")
                   for c in x.get("gear") or [] if c.get("slot") == "method"
                   for m in c.get("allow") or []})


# --------------------------------------------------------------------------------------------
# Step 2: resolve the clauses of the rules in force
# --------------------------------------------------------------------------------------------

def _spec(x: dict) -> int:
    from pipeline.deliver.answers.common import when_dates
    return (1 if x.get("origin") else 0) + (1 if x.get("water") else 0) + \
        (1 if when_dates(x.get("when")) else 0)


def _count_max(c: dict) -> float:
    return c["max"] if c.get("max") is not None else 1e9


class Rule:
    """A rule in force, as the resolver needs it: its key, its rank on this section (a rule
    reached by the tributary walk ranks 1 unless federal), its fields, and the methods of the rule
    it is a proviso of."""
    __slots__ = ("key", "rank", "x", "cond_methods")

    def __init__(self, key, rank: int, x: dict, cond_methods: Sequence[str] = ()):
        self.key, self.rank, self.x, self.cond_methods = key, rank, x, list(cond_methods)


def cond_methods(x: dict, parent: Optional[dict]) -> List[str]:
    """The methods a proviso's parent allows (page `condMethods`), angling aside."""
    if not x.get("condition_of") or not parent:
        return []
    return [m for c in parent.get("gear") or [] if c.get("slot") == "method"
            for m in (c.get("allow") or c.get("only") or []) if m != "angling"]


def _entries(active: Sequence[Rule], kind: str) -> List[dict]:
    if kind not in WATER_KINDS:
        # G3 (T1249): the key's kind is the bundle's (`common.water_kind`); never guessed here
        raise AnswersError(f"gear: no water kind to read the clauses against ({kind!r})")
    out = []
    for r in active:
        x = r.x
        if not (x.get("gear") or x.get("conduct")):
            continue
        for i, c in enumerate(x.get("gear") or []):
            w = c.get("when") or {}
            circ = list(x.get("while") or []) + list(r.cond_methods) + \
                [v for v in (w.get("method"), w.get("angler"), w.get("gear_in_use")) if v]
            if w.get("water") and w["water"] != kind:
                continue
            circ = list(dict.fromkeys(circ))          # `while` and the proviso can both say it
            tgt = list(w.get("targeting") or []) or list(x.get("when_targeting") or [])
            out.append({"r": r, "i": i, "c": c, "circ": circ,
                        "targeting": expand(tgt) or tgt or None, "targeting_codes": tgt,
                        "note": w.get("note") or None})
    return out


#: The water kinds a key may have (`rule_key.kind`): the closed enum's (`types.WaterKind`).
WATER_KINDS = tuple(k.value for k in T.WaterKind)

#: ROUND10 W4: a circumstance of a line count in words ("while alone in a boat")
_CIRC_WORDS = {"in_boat": "while in a boat", "alone_in_boat": "while alone in a boat"}
_BOATS = ("in_boat", "alone_in_boat")


def _lines_n(c: dict, first: bool) -> str:
    if c.get("unlimited"):
        return "no limit"
    n = c.get("max")
    if n is None:
        return f"at least {int(c['min'])}" if c.get("min") is not None else "no limit"
    n = int(n) if float(n).is_integer() else n
    return (f"{n} line (rod)" if n == 1 else f"{n} lines (rods)") if first else str(n)


def _held_words(e: dict) -> str:
    """A count's circumstance in words: "while alone in a boat", "when fishing for …"."""
    words = [_CIRC_WORDS.get(t, t.replace("_", " ")) for t in e["circ"]]
    if e["targeting_codes"]:
        words.append("when fishing for " + ", ".join(e["targeting"] or e["targeting_codes"]))
    if e["note"]:
        words.append(e["note"])
    return " ".join(words)


#: T797 item 2: an allowed bait element as its allowance names it ("Dead fin fish may be used …": the probe is dead fin fish)
_ALLOW_NOUN = {"worms": "Worms", "roe": "Roe", "invertebrate": "Invertebrates", "fin_fish": "Dead fin fish"}
#: … and a circumstance of it in words ("while set lining"); the rest as a count's (`_CIRC_WORDS`)
_ALLOW_CIRC = {"set_lining": "while set lining", "spear_fishing": "while spear fishing", "ice_fishing": "while ice fishing"}


def allowance_says(el: str, e: dict) -> str:
    """T797 item 2: one bait allowance in words — "Dead fin fish may be used when fishing for white sturgeon.",
    "Dead fin fish may be used while set lining."."""
    words = [_ALLOW_CIRC.get(t) or _CIRC_WORDS.get(t) or t.replace("_", " ") for t in e["circ"]]
    if e["targeting_codes"]:
        words.append("when fishing for " + lc_names(e["targeting_codes"], " or "))
    if e["note"]:
        words.append(e["note"])
    return " ".join([f"{_ALLOW_NOUN[el]} may be used", *words]) + "."


#: (T1675, r3-gear-3) a water's own bait ban stands over a wider rule's "dead fin fish while set lining". False = the pin
A_WATERS_OWN_BAN_COVERS_SET_LINES = True


def own_ban_covers(ban: Optional[dict], e: dict) -> bool:
    """Whether the ban in force on a bait element is the WATER'S OWN and `e`, a wider rule's allowance for another way to
    fish ("while set lining"), lifts only the province's fin fish ban: then the allowance does not hold here (RULINGS G11:
    Ogston Lake prints "bait ban" and no exception). An allowance the water's own row prints stays (Nilkitkwa Lake), and so
    does the sturgeon one (RULINGS G1). The rows are read from the rules' own `entry`: `Rule.key` is whatever `ref` makes
    of it, a rule number in the build, which names no row."""
    if not A_WATERS_OWN_BAN_COVERS_SET_LINES or ban is None or ban["s"] != "ban" or e["targeting_codes"]:
        return False
    mine, theirs = (k["r"].x["entry"] for k in (ban["e"], e))
    return EID.is_water_row(mine) and mine != theirs and any(m in METHOD_TOKENS for m in e["circ"])


def allowances(el: str, held: Sequence[dict], ref: Callable[[dict], list]) -> List[dict]:
    """T797 item 2 (owner: show the sturgeon dead-fin-fish line): EACH DISTINCT BAIT ALLOWANCE ONCE — [{says, by}], `says`
    its words (`allowance_says`), `by` every clause allowing it, merged in order (the Sources cite each rule). A Fraser
    part holds the Fraser row's own "Dead fin fish may be used … when fishing for sturgeon" AND the province's bait.r3,
    the same allowance twice in `also_allowed` (one per clause); here it is one line citing both."""
    out: Dict[str, List[list]] = {}
    for e in held:
        r = ref(e)
        by = out.setdefault(allowance_says(el, e), [])
        if r not in by:
            by.append(r)
    return [{"says": s, "by": by} for s, by in out.items()]


def _from_a_boat(held: Sequence[dict]) -> bool:
    """UR1 G (user panel: "1 line (no limit while in a boat)" read as a contradiction): every circumstance is simply
    being in a boat, so the main count is the one from shore."""
    return bool(held) and all(e["circ"] == ["in_boat"] and not e["targeting_codes"] and not e["note"] for e in held)


def lb_of(kg) -> str:
    """UR1 G: a weight in kg with pounds in brackets, "1 kg (2.2 lb)"."""
    return f"{kg} kg ({round(float(kg) * 2.20462, 1):g} lb)"


def lines_says(main: dict, held: Sequence[dict]) -> str:
    """The Lines row in plain words, from the clauses that decide it (ROUND10 W4, design v12 "lines
    in a boat and out of a boat"): a stream "1 line (rod)" (ROUND11 A2: no ", in a boat too" where
    the boat changes nothing); a lake "1 line (rod); 2 while alone in a boat"; Kootenay Lake's main
    body "1 line (rod); no limit while in a boat"."""
    out = _lines_n(main["c"], True)
    if _from_a_boat(held):                   # UR1 G: Kootenay Lake's main body "1 line (rod) from shore; no limit from a boat"
        return out + " from shore" + "".join(f"; {_lines_n(e['c'], False)} from a boat" for e in held)
    for e in held:
        out += f"; {_lines_n(e['c'], False)} {_held_words(e)}"
    return out


# --------------------------------------------------------------------------------------------
# ROUND11 A2: the day's terminal gear in ONE sentence
# --------------------------------------------------------------------------------------------

#: the hook answer in words (`resolve`'s `hook`)
#: ROUND20i 4 (UR4 Kev: "no trebles" was only in the ⓘ): p.80 "single hook: a hook having only one point (In contrast, a
#: treble hook is a hook having three points on a common shaft.)"
HOOK_WORDS = {"single_barbless": "a single barbless hook, no trebles", "single": "a single hook, no trebles",
              "any_barbless": "barbless hooks", "trebles_and_barbs": "any hook"}
#: the fly modes (`resolve`'s `fly`): the sentence's lead, its glossary term
FLY_MODES = {"fly_fishing_only": ("Fly fishing only", "fly_fishing"),
             "artificial_fly_only": ("Artificial fly only", "artificial_fly")}
#: what fly fishing only leaves off the line (p.80 "fly fishing": "floats, sinkers, or attracting
#: devices may not be attached to the line when fishing is restricted to 'fly fishing only'")
#: ROUND20i 4 (UR4 Arjun, Claire: name the common gear): the book's float, sinker and attracting device with the gear an
#: angler knows them by (a strike indicator floats, split shot sinks), and p.80 "fly fishing: angling with a line to which
#: only an artificial fly is attached" — no lure or spinner
FLY_ONLY_WEIGHT = "no float or strike indicator, no sinker or split shot, no lure, spinner or other attracting device"
#: the order a summary's parts are said in
SUMMARY_PARTS = ("mode", "lines", "hook", "attach", "weight")


def _or(words: Sequence[str]) -> str:
    return join(words, " or ")


def _and(words: Sequence[str]) -> str:
    return join(words)


#: the hook answer that restricts nothing: the sentence names no hook then (ROUND13 G, owner: "any hook"
#: confused; the part stays in `parts` for `changes`)
NO_HOOK_RESTRICTION = "trebles_and_barbs"


def summary_sentence(parts: Dict[str, str]) -> str:
    """"1 line with a single barbless hook (one hook, lure or fly). Weight on the line up to 1 kg."
    (ROUND12 5: no em dash, the owner's easier read; ROUND13 P: "weight on the line"), a fly mode its
    lead ("Fly fishing only: 1 line with a single barbless hook (one fly). No float, sinker or
    attracting device."); with no hook restriction no hook is named (ROUND13 G): "1 line (2 while alone
    in a boat) with one hook, lure or fly. Weight on the line up to 1 kg."."""
    body = parts.get("lines") or ""
    hook = parts.get("hook")
    if hook == HOOK_WORDS[NO_HOOK_RESTRICTION]:
        hook = None
    # UR1 G: lines said from shore and from a boat take "each with" their hook
    w_ = ", each with " if "; " in body else " with "
    if hook:
        body += (w_ if body else "") + hook
    if parts.get("attach"):
        body += f" ({parts['attach']})" if hook else (w_ if body else "") + parts["attach"]
    body = body.strip()
    out = (f"{parts['mode']}: {body}" if parts.get("mode") else body[:1].upper() + body[1:]) + "."
    if parts.get("weight"):
        w = parts["weight"]
        out += " " + w[:1].upper() + w[1:] + "."
    return out


def summary_parts(top, elems, circ_for, hook: str, fly: Optional[str]) -> List[dict]:
    """The sentence's parts, each with the rules deciding it and its glossary terms:
    [{part, says, cites, terms}] in `SUMMARY_PARTS` order."""
    out: List[dict] = []

    def add(part, says, es, terms=()):
        out.append({"part": part, "says": says,
                    "cites": list(dict.fromkeys(e["r"].key for e in es if e is not None)),
                    "terms": list(terms)})

    def verdict(k):
        x = elems.get(k)
        return x["s"] if x else None
    if fly in FLY_MODES:
        lead, term = FLY_MODES[fly]
        add("mode", lead, [(elems.get("method:fly_fishing") if fly == "fly_fishing_only"
                            else elems.get("lure:artificial_lure") or {}).get("e")], [term])
    L = top("lines_per_angler")
    if L is not None:
        held = circ_for("lines_per_angler")
        c, n = L["c"], L["c"].get("max")
        if c.get("unlimited") or n is None:
            says = "any number of lines"
        else:
            n = int(n) if float(n).is_integer() else n
            says = f"{n} line" if n == 1 else f"{n} lines"
        if _from_a_boat(held) and not (c.get("unlimited") or n is None):
            # UR1 G: "1 line from shore; any number from a boat"
            says += " from shore" + "".join(
                "; " + ("any number" if e["c"].get("unlimited") or e["c"].get("max") is None
                        else _lines_n(e["c"], False) + (" line" if e["c"]["max"] == 1 else " lines")) + " from a boat"
                for e in held)
        elif held:
            says += " (" + "; ".join(f"{_lines_n(e['c'], False)} {_held_words(e)}" for e in held) + ")"
        add("lines", says, [L] + list(held))
    pts, barb = top("points_per_hook"), elems.get("barb:barbed")
    add("hook", HOOK_WORDS[hook], [pts, barb["e"] if barb and barb["s"] == "ban" else None],
        ["single_barbless_hook"] if hook != "trebles_and_barbs" else [])
    T = top("terminal_attachments_per_line")
    if T is not None and T["c"].get("members"):
        ms = [m for m in T["c"]["members"] if m in ATTACHMENT_NOUNS]
        if fly in FLY_MODES:
            # p.80: an artificial fly is "a single or double hook dressed with feathers, hair, thread, tinsel or any
            # similar material" — on a fly-only water the one attachment is a fly, never a bare hook (T789 G9: Pennask
            # Lake read "one hook or fly")
            ms = [m for m in ms if m == "artificial_fly"]
        ms = [m for m in ms if verdict(f"lure:{m}") != "ban"]
        n = T["c"].get("max")
        if ms and n is not None:
            n = int(n) if float(n).is_integer() else n
            says = ("one " + _or([ATTACHMENT_NOUNS[m][0] for m in ms])) if n == 1 else \
                f"up to {n} " + _or([ATTACHMENT_NOUNS[m][1] for m in ms])
            add("attach", says, [T])
    if fly == "fly_fishing_only":
        add("weight", FLY_ONLY_WEIGHT, [])
    else:
        W = top("weight_per_line_kg")
        if W is not None and W["c"].get("max") is not None:
            n = W["c"]["max"]
            n = int(n) if float(n).is_integer() else n
            add("weight", f"weight on the line up to {lb_of(n)}", [W])          # UR1 G: "1 kg (2.2 lb)"
    return out


def summary_of(parts: List[dict]) -> dict:
    """`gear.summary` (ROUND11 A2): {says, parts, terms, cites, changes} — `changes` is filled per
    year by `add_changes`."""
    return {"says": summary_sentence({p["part"]: p["says"] for p in parts}),
            "parts": parts,
            "terms": list(dict.fromkeys(t for p in parts for t in p["terms"])),
            "cites": list(dict.fromkeys(r for p in parts for r in p["cites"])),
            "changes": []}


def _change(me: dict, other: dict) -> Optional[dict]:
    """What another reading's sentence says differently from this one's: its fly mode when it has
    one this reading does not ("fly fishing only"), else its parts that differ ("one hook, lure or
    fly and weight up to 1 kg") — None when it reads the same."""
    a = {p["part"]: p for p in me["parts"]}
    b = {p["part"]: p for p in other["parts"]}
    diff = [k for k in SUMMARY_PARTS if (a.get(k) or {}).get("says") != (b.get(k) or {}).get("says")]
    if not diff:
        return None
    if "mode" in diff and "mode" in b:
        got = [b["mode"]]
        says = b["mode"]["says"][:1].lower() + b["mode"]["says"][1:]
    else:
        got = [b[k] for k in diff if k in b and k != "mode"]
        says = _and([p["says"] for p in got]) if got else \
            "not " + a["mode"]["says"][:1].lower() + a["mode"]["says"][1:]
    return {"when": None, "says": says,
            "cites": list(dict.fromkeys(r for p in got for r in p["cites"])),
            "terms": list(dict.fromkeys(t for p in got for t in p["terms"]))}


def add_changes(answers: Sequence[dict], runs: Sequence[Tuple[int, int]], closed=()) -> None:
    """Each reading's `summary.changes` (ROUND11 A2): the other days of the year (at one moment:
    `runs` [(start day, reading)] covering 1..366) whose sentence differs, by what they say —
    [{when: "May 1–31", says: "fly fishing only", cites}], in calendar order (a run over New Year
    from its start: "Jun 1–Apr 30"); each change's terms join the reading's."""
    # ROUND20i 3 (UR4 Arjun: "NEXT Jun 1–Apr 30" read as fishable from Jun 1 on a water closed Jun 1–30): the days of a
    # `closed` reading (the verdicts' `closed`: no fishing at all) are no change's days — "Jul 1–Apr 30"
    from pipeline.deliver.answers.common import range_txt
    from pipeline.deliver.calendar import DAYS, SPEC, runs as day_runs
    days: Dict[int, List[int]] = {}
    for i, (d, r) in enumerate(runs):
        end = runs[i + 1][0] if i + 1 < len(runs) else DAYS + 1
        days.setdefault(r, []).extend(range(d, end))
    for i in days:
        me = (answers[i].get("summary") if isinstance(answers[i], dict) else None)
        if me is None:
            continue
        by_says: Dict[str, dict] = {}
        for j, ds in days.items():
            other = answers[j].get("summary") if j != i and j not in closed else None
            ch = _change(me, other) if other is not None else None
            if ch is None:
                continue
            got = by_says.setdefault(ch["says"], {**ch, "days": []})
            got["days"] += ds
        out = []
        for ch in by_says.values():
            for fm, fd, tm, td in day_runs(ch["days"]):
                out.append((SPEC.day_index(fm, fd), {"when": range_txt(fm * 100 + fd, tm * 100 + td),
                                                     "says": ch["says"], "cites": ch["cites"]}))
                me["terms"] = list(dict.fromkeys(me["terms"] + ch["terms"]))
        me["changes"] = [c for _, c in sorted(out, key=lambda t: t[0])]


def _main(e: dict) -> bool:
    return not e["circ"] and not e["targeting"] and not e["note"]


#: the fields that make a count what the Methods tab says of it ("Lines: 1.": `countTxt` reads only these; a count's
#: `members`, which the page never words, are not compared)
COUNT_SAYS = ("max", "min", "unlimited")

#: T1050: the ways whose `while` leaves out a count the Gear tab already says. The owner's pick names ice fishing only;
#: a set line's "1 line" counts set lines, not the rods of the Gear tab's Lines row, so set lining keeps its counts.
SAYS_ONLY_WHAT_DIFFERS = ("ice_fishing",)


def repeats_main_count(c: dict, main: Optional[dict], held: Sequence[dict] = ()) -> bool:
    """T1050 (owner 2026-11-24, "Only what differs"): an ice-fishing count clause that says the same count as the
    slot's MAIN answer (the Gear tab's: Dick Lake's ice-fishing "1 line" and "1 hook, lure or fly" beside the province's
    1 line and 1 attachment) repeats it, and is not listed under the way (the frame keeps it in `circumstantial` and
    `decides`). A count that differs, a spec (`must_be` / `requires`) and a slot with no main count are kept. So is a
    count whose main answer the Gear tab splits into a shore count and a boat count (`held` all boat: `_from_a_boat`,
    Kootenay Lake's main body "1 line (rod) from shore; no limit from a boat"): there the ice count says which applies
    on the ice, so it is not a repeat (review of #130). Dick Lake's "1 line (2 while alone in a boat)" is one plain
    count with a boat exception, and its ice count is a repeat."""
    if main is None or c.get("must_be") or c.get("requires") or not any(f in c for f in COUNT_SAYS):
        return False
    if _from_a_boat(held):
        return False
    b = main["c"]
    return c.get("max") == b.get("max") and c.get("min") == b.get("min") and \
        bool(c.get("unlimited")) == bool(b.get("unlimited"))


#: (T2120, RULINGS G14; owner 2026-12-29, findings page hunt3-fish-bait: "Yes, fix it") A LIFTED BAIT BAN IS THE BAIT BAN'S ONLY.
#: "EXEMPT from bait ban" (`allow: [any_bait]`; the Fraser above the Cottonwood, the lower Nechako, three creeks of Region
#: 7A) lifts the region's ban on all bait. It says nothing of a ban that names one bait itself: the province's "The use of fin
#: fish … is prohibited throughout the province". False = the mutation pin (the nearer allow wins: "Fish: OK").
A_LIFTED_BAIT_BAN_LEAVES_A_BAITS_OWN_BAN = True


def _own_ban_first(hits: List[tuple], el: str) -> List[tuple]:
    """`hits` (nearest first) with the nearest ban that names `el` itself put first, when what won is an `allow` that names
    only the whole of its kind ("any_bait")."""
    whole = PARENT.get(el)
    if not (A_LIFTED_BAIT_BAN_LEAVES_A_BAITS_OWN_BAN and whole == "any_bait" and hits and hits[0][1] == "allow"
            and hits[0][0]["c"].get("allow") == [whole]):
        return hits
    own = next((h for h in hits if h[1] == "ban" and el in (h[0]["c"].get("ban") or [])), None)
    return hits if own is None else [own, *(h for h in hits if h is not own)]


def _elements(main: Sequence[dict]) -> Dict[str, dict]:
    """What the clauses in force say of each member of each set slot: the winning clause `e`, its word `s`, the beaten `over`."""
    elems: Dict[str, dict] = {}
    for slot, members in ELEMENT_SLOTS:
        for el in members:
            hits = [(e, says_about(e["c"], el)) for e in main if e["c"].get("slot") == slot]
            hits = [(e, s) for e, s in hits if s]
            hits.sort(key=lambda h: (_order(h[0]), 0 if h[1] == "ban" else 1))
            hits = _own_ban_first(hits, el)
            if hits:
                elems[f"{slot}:{el}"] = {"e": hits[0][0], "s": hits[0][1], "over": hits[1:]}
    return elems


def _order(e: dict):
    return (e["r"].rank, -_spec(e["r"].x))


def _fly_only(elems: Dict[str, dict]) -> bool:
    """The day is fly fishing only: an `only` clause names fly fishing, and none nearer says otherwise."""
    x = elems.get("method:fly_fishing")
    return bool(x and x["s"] == "allow" and x["e"]["c"].get("only"))


def _shut_by_fly_only(elems: Dict[str, dict], method: str) -> Optional[dict]:
    """The clause that shuts `method` because the day is fly fishing only (`why` "fly_fishing_only_here"), or None."""
    x = elems.get(f"method:{method}")
    return x["e"] if x and _fly_only(elems) and x["s"] == "ban" and x["e"]["c"].get("only") else None


def no_crayfish_by(active: Sequence[Rule], kind: str):
    """RULINGS G12 (T1751): the key of the "fly fishing only" rule that shuts crayfish trapping, or None. The Methods answer
    (`resolve`) reads the same clause, so the crayfish limit and the traps never disagree."""
    e = _shut_by_fly_only(_elements([e for e in _entries(active, kind) if _main(e)]), "crayfish_trapping")
    return e["r"].key if e else None


#: (T1874, owner 2026-12-24 "yes": "On days when burbot must be released, say “Not for burbot here”. Where crayfish are
#: closed, leave out the crayfish traps.") False = the pin: Nicola Lake's "Burbot allowed" under Spear or bow, on a page
#: whose Keep list says "Burbot: release"
A_METHOD_FITS_THE_KEEP_LIST = True


def fit_the_keep_list(frames: Sequence[dict], rows_frames: Sequence[dict]) -> List[dict]:
    """THE METHODS OF A DAY AGREE WITH ITS KEEP LIST (RULINGS G13): one key's gear answers beside its rows frames, segment
    by segment. A way the province allows FOR a fish ("Spear or bow: burbot allowed") that is released or closed in every
    row here moves that fish from `for` to `not_here`, and cites the rule that holds the fish; where crayfish are closed the
    crayfish traps are left out. A day with every row closed is the whole water closed: its page draws no method, so the
    answer stays as it is (a tidal answer, which has no ways, too)."""
    if not A_METHOD_FITS_THE_KEEP_LIST:
        return list(frames)
    return [_fit_one(g, f) for g, f in zip(frames, rows_frames, strict=True)]


def _fit_one(answer: dict, frame: dict) -> dict:
    rows = (frame or {}).get("rows") or []
    if "ways" not in answer or not any(r["kind"] != "closed" for r in rows):
        return answer
    held: Dict[str, List[dict]] = {}
    for r in rows:
        for S in r["members"] or r["all_members"]:
            held.setdefault(S, []).append(r)

    def all_are(S: str, kinds: Tuple[str, ...]) -> bool:
        return S in held and all(r["kind"] in kinds for r in held[S])
    ways = []
    for w in answer["ways"]:
        if w["allowed"] and w["method"] == "crayfish_trapping" and all_are("CRA", ("closed",)):
            continue
        no = [S for S in w.get("for") or () if w["allowed"] and all_are(S, ("release", "closed"))]
        if no:
            yes = [S for S in w["for"] if S not in no]
            why = [r["win"] for S in no for r in held[S] if r.get("win") is not None]
            w = {k: v for k, v in w.items() if k != "for"}
            w.update(**({"for": yes} if yes else {}), not_here=no, cites=list(dict.fromkeys([*w["cites"], *why])))
        ways.append(w)
    return answer if ways == answer["ways"] else {**answer, "ways": ways}


def resolve(active: Sequence[Rule], kind: str, lawful: Sequence[str], *,
            timed: Sequence[Rule] = (), in_part: Sequence[Rule] = (),
            side: Sequence[Rule] = (), overruled: Sequence = (),
            while_rules: Sequence[Rule] = (), caught: Sequence[Rule] = (),
            shut_fish: frozenset = frozenset()) -> dict:
    """`shut_fish` (T1870): the fish nobody may fish for here, so a bait allowed only while fishing for them is not said.
    The gear answer for one place and day, from the gear/conduct/vessel rules IN FORCE there
    (`active`, in the page's order: reach rules then walked ones, each by id). Rule references in
    the answer are the rules' `key`s; a clause is [key, clause index]."""
    entries = _entries(active, kind)
    main = [e for e in entries if _main(e)]
    circ = [e for e in entries if not _main(e)]

    def ref(e):
        return [e["r"].key, e["i"]]

    order = _order
    counts: Dict[str, List[dict]] = {}
    specs: Dict[str, List[dict]] = {}
    for e in main:
        c = e["c"]
        if c.get("must_be") or c.get("requires"):
            specs.setdefault(c["slot"], []).append(e)
        elif "max" in c or "min" in c or c.get("unlimited"):
            counts.setdefault(c["slot"], []).append(e)
    for s in counts:
        counts[s].sort(key=lambda e: (order(e), _count_max(e["c"])))

    elems = _elements(main)

    def top(slot):
        return counts.get(slot, [None])[0]

    def verdict(k):
        x = elems.get(k)
        return x["s"] if x else None

    def method_ok(m):
        return verdict(f"method:{m}") in (None, "allow")

    def circ_for(slot):
        got = [e for e in circ if e["c"].get("slot") == slot
               and not any(t in METHOD_TOKENS for t in e["circ"])]
        if any("in_boat" in e["circ"] and e["c"].get("unlimited") for e in got):
            got = [e for e in got if "alone_in_boat" not in e["circ"]]
        return got

    def circ_ref(e):
        out = {"clause": ref(e)}
        if e["circ"]:
            out["while"] = e["circ"]
        if e["targeting_codes"]:
            out["targeting"] = e["targeting_codes"]
        if e["note"]:
            out["note"] = e["note"]
        return out

    ans: dict = {}
    ans["counts"] = {}
    for s, L in sorted(counts.items()):
        row = {"by": ref(L[0]), "over": [ref(e) for e in L[1:]]}
        held = circ_for(s)
        also = [circ_ref(e) for e in held]
        if also:
            row["also"] = also
        # ROUND10 W4: every rule deciding the row (its main clause and every circumstance beside it),
        # each cited for its Book page (Kootenay Lake's boat clause was shown, never cited)
        row["cites"] = list(dict.fromkeys([L[0]["r"].key] + [e["r"].key for e in held]))
        if s == "lines_per_angler":
            row["says"] = lines_says(L[0], held)
        ans["counts"][s] = row
    ans["specs"] = {s: [ref(e) for e in L] for s, L in sorted(specs.items())}
    ans["elements"] = {k: {"verdict": v["s"], "by": ref(v["e"]),
                           "over": [ref(e) + [s] for e, s in v["over"]]}
                       for k, v in sorted(elems.items())}
    ans["main"] = [ref(e) for e in main]
    ans["circumstantial"] = [circ_ref(e) for e in circ]

    # ---- the tiles' answers (7.2-7.6), structured; the page writes the words ------------------
    pts, barbed = top("points_per_hook"), elems.get("barb:barbed")
    barb_ban = bool(barbed and barbed["s"] == "ban")
    if pts or barb_ban:
        single = bool(pts and pts["c"].get("max") == 1)
        hook = ("single" if single else "any") + ("_barbless" if barb_ban else "")
    else:
        hook = "trebles_and_barbs"
    fly = None
    if verdict("lure:artificial_lure") == "ban" and verdict("lure:artificial_fly") == "allow":
        fly = "artificial_fly_only"
    fly_only = _fly_only(elems)
    ans["hook"] = hook
    ans["fly"] = "fly_fishing_only" if fly_only else fly
    # ROUND11 A2: the day's terminal gear in one sentence (its `changes` per year: `add_changes`)
    ans["summary"] = summary_of(summary_parts(top, elems, circ_for, hook, ans["fly"]))

    any_ban = next((elems[f"bait:{k}"] for k in ("roe", "invertebrate", "fin_fish")
                    if verdict(f"bait:{k}") == "ban"
                    and "any_bait" in (elems[f"bait:{k}"]["e"]["c"].get("ban") or [])), None)
    pos = top("bait_possession_kg")
    bait = []
    for el in ("worms", "roe", "invertebrate", "fin_fish"):
        x = any_ban if el == "worms" else elems.get(f"bait:{el}")
        ok = x is None or x["s"] == "allow"
        row: dict = {"element": el, "ok": ok, "by": ref(x["e"]) if x else None}
        if x is not None:
            c, rx = x["e"]["c"], x["e"]["r"].x
            if x["s"] == "ban" and "any_bait" in (c.get("ban") or []):
                row["why"] = "bait_ban"
            elif rx.get("water"):
                row["why"] = f"{'not_on' if x['s'] == 'ban' else 'on'}_{rx['water']}s"
            elif x["s"] == "ban" and "roe" in (c.get("except") or []):
                row["why"] = "banned_roe_ok"
            elif x["s"] != "ban":
                row["why"] = "allowed"
        if fly_only and row.get("why") != "bait_ban":
            # (T1658, answers-6; owner 2026-12-22: "Flyfishing implies artificial lure ") fly fishing is "a line to which
            # only an artificial fly is attached" (p.80): no natural bait on it, though the row prints no bait ban (the
            # Stellako River) — `bait_ban` stays the book's own ban. No `why`: the installed apps print a code they do not
            # know, and the frame already leads with "Fly fishing only"
            row = {"element": el, "ok": False, "by": ref(elems["method:fly_fishing"]["e"])}
        elif el == "roe" and x is not None and x["s"] == "allow" and pos and \
                "roe" in (pos["c"].get("of") or []):
            row["carry_kg"] = pos["c"].get("max")
        probe = "dead_fin_fish" if el == "fin_fish" else el
        held = [e for e in circ if e["c"].get("slot") == "bait"
                and (e["c"].get("allow") or e["c"].get("only"))
                and says_about(e["c"], probe) == "allow"
                and all(method_ok(m) for m in e["circ"]) and not own_ban_covers(x, e)
                # (T1870, `isbug-r30-trips-3`) not a bait for a fish that is closed here: p.8 names the Lower Pitt River
                # for white sturgeon, and p.7 closes them there (RULINGS W1, W2)
                and not (e["targeting_codes"] and shut_fish.issuperset(e["targeting_codes"]))
                # on fly-only water an allowance holds only for another way to fish (set lining, RULINGS G4)
                and (not fly_only or any(m in METHOD_TOKENS and m not in ("angling", "fly_fishing") for m in e["circ"]))]
        if held:
            row["also_allowed"] = [circ_ref(e) for e in held]
            row["allowances"] = allowances(el, held, ref)
        bait.append(row)
    # ROUND20g-h 1 (owner: "roe — still OK, not part of the ban" read against a dated bait ban): an allowed element that a
    # banned element's ban EXCEPTS names that ban — the province's year-round "fin fish … other than roe" (p.8) — on the
    # days it is in force; on a bait-ban day it is banned too, nobody's exception
    for row in bait:
        if row["ok"]:
            continue
        x = any_ban if row["element"] == "worms" else elems.get(f"bait:{row['element']}")
        if x is None or x["s"] != "ban":
            continue
        for ex in x["e"]["c"].get("except") or []:
            to = next((y for y in bait if y["element"] == ex and y["ok"]), None)
            if to is not None and "excepted_from" not in to:
                to["excepted_from"] = {"element": row["element"], "by": ref(x["e"])}
    ans["bait"] = bait
    ans["bait_ban"] = all(verdict(f"bait:{k}") == "ban" for k in ("roe", "invertebrate", "fin_fish"))

    conduct_rules = [r for r in active if r.x.get("conduct")]
    ways = []
    for k in ["angling"] + ([] if kind == "stream" else ["ice_fishing"]) + \
            ["set_lining", "spear_fishing", "crayfish_trapping", "netting", "snagging", "chumming"]:
        x = elems.get(f"method:{k}")
        w: dict = {"method": k}
        if k == "angling" and fly_only:
            w.update(allowed=True, by=ref(elems["method:fly_fishing"]["e"]),
                     why="fly_fishing_only")
        elif x is None:
            w.update(allowed=False, by=None,
                     why="not_allowed_here" if k in lawful else "not_lawful")
        elif k != "angling" and _shut_by_fly_only(elems, k):
            w.update(allowed=False, by=ref(x["e"]), why="fly_fishing_only_here")
        else:
            w.update(allowed=x["s"] == "allow", by=ref(x["e"]))
            if x["s"] == "allow":
                tg = [e for e in circ if e["c"].get("slot") == "method"
                      and (e["c"].get("when") or {}).get("targeting") and says_about(e["c"], k)]
                nf = list(dict.fromkeys(t for e in tg if says_about(e["c"], k) == "ban"
                                        for t in e["c"]["when"]["targeting"]))
                of = list(dict.fromkeys(t for e in tg if says_about(e["c"], k) == "allow"
                                        for t in e["c"]["when"]["targeting"]))
                if nf:
                    w["not_for"] = nf
                if of:
                    w["for"] = of
                info = [circ_ref(e) for e in circ if k in e["circ"]
                        and e["c"].get("slot") != "bait"
                        and not (k in SAYS_ONLY_WHAT_DIFFERS
                                 and repeats_main_count(e["c"], top(e["c"].get("slot")), circ_for(e["c"].get("slot"))))]
                if info:
                    w["while"] = info
                acts = list(dict.fromkeys(a for r in conduct_rules
                                          if k in (r.x.get("while") or [])
                                          for a in r.x["conduct"]))
                if acts:
                    w["conduct"] = acts
                wr, again = said_once([r for r in while_rules if k in (r.x.get("while") or [])])
                if wr:
                    w["while_rules"] = wr
                wr = wr + again                      # one line, every rule that says it cited
                dev_by: List = []
                if k == "angling":
                    dev = {}
                    for d in ("downrigger", "light"):
                        if d in specs:
                            dev[d] = {"must_be": [m for e in specs[d]
                                                  for m in e["c"].get("must_be") or []],
                                      "by": [ref(e) for e in specs[d]]}
                            dev_by += [e["r"].key for e in specs[d]]
                    lt = top("light_to_hook_mm")
                    if "light" in dev and lt:
                        dev["light"]["within_mm"] = lt["c"].get("max")
                        dev_by.append(lt["r"].key)
                    if dev:
                        w["devices"] = dev
                # (T1096) EVERY RULE BEHIND WHAT THE WAY PRINTS UNDER IT, `by`'s first (a count's `cites`): who it is
                # (not) for, its `while` clauses, its duties, the rules it is allowed under, its devices, in the page's
                # order. The ways' Source line cited `by` alone, so Dick Lake's "Remove your ice hut before breakup."
                # (`zp:allowable_methods.r3`) opened nothing that says it.
                said = [e["r"].key for e in tg] + [c["clause"][0] for c in info] + \
                    [r.key for r in conduct_rules if k in (r.x.get("while") or [])] + wr + dev_by
                if said:
                    w["cites"] = list(dict.fromkeys([w["by"][0], *said]))
        ways.append(w)
    ans["ways"] = ways

    # conduct, by moment (the "Always" tile): acts of conduct-carrying rules with no `while`
    rank_of = {a: i for i, a in enumerate(ALWAYS_ORDER)}
    always = sorted(((a, r.key) for r in conduct_rules if not r.x.get("while")
                     for a in r.x["conduct"]), key=lambda t: rank_of.get(t[0], 99))
    by_act: Dict[str, List] = {}
    for a, k in always:
        if k not in by_act.setdefault(a, []):
            by_act[a].append(k)
    known = {a for _, acts in MOMENTS for a, _ in acts}
    moments = {}
    for m, acts in MOMENTS:
        got = [[a, by_act[a]] for a, _ in acts if a in by_act]
        if got:
            moments[m] = got
    also = [[a, by_act[a]] for a in dict.fromkeys(a for a, _ in always) if a not in known]
    if also:
        moments["also"] = also
    ans["conduct"] = moments

    vessel, vessel_again = once([r for r in active if r.x.get("family") == "vessel"])
    vessel_timed, timed_again = once([r for r in timed if r.x.get("family") == "vessel"])
    ans["vessel"] = {"active": vessel, "timed": vessel_timed}
    ans["timed"] = [r.key for r in timed if r.x.get("gear")]
    ans["in_part"] = [r.key for r in in_part]
    ans["side"] = [r.key for r in side]
    ans["while_rules"] = [r.key for r in while_rules]
    # a duty for a fish CAUGHT some way, in force here (user ruling Q38/G6): "Any fish snagged —
    # even by accident — must be released" — whatever the angler does, never a way to fish
    ans["caught"] = [r.key for r in caught]
    ans["overruled"] = list(overruled)
    # every rule that decides something, and every rule in force that decides nothing here (its
    # clauses all beaten, or it repeats a closer rule): the page's "All gear sources"
    won = {c[0] for v in ans["counts"].values() for c in [v["by"]]} | \
        {c[0] for v in ans["specs"].values() for c in v} | \
        {v["by"][0] for v in ans["elements"].values()} | \
        {c["clause"][0] for c in ans["circumstantial"]} | {r.key for r in conduct_rules}
    ans["decides"] = [r.key for r in active if r.key in won]
    ans["repeats"] = [r.key for r in active if r.key not in won
                      and (r.x.get("gear") or r.x.get("conduct"))] + vessel_again + timed_again
    return ans


#: What a vessel rule SAYS, beside who says it and where: two rules alike in every one of these state
#: the same thing (the `rows.same_statement` test, for the vessel family's fields).
_VESSEL_SAYS = ("type", "dimension", "aspect", "level", "max_power_kw", "max_kmh", "when", "while",
                "species", "species_except", "take", "may_target", "parts", "label", "uncertain",
                "undrawn_part", "side", "in_part",
                # ...and WHERE it reaches: a rule for one water of its row (an item's extent), or for the part its
                # words name, or whose place could not be read, is not the whole-water rule beside it
                "extents", "extent_text", "unresolved", "scope")


def vessel_says(x: dict) -> str:
    """A vessel rule's statement, as one comparable string (`_VESSEL_SAYS`)."""
    return json.dumps({k: x.get(k) for k in _VESSEL_SAYS}, sort_keys=True, default=str)


#: What a rule allowed WHILE fishing one way says, beside who says it and where (`rows._SAME_FIELDS`, without the kind of
#: water: every rule compared is in force on this one water). Any other difference keeps two rules apart.
_WHILE_SAYS = ("type", "species", "species_except", "take", "unlimited", "period", "when", "lengths", "origin", "while",
               "when_targeting", "may_target", "caught", "closed_to", "condition_of", "exempts", "uncertain", "undrawn_part",
               "side", "in_part")


def while_says(x: dict) -> str:
    parts = x.get("parts") or {}
    if isinstance(parts, str):                 # the bundle's column is JSON text (`read.rules_from` leaves it so)
        parts = json.loads(parts)
    return json.dumps([{k: x.get(k) for k in _WHILE_SAYS}, parts.get("what") or x.get("label")],
                      sort_keys=True, default=str)


def said_once(rules: Sequence[Rule]) -> Tuple[list, list]:
    """(T1870, `isbug-r30-trips-4`; owner 2026-10-22: "an identical rule from two entries reads once") The rules allowed WHILE
    fishing one way: (keys shown, keys that say the same as one shown). On lakes of Regions 6 and 7A the region's row and
    p.8 both say that every game fish but burbot caught on a set line is released. Of two alike the one with no `water`
    word is shown (the page is already the lake's), else the first in the page's order."""
    shown: Dict[str, Rule] = {}
    for r in sorted(rules, key=lambda r: bool(r.x.get("water"))):
        shown.setdefault(while_says(r.x), r)
    keep = {id(r) for r in shown.values()}
    return [r.key for r in rules if id(r) in keep], [r.key for r in rules if id(r) not in keep]


def once(rules: Sequence[Rule]) -> Tuple[list, list]:
    """AN IDENTICAL RULE FROM TWO ROWS READS ONCE (owner 2026-10-22: "an identical rule from two
    entries reads once"). McCulloch Reservoir's and Minnow Lake's rows both print "Engine power
    restriction - 7.5 kW (10 hp)" and both bind the reservoir; Norbury's and Peckhams' both print "No
    powered boats". The boat list showed each twice. (keys shown, keys that repeat one shown): of rules
    saying the same (`vessel_says`), the first by the page's order — the nearest (`rank`), then a
    reach rule before a walked one, then by id — is shown; the others are still in force and still
    cited, as `repeats` (the page's "All gear sources"), never dropped."""
    shown: Dict[str, Rule] = {}
    again: List = []
    for r in sorted(rules, key=lambda r: r.rank):           # stable: the page's order within a rank
        k = vessel_says(r.x)
        if k in shown:
            again.append(r.key)
        else:
            shown[k] = r
    keep = {id(r) for r in shown.values()}
    return [r.key for r in rules if id(r) in keep], again


# --------------------------------------------------------------------------------------------
# Step 1: the reader says which rules are in force
# --------------------------------------------------------------------------------------------

def gear_subset(B: Bundle, bound: Sequence[Tuple[str, str, str]]) -> List[Tuple[str, str, str]]:
    """The bindings the gear answer reads: gear, conduct and vessel rules, rules with a `while` or
    a `caught` (a duty for a fish caught some way), and every rule lifting one of them."""
    from pipeline.regs.parsing.catalogue import PROTECTED_FISH
    every = B.rules
    stray = [rule_id((e, r)) for e, r, _ in bound if (e, r) not in every]
    if stray:
        raise AnswersError(f"gear: the rule set names rules the bundle lacks: {stray[:3]}")
    # A duty about PROTECTED fish only ("If you accidentally catch one, you must release it right
    # away", zp:protected_species.r3 — named since the RULES round) is about fish no gear answer is
    # asked for; the rows show it beside the protected-species closure.
    protected = lambda x: bool(x.get("species")) and all(c in PROTECTED_FISH  # noqa: E731
                                                         for c in x["species"])
    want = {(e, r) for e, r, _ in bound if (e, r) in every and not protected(every[(e, r)])
            and (every[(e, r)].get("family") in GEAR_FAMILIES or every[(e, r)].get("while")
                 or every[(e, r)].get("caught"))}
    lifters = {(e, r) for e, r, _ in bound if (e, r) in every
               and any((l["entry_id"], l["rule_id"]) in want
                       for l in every[(e, r)].get("exempts") or [])}
    keep = want | lifters
    return [b for b in bound if (b[0], b[1]) in keep]


class NoFishToAsk(ValueError):
    """A gear-relevant rule that speaks for no fish the reader can be asked about."""


def _ask_fish(x: dict) -> str:
    from pipeline.regs.parsing.catalogue import BOOK_SPECIES, SALMON_FISH
    for f in ("RB",) + tuple(f for f in BOOK_SPECIES if f != "RB") + tuple(SALMON_FISH):
        if read.speaks_for(x, f):
            return f
    raise NoFishToAsk(f"gear: {x['entry']}::{x['rule']} speaks for no fish the reader answers")


def states(B: Bundle, bound: Sequence[Tuple[str, str, str]], md, store, key_ix: int,
           reading: int, at=None) -> Dict:
    """`{(entry, rule): (state, partly_lifted) | (loss state, reason, by)}` for every
    gear-relevant rule in force on day `md`: THE READER'S ANSWER for the key's FULL rule set —
    the stored verdict of the key's reading (`verdicts.sqlite`, DATAFLOW P6; it used to re-ask the
    reader over a subset of the bindings) — each rule read for the first fish it speaks for (a
    gear rule names no fish; one held only while fishing for white sturgeon speaks for that fish).
    Its lifts (dated, per fish), `beside` (some hours, one side of the channel),
    `not_yet_mapped` and its (type, dimension) competition — which no longer drops a clause the
    winner never spoke about: gear and conduct dimensions carry their clause conditions, their
    means and their acts (`catalogue.CatalogueRule.dimension`, 2026-10-06). A rule that lost
    carries the reader's loss state, `reason` and `by`."""
    every = B.rules
    groups: Dict[str, List[Tuple[str, str]]] = {}
    for e, r, v in bound:
        k = (e, r)
        x = every[k]
        if not (x.get("family") in GEAR_FAMILIES or x.get("while") or x.get("caught")):
            continue
        if read.in_force(x.get("when"), md, at) == "no" or x.get("dimension") == "lift":
            continue
        groups.setdefault(_ask_fish(x), []).append(k)
    out: Dict = {}
    for fish, ks in sorted(groups.items()):
        got = {}
        for r, st, rs, by, lift in store.rows(store.verdict_id(key_ix, reading, fish, "none")):
            got[tuple(store.rule_ids[r].split("::", 1))] = (
                T.by_code(T.RuleState, st).value, bool(lift),
                None if rs is None else T.by_code(T.LossReason, rs).value,
                None if by is None else tuple(store.rule_ids[by].split("::", 1)))
        for k in ks:
            y = got.get(k)
            if y is None:
                raise AnswersError(f"gear: the stored verdict does not hold {rule_id(k)} for "
                                   f"{fish}, though it is in force and speaks for it")
            if y[0] in read.SPEAKER_STATES:
                out[k] = (y[0], y[1])
            else:
                out[k] = (y[0], y[2], y[3])
    return out


def gear_answer(B: Bundle, key: RuleKey, md, lawful: Sequence[str],
                ref: Callable = None, *, store, reading: int, at=None) -> dict:
    """The gear answer for one rule key on one reading of its year (asked on day `md` of it, at
    moment `at` — `calendar.Moment`)."""
    every = B.rules
    bound = gear_subset(B, B.sets[key.set_id])
    kind = water_kind(B, key)                            # G3 (T1249): the bundle's, never None
    st = states(B, bound, md, store, B.key_ix[key], reading, at)
    via = {(e, r): v for e, r, v in bound}
    order = sorted(via, key=lambda k: (via[k] != "reach", f"{k[0]}::{k[1]}"))
    ref = ref or (lambda k: k)

    def mk(k):
        x = every[k]
        parent = every.get((k[0], x["condition_of"])) if x.get("condition_of") else None
        return Rule(ref(k), read.place(x, via[k]), x, cond_methods(x, parent))
    active, timed, in_part, side, wr, overruled, caught = [], [], [], [], [], [], []
    for k in order:
        x = every[k]
        if x.get("water") and x["water"] != kind:
            # M3: the binding enforces a rule's `water` (feature_types); one bound to the other
            # kind of water is a binding defect, never filtered here
            raise AnswersError(f"gear: {rule_id(k)} is for {x['water']}s, bound to a {kind}")
        s = st.get(k)
        if s is None:
            continue                                     # not in force today
        state = s[0]
        if state not in read.SPEAKER_STATES:
            overruled.append({"rule": ref(k), "state": state, "reason": s[1], "by": ref(s[2])})
            continue
        if x.get("family") not in GEAR_FAMILIES:
            if state == "speaks":
                # a `caught` duty (Q38), else a `while` rule of the retention family
                (caught if x.get("caught") else wr).append(mk(k))
            continue
        if state == "speaks":
            active.append(mk(k))
        elif state == "beside":
            (side if x.get("side") else timed).append(mk(k))
        elif state == "not_yet_mapped":
            in_part.append(mk(k))
    targets = {f for r in active for f in r.x.get("when_targeting") or ()}
    return resolve(active, kind, lawful, timed=timed, in_part=in_part, side=side,
                   overruled=overruled, while_rules=wr, caught=caught,
                   shut_fish=frozenset(f for f in targets if shut_to(B, store, B.key_ix[key], reading, f)))


def shut_to(B: Bundle, store, key_ix: int, reading: int, fish: str) -> bool:
    """(T1870) Whether nobody may fish for `fish` here on this reading: its stored verdict closes the water to it
    (`project.closes`, the one closed predicate: a closure that holds only for some fish or gear, or is partly lifted, is
    none)."""
    rows = list(store.rows(store.verdict_id(key_ix, reading, fish, "none")))
    return project.closes(rows, {r[0]: closure_grade(B.rules[tuple(store.rule_ids[r[0]].split("::", 1))]) for r in rows})


def gear_readings(B: Bundle, key: RuleKey, lawful: Sequence[str], ref: Callable = rule_id, *,
                  store) -> List[dict]:
    """The key's gear answer per READING of the verdicts (each asked on its first day, at its
    moment)."""
    k = B.key_ix[key]
    ms = store.moments(k)
    got = [gear_answer(B, key, month_day(rd.first_day), lawful, ref, store=store, reading=rd.ix,
                       at=ms[rd.moment])
           for rd in store.readings(k)]
    # ROUND11 A2: each reading's sentence names the days of its year (at its moment) that differ
    shut = {i for i, rd in enumerate(store.readings(k)) if rd.closed}      # ROUND20i 3
    for m in range(len(ms)):
        add_changes(got, store.runs(k, m), closed=shut)
    return got


def gear_year(B: Bundle, key: RuleKey, lawful: Sequence[str], ref: Callable = rule_id, *,
              store, moment: Optional[int] = None) -> Dict[int, dict]:
    """The key's gear answer over the year at one moment (a key with one: None), `{start_day:
    answer}`: one per READING of the key (the verdicts', `store.runs`), equal neighbours merged;
    equal readings are answered once."""
    k = B.key_ix[key]
    got = gear_readings(B, key, lawful, ref, store=store)
    out: Dict[int, dict] = {}
    last = None
    for d, i in store.runs(k, moment):
        s = dumps(got[i])
        if s != last:
            out[d] = got[i]
            last = s
    return out


def static_tables() -> dict:
    """What every gear answer refers to: the element tree, the conduct moments with the page's
    short phrase and the model's own sentence (`guide.gear.conduct.acts[].means`)."""
    from pipeline.regs.parsing.catalogue import CONDUCT_ACTS
    from pipeline.regs.parsing.catalogue_parts.labels import COUNT_NOUNS
    return {"parent": PARENT, "methods": list(METHODS),
            # answers 2.6 (owner): a line count's noun — "1 line (rod)", "2 lines (rods)" — the
            # labels' own table (`labels.COUNT_NOUNS`); a set line keeps "line"
            "count_nouns": {k: list(v) for k, v in sorted(COUNT_NOUNS.items())},
            "moments": [[m, [[a, phrase, CONDUCT_ACTS.get(a)] for a, phrase in acts]]
                        for m, acts in MOMENTS],
            "conduct_means": dict(sorted(CONDUCT_ACTS.items()))}


# --------------------------------------------------------------------------------------------
# The `gear` section of the answers file
# --------------------------------------------------------------------------------------------

def section_scope(key: tuple, B) -> RuleKey:
    """Gear reads the part's rule key (its set's gear bindings, the key's water kind, the
    steelhead flags)."""
    from pipeline.deliver.answers.common import TIDAL_SCOPE, is_tidal, rule_key
    return TIDAL_SCOPE if is_tidal(key) else rule_key(key)


def section_prepare(scope: RuleKey, ctx):
    """(reading per day, [gear answer per run]) for one rule key, rules by export index. Tidal
    water: all year the documented tidal state (`common.TIDAL_STATE`) — no provincial gear rule,
    never "angling not allowed here" (FIX D12)."""
    import json
    from pipeline.deliver.answers.common import TIDAL_SCOPE, TIDAL_STATE
    from pipeline.deliver.calendar import DAYS
    if scope == TIDAL_SCOPE:
        return [0] * DAYS, [dict(TIDAL_STATE)]
    B = ctx.B
    lawful = ctx.cache.get("lawful")
    if lawful is None:
        lawful = ctx.cache["lawful"] = province_methods(B.rules.values())
    # per SLOT (day x moment, `answers.slots`): each reading's answer, equal answers once
    st, k = ctx.store, B.key_ix[scope]
    got = gear_readings(B, scope, lawful, ref=lambda k: ctx.rule_index[rule_id(k)], store=st)
    values: List[dict] = []
    seen: Dict[str, int] = {}
    ix = []
    for g in got:
        s = dumps(g)
        if s not in seen:
            seen[s] = len(values)
            values.append(json.loads(json.dumps(g)))
        ix.append(seen[s])
    from pipeline.deliver.answers.answers import slots
    return [ix[r] for r in slots(st, k)], values


def section_static(ctx, data: dict, guide: dict, keys, parts) -> dict:
    """What every gear answer refers to: the province's lawful methods and the element tree,
    conduct moments and phrases (`static_tables`)."""
    return {"province_methods": province_methods(ctx.B.rules.values()), **static_tables()}
