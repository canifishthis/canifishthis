"""THE INHERITED-LINE GATE (T1783, owner 2026-12-22: "also this should be something a test would catch conflicts in a
page?") — a line the tributary walk carries ("Trout and char may be kept Nov 1–Mar 31: the Lardeau River’s exemption …")
never says more than the fish list of the same page.

It READS THE LINE AS AN ANGLER DOES, from its words: the days and the fish it names. It never asks the code that made it
(`display.decided.inherited_line`). For every part key, every line it shows on any day, and each day the line names:

  "<fish> may be kept <days>"   each fish it names may be kept that day: its decided answer (`rows`, hatchery or wild, at
                                some moment of the day) is not release or closed for all; a fish named by itself, not in a
                                group's name, is one the page's fish list has;
  "Open for <fish> <days>"      none of them is closed all that day (a fish that must be released is open to fishing);
  "Open <days>"                 the water is not closed all that day (`display.status`);
  "No <gear rule> <days>"       a gear line: it says nothing about fish, and is counted as read.

Words it cannot read are a problem, never skipped. It runs inside the card gate (`card_check.check_shipped`), so a
conflict stops the data build, and the stamp holds how many lines were read."""
from __future__ import annotations

import re
from typing import Dict, List, Optional, Sequence, Set, Tuple

from pipeline.deliver.answers.common import MONTHS, _closed_groups, _species, cap, expand, lc, sp_name
from pipeline.deliver.calendar import DAYS, LEAP, day_of

_KEPT = re.compile(r"^(?P<fish>.+) may be kept (?P<days>.+)$")
_OPEN_FOR = re.compile(r"^Open for (?P<fish>.+?) (?P<days>all year|(?:" + "|".join(MONTHS) + r") \d.*)$")
_OPEN = re.compile(r"^Open (?P<days>.+)$")
_GEAR = re.compile(r"^No (?!.*\bmay be\b).+$")
_DAY = re.compile(r"^(?P<m>" + "|".join(MONTHS) + r") (?P<d>\d+)(?:–(?:(?P<m2>" + "|".join(MONTHS) + r") )?(?P<d2>\d+))?$")


#: a fish a line names: (its code, whether it is named by itself, not in a group's name)
Named = Tuple[str, bool]


def _names() -> List[Tuple[str, Tuple[Named, ...]]]:
    """Every fish and closed group by the words a sentence says it in, the longest first ("trout and char" before "trout")."""
    out = {lc(sp_name(g)): tuple((c, False) for c in expand([g])) for g, _members in _closed_groups()}
    out.update({lc(n): ((c, True),) for c, n in _species()._SPECIES_WORDS.items() if c not in _species().SPECIES_GROUPS})
    return sorted(out.items(), key=lambda p: -len(p[0]))


def read_fish(words: str, names: Sequence[Tuple[str, Tuple[Named, ...]]]) -> Optional[Tuple[Named, ...]]:
    """"Rainbow trout, cutthroat trout and lake trout" -> the fish named; None: a word that is no fish."""
    rest, out = words, []
    while rest:
        got = next(((n, cs) for n, cs in names if rest[:len(n)].lower() == n.lower()
                    and re.match(r"(, | and |$)", rest[len(n):])), None)
        if got is None:
            return None
        out += got[1]
        rest = re.sub(r"^(, | and )", "", rest[len(got[0]):])
    return tuple(out) or None


def read_days(words: str) -> Optional[Set[int]]:
    """"Nov 1–Mar 31", "Jun 15–30, Aug 1", "all year" -> days of the year (1..366); None: no such words."""
    if words == "all year":
        return set(range(1, DAYS + 1))
    out: Set[int] = set()
    for w in words.split(", "):
        m = _DAY.match(w)
        if m is None:
            return None
        a = MONTHS.index(m["m"]) + 1
        first = int(day_of((a, int(m["d"]))))
        last = first if m["d2"] is None else int(day_of((MONTHS.index(m["m2"]) + 1 if m["m2"] else a, int(m["d2"]))))
        out |= set(range(first, last + 1)) if first <= last else set(range(first, DAYS + 1)) | set(range(1, last + 1))
    return out


def read_line(says: str, names) -> Optional[List[Tuple[str, Tuple[Named, ...], Set[int]]]]:
    """The claims of a line, [(kept | open | gear, fish, days)]; None: it cannot be read."""
    lead = says.split(": ", 1)[0]
    if _GEAR.match(lead):
        return [("gear", (), set())]
    out = []
    for clause in lead.split("; "):
        clause = cap(clause)
        m = _KEPT.match(clause) or _OPEN_FOR.match(clause) or _OPEN.match(clause)
        if m is None:
            return None
        named = "fish" in m.groupdict()
        fish, days = read_fish(m["fish"], names) if named else (), read_days(m["days"])
        if fish is None or days is None:
            return None
        out.append(("kept" if m.re is _KEPT else "open", fish, days))
    return out


def _frames_of_days(starts: Sequence[int]) -> Dict[int, List[int]]:
    """{day: the segments holding it} — a key with several moments has several segments on one day."""
    out: Dict[int, List[int]] = {}
    for i, s in enumerate(starts):
        end = next((x for x in starts[i + 1:] if x > s), DAYS + 1)
        for d in range(s, end):
            out.setdefault(d, []).append(i)
    return out


def check_key(starts: Sequence[int], display: Sequence[dict], rows: Sequence[dict], names=None) -> Tuple[int, List[str]]:
    """(lines read, problems) of one part key: its segments' start days, display frames and rows frames (decoded)."""
    said: Dict[str, None] = {}
    read = 0
    for f in display:
        for x in f.get("inherited") or ():
            said[x["says"]] = None
            read += 1
    if not said:
        return 0, []
    names = names or _names()
    at = _frames_of_days(starts)

    def shows(i: int, fish: str) -> Set[str]:
        x = rows[i]["fish"].get(fish) or {}
        return {x[o]["status"] for o in ("hatchery", "wild") if x.get(o) is not None}
    probs = []
    for says in said:
        claims = read_line(says, names)
        if claims is None:
            probs.append(f"the inherited line {says!r} cannot be read")
            continue
        for what, fish, days in claims:
            no = {"release", "closed"} if what == "kept" else {"closed"}
            for S, alone in fish or ((None, False),) if what != "gear" else ():
                if what == "kept" and alone and not any(shows(i, S) for i in range(len(rows))):
                    probs.append(f"the inherited line {says!r} names {S}, which the page's fish list does not have")
                    continue
                bad = set()
                for d in days - {LEAP}:
                    if S is None:
                        wrong = all(display[i]["status"] == "closed" for i in at[d])
                    else:
                        got = [shows(i, S) for i in at[d]]
                        wrong = all(g and g <= no for g in got)
                    if wrong:
                        bad.add(d)
                if bad:
                    from pipeline.deliver.answers.display.decided import _days_txt
                    probs.append(f"the inherited line {says!r} says {'the water' if S is None else S} "
                                 f"{'may be kept' if what == 'kept' else 'is open'}, but the page's answer is "
                                 f"{'release or closed' if what == 'kept' else 'closed'} on {_days_txt(bad)}")
    return read, probs


def check_model(model, keys=None) -> dict:
    """Every key of a built or decoded `answers.Model` (or only `keys`): {lines, problems}."""
    names, lines, probs = _names(), 0, []
    only = None if keys is None else set(keys)
    for k in range(len(model.keys)):
        if only is not None and k not in only:
            continue
        n, got = check_key(model.segments[k], model.sections["display"][k], model.sections["rows"][k], names)
        lines += n
        probs += [f"key {k}: {p}" for p in got]
    return {"lines": lines, "problems": probs}


def lines_of(wire: dict) -> Optional[int]:
    """The inherited lines an answers file holds, counted from its bytes — the floor the stamp must reach (a proof that
    silently checks nothing fails). None: the file holds no display section."""
    sec = (wire.get("sections") or {}).get("display")
    if sec is None:
        return None
    per = [len(f.get("inherited") or ()) for f in sec["frames"]]
    return sum(per[a] for at in sec["at"] for a in at)
