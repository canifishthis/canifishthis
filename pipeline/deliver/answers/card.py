"""THE QUOTA CARD (answers 2.8, ROUND9 A1-A3) — water-first, each fact once.

A group total (`rows.group_of`: the pool several kinds share, its sub-caps, what a water's own rule lifts
out of them) is said as the angler reads a water:

  headline    the number from THIS water with no lift: on a Region 2 stream "2 a day from this stream"
              (the stream share holding every kind), on a lake the total ("4 a day");
  origin      "Keep hatchery fish only — wild trout and char go back." where every kind keeps only one origin
              (ROUND19 6) — None where that rule holds on the share's water only (ROUND20g 1, Region 2's "Wild
              trout/char from streams", p.21): the share's tier says it (`tree` share `origin`, `origin_place`);
  lifts       each water's rule lifting kinds out of the share, said positively with whose rule it is:
              "On this river, hatchery rainbow trout 50 cm or less: up to 4 a day — this river’s rule
              replaces Region 2’s 2-from-streams limit for them." (`by`: the page cites its Book page);
              ONE line per lifting entry, each kind with its number, highest first (ROUND10 W1): "On
              this river, its own rule replaces Region 4’s 2-from-streams limit for rainbow trout (up
              to 5 a day) and Dolly Varden/bull trout (up to 2 a day)." — `each` [{kinds, n, by, fish}]
              per lifting rule, `by`/`n` the first (highest); the headline's `also` lists every lifted
              number above it, highest first;
  total_line  under a share, the region's total: "No more than 4 trout and char a day across Region 2,
              lakes included.";
  buckets     (ROUND12 2: a water's own rule bucket(s) first, then the share, then the rest)
              the kinds grouped under the cap they draw from — "Share the 2 from streams" (steelhead;
              cutthroat, brook and brown; Dolly Varden and lake trout), the lifting rule ("This river’s
              rule": rainbow trout 4), or the total — each kind with its number, origin and size, its
              duties (10 a year, record it, stop after 2) and its SPECIES (one picture each, P5); a size
              cap is a SIZE GROUP of the bucket (ROUND15 1, `sizes`), naming exactly the kinds it can bind
              ("Brown trout, Dolly Varden/bull trout, lake trout or brook trout: only 1 over 50 cm between
              them"; a cap spanning buckets on the first) — never on a kind row; a count spanning buckets
              stays a note; an own-rule bucket says its shared cap (ROUND15 5, `between`);
  replaces    (ROUND13 D) on a water's own-rule bucket, what its lifts replace, generated from them —
              each lifted cap of the region named: "Replaces Region 2’s 2-from-streams limit and 30 cm
              minimum size for hatchery rainbow trout" (ROUND19 6: the fish by name; the page's lift box is gone;
              `lifts` stay for proof);
  not_kept    (ROUND13 S) every fish the card's row holds that nobody may keep here, with whose rule:
              "Steelhead: no fishing for them" (Bella Coola r13), "Dolly Varden/bull trout: release every
              one" — so "not listed" never stands for a closure (the gate proves none may be kept);
  worked      ONE list (ROUND12 4): RULINGS Q23b with the count worked through, for a lift past the share
              ("Keep 4 rainbows here → that’s your trout and char for the day, everywhere."), then the
              kept-elsewhere examples it does not repeat ("Kept some at a lake?", over 50 cm across
              waters) — on a water with no lift those examples alone — each with the basket it starts
              from (`at`, `over_cm`) and the numbers the gate proves (`here`, `other` — another water of
              this kind, `away` — the other kind; `most` exactly or at most);
  states      which cap each card line STATES ({r, line}) — the gate refuses a cap stated twice.

Every word is built here from the rows' own arrangement (decided answers, row items, sub-caps); the card
gate (`card_check.py`) proves every number against baskets kept under the rules and verdicts.
"""
from __future__ import annotations

import math
import re
from typing import Dict, List, Optional, Sequence, Tuple

from pipeline.common import entry_id as EID
from pipeline.deliver.answers import common
from pipeline.deliver.answers.rows.groups import tables_words, two_tables

#: OWNER 2026-10-24 (T183 follow-ups): on a piece in two regions BOTH regions' size caps bind; a kind one leaves
#: out that the other's holds is not "not counting" (`_say_caps`). False = each cap read alone (the mutation pin:
#: the Similkameen card offers a second hatchery steelhead over 50 cm; the card gate refuses it).
TWO_TABLES_SIZE_CAPS_BOTH_BIND = True

INF = math.inf
_WATER_NOUNS = {"river": "river", "rivers": "river", "creek": "creek", "creeks": "creek",
                "slough": "slough", "lake": "lake", "lakes": "lake", "reservoir": "reservoir",
                "channel": "channel", "brook": "brook", "pond": "pond"}


def _js(v):
    from pipeline.deliver.answers.rows import _js as js
    return js(v)


def _names(codes: Sequence[str], conj: str = " and ") -> str:
    return common.lc_names(codes, conj)


def _cm(v, inch: bool = False) -> str:
    """A size: "50 cm", or with `inch` (ROUND19 2) "50 cm (20 in)"."""
    return common.cm_in(v) if inch else f"{_js(v)} cm"


def _size_words(lo: float, hi: float, inch: bool = False) -> str:
    if not lo and hi == INF:
        return "any size"
    if not lo:
        return f"{_cm(hi, inch)} or less"
    if hi == INF:
        return f"{_cm(lo, inch)} or longer"
    return common.range_cm_in(lo, hi) if inch else f"{_js(lo)}–{_js(hi)} cm"


def _lifted_ends(P, model: dict, S: str) -> Tuple[bool, bool]:
    """(a minimum, a maximum) a water's rule LIFTS for this kind here (ROUND12 1): a rule the reader says
    is lifted for a kept origin whose take-0 band runs from 0 (a floor: Region 2's "none under 30 cm",
    which the Vedder's r9 lifts for hatchery rainbows) or up to no end (a ceiling)."""
    from pipeline.deliver.answers.rows import _bands
    lo = hi = False
    for o in _kept_origins(model, S):
        for key, v in ((P.ladder.get(S) or {}).get(o) or {}).items():
            r = P.by_key.get(key)
            if r is None or not v or v[0] != "lifted":
                continue
            for a, b, t in _bands(r):
                if t == 0 and not a and b != INF:
                    lo = True
                if t == 0 and a and b == INF:
                    hi = True
    return lo, hi


def size_segments(P, model: dict, S: str, lo: float, hi: float) -> List[Tuple[float, float]]:
    """The ranges a kind is kept in here (ROUND18 2, the kind's `sizes`): its keep range less every slot its
    answer releases inside it ("60 cm or less, or 90 cm or longer")."""
    from pipeline.deliver.answers.rows import main_res
    R_ = model["R"].get(S) or {}
    m = main_res(R_.get("H"), R_.get("W"))
    slots = sorted((l["a"], l["b"]) for l in (m or {}).get("lines") or []
                   if l["t"] == "rel" and l["a"] and l["b"] != INF and lo < l["a"] and l["b"] < hi)
    segs, at = [], lo
    for a, b in slots:
        if a > at:
            segs.append((at, a))
        at = max(at, b)
    segs.append((at, hi))
    return segs


def _detail_words(P, model: dict, S: str, lo: float, hi: float, inch: bool = False) -> str:
    """A kind row's size (ROUND12 1/3): what is kept AND where a usual limit is lifted — the Vedder's
    hatchery rainbow "any length, 50 cm or less" (p.22 "of any length 50 cm or less": Region 2's 30 cm
    minimum is lifted); a slot as its ranges, "60 cm or less, or 90 cm or longer" (Bennett Lake's lake
    trout, none between 60 and 90 cm); every other range exactly as `_size_words`."""
    segs = size_segments(P, model, S, lo, hi)
    if len(segs) == 1:
        lifted_lo, lifted_hi = _lifted_ends(P, model, S)
        a, b = segs[0]
        if lifted_lo and not a:
            return "any length" if b == INF else f"any length, {_cm(b, inch)} or less"
        if lifted_hi and b == INF and a:
            return f"{_cm(a, inch)} or longer, any length"
    return ", or ".join(_size_words(a, b, inch) for a, b in segs)


def _speaks_for(P, model: dict, r, S: str) -> bool:
    """The reader says `r` speaks for this kind (a kept origin) here."""
    return any((((P.ladder.get(S) or {}).get(o) or {}).get(r.key) or [None])[0] == "speaks"
               for o in _kept_origins(model, S))


def _noun(P, L) -> str:
    """The water's own noun for its rule ("river", "creek", "lake"), else the part's kind."""
    name = (L.x.get("entry_name") or "").strip()
    last = re.sub(r"[^a-z]", "", (name.split() or [""])[-1].lower())
    return _WATER_NOUNS.get(last) or ("lake" if P.kind == "lake" else "stream")


def _whose(P, L) -> Tuple[str, str]:
    """(where, whose rule): ("On this river", "this river’s rule"); a ✱ row the walk carries
    ("On the Duncan River and its tributaries", "the Duncan River’s rule"); an area's or region's by
    its name."""
    from pipeline.deliver.answers.rows import badge_of
    name = re.sub(r"^the ", "", (L.x.get("entry_name") or "").strip(), flags=re.I)
    the = common.the_name(name)            # ROUND15 8: "the Bella Coola River", "Trout Lake"
    if L.via == "trib" and name:
        if L.f.get("tributaries_only"):
            # ROUND15 6 (owner): a rule the row prints for its TRIBUTARIES ONLY is said as that — Ape Creek's
            # char release is "the Bella Coola River’s rule for its tributaries", never the mainstem's rule
            return f"On {the}’s tributaries", f"{the}’s rule for its tributaries"
        return f"On {the} and its tributaries", f"{the}’s rule"
    b = badge_of(L)
    if b == "water":
        n = _noun(P, L)
        # a row naming a lake that also holds a stream (Shuswap Lake's row on the Little River): the
        # water by its name, never "this lake" on a river
        if name and (n in ("lake", "reservoir", "pond")) != (P.kind == "lake"):
            return f"On {the}", f"{the}’s rule"
        return f"On this {n}", f"this {n}’s rule"
    if b == "bc":
        return "In B.C.", "the B.C. rule"
    return (f"In {name}", f"{name}’s rule") if name else ("In this area", "this area’s rule")


def this_water(P) -> str:
    """ROUND20i 5 (UR4 Kev: "does 'here' mean the whole Vedder?"): the water a "stop fishing that water" duty names (the
    book's words, p.21 "you must stop fishing that water"): the noun of this water's own row ("river"), else the part's kind
    ("stream", "lake"); a row naming the other kind of water (a lake's row on its outlet river) is never it."""
    from collections import Counter
    from pipeline.deliver.answers.rows import badge_of
    seen = Counter(n for r in P.cands if r.via != "trib" and badge_of(r) == "water" and r.x.get("entry_name")
                   for n in [_noun(P, r)] if (n in ("lake", "reservoir", "pond")) == (P.kind == "lake"))
    return seen.most_common(1)[0][0] if seen else ("lake" if P.kind == "lake" else "stream")


def _kept_origins(model: dict, S: str) -> List[str]:
    from pipeline.deliver.answers.rows import _keepish
    R_ = model["R"].get(S) or {}
    return [o for o, k in (("hatchery", "H"), ("wild", "W"))
            if R_.get(k) and _keepish(R_[k]["status"])]


def origin_place(P, model: dict, kinds: Sequence[str], keep: str, T, share: Optional[dict]) -> Optional[str]:
    """ROUND20g 1 (owner): where the card's one-origin rule holds — "streams" ("this stream") when every kind's other
    origin is sent back by rules holding on the SHARE's kind of water only (Region 2's "Wild trout/char from streams",
    p.21: `water` stream) while the total (`T`) counts every water; None where it holds wherever the total does (the
    origin stays the group's)."""
    from pipeline.deliver.answers.rows import badge_of
    from pipeline.deliver.answers.tree import share_place
    if share is None or share["water"] is None:
        return None
    other = "W" if keep == "hatchery" else "H"
    wins = [((model["R"].get(S) or {}).get(other) or {}).get("win") for S in kinds]
    if not wins or any(w is None for w in wins):
        return None
    waters = {w.f.get("water") for w in wins}
    if len(waters) != 1 or share["water"] not in waters or T.f.get("water") == share["water"]:
        return None
    return share_place(share["water"], all(badge_of(w) in ("region", "bc") for w in wins))


def possession_of(P, model: dict, kinds: Sequence[str], total, what: str, share: Optional[dict]) -> Optional[dict]:
    """ROUND20h 3 (owner: the glossary's "a daily quota of 5" is no water's number, and the reader could not tell which daily
    number possession doubles): the possession rule holding every kind of the group (its `per_daily`, p.21 "Possession quotas
    = 2 daily quotas") on the group's TOTAL — p.80 "the possession quota is two times the daily quota", the daily quota "the
    maximum number of fish of a given species, group of species, or size class that you may keep in one calendar day" (Region
    2's trout/char 4), never the stream share, which says only where some of the 4 may come from:
      {per_daily, of, n, by, example "With 4 trout and char a day you may have 8: 2 days’ fish.",
       doubles "Possession doubles the 4 a day, not the 2 from streams." (None with no share under the total)}.
    None where no one possession rule with a multiplier holds every kind, or the total has no number."""
    from pipeline.deliver.answers.tree import share_place, share_region_wide
    if not isinstance(total, (int, float)) or not kinds:
        return None
    each = []
    for S in kinds:
        got = {k for v in (model["R"].get(S) or {}).values() if v
               for k, ro in (v.get("roles") or {}).items() if ro.get("role") == "possession"}
        each.append({k for k in got if P.by_key[k].f.get("per_daily")})
    common_ = set.intersection(*each)
    if len(common_) != 1:
        return None
    by = common_.pop()
    k = int(P.by_key[by].f["per_daily"])
    n_ = total * k
    n_ = int(n_) if float(n_).is_integer() else n_
    n = _js(n_)
    days = "1 day’s fish" if k == 1 else f"{k} days’ fish"    # ROUND20h (reader: "not 3" puzzled — said nothing)
    doubles = None
    if share is not None and share["water"] is not None and share.get("take") is not None and share["take"] < total:
        verb = {1: "is", 2: "doubles", 3: "triples"}.get(k, f"is {k} times")
        doubles = (f"Possession {verb} the {_js(total)} a day, not the {_js(share['take'])} from "
                   f"{share_place(share['water'], share_region_wide(P, share))}.")
    return {"per_daily": k, "of": int(total) if float(total).is_integer() else total, "n": n_, "by": by,
            "example": f"With {_js(total)} {what} a day you may have {n}: {days}.", "doubles": doubles}


def _raised_total_by(P, T):
    """T834: the raise of total `T` by a water's own quota (`rows.pools`), or None."""
    from pipeline.deliver.answers.rows import pools
    return next((x for x in pools(P) if x.clause.key == T.key and x.f.get("take") is not None), None)


def headline_of(n, origin: Optional[str], what: str, place: Optional[str]) -> dict:
    """T475 ask 1 (owner 2026-11-07): a share's headline in one line, from fields — "2 hatchery trout/char a day from
    streams": the number, the one origin the share's water keeps (`origin`, the resolved rules' — `origin_place`; None
    where any is kept), the group's fish as one noun (`fish`, "trout/char") and where the share holds."""
    fish = what.replace(" and ", "/")
    unit = f"{origin + ' ' if origin else ''}{fish} a day" + ("" if place is None else f" from {place}")
    return {"unit": unit, "says": f"{_js(n)} {unit}", "origin": origin, "fish": fish}


def share_info(P, model: dict, share: dict, T, total, head: dict, what: str, scope: str, kinds: Sequence[str],
               plain: bool) -> Optional[dict]:
    """T475 ask 1 (owner 2026-11-07: an ⓘ on the headline "explaining the regional total shared with lakes and 2–3
    examples from the numbers"): {title, says, by (the share's rule), examples}. Built from the share and the total; None
    where the total is a water's own (no regional total to share). `examples` (only on a REGION-WIDE share holding every
    kind of the card on its own kind of water, with no lift — `plain` — where the counts are this arithmetic) are kept-
    elsewhere lines in the `Worked` shape, each number proved by the card gate (`card_check.check_group`): keep the share on
    another water of its kind, keep 1 on the other kind, keep the whole total on the other kind."""
    from pipeline.deliver.answers.rows import badge_of
    from pipeline.deliver.answers.tree import share_place, share_region_wide
    if badge_of(T) not in ("region", "bc") or share["water"] is None:
        return None
    s, T, water = share["take"], total, share["water"]
    other = "lake" if water == "stream" else "stream"
    wide = share_region_wide(P, share)
    place = share_place(water, wide)
    info = {"title": f"Your {_js(s)} from {place} and the {_js(T)} across {scope}",
            "says": (f"The {_js(s)} from {place} are part of your {_js(T)} {what} a day across {scope}, {other}s included. "
                     f"Every one you keep that day, at any {water} or {other}, counts toward the {_js(T)}; no more than "
                     f"{_js(s)} of them may come from {place}."),
            "by": share["r"], "examples": []}
    n = head.get("n")
    if not (plain and wide and water == P.kind and isinstance(n, (int, float))):
        return info
    o = (_kept_origins(model, kinds[0]) or ["hatchery"])[0]

    def ex(at, kept, q, a, here, other_, away):
        return {"kept": kept, "q": q, "a": a, "species": list(kinds), "origin": o, "share": None, "here": here,
                "other": other_, "away": away, "at": at, "over_cm": None, "most": "exactly", "of": None}
    here1 = min(n, T - 1)
    info["examples"] = [
        ex(water, s, f"Kept {_js(s)} on another {water}?",
           f"None more from {water}s today — up to {_js(T - s)} more from {other}s.", 0, 0, T - s),
        ex(other, 1, f"Kept 1 at a {other}?",
           f"Up to {_js(here1)} more here, or up to {_js(T - 1)} more at {other}s.", here1, None, T - 1),
        ex(other, T, f"Kept {_js(T)} at {other}s?",
           f"That’s your {_js(T)} for the day: none more here or on any other water.", 0, 0, 0)]
    return info


def _items_of(rows_out: List[dict], home: int, S: str) -> List[dict]:
    """Every row item holding `S`, the group's own row first."""
    order = [rows_out[home]] + [r for i, r in enumerate(rows_out) if i != home]
    return [it for r in order for it in r.get("items") or [] if S in it["members"]]


def _kind_n(rows_out: List[dict], home: int, S: str, total) -> Tuple[Optional[float], int]:
    """The most of one kind, and which item says it: its OWN row's item (its bands) — a
    cross-reference on the group's row ("has its own limit, counts toward this one", rows F4) only
    bounds it by the number it counts toward. The Shuswap's "char 1 (none under 60 cm)" on a stream
    under it: 1, not the stream share's 4; the Flathead's tributaries' trout 1: 1, not 2. Kinds
    share a kind row only when one item holds them (one limit together): Bridge Lake's lake trout 1
    (its own row) and Region 5's Dolly Varden 1 are two rows, not "1" for both together."""
    its = _items_of(rows_out, home, S)
    got = [(n, it) for it in its if (n := _item_n(it, total)) is not None]
    if not got:
        return None, 0
    own = next((it for it in its if not it.get("xref") and it.get("bands")), got[0][1])
    return min(n for n, _ in got), id(own)


def _item_n(it: dict, total) -> Optional[float]:
    """The most of one kind the row's item keeps: its bands' top, or what its own row allows against
    the number it counts toward (a cross-reference, rows F4)."""
    if it.get("bands"):
        tops = [INF if mx is None else mx for _a, _b, mx in it["bands"]]
        return max(tops) if tops else None
    if it.get("xref"):
        against = INF if it.get("against") in (None, "unlimited") else it["against"]
        ns = [INF if x.get("n") is None else x["n"] for x in it.get("origins") or [] if not x.get("rel")]
        own = max(ns) if ns else against
        return min(own, against)
    return None


def _duty_band(r, lo: float, hi: float) -> str:
    """T763: the band of a yearly limit or record duty whose `lengths` narrow the kind's keep range [lo, hi], in the
    boundary standard's words ("over 50 cm (20 in)", the caps' composer); "" where the rule holds the whole kind
    (Shuswap's "5 a year" on a kind kept at 50 cm or longer) or has no lengths (steelhead's "10 a year")."""
    from pipeline.deliver.answers.caps import edges, rule_sides
    held = [x for x in r.x.get("lengths") or [] if x.get("take") != 0]
    if not held:
        return ""
    if len(held) > 1:
        raise common.AnswersError(f"answers: {r.key} limits a yearly limit or record duty to {len(held)} bands; "
                                  "the duty words say one")
    # the bound comes from THE ONE reader of a rule's size shape (`display.rule.size_shape`, `test_one_size_shape.py`):
    # a duty's band is a keeping range with a bottom and no top ("over 50 cm"); any other shape is refused, never guessed
    from pipeline.deliver.answers.display.rule import size_shape
    a = size_shape(r.x.get("lengths"))["min"]
    if a is None:
        raise common.AnswersError(f"answers: {r.key} limits a yearly limit or record duty to a length band that is not "
                                  "'over a size' (a bottom and no top); the duty words cannot say it")
    b = INF
    if a <= lo and b >= hi:
        return ""
    sides: Dict[float, str] = {}
    for x, side, _w in sorted(rule_sides(r), key=lambda t: t[2]):
        sides.setdefault(x, side)
    return common.band_words(a, b, *edges(sides, a, b))


#: (T1675, r3-gear-5) a yearly limit over several fish names them. False = the mutation pin: "5 a year" on each sheet
A_YEARLY_LIMIT_NAMES_ITS_FISH = True


def _yearly_fish(r) -> str:
    """The fish a yearly limit counts together, where it holds more than one: ", lake trout and Dolly
    Varden/bull trout together" (Shuswap and Mara lakes, p.28: "5 a year" on each sheet read as 5 of each)."""
    fish = common.expand(r.x.get("species") or [])
    return f", {common.lc_names(fish)} together" if len(fish) > 1 and A_YEARLY_LIMIT_NAMES_ITS_FISH else ""


def licence_duty(l: dict, lo: float, hi: float) -> Optional[str]:
    """A decided line's yearly limit or record duty in the card's words ("10 a year", "record each on your licence right
    away", a banded one naming its band); None for any other line. `_duties` and the trout table's fish sheet (T810 H)
    both say them from here."""
    r = l["r"]
    if l["t"] == "annual" and isinstance(r.f.get("take"), (int, float)):
        band = _duty_band(r, lo, hi)
        return f"{_js(r.f['take'])} {band + ' ' if band else ''}a year{_yearly_fish(r)}"
    if l["t"] == "record" or (l["t"] == "duty" and r.f.get("record_retention")):
        band = _duty_band(r, lo, hi)
        # UR1 G; ROUND20g 2 (owner: fewer words); T763: a banded duty names its band
        return (f"record each one {band} on your licence right away" if band
                else "record each on your licence right away")
    return None


def _duties(P, model: dict, S: str, n, lo: float, hi: float) -> List[str]:
    from pipeline.deliver.answers.rows import main_res
    R_ = model["R"].get(S) or {}
    m = main_res(R_.get("H"), R_.get("W"))
    out: List[str] = []
    for l in (m or {}).get("lines") or []:
        r = l["r"]
        lic = licence_duty(l, lo, hi)
        if lic is not None:
            w = lic
        elif l["t"] == "duty" and r.type == "stop_fishing_after_quota":
            # UR2 5; ROUND20g 2 (owner: fewer words); ROUND20i 5 (UR4: "here" read as the whole Vedder?): the book's "stop
            # fishing that water", named by its noun ("this river")
            w = f"stop fishing this {this_water(P)} after {_js(n)} a day"
        else:
            continue
        if w not in out:
            out.append(w)
    # (T810 ticket L) a fish's own possession line (`possession_duty`) is no longer a card duty: it was said only for
    # trout and char (`POSSESSION_FISH`), whose cards the cutover drops — the table says it on the fish's row, and J
    # proves it (`trout/check.possession_problems`, F0's lead). The kind's key still holds it (`_kinds_of`), so the tree
    # the table builder reads is the same.
    return out


#: T805 part B (owner 2026-11-16, "Keep the page line (Recommended)"): THE PAGE KEEPS ITS ONE POSSESSION LINE ("2 daily
#: quotas"); a trout or char kind whose own possession differs says it on its row — Region 7's "Lake trout: possession
#: quota = 1 daily quota" and the same for bull trout (p.58, p.64), a water's own possession quota with its size clause
#: (Cunningham Lake p.59 "Lake trout possession quota = 2 (only one over 50 cm)"; Tagish Lake p.53), the Bowron Lake Park
#: waters' "daily and possession quotas = 1" (p.43). The words come from the rules the reader says SPEAK for the fish
#: (`possession_rules`); `card_check.check_tree` proves each line's numbers from those rules. False = the mutation pin:
#: no possession line on any row (the page line alone, as before).
A_POSSESSION_ON_THE_FISH_ROW = True

#: the fish a possession line is said for (the trout and char of the book's p.80 table)
POSSESSION_FISH = frozenset({"RB", "ST", "CT", "GB", "EB", "DV", "LT"})


def possession_lead(rules: Sequence):
    """THE ONE CHOICE OF THE PAGE'S POSSESSION LEAD (trout plan F0, contract 2.11; fight #2): of the possession multipliers
    `rules` (each with `.f` and `.key`: every rule the reader gives the role `possession` on this reading, with a
    `per_daily`), the one written for every game fish, else the largest (ties by key). None when there is none. The page
    reads this choice (`RowsFrame.page_possession`, rows 34); `possession_duty` measures a fish against it; J and the
    frame-level test call it on decoded frames. Nothing else picks a lead."""
    got = [r for r in rules if r.f.get("per_daily")]
    if not got:
        return None
    every = [r for r in got if "ALL_GAME_FISH" in (r.f.get("species") or [])]
    return sorted(every or got, key=lambda r: (-float(r.f["per_daily"]), r.key))[0]


def possession_role_rules(P, model: dict, role: str = "possession") -> List:
    """Every rule the reader gives `role` on this reading, once each, in the frame's order: fish by fish, hatchery then
    wild, each answer's roles in stored order (page v36 possessionHtml's walk, the app's `rulesOfRole`)."""
    out: Dict[str, object] = {}
    for v in model["R"].values():
        for o in ("H", "W"):
            for k, ro in ((v.get(o) or {}).get("roles") or {}).items():
                if ro.get("role") == role and k not in out:
                    out[k] = P.by_key[k]
    return list(out.values())


def page_possession(P, model: dict):
    """The rule the page's one possession line states (`possession_lead` over this reading's possession multipliers)."""
    return possession_lead(possession_role_rules(P, model))


def lead_covers(lead, S: str) -> bool:
    """The page's lead speaks for the fish `S`: it is written for every game fish, or names `S` (its closed groups
    expanded). A lead naming other fish only ("Possession: the daily quota for lake trout") says nothing of `S`."""
    if lead is None:
        return False
    sp = lead.f.get("species") or []
    return "ALL_GAME_FISH" in sp or S in common.expand(sp)


def trout_only(r) -> bool:
    """A rule whose fish are all trout or char (`common.trout_char()`, the table's fish) once its groups are expanded; an
    open subject (no members) or any other fish makes it not."""
    sp = common.expand(r.f.get("species"))
    return bool(sp) and set(sp) <= common.trout_char()


def may_be_held(r, status_of) -> bool:
    """(T1887, r37-eyes-5) Whether a possession rule has a fish to hold today: False when it names its fish and every one the
    water has must go back or is closed (`status_of(S)`: its answers' statuses, none for a fish the frame does not hold).
    Region 7B's "Possession: the daily quota for Arctic grayling" stood on May 1, when every grayling goes back; bull
    and lake trout's own line already stands only on a kept row, and a yearly limit is hidden the same way (RULINGS Q32)."""
    sp = r.f.get("species") or []
    if "ALL_GAME_FISH" in sp:
        return True
    said = [st for S in common.expand(sp) for st in status_of(S)]
    return not said or any(st in common.KEEPS for st in said)


def page_line(P, model: dict) -> Optional[dict]:
    """THE PAGE'S POSSESSION ROW, CHOSEN ONCE IN PYTHON (trout plan F0, contract 2.11; `RowsFrame.page_possession`, rows 34
    only): {lead, also}; None where nothing is left for it to say (no rule has the role `possession` or
    `possession_cap` here, or only trout- or char-only counts do: the fish rows say those).

    `lead` {says, value, src}: the rule `page_possession` picks — its whole sentence (`display.rule_facts` `plain`, the
    same words the display section ships for the rule: "Possession: 2 days’ quota." and the home exception), the value
    words the page row shows ("2 days’ quota", `display.rule.possession_value`, so the app's `possessionValue` regex
    goes) and the rule; null where no multiplier speaks (a water whose only possession rule is its own count: its line
    says it). `also` [{says, src}]: the lines the page row keeps under the lead — every other multiplier of another
    number of days, then the water's own possession counts (`possession_cap`), in the frame's order — LESS every rule
    whose fish must all go back today (`may_be_held`) and every rule whose fish are all trout or char (`trout_only`):
    those are said on the table's rows (`possession_duty`; fight #3).
    A rule with no sentence is refused (the app drew no row there: a silent gap)."""
    from pipeline.deliver.answers.display.rule import possession_value, rule_facts
    per = possession_role_rules(P, model)
    caps = possession_role_rules(P, model, "possession_cap")
    lead = possession_lead(per)
    if lead is None and not caps:
        if per:
            raise common.AnswersError(f"answers: possession rules {[r.key for r in per]} speak here with no multiplier")
        return None

    def says(r) -> str:
        w = rule_facts(r.f).get("plain")
        if not w:
            raise common.AnswersError(f"answers: the possession rule {r.key} has no sentence; the page's row needs one")
        return possession_count_says(r, w, [c for c in P.by_key.values() if is_clause_of(c, r)])
    out_lead = None
    if lead is not None:
        out_lead = {"says": says(lead), "value": possession_value(lead.f), "src": lead.key}
    also = [r for r in per if r is not lead and float(r.f.get("per_daily") or 0) != float(lead.f["per_daily"])] \
        if lead is not None else []
    status_of = lambda S: [v["status"] for v in (model["R"].get(S) or {}).values() if v]      # noqa: E731
    also = [{"says": says(r), "src": r.key} for r in also + caps if not trout_only(r) and may_be_held(r, status_of)]
    if out_lead is None and not also:
        return None                             # only trout- or char-only counts: the table's rows say them
    return {"lead": out_lead, "also": also}


def possession_rules(P, model: dict, S: str) -> Tuple[List, List]:
    """(multipliers, counts): the possession rules the reader says SPEAK for the kept fish `S` (its leading origin's answer)
    other than the page's own line — a per-daily-quota rule naming it (Region 7's lake trout "1 daily quota") and a water's
    possession count with its clauses (`possession_cap` lines, the clause `within` its count)."""
    from pipeline.deliver.answers.rows import main_res
    R_ = model["R"].get(S) or {}
    m = main_res(R_.get("H"), R_.get("W"))
    if not m:
        return [], []
    page = page_possession(P, model)
    per = sorted({P.by_key[k] for k, ro in m["roles"].items() if ro.get("role") == "possession"
                  and P.by_key[k].f.get("per_daily") and P.by_key[k] is not page
                  and "ALL_GAME_FISH" not in (P.by_key[k].f.get("species") or [])}, key=lambda r: r.key)
    # (every game fish's multiplier is the page's line, a straddler's two regions' alike)
    caps = []
    for l in m["lines"]:
        if l["t"] == "possession_cap" and l["r"] not in caps:
            caps.append(l["r"])
    return per, caps


def possession_duty(P, model: dict, S: str) -> Optional[str]:
    """T805 part B: a kept trout or char's own possession, in one line, where it differs from the page's: "in your possession:
    1 day’s limit, not 2 (…)"; "in your possession: no more than 2 lake trout, only 1 over 50 cm (20 in) (…)"; a count over
    several kinds "no more than 1 trout and char in all"; each with the home exception (`POSSESSION_HOME`, RULINGS Q15).
    None where the page's line is the fish's."""
    if not A_POSSESSION_ON_THE_FISH_ROW or S not in POSSESSION_FISH:
        return None
    from pipeline.deliver.answers.display.rule import POSSESSION_HOME
    per, caps = possession_rules(P, model, S)
    tops = [r for r in caps if not r.f.get("within")]
    if len(tops) > 1:
        raise common.AnswersError(f"answers: {S} has {len(tops)} possession counts here ({[r.key for r in tops]}); "
                                  "the row says one")
    if tops:
        top = tops[0]
        if not isinstance(top.f.get("take"), (int, float)):
            raise common.AnswersError(f"answers: the possession count {top.key} has no number")
        from pipeline.deliver.answers.rows import written_name_of
        names = written_name_of(top)
        many = len(common.expand(top.f.get("species"))) > 1
        w = f"no more than {_js(top.f['take'])} {names}" + (" in all" if many else "")
        for c in [r for r in caps if r.f.get("within") == top.rule_id and r.entry_id == top.entry_id]:
            w += "".join(f", {clause}" for clause in _possession_clauses(c))
        return f"in your possession: {w} ({POSSESSION_HOME})"
    if per:
        ks = {float(r.f["per_daily"]) for r in per}
        if len(ks) > 1:
            raise common.AnswersError(f"answers: {S} has possession rules of {sorted(ks)} daily quotas here")
        k = ks.pop()
        page = page_possession(P, model)
        if page is not None and float(page.f["per_daily"]) == k and lead_covers(page, S):
            return None                         # F0: the page's lead says this very number for this fish
        days = "1 day’s limit" if k == 1 else f"{_js(k)} days’ limits"
        not_page = f", not {_js(page.f['per_daily'])}" if page is not None and float(page.f["per_daily"]) != k else ""
        return f"in your possession: {days}{not_page} ({POSSESSION_HOME})"
    return None


#: T2140 (owner 2026-12-29, hunt3-book-words "yes"): the page's own line of a possession count says the count's size clause
#: too, as the fish row does — Bennett Lake's "northern pike daily and possession quotas = 4 (only 1 over 100 cm …)" read
#: "Have no more than 4 northern pike in possession." False = the count alone (the mutation pin).
A_PAGE_POSSESSION_COUNT_SAYS_ITS_SIZES = True


def is_clause_of(c, r) -> bool:
    """`c` is a clause `within` the possession count `r` (the same row of the book)."""
    return c.f.get("within") == r.key.split("::", 1)[1] and c.key.split("::", 1)[0] == r.key.split("::", 1)[0]


def _over_clauses(c) -> List[str]:
    """A count's size clause in the approved words, the book's own: "only 1 over 100 cm (39.4 in)" — also where the clause
    prints its "none between 70 cm and 100 cm" in the same rule, so the four lakes say one sentence. A band of any other
    kind has no words here yet and is refused."""
    from pipeline.deliver.answers.rows import _bands
    out = []
    for a, b, t in _bands(c):
        t = c.f.get("take") if t is None else t
        if not t or not a:
            continue                                # none may be kept (the day's rules say so), or the fish below the size
        if b is not None and b != INF:
            raise common.AnswersError(f"answers: the possession clause {c.key} keeps {a}-{b} cm: no approved words for it")
        out.append(f"only {_js(t)} over {common.cm_in(a)}")
    return out


def possession_count_says(r, says: str, clauses: Sequence) -> str:
    """A possession count's sentence `says` with its size clauses, before the home exception: "Have no more than 4
    northern pike in possession, only 1 over 100 cm (39.4 in)."; `says` itself where it has none.
    A count whose sentence has no "in possession." to say them after is refused."""
    if not A_PAGE_POSSESSION_COUNT_SAYS_ITS_SIZES or not isinstance(r.f.get("take"), (int, float)):
        return says
    more = "".join(f", {w}" for c in sorted(clauses, key=lambda c: c.key) for w in _over_clauses(c))
    if not more:
        return says
    head, at, tail = says.partition(" in possession.")
    if not at:
        raise common.AnswersError(f"answers: the possession count {r.key} says {says!r}: no place for its sizes{more}")
    return f"{head} in possession{more}.{tail}"


def _possession_clauses(r) -> List[str]:
    """A possession count's size clause in words: each band keeping a number ("only 1 over 50 cm (20 in)"); a band
    keeping none says nothing here (no such fish may be kept at all, the day's rules say so)."""
    from pipeline.deliver.answers.caps import edges, rule_sides
    from pipeline.deliver.answers.rows import _bands
    sides: Dict[float, str] = {}
    for x, side, _w in sorted(rule_sides(r), key=lambda t: t[2]):
        sides.setdefault(x, side)
    out = []
    for a, b, t in _bands(r):
        t = r.f.get("take") if t is None else t
        if t and a:
            w = common.band_words(a, b, *edges(sides, a, b))
            # "only 1 over 50 cm (20 in)"; a band said by its number first reads "only 1 measuring 90 cm (35 in) or longer"
            out.append(f"only {_js(t)} {'measuring ' if w[:1].isdigit() else ''}{w}")
    return out


def _caps_here(P, model: dict, grp: dict, kinds: Sequence[str], share: Optional[dict]
               ) -> Tuple[List[dict], List[dict]]:
    """(size caps, count caps) that hold some of the group's kinds here: the total's own size clauses
    (and a stream share's, on a stream: Region 8's "2 over 30 cm from streams"), its count clauses
    other than the share, and every cap OUTSIDE the total the reader says speaks for a kind here
    (ROUND12 3) — a kind's own row's size clause (Bennett Lake's lake trout "only 1 over 90 cm"), the
    region's "1 over 50 cm" beside a lake's own trout quota, a count clause over two kinds (the Bella
    Coola's "of which only one may be a trout (cutthroat or rainbow)"). Each {r, take, over_cm, of}."""
    from pipeline.deliver.answers.rows import _bands, _num
    sizes = [s for s in grp["subcaps"] if s["over_cm"] is not None and s["under_cm"] is None
             and s["water"] in (None, P.kind)]
    counts = [s for s in grp["subcaps"] if s["over_cm"] is None and s["under_cm"] is None
              and s is not share and s["water"] in (None, P.kind)]
    seen = {s["r"] for s in grp["subcaps"]} | {grp["pool"]}
    for r in P.cands:
        if r.key in seen or r.k not in ("sizecap", "subcap") or r.f.get("water") not in (None, P.kind):
            continue
        of = [S for S in kinds if _speaks_for(P, model, r, S)]
        if not of:
            continue
        if r.k == "sizecap":
            hit = next(((a, b, t) for a, b, t in _bands(r) if t and a and b == INF), None)
            if hit is not None:
                sizes.append({"r": r.key, "take": _num(hit[2]), "over_cm": _num(hit[0]), "under_cm": None,
                              "of": of, "water": r.f.get("water"), "lifted": []})
        elif isinstance(r.f.get("take"), (int, float)) and r.f["take"] > 0 and not r.f.get("lengths"):
            counts.append({"r": r.key, "take": _num(r.f["take"]), "over_cm": None, "under_cm": None,
                           "of": of, "water": r.f.get("water"), "lifted": []})
    return sizes, counts


def kind_rows(b: dict) -> List[dict]:
    """A bucket's kind rows, its nested groups' included (ROUND14 3)."""
    return list(b["kinds"]) + [k for g in b.get("groups") or [] for k in g["kinds"]]


def _say_caps(P, model: dict, grp: dict, kinds: Sequence[str], info: Dict[str, dict],
              where_of: Dict[str, dict], buckets: List[dict], share: Optional[dict], what: str,
              states: List[dict]) -> None:
    """Every cap inside the group said ONCE, as a note of the bucket it governs (ROUND11 A1, ROUND12 3):
    {says, n, over_cm (0: a count of any length), kinds, not_counting, then [{n, over_cm, kinds}]} —
    a count over two kind rows ("Only 1 of these may be cutthroat trout or rainbow trout"), a size cap
    the kinds share ("Only 1 of these may be over 50 cm, not counting steelhead"), a kind's own
    ("Only 1 rainbow trout may be over 90 cm"), nested caps in order on one note ("Only 2 of these may
    be over 30 cm, and only 1 over 50 cm"). A cap is said where it binds; one another cap already
    implies (as small a size, no larger number, every kind it holds: Wahleach Lake's 1 over 40 cm under
    Region 2's 1 over 50 cm) or a count holding all its kinds with no larger number (the stream share
    of 2 under "2 over 50 cm", steelhead included) is not said."""
    sizes, counts = _caps_here(P, model, grp, kinds, share)
    stated = {x["r"] for x in states}
    rows_of = [(b, k) for b in buckets for k in b["kinds"]]

    def holding_of(K):
        return [b for b in buckets if any(where_of[S] is b for S in K)]

    # -- counts over two kind rows ------------------------------------------------------------------
    for c in sorted(counts, key=lambda c: c["take"]):
        K = [S for S in kinds if S in c["of"]]
        rk = [(b, k) for b, k in rows_of if set(k["species"]) & set(K)]
        if len(rk) < 2 or c["r"] in stated:
            continue
        free = sum(INF if k["n"] is None else k["n"] for _b, k in rk)
        holding = holding_of(K)
        if len(holding) == 1 and holding[0]["cap"] is not None:
            free = min(free, holding[0]["cap"])
        if c["take"] >= free:
            continue
        # ROUND14 3 (owner): a count over SOME of one bucket's kind rows (each wholly inside it) is a NESTED
        # GROUP of that bucket, holding those kinds with their own sizes — the Bella Coola mainstem's "of
        # which only one may be a trout (cutthroat or rainbow)": "Cutthroat trout or rainbow trout: 1 between
        # them"; a quota group comes before the size notes. Size caps stay notes.
        if len(holding) == 1 and all(set(k["species"]) <= set(K) for _b, k in rk) \
                and len(rk) < len(holding[0]["kinds"]):
            b0 = holding[0]
            moved = [k for _b, k in rk]
            b0["kinds"] = [k for k in b0["kinds"] if k not in moved]
            b0["groups"].append({"says": f"{common.cap(_names(K, ' or '))}: {_js(c['take'])} between them",
                                 "n": c["take"], "by": c["r"], "kinds": moved})
            states.append({"r": c["r"], "line": f"bucket {b0['title'] or 'the card'} group"})
            stated.add(c["r"])
            continue
        # one bucket: "Only 1 of these may be cutthroat trout or rainbow trout"; across buckets (Region 2's
        # Dolly Varden and lake trout 1 beside Chilliwack Lake's own Dolly Varden rule): the kinds named
        says = f"Only {_js(c['take'])} of these may be {_names(K, ' or ')}" if len(holding) == 1 else \
            f"Only {_js(c['take'])} {_names(K, ' or ')} a day in all"
        holding[0]["notes"].append({"says": says,
                                    "n": c["take"], "over_cm": 0, "kinds": K, "not_counting": [],
                                    "then": []})
        states.append({"r": c["r"], "line": f"bucket {holding[0]['title'] or 'the card'} note"})
        stated.add(c["r"])

    # -- size caps, smallest size first ---------------------------------------------------------------
    said: List[Tuple[dict, List[str], dict]] = []          # (cap, its kinds over the size, its note)
    covered: Dict[float, set] = {}
    # rows F17 (owner ruling 2026-10-21): a tally a water's steelhead quota raises a size clause to is said WITH
    # that clause — the steelhead it lifted named as not counting toward the clause's number, the tree's size
    # tier "… — 2 if one is a hatchery steelhead" (`tree.py`, its `extra`) — never as a cap of its own
    from pipeline.deliver.answers.rows import raise_of
    raising = [(s, raise_of(grp, s)) for s in grp["subcaps"]]
    raising = [(t, o) for t, o in raising if o is not None]
    for sc in sorted(sizes, key=lambda s: (s["over_cm"], s["take"])):
        cm = sc["over_cm"]
        over = [S for S in kinds if S in sc["of"] and info[S]["hi"] > cm]
        if not over or sc["r"] in stated or any(sc is t for t, _o in raising):
            continue
        if any(o["over_cm"] <= cm and o["take"] <= sc["take"] and set(over) <= set(ov) for o, ov, _n in said):
            continue                                       # implied by a cap already said
        # (T942) a clause a water's quota RAISES (rows F17, the Kitimat's "+1 for steelhead") is one tally that also
        # counts the fish the raise let past: a count holding the clause's own kinds to its number does not say it,
        # and it binds them even where each kind's own number is already that low (2 hatchery steelhead kept, no
        # cutthroat over 50 cm)
        raised = any(o is sc for _t, o in raising)
        if not raised and any(set(over) <= set(c["of"]) and c["take"] <= sc["take"]
                              for c in counts + ([share] if share is not None else [])):
            continue                                       # a count holding them all says it
        binds = list(over) if raised else []
        for S in over if not raised else ():
            b, n, lo = where_of[S], info[S]["n"], info[S]["lo"]
            cap_b = b["cap"] if b["cap"] is not None else INF
            shared = any(where_of[x] is not b for x in over if x != S)
            if sc["take"] < n or (lo >= cm and len(sc["of"]) > 1 and (sc["take"] < cap_b or shared)):
                binds.append(S)
        cov = covered.setdefault(cm, set())
        if not [S for S in binds if S not in cov]:
            continue
        cov |= set(over)
        holding = holding_of(over)
        first = holding[0]
        n_w = "none" if not sc["take"] else f"only {_js(sc['take'])}"
        # nested in a size group already said on this bucket: a smaller size holding every one of these
        # with a larger number — "…: only 2 over 30 cm between them, and only 1 over 50 cm"
        host = next((nt for o, ov, nt in said if nt in first["sizes"] and o["over_cm"] < cm
                     and o["take"] > sc["take"] and set(over) <= set(ov) and not nt["not_counting"]),
                    None)
        if host is not None and len(holding) == 1:
            host["says"] += f", and {n_w} over {_js(cm)} cm"
            host["then"].append({"n": sc["take"], "over_cm": cm, "species": book_order(over)})
            said.append((sc, over, host))
            states.append({"r": sc["r"], "line": f"bucket {first['title'] or 'the card'} size group"})
            stated.add(sc["r"])
            continue
        pool = kind_rows(first) if len(holding) == 1 else [k for b in buckets for k in kind_rows(b)]
        aside = [S for k in pool for S in k["species"] if S not in sc["of"] and info[S]["hi"] > cm]
        if aside and len(over) <= len(aside):
            # a cap on a few of the kinds (Region 4's "rainbow and cutthroat trout, no more than 1 over 50
            # cm"): it claims nothing of the rest (another region's cap may hold them on a boundary water)
            aside = []
        for t, o in raising:                               # rows F17: the steelhead a raise lifted out of it
            if o is sc:
                aside += [S for S in t["of"] if S not in sc["of"] and S in info and info[S]["hi"] > cm
                          and S not in aside]
        if TWO_TABLES_SIZE_CAPS_BOTH_BIND and two_tables(grp):
            # OWNER 2026-10-24 (T183): a piece in two regions is under BOTH regions' size caps. A kind this
            # cap leaves out but the other region's cap at the same size holds, sharing kinds with this one,
            # is NOT "not counting": Region 2's "1 over 50 cm (2 hatchery steelhead allowed)" beside Region
            # 8's "1 over 50 cm" on the Similkameen — a steelhead over 50 cm after a brown trout over 50 cm
            # is Region 8's second; so 1, not 2 (and the tree's "— 2 if one is a hatchery steelhead" goes)
            aside = [S for S in aside if not any(
                o is not sc and o["over_cm"] == cm and o["under_cm"] is None and S in o["of"]
                and set(o["of"]) & set(sc["of"]) for o in sizes)]
        # ROUND15 1 (owner): a size cap is a BOXED GROUP like the count groups, naming EXACTLY the kinds it
        # can bind today — kept and able to pass the size (Bella Coola May 1: brown trout, Dolly Varden/bull
        # trout, lake trout and brook trout; never cutthroat ≤33 cm, rainbow ≤50 cm or a closed steelhead)
        sp = book_order(over)
        group = {"says": f"{_named_list(sp)}: {n_w} over {_js(cm)} cm"
                         + (" between them" if len(sp) > 1 or len(over) > 1 else ""),
                 "n": sc["take"], "over_cm": cm, "by": sc["r"], "species": sp,
                 "not_counting": book_order(aside), "then": []}
        first["sizes"].append(group)
        said.append((sc, over, group))
        states.append({"r": sc["r"], "line": f"bucket {first['title'] or 'the card'} size group"})
        stated.add(sc["r"])


#: the order a bucket's replaced caps are named in: counts (the share first), size caps, minimums, maximums
_CAP_ORDER = ("share", "count", "over", "min", "max")


def _cap_name(r, inch: bool = False) -> Optional[Tuple[str, str]]:
    """(its order, its name) of a cap a water's rule lifts (ROUND13 D), from the rule's own number and
    bands: the share "2-from-streams limit", a count "1-a-day limit", a size clause "1-over-50-cm
    limit", a floor "30 cm minimum size", a ceiling "50 cm maximum size"; None for anything else (a
    closure, a release)."""
    from pipeline.deliver.answers.rows import _bands
    take = r.f.get("take")
    if isinstance(take, (int, float)) and take > 0 and not r.f.get("lengths"):
        w = r.f.get("water")
        return ("share", f"{_js(take)}-from-{w}s limit") if w else ("count", f"{_js(take)}-a-day limit")
    for a, b, t in _bands(r):
        if t and a and b == INF:
            # ROUND18 2: with inches, "limit of 1 over 50 cm (20 in)"
            return "over", (f"limit of {_js(t)} over {_cm(a, True)}" if inch else f"{_js(t)}-over-{_js(a)}-cm limit")
    for a, b, t in _bands(r):
        if t == 0 and not a and b != INF:
            return "min", f"{_cm(b, inch)} minimum size"
        if t == 0 and a and b == INF:
            return "max", f"{_cm(a, inch)} maximum size"
    return None


def _replaces(P, model: dict, ks: Sequence[str], lifters: set, inch: bool = False) -> Optional[dict]:
    """A water's own-rule bucket's statement of what it replaces (ROUND13 D, owner: the lift box goes;
    the bucket says it): {says, rules} — every cap the reader says the bucket's lifting rules (`lifters`)
    LIFT for its kinds (a kept origin), each named by its owner (`_cap_name`), for the fish it is lifted
    for, by name (ROUND19 6): the Vedder's "Replaces Region 2’s 2-from-streams limit and 30 cm minimum size for
    hatchery rainbow trout"; the Duncan's "Replaces Region 4’s 2-from-streams limit for …, and its 1-over-50-cm limit for
    rainbow trout". None when no cap is lifted."""
    got: Dict[str, List[str]] = {}
    for S in ks:
        for o in _kept_origins(model, S):
            for key, v in ((P.ladder.get(S) or {}).get(o) or {}).items():
                r = P.by_key.get(key)
                if r is None or not v or v[0] != "lifted" or v[3] not in lifters or _cap_name(r) is None:
                    continue
                if S not in got.setdefault(key, []):
                    got[key].append(S)
    if not got:
        return None
    keys = sorted(got, key=lambda k: (_CAP_ORDER.index(_cap_name(P.by_key[k])[0]), k))
    every = set(ks)
    # one phrase per set of fish, the caps lifted for every kind of the bucket first
    sets: List[Tuple[frozenset, List[str]]] = []
    for k in sorted(keys, key=lambda k: set(got[k]) != every):
        fs = frozenset(got[k])
        hit = next((x for x in sets if x[0] == fs), None)
        if hit is None:
            sets.append((fs, [k]))
        else:
            hit[1].append(k)
    said: set = set()
    parts = []
    for fs, ks_ in sets:
        owners: Dict[str, List[str]] = {}
        for k in ks_:
            x = P.by_key[k].x
            owners.setdefault(x.get("entry_name") or "the region", []).append(_cap_name(P.by_key[k], inch)[1])
        # ROUND18 2: "Region 4’s 2-from-streams limit and the limit of 1 over 50 cm (20 in)"
        whose = common.join([f"{'its' if o in said else o + '’s'} "
                             f"{common.join([('the ' + n if i and n.startswith('limit of') else n) for i, n in enumerate(ns)], ' and ')}"
                             for o, ns in owners.items()], " and ")
        said |= set(owners)
        # ROUND19 6 (owner: "… minimum size for these fish" read as the brook trout's): the fish it is replaced for,
        # by name, with their origin where they keep only one ("for hatchery rainbow trout")
        mine = [S for S in ks if S in fs]
        org = {tuple(_kept_origins(model, S)) for S in mine}
        for_ = (f"{org.pop()[0]} " if len(org) == 1 and len(next(iter(org))) == 1 else "") + _names(mine)
        parts.append(f"{whose} for {for_}")
    return {"says": "Replaces " + ", and ".join(parts),
            "rules": [k for _fs, ks_ in sets for k in ks_]}


def book_order(codes: Sequence[str]) -> List[str]:
    """Fish in the book's order (p.80, `catalogue.BOOK_SPECIES`: rainbow trout, steelhead, cutthroat
    trout, brown trout, Dolly Varden, lake trout, brook trout, …); anything else after, as given."""
    from pipeline.regs.parsing.catalogue import BOOK_SPECIES
    rank = {S: i for i, S in enumerate(BOOK_SPECIES)}
    return sorted(codes, key=lambda S: (rank.get(S, len(rank)), list(codes).index(S)))


def _named_list(codes: Sequence[str]) -> str:
    """ROUND15 1: the kinds a size group binds, each named ("Brown trout, Dolly Varden/bull trout, lake
    trout or brook trout") — never a group's name, which would claim kinds it does not bind."""
    return common.cap(common.each_name(codes, " or "))


def _named_with_members(codes: Sequence[str]) -> str:
    """ROUND14 6 (owner): a closed group said WITH its members, "Char (Dolly Varden/bull trout, lake trout
    and brook trout)"; fish that are no group joined, "Rainbow trout and cutthroat trout"."""
    names = [common.lc(common.sp_name(c)) for c in codes]
    g = common.group_for(codes)
    if g:
        return f"{common.cap(g)} ({common.join(names)})"
    return common.cap(common.join(names))


def _not_kept(P, model: dict, row: dict, kinds: Sequence[str]) -> List[dict]:
    """ROUND13 S (owner): every fish the card's row holds (`all_members`) that no origin may keep here,
    SAID — {species, status: closed | release, says, by, rules, whose}: "Steelhead: no fishing for them"
    with "this river’s rule" (the Bella Coola's r13; the page cites `by`'s Book page), "Dolly Varden/bull
    trout: release every one". ROUND14 6 (owner): ONE line per status and deciding ROW — the Vedder's May
    hatchery rainbow and cutthroat releases (r6, r7) are "Rainbow trout and cutthroat trout: release every
    one", `rules` every deciding rule, `by` the first — fish in the book's order (`book_order`), lines in
    the order of their first fish, a closed group named with its members (`_named_with_members`)."""
    from pipeline.deliver.answers.rows import main_res
    out: Dict[tuple, dict] = {}
    for S in book_order(row.get("all_members") or []):
        if S in kinds:
            continue
        R_ = model["R"].get(S) or {}
        m = main_res(R_.get("H"), R_.get("W"))
        if not m or m["status"] not in ("closed", "release") or m.get("win") is None:
            continue
        whose = _whose(P, m["win"])[1]
        key = (m["status"], m["win"].entry_id, whose)
        x = out.get(key)
        if x is None:
            x = out[key] = {"species": [], "status": m["status"], "by": m["win"].key, "rules": [],
                            "whose": whose}
        x["species"].append(S)
        if m["win"].key not in x["rules"]:
            x["rules"].append(m["win"].key)
    for x in out.values():
        name = "Steelhead" if x["species"] == ["ST"] and P.steelhead_water else _named_with_members(x["species"])
        # UR1 F (user panel: may I catch and release?): the book's p.4 legend — "you may not deliberately fish for the
        # species named even if your intention is to release … If you accidentally catch [one], you must release it".
        # T475 ask 2 (owner 2026-11-07: "Steelhead: closed, no catch and release"): the line says it short; what an
        # accidental hook means is the ⓘ (`term`: the glossary's `no_fishing_for`, the p.4 legend in plain words)
        x["says"] = f"{name}: " + ("closed, no catch and release" if x["status"] == "closed" else "release every one")
    return [{"species": x["species"], "status": x["status"], "says": x["says"], "by": x["by"],
             "rules": x["rules"], "whose": x["whose"], **({"term": NO_FISHING_TERM} if x["status"] == "closed" else {})}
            for x in out.values()]


#: T475 ask 2: the glossary term a closed fish's ⓘ opens (`glossary.t_no_fishing_for`: "If you catch one by accident,
#: release it at once.")
NO_FISHING_TERM = "no_fishing_for"


def card_of(P, model: dict, grp: dict, rows_out: List[dict], home: int) -> dict:
    """The card fields of one group total (see the module docstring)."""
    from pipeline.deliver.answers.rows import _lift_words, _kept, badge_of, written_name_of, keep_range, pools
    T = P.by_key[grp["pool"]]
    total = grp["total"]
    unlimited = total == "unlimited"
    kinds = list(grp["kinds"])
    what = written_name_of(T)
    states: List[dict] = []
    # the stream (lake) share holding EVERY kind of the total (the lead share, rows 7)
    # (T834: or a RAISED total's own number, `rows.groups.A_RAISED_TOTAL_IS_ONE_BOX` — a share-like cap with no water)
    share = next((s for s in grp["subcaps"] if (s["water"] or s["r"] == grp["pool"]) and s["over_cm"] is None
                  and s["under_cm"] is None
                  and set(s["of"]) | {S for L in s["lifted"] for S in L["members"]} == set(kinds)),
                 None)
    sizes = [s for s in grp["subcaps"] if s["over_cm"] is not None and not s["water"]]

    by_lift = {S: L["by"] for L in (share or {}).get("lifted", []) for S in L["members"]}
    cap_all = INF if unlimited else total

    # -- every kind: its own number, keep range, and the INNER pool holding it --------------------
    # A kind whose decided winner is another pool than the total (a water's own "trout 1": the St.
    # Mary's tributaries, Abbott Lake, the Dean; an area's: the Liard watershed's bull trout 1)
    # draws from THAT cap, smaller than the share or the total it would otherwise share: it gets
    # a bucket of its own, and the headline is what this water allows (RULINGS P9, ROUND9 P1/P4).
    info: Dict[str, dict] = {}
    for S in kinds:
        n, said_by = _kind_n(rows_out, home, S, total)
        if n is None:
            n = cap_all
        lo, hi = keep_range(P, model, [S]) or (0, INF)
        default = share["take"] if share is not None and S in share["of"] else cap_all
        m = _kept(model, S)
        W = m["win"] if m else None
        # ROUND14 3 (owner): WHOSE RULE a bucket is. A water's own pool smaller than the share or the total
        # draws its kinds into its own bucket; one printing the SAME number as the region's share does too
        # — the Bella Coola mainstem's "trout/char daily quota = 2" (Apr 1-May 31) is the river's rule,
        # never "all Region 5 streams combined" though Region 5's 2 from streams says the same
        own_equal = W is not None and share is not None and S in share["of"] and badge_of(W) == "water"
        inner = W if (W is not None and W.k == "pool" and W.key != grp["pool"] and S not in by_lift
                      and isinstance(W.f.get("take"), (int, float)) and not W.f.get("unlimited")
                      and (W.f["take"] < default or (own_equal and W.f["take"] == default))) else None
        info[S] = {"n": n, "said_by": said_by, "lo": lo, "hi": hi, "inner": inner}

    def capacity(K: Sequence[str], base) -> Optional[float]:
        """How many of the kinds `K` this water lets you keep together, at most `base`: each inner
        pool holds its kinds to its number, every other kind to its own; a sub-cap of the total
        holding every one of them (a count clause, the share, a size clause every one of them is
        wholly inside) holds them together."""
        best = INF if base is None else base
        held: Dict[str, float] = {}
        free = 0
        for S in K:
            W = info[S]["inner"]
            if W is not None:
                held[W.key] = held.get(W.key, 0) + info[S]["n"]
            else:
                free += info[S]["n"]
        best = min(best, free + sum(min(v, P.by_key[k].f["take"]) for k, v in held.items()))
        for sc in grp["subcaps"]:
            if sc["under_cm"] is not None or not set(K) <= set(sc["of"]):
                continue
            if sc["over_cm"] is not None and not all(info[S]["lo"] >= sc["over_cm"] for S in K):
                continue
            best = min(best, sc["take"])
        if best == INF:
            return None
        return int(best) if float(best).is_integer() else best

    # -- headline: this water's number with no lift ------------------------------------------------
    if unlimited:
        head = {"n": None, "unit": f"no daily limit on {what}", "says": f"No daily limit on {what}"}
    else:
        base = share["take"] if share is not None else total
        n_head = capacity(kinds, base)
        # UR2 1 (user panel: the big "2 a day from this stream" read as the party's limit): whose number it is
        from pipeline.deliver.answers.tree import share_place, share_region_wide
        unit = (f"a day per angler from {share_place(share['water'], share_region_wide(P, share))}"
                if share is not None and share["water"] is not None
                else "a day per angler")   # ROUND20f 3: a region's share "from streams"
        head = {"n": n_head, "unit": unit, "says": f"{_js(n_head)} {unit}"}
        inners = {info[S]["inner"].key for S in kinds if info[S]["inner"] is not None}
        if n_head == base:
            states.append({"r": share["r"] if share is not None else grp["pool"], "line": "headline"})
        elif len(inners) == 1 and all(info[S]["inner"] is not None for S in kinds) \
                and n_head == P.by_key[next(iter(inners))].f["take"]:
            states.append({"r": next(iter(inners)), "line": "headline"})

    # -- origin ----------------------------------------------------------------------------------
    os_ = {tuple(_kept_origins(model, S)) for S in kinds}
    origin = None
    # ROUND19 6 (owner: "Hatchery only — release wild trout and char" read as releasing the listed fish): what to
    # keep first, then what goes back
    if os_ == {("hatchery",)}:
        origin = f"Keep hatchery fish only — wild {what} go back."
    elif os_ == {("wild",)}:
        origin = f"Keep wild fish only — hatchery {what} go back."
    one_origin = origin is not None
    # ROUND20g 1 (owner; Region 2's "And you must release: Wild trout/char from streams", p.21): where the rules sending
    # the other origin back hold on one kind of water and the total counts the other kind too, the origin is the SHARE's
    # (said on its tier, "From streams, keep hatchery fish only — …"), never the group's
    share_origin = None
    if one_origin and (got := origin_place(P, model, kinds, next(iter(os_))[0], T, share)) is not None:
        share_origin, origin = f"From {got}, {origin[0].lower()}{origin[1:]}", None
    # T475 ask 1 (owner 2026-11-07: "2 hatchery trout/char a day from streams", the hatchery-only rule folded in, with an ⓘ
    # on the regional total): the share's headline from FIELDS — its number, the share's one origin (the rule above, never
    # its sentence), the group's fish and the share's water
    if share is not None and not unlimited:
        head.update(headline_of(head["n"], next(iter(os_))[0] if share_origin is not None else None, what,
                                None if share["water"] is None else share_place(share["water"], share_region_wide(P, share))))

    # -- lifts out of the share, and the total under it ------------------------------------------
    region = (P.by_key[share["r"]].x.get("entry_name") if share else None) or "the region"
    # T623 F14 (RULINGS Z4): a straddler's card speaks of both regions' tables in one voice — the total, the share,
    # the ⓘ, the kept-elsewhere line (`groups.tables_words`); a share a water's own row sets keeps its own name
    both = tables_words(grp)
    share_both = both if share is not None and EID.is_zone(share["r"].split("::", 1)[0]) else None
    # ROUND10 W1: ONE line per lifting entry (the Duncan's rainbow and Dolly Varden rules are one row),
    # each kind with its number, highest first; `each` keeps every rule's kinds, number and `by`
    lifts: List[dict] = []
    lift_cap: Dict[str, float] = {}
    each_of: Dict[str, List[dict]] = {}
    for L in (share or {}).get("lifted", []):
        R_ = P.by_key[L["by"]]
        own = R_.f.get("take") if isinstance(R_.f.get("take"), (int, float)) \
            and not R_.f.get("unlimited") else None
        n = min(own, total) if own is not None and not unlimited else (total if not unlimited else None)
        lift_cap[L["by"]] = n
        each_of.setdefault(R_.entry_id, []).append(
            {"kinds": list(L["members"]), "n": n, "by": L["by"],
             "fish": _lift_words(P, L["by"], L["members"])})
        states.append({"r": L["by"], "line": "lift"})
    limit = ((f"{region}’s {_js(share['take'])}-a-day limit" if share["water"] is None else
              f"the {_js(share['take'])}-from-{share['water']}s limit across {share_both}" if share_both else
              f"{region}’s {_js(share['take'])}-from-{share['water']}s limit") if share is not None else "")
    for each in each_of.values():
        each.sort(key=lambda e: -(INF if e["n"] is None else e["n"]))     # stable: highest first
        where, whose = _whose(P, P.by_key[each[0]["by"]])
        allows = ["any number" if e["n"] is None else f"up to {_js(e['n'])} a day" for e in each]
        if share["water"] is None:
            # T834 (owner 12:29): "5 with exception to 20 brook trout which also uses up your 5 quota"
            t = _js(share["take"])
            named = common.join([f"{e['fish']} {a}" for e, a in zip(each, allows)], " and ")
            fish = common.join([e["fish"] for e in each], " and ")
            says = f"{where}, {named} — they count toward the {t}; past {t}, {fish} only."
        elif len(each) == 1:
            says = f"{where}, {each[0]['fish']}: {allows[0]} — {whose} replaces {limit} for them."
        else:
            named = common.join([f"{e['fish']} ({a})" for e, a in zip(each, allows)], " and ")
            says = f"{where}, its own rule replaces {limit} for {named}."
        ns = [e["n"] for e in each]
        lifts.append({"says": says, "by": each[0]["by"],
                      "kinds": list(dict.fromkeys(S for e in each for S in e["kinds"])),
                      "n": None if None in ns else max(ns), "each": each})
    # the headline's "or N if they’re …": every lifted number above it, highest first
    also = sorted((e for L in lifts for e in L["each"]
                   if e["n"] is not None and head.get("n") is not None and e["n"] > head["n"]),
                  key=lambda e: -e["n"])
    if also:
        head["also"] = [{"n": e["n"], "says": f"{_js(e['n'])} if they’re {e['fish']}"} for e in also]
    total_line = None
    if not unlimited and (share is not None or (head["n"] is not None and head["n"] < total)):
        wk = share["water"] if share is not None else ("stream" if P.kind == "stream" else "lake")
        other = "lakes" if wk == "stream" else "streams"
        scope = both or T.x.get("entry_name") or "the region"
        total_line = f"No more than {_js(total)} {what} a day per angler across {scope}, {other} included."   # UR1 A
        states.append({"r": grp["pool"], "line": "total"})
    if total_line is not None and _raised_total_by(P, T) is not None:
        # T834 (owner 12:29: "the total is 5 not 20 or 25"): a total a water's own quota raised is never said as the
        # region's; its number is the exception's ("or 20 if they’re brook trout"), the region's the headline
        total_line = None
        states = [x for x in states if x["line"] != "total"]

    # -- buckets and kind rows -------------------------------------------------------------------
    share_b = None
    if share is not None:
        share_b = {"title": f"Up to {_js(share['take'])} a day between them — "
                            + (f"{region}’s {_js(share['take'])} a day" if share["water"] is None
                               else f"all {share['water']}s in {share_both} combined" if share_both
                               else f"all {region} {share['water']}s combined"),
                   "cap": share["take"], "by": share["r"], "why": "share", "kinds": []}
    # one bucket per lifting entry (Duncan: its rainbow and its Dolly Varden rules are one row)
    lift_bucket: Dict[str, dict] = {}
    for L in (share or {}).get("lifted", []):
        R_ = P.by_key[L["by"]]
        b = lift_bucket.get(R_.entry_id)
        if b is None:
            b = {"title": common.cap(_whose(P, R_)[1]), "cap": 0, "by": L["by"], "why": "rule",
                 "kinds": []}
            lift_bucket[R_.entry_id] = b
        c = lift_cap[L["by"]]
        b["cap"] = None if c is None or b["cap"] is None else b["cap"] + c
    for b in lift_bucket.values():
        if b["cap"] is not None and not unlimited:
            b["cap"] = min(b["cap"], total)
    # one bucket per entry whose own pool holds kinds (the Shuswap's char 1 and rainbow 1: one)
    own_bucket: Dict[str, dict] = {}
    rest = {"title": None, "cap": None if unlimited else total, "by": grp["pool"], "why": "total",
            "kinds": []}
    members: Dict[int, List[str]] = {}

    def bucket_of(S):
        if S in by_lift:
            return lift_bucket[P.by_key[by_lift[S]].entry_id]
        W = info[S]["inner"]
        if W is not None:
            b = own_bucket.get(W.entry_id)
            if b is None:
                b = own_bucket[W.entry_id] = {"title": common.cap(_whose(P, W)[1]), "cap": 0,
                                              "by": W.key, "why": "rule", "kinds": [], "_w": set()}
            if W.key not in b["_w"]:
                b["_w"].add(W.key)
                b["cap"] += W.f["take"]
            return b
        if share_b is not None and S in share["of"]:
            return share_b
        return rest

    where_of = {S: bucket_of(S) for S in kinds}
    # ROUND12 2 (owner): a water's own rule bucket(s) FIRST — it is what the regs name — then the
    # region's share, then the rest of the total
    buckets: List[dict] = [b for b in (list(lift_bucket.values()) + list(own_bucket.values()) + [share_b]
                                       + [rest]) if b is not None]
    for b in buckets:
        b.pop("_w", None)
        ks = [S for S in kinds if where_of[S] is b]
        if not ks:
            continue
        if b is not share_b and b["why"] == "rule" and b not in lift_bucket.values():
            b["cap"] = min(b["cap"], share["take"] if share is not None and set(ks) <= set(share["of"])
                           else cap_all)
        b["cap"] = capacity(ks, b["cap"])
    if rest["kinds"] is not None and len([b for b in buckets if any(where_of[S] is b for S in kinds)]) > 1:
        rest["title"] = f"The rest of the {_js(total)} a day"

    rows_by: Dict[tuple, dict] = {}
    side: Dict[int, dict] = {}            # ROUND18 2: each kind row's words with inches and its ranges (the tree)
    st_cm = None
    for S in kinds:
        n, said_by, lo, hi = info[S]["n"], info[S]["said_by"], info[S]["lo"], info[S]["hi"]
        b = where_of[S]
        if b["cap"] is not None and n >= b["cap"]:
            said_by = 0                        # the bucket's own cap holds them together
        o = _kept_origins(model, S)
        ow = o[0] if len(o) == 1 else ""
        if S == "ST" and P.steelhead_water:
            from pipeline.deliver.bundle import read as RD
            st_cm = st_cm or RD._steelhead_min_cm()
            name, detail = "Steelhead", " ".join(x for x in (ow, "rainbow trout over 50 cm") if x)
            # ROUND19 1: the tree names the origin with the fish ("hatchery steelhead"), never in the detail
            detail_in = f"rainbow trout over {common.cm_in(st_cm)}"
            segs = [(st_cm, INF)]
        else:
            name = None
            detail = ", ".join(x for x in (ow, _detail_words(P, model, S, lo, hi)) if x)
            detail_in = _detail_words(P, model, S, lo, hi, inch=True)
            segs = size_segments(P, model, S, lo, hi)
        if n == 0:
            # ROUND13 Z (owner): a kind keeping none here says no size — every band of it releases (the
            # Bella Coola's cutthroat on Oct 10: "none under 25 cm and all cutthroat trout catch and
            # release" is "catch and release", never "25 cm or longer")
            detail = detail_in = "catch and release"
            segs = []
        # ROUND11 A1: a size cap is never on a kind row — the bucket's note says it once (below)
        notes: List[str] = []
        if b["why"] == "rule" and not unlimited:
            if b not in lift_bucket.values() and share is not None and S in share["of"]:
                # (ROUND14 3: not under the water's own rule printing the share's very number)
                if info[S]["inner"] is None or info[S]["inner"].f["take"] != share["take"]:
                    notes.append(f"counts toward the {_js(share['take'])}"
                                 + ("" if share["water"] is None else f" from {share['water']}s"))
            else:
                notes.append(f"counts toward the {_js(total)} a day")
        duties = _duties(P, model, S, n, lo, hi)
        # (T810 L) a fish whose own possession differs stays a kind apart, as when the card said it (the table's input)
        poss = possession_duty(P, model, S) if n != 0 else None
        key = (id(b), said_by, n, name, detail, tuple(notes), tuple(duties), poss)
        k = rows_by.get(key)
        if k is None:
            k = {"species": [], "name": name, "detail": detail, "n": None if n == INF else n,
                 "notes": notes, "duties": duties}
            rows_by[key] = k
            b["kinds"].append(k)
            side[id(k)] = {"detail": detail_in, "segs": segs, "origins": o}
        k["species"].append(S)
    for b in buckets:
        for k in b["kinds"]:
            if k["name"] is None:
                k["name"] = common.cap(_names(k["species"]))
            # ROUND15 8 (owner): each kept kind says its origin ("hatchery, 30 cm or longer") even where the
            # origin line says it for every kind — a row read alone must not look like any origin is kept
    buckets = [b for b in buckets if b["kinds"]]
    for b in buckets:
        b["notes"] = []
        b["groups"] = []
        b["sizes"] = []
    _say_caps(P, model, grp, kinds, info, where_of, buckets, share, what, states)
    # ROUND15 5 (owner): an own-rule bucket SAYS its shared cap where it holds its kinds together — the
    # Bella Coola's "Up to 2 a day between them" (the tester added the group's 1 to the other kinds' 2 and
    # got 3); one kind, or a cap no smaller than its rows together, needs none
    for b in buckets:
        rows_n = [k["n"] for k in b["kinds"]] + [s["n"] for s in b["groups"]]
        many = len({S for k in kind_rows(b) for S in k["species"]}) > 1
        free = INF if any(n is None for n in rows_n) else sum(rows_n)
        b["between"] = f"Up to {_js(b['cap'])} a day between them" \
            if b["why"] == "rule" and b["cap"] is not None and many and b["cap"] < free else None
    if len(buckets) == 1 and buckets[0]["why"] == "total":
        buckets[0]["title"] = None
    for b in buckets:
        lifters = {L["by"] for L in (share or {}).get("lifted", [])
                   if lift_bucket.get(P.by_key[L["by"]].entry_id) is b}
        b["replaces"] = _replaces(P, model, [S for S in kinds if where_of[S] is b], lifters) \
            if lifters else None
    not_kept = _not_kept(P, model, rows_out[home], kinds)

    # -- the worked count (RULINGS Q23b) -----------------------------------------------------------
    worked: List[dict] = []
    # (T834: none on a RAISED total — what its lifted fish leave on other waters is the owner's open question to BC Fish
    # and Wildlife, GOTCHAS; the card states no number for it yet)
    raised_total = _raised_total_by(P, T) is not None
    if share is not None and share["water"] is not None and lifts and not unlimited and not raised_total:
        parts = [e for L in lifts for e in L["each"]]              # every lifting rule (W1)
        main = max(parts, key=lambda L: (L["n"] or 0))
        q = main["n"] or 0
        S0 = main["kinds"][0]
        # UR2 2 (user panel: "Keep 3 rainbows here → 1 more: any kind …" confused three of six): the fish by origin and
        # name, "If you keep 3 hatchery rainbow trout: 1 more fish of any kind, from here or from a lake."
        from pipeline.deliver.answers.tree import kind_names
        said_origin = P.by_key[main["by"]].f.get("origin")           # the lifting rule's own (None: any origin)
        m_origin = said_origin or "hatchery"
        plural = kind_names(main["kinds"], main["kinds"] == ["ST"], origin=said_origin)
        other_kind = "lake" if share["water"] == "stream" else "stream"
        # T834 (RULINGS T17): a water's own quota that RAISED the share below the total (`rows.pools`: the Peace River's
        # lake trout 3 over Zone 7's 2 from streams) holds every fish here to its number, the lifted ones included
        up = next((x.f["take"] for x in pools(P) if x.clause.key == share["r"] and x.f.get("take") is not None
                   and x.f["take"] < total), None)
        # ROUND20b C4 (owner: fewer words): the two ends of the range only — all the lifted fish ("that’s your day"),
        # and as many as the share ("none from other streams — up to N more from here or from lakes"); the lines
        # between are arithmetic the reader does not need
        for k in sorted({q, share["take"]}, reverse=True):
            if k <= 0 or k < share["take"]:
                continue
            left = total - k
            # RULINGS Q23b (refined 2026-10-12): on its own water the lifted kind does not use the share
            # for the other kinds — here: the lifted kinds' rest, and the share's own number
            here = min(left, share["take"] + sum(max(0, (L["n"] or 0) - (k if L is main else 0))
                                                 for L in parts))
            if up is not None:
                here = min(here, max(0, up - k))
            if left == 0:
                a = f"that’s your {what} for the day, everywhere."
            elif k == share["take"] and here >= left:
                # ROUND20i 2 (UR4 Rob: rainbows kept here read as blocking a cutthroat here): what is still allowed HERE
                # ROUND UR7 1 (owner: "none from other streams today" read against the own tier's "Not part of the 2 from
                # streams" — both true: the lift holds only on its own waters, on other streams the region's 2 counts them)
                # (a single-frame reader test, scratchpad ur7/exp: the owner's "they count as your 2 from streams anywhere else
                # today" read 17/20 in confidence, these words — both halves in the relation's own terms — 19/20, all right)
                a = (f"they don’t use up your {_js(share['take'])} from {share['water']}s here, but on other {share['water']}s "
                     f"they count as them: none from other {share['water']}s today — up to {_js(left)} more of any kind, "
                     f"from here or from {other_kind}s.")
            elif k == share["take"]:
                a = (f"they don’t use up your {_js(share['take'])} from {share['water']}s here, but on other {share['water']}s "
                     f"they count as them: none from other {share['water']}s today — up to {_js(left)} more "
                     f"from here or from {other_kind}s.")
            elif left == 1:
                a = f"1 more fish of any kind, from here or from a {other_kind}."
            else:
                a = f"{_js(left)} more fish of any kind, from here or from {other_kind}s."
            if up is not None and left > 0 and here < left:
                # T834: the raised share holds them here — say how many of those may come from here
                a = a[:-1] + (" — none more from here." if here == 0 else f" — only {_js(here)} more from here.")
            # ROUND UR7 1: "here" — the lift is this water's (its fish count as the share's anywhere else)
            worked.append({"kept": k, "q": f"If you keep {k} {plural} here", "a": a, "species": [S0],
                           "origin": m_origin,
                           "share": share["r"], "here": here, "other": 0, "away": left,
                           "at": "here", "over_cm": None, "most": "exactly", "of": None})
    # ROUND12 4 (owner): ONE list — the keep-N lines, then the kept-elsewhere examples they do not
    # repeat (on a lifted water the stream-tally line is the keep-N count read backwards); on a water
    # with no lift the kept-elsewhere examples are the list. Each keeps the basket it starts from and
    # the number the gate proves.
    el = rows_out[home].get("elsewhere") or {}
    keep_n = bool(worked)                  # (the keep-N lines; a stream tally split by fish is still one tally's lines)
    for x in ([] if raised_total else el.get("lines") or []):
        if keep_n and x["kind"] == "stream_tally":
            continue
        # "Kept 2 elsewhere today? Keep 3 more here" is the total's arithmetic: said where this water's
        # number IS the total (Ross Lake's own trout 1 counts the fish kept elsewhere too — the
        # buckets say it)
        if x["kind"] == "tally" and (head.get("n") is None or head["n"] != rows_out[home].get("daily")):
            continue
        worked.append({"kept": x["kept"], "q": x["q"], "a": x["a"], "species": x["species"],
                       "origin": x["origin"], "share": None, "here": x["here"], "other": None,
                       "away": None, "at": x["at"], "over_cm": x["over_cm"], "most": x["most"],
                       "of": x["of"]})
    # ROUND16 1 (owner): the species × size table and the exact cap system a client checks a basket with
    from pipeline.deliver.answers import caps as CP
    sysm = CP.system(P, grp["pool"], book_order(list(dict.fromkeys(
        kinds + [S for x in not_kept for S in x["species"]]))))
    table = {**sysm["table"], "steelhead_cm": sysm["steelhead_cm"]}
    if share is not None and not unlimited and share["take"] < total:
        info = share_info(P, model, share, T, total, head, what, both or T.x.get("entry_name") or "the region", kinds,
                          plain=not lifts and all(where_of[S] is share_b for S in kinds))
        if info is not None:
            head["info"] = info
    # ROUND18 1/2/3/4/7/8 (owner): the card as a TREE of tiers holding the kinds, and its compact header
    from pipeline.deliver.answers import tree as TR
    tree, header = TR.tree_of(P, model, TR.Ctx(
        grp=grp, buckets=buckets, info=info, side=side, share=share, unlimited=unlimited, head=head,
        origin_one=(os_.pop()[0] if one_origin else None), lifting=[b for b in lift_bucket.values() if b in buckets],
        what=what, share_origin=share_origin, table=sysm["table"],
        across=TR.across_rows(rows_out, home, kinds)))          # T805: a wild limit two rows share
    return {"headline": head, "origin": origin, "lifts": lifts, "total_line": total_line,
            "buckets": buckets, "not_kept": not_kept, "worked": worked, "states": states,
            "table": table, "cap_kinds": sysm["kinds"], "caps": sysm["caps"], "tree": tree, "header": header,
            "water_max": TR.water_max(tree),   # T481: the most one angler may keep of the group here
            "possession": None if unlimited else possession_of(P, model, kinds, total, what, share)}   # ROUND20h 3
