"""(T883) EVERY FISH'S "HOW THIS WAS DECIDED", BUILT ONCE IN PYTHON: one `DecidedFlow` (`model/steps.py`) per fish answer,
the same shape for a rows-frame fish (`Decided.decided`, the same flow on its hatchery and wild answer) and a trout row
(`FishSheet.decided`, the origins the row covers), so both families are "generated the same way" (owner 2026-11-18 ~21:30) and one check proves both.

Owner rule 2026-11-16 16:50: Python decides every word; the app draws only. Until T883 the app built the rail itself
(`flow.ts` `flowOf`): the other fish from `rows_decided.roles`, the trout from `TRow.src` paired with those roles
(`troutFlow`), and kept the old Sources list on 58 trout sheets where a `src` rule had no stored role or a head number
no step said. Here the rail is built from the stored answer itself (`win`, `narrow`, `roles`: nothing is decided again,
AGENTS 56), every step of it, uncut (gap 2: Mamquam's rainbow lists Region 2's "At most 2 hatchery trout and char a day
from streams", the rule that makes it 2), and the app draws it as given.

THE RAIL (the app's `flowOf`, which this replaces; its words `decidedWords.ts` DECIDE.K_* / T_*, the same here):
  items   each stored (rule, role, by) of the answers covered: a rule every covered answer gives one role is one item; a
          rule the origins give different roles, or only one holds, is an item per origin, its effect led by "Hatchery
          ones: " / "Wild ones: ". Rules of `src` (a trout row's whole list, Python's order) first, in that order;
  steps   the items less the other rules (possession, duty, yearly) and the quiet ones (agrees, moot, falls) and a rule
          replaced by one of the other rules; ordered by level (B.C., region, area, a tributary rule, a listed water,
          this water, federal, part), then by role (`down._order`), of two limits the one that
          sets the answer last (`A_SETTING_LIMIT_IS_LAST`); then each rule and sentence once (`_unique`: a lost
          step saying a deciding step's words goes, and a second step with the same words — where the second sets the
          answer, the first goes); then the lost steps first, the deciding ones last (review 4);
  other   possession, duty, yearly, one line each;
  aside   the quiet steps and the rules replaced by one of the other rules (folded), less one saying a deciding step's words;
  answer  one sentence (gap 3): "Keep up to 2 a day here, hatchery only." / "Release every one here." / "Closed here.";
          the most of this fish, never the total it only counts toward: "Keep up to 1 a day here, part of the 5 trout and
          char." (T1675).

THE CHECK (`check`, gap 4), run on every flow built: each step's rule holds for the fish (its stored role is the
answer's, its fish scope holds the fish, its origin the answer's), and for every covered answer the last deciding step
("sets" / "narrows") it holds is the rule that sets its answer (`narrow`, else `win`), and the kept number is the most of
this fish that the answer allows (`most_of`).
A failure stops the build naming the fish and the rule (`DecidedStepsError`).

Mutation pins (each has a test in `test_decided_steps.py` that fails with it off): `A_SETTER_SURVIVES_UNIQUE`,
`A_CHECK_LAST_DECIDING`, `A_CHECK_HOLDS`, `A_SETTING_LIMIT_IS_LAST`.
"""
from __future__ import annotations

import re
from typing import Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from pipeline.deliver.answers import engine as E
from pipeline.deliver.answers.common import AnswersError
from pipeline.deliver.answers.display.rule import INF, bands as rule_bands, written_name
from pipeline.deliver.answers.trout.down import OTHER, QUIET, _order

#: (mutation pin) False = `_unique` keeps the first of two deciding steps with the same words even where the second
#: sets the answer (the step that sets it is dropped; the check then stops the build)
A_SETTER_SURVIVES_UNIQUE = True
#: (T1675) on a water in two regions both print a limit that lowers the day (Qualcho Creek: Region 5's "2 from streams",
#: Region 6's "1 from streams, Jul 1-Oct 31"); the lower one sets the answer and is read last. False = the mutation pin
A_SETTING_LIMIT_IS_LAST = True
#: (mutation pin) False = the check no longer proves the last deciding step sets the answer
A_CHECK_LAST_DECIDING = True
#: (mutation pin) False = the check no longer proves each step's rule holds for the fish
A_CHECK_HOLDS = True


class DecidedStepsError(AnswersError):
    """A fish's "How this was decided" that does not prove its answer: the build stops."""


# ------------------------------------------------------------------------------------------------- the words (DECIDE)

K_BC = "All of B.C."
K_FEDERAL = "Federal law"
K_PART = "Part of this water"
T_COUNTS = "Counts toward this total"
T_LOWERS = "Lowers the limit"
T_CAPS = "A limit inside the total"
T_SIZE = "Size rule"
T_ALSO = "Also applies"
T_YEARLY = "Yearly limit"
T_DUTY = "Must do"
T_REPLACED_ABOVE = "Replaced by a rule above"
T_REPLACED_PLAIN = "Replaced"
T_LIFTED_PLAIN = "Lifted"
T_SAME = "Says the same"
T_MOOT = "Not used today"
T_UNNEEDED = "Not needed here"
RES_CLOSED = "Closed here."
RES_RELEASE = "Release every one here."
RES_NOLIMIT = "No daily limit here."


def k_base(n: str) -> str:
    return f"{n} · base rule"


def k_area(n: str) -> str:
    return f"{n} · area rule"


def k_down(n: str) -> str:
    return n if re.search(r"\btributar(?:y|ies)\b", n, re.I) else f"{n} · its tributaries"


def k_water(n: str) -> str:
    return f"{n} · this water’s rule"


def k_listed(n: str) -> str:
    return f"{n} · listed water"


def t_replaced(who: str) -> str:
    return f"Replaced by {who}"


def t_lifted(who: str) -> str:
    return f"Lifted by {who}"


def t_origin(origin: str, tag: Optional[str]) -> str:
    return ("Wild ones" if origin == "wild" else "Hatchery ones") + (f": {tag}" if tag else "")


#: the stored role (`rows.eval_sp`) -> the step's role (the ticket's words)
ROLE = {"governs": "sets", "contains": "counts", "narrows": "narrows", "limit": "caps", "floor": "size", "also": "also",
        "replaced": "replaced", "lifted": "lifted", "possession": "possession", "possession_cap": "possession",
        "duty": "duty", "season": "yearly", "agrees": "agrees", "moot": "moot", "falls": "falls"}
#: the roles that set the answer's number (the check's "deciding" steps)
DECIDING = ("sets", "narrows")
LOST = ("replaced", "lifted")
WITH_BY = ("replaced", "lifted", "agrees", "moot", "falls")


# ------------------------------------------------------------------------------------------------------ the levels

def _region_name(r) -> str:
    ent = r.name or ""
    if re.match(r"^(Region|Zone) ", ent):
        return ent
    return f"Region {r.region.upper()}" if getattr(r, "region", None) else ent


def level_name(r, names: Sequence[str]) -> str:
    """A rule's level as a short name ("Region 2", "Cultus Lake", "All of B.C.", "Federal law"); `names` the key's
    waters (a rule with no entry name is the water's own)."""
    if r.part:
        return K_PART
    if r.rank == -1:
        return K_FEDERAL
    if r.rank == 4:
        return K_BC
    if r.rank == 3:
        return _region_name(r)
    return r.name or (names[0] if names else "")


def _own(r, names: Sequence[str]) -> bool:
    return (r.name or (names[0] if names else "")) in names


def level_of(r, names: Sequence[str]) -> str:
    """Who says it ("Region 2 · base rule", "Cultus Lake · this water’s rule"): the app's `kickerOf`, with the key's
    waters for the sheet's water (a rule of one of them is "this water's")."""
    n = level_name(r, names)
    if r.part or r.rank in (-1, 4):
        return n
    if r.rank == 3:
        return k_base(n)
    if r.rank == 2:
        return k_area(n)
    if r.rank == 1:
        return k_down(n)
    return k_water(n) if _own(r, names) else k_listed(n)


def _layer(r, names: Sequence[str]) -> int:
    if r.part:
        return 9
    return {-1: 8, 4: 0, 3: 1, 2: 2, 1: 3}.get(r.rank, 5 if _own(r, names) else 4)


def _effect(role: str, r, by, names: Sequence[str]) -> Optional[str]:
    b = level_name(by, names) if by is not None else None
    if role == "governs" or role in ("possession", "possession_cap"):
        return None
    if role in ("replaced", "lifted"):
        named, plain = (t_replaced, T_REPLACED_PLAIN) if role == "replaced" else (t_lifted, T_LIFTED_PLAIN)
        return named(b) if b and b != level_name(r, names) else plain if b else T_REPLACED_ABOVE
    return {"contains": T_COUNTS, "narrows": T_LOWERS, "limit": T_CAPS, "floor": T_SIZE, "also": T_ALSO,
            "season": T_YEARLY, "duty": T_DUTY, "agrees": T_SAME, "moot": T_MOOT, "falls": T_UNNEEDED}.get(role)


def _squash(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


# -------------------------------------------------------------------------------------------------------- the answer

#: a steelhead is a rainbow trout longer than 50 cm (p.80; `rows.evaluate.fish_range`)
STEELHEAD_FROM = 50


def most_of(d: Mapping, rule: Callable[[int], object], fish: Optional[str] = None) -> int:
    """The most of THIS fish a keep answer allows in a day: `daily` is the total it counts toward, and a limit inside
    that total (a stored role "limit", the "caps" steps: "Keep up to 1 Dolly Varden/bull trout a day from lakes") can
    let fewer of it be kept. Every such limit holds between two lengths, so the most is the shortest way across them:
    from the smallest length to no length, a step over a limit's band costs its number, a step back costs nothing. A
    steelhead starts at 50 cm (p.80), so "only 1 over 50 cm" lets 1 be kept."""
    start = STEELHEAD_FROM if fish == "ST" else 0
    bands = [(start, INF, d["daily"])]
    for ix, role, _ in d.get("roles") or ():
        x = getattr(rule(ix), "x", None) if role in ("limit", "floor") else None
        if x is None:
            continue
        own = rule_bands(x)
        bands += [(a, INF if b is None else b, t) for a, b, t in own if t is not None]
        if not own and x.get("take") is not None:
            bands.append((start, INF, x["take"]))
    bands = [(max(a, start), b, t) for a, b, t in bands if b > start]
    ends = sorted({e for a, b, _ in bands for e in (a, b)})
    cost = {e: 0 if e == start else INF for e in ends}
    for _ in ends:
        for a, b, t in bands:
            cost[b] = min(cost[b], cost[a] + t)
        for lo, hi in zip(ends, ends[1:]):
            cost[lo] = min(cost[lo], cost[hi])
    return int(cost[INF])


def total_words(d: Mapping, rule: Callable[[int], object]) -> Optional[str]:
    """The total a keep answer's fish counts toward, "part of the 5 trout and char" (`daily` and the fish of the rule
    that sets it); None where that rule is for one kind of fish."""
    x = getattr(rule(d["narrow"] if d.get("narrow") is not None else d["win"]), "x", None)
    if x is None or len(rule(d["win"]).species) < 2:
        return None
    return f"part of the {d['daily']} {re.sub(r'^all ', '', written_name(x))}"


def answer_of(cells: Sequence[Tuple[Optional[str], Mapping]], hatchery_only: bool = False,
              rule: Callable[[int], object] = lambda ix: None, fish: Optional[str] = None) -> str:
    """The answer as one sentence (gap 3), from the covered answers' `status` and the most of this fish each allows
    (`most_of`). Where that is fewer than the total the fish counts toward, the total is named too: "Keep up to 1 a day
    here, part of the 5 trout and char." """
    st = {o: d["status"] for o, d in cells}
    keeps = [(o, most_of(d, rule, fish)) for o, d in cells if d["status"] == "keep"]
    if not keeps:
        if any(s == "no_limit" for s in st.values()):
            return RES_NOLIMIT
        return RES_CLOSED if all(s == "closed" for s in st.values()) else RES_RELEASE
    if len(keeps) == 1 and len(cells) > 1 and "no_limit" in st.values():
        o, n = keeps[0]
        return f"Keep up to {n} a day here if {o}, no daily limit if {'wild' if o == 'hatchery' else 'hatchery'}."
    if len(keeps) == 1 or len({n for _, n in keeps}) == 1:
        o, n = keeps[0]
        totals = {total_words(d, rule) if d["daily"] > n else None for _, d in cells if d["status"] == "keep"}
        part = totals.pop() if len(totals) == 1 else None
        only = hatchery_only or (len(cells) > 1 and len(keeps) == 1 and o == "hatchery")
        wild_only = len(cells) > 1 and len(keeps) == 1 and o == "wild"
        return f"Keep up to {n} a day here" + (", hatchery only" if only else ", wild only" if wild_only else "") \
            + (f", {part}" if part else "") + "."
    by = dict(keeps)
    return f"Keep up to {by['hatchery']} a day here if hatchery, up to {by['wild']} if wild."


# ---------------------------------------------------------------------------------------------------------- the rail

class _Item:
    __slots__ = ("ix", "role", "by", "origin")

    def __init__(self, ix: int, role: str, by: Optional[int], origin: Optional[str]):
        self.ix, self.role, self.by, self.origin = ix, role, by, origin


def _items(cells: Sequence[Tuple[Optional[str], Mapping]], src: Sequence[int]) -> List[_Item]:
    roles = [(o, {ix: (role, by) for ix, role, by in d.get("roles") or ()}) for o, d in cells]
    order: Dict[int, None] = {ix: None for ix in src if any(ix in m for _, m in roles)}
    for _, m in roles:
        for ix in m:
            order.setdefault(ix, None)
    tagged = len(cells) > 1
    out: List[_Item] = []
    for ix in order:
        got = [(o, m[ix]) for o, m in roles if ix in m]
        if len(got) == len(roles) and len({p for _, p in got}) == 1:
            out.append(_Item(ix, *got[0][1], None))
        else:
            out += [_Item(ix, *p, o if tagged else None) for o, p in got]
    return out


def _unique(steps: List[Tuple[_Item, dict]], setters: frozenset) -> List[Tuple[_Item, dict]]:
    won = lambda s: s[1]["role"] not in LOST          # noqa: E731
    won_words = {_squash(s[1]["words"]) for s in steps if won(s)}
    keep: Dict[str, int] = {}                          # a deciding sentence -> the step drawn for it
    for i, s in enumerate(steps):
        if not won(s):
            continue
        w = _squash(s[1]["words"])
        if w not in keep or (A_SETTER_SURVIVES_UNIQUE and s[0].ix in setters and steps[keep[w]][0].ix not in setters):
            keep[w] = i
    seen = set()
    out = []
    for i, s in enumerate(steps):
        w = _squash(s[1]["words"])
        if won(s):
            if keep[w] == i:
                out.append(s)
            continue
        if w in won_words or w in seen:
            continue
        seen.add(w)
        out.append(s)
    return out


def flow_of(cells: Sequence[Tuple[Optional[str], Mapping]], rule: Callable[[int], object], names: Sequence[str],
            src: Sequence[int] = (), hatchery_only: bool = False, fish: Optional[str] = None) -> dict:
    """The `DecidedFlow` (as a dict) of one fish answer: `cells` the covered answers [(origin, Decided dict)] (one for a
    rows-frame answer, the row's origins for a trout row), `rule` a rule index as the key's rule set holds it
    (`down.reader`'s `DownRule`), `names` the key's waters, `src` the rules in Python's own order (a trout row's), `fish`
    its code."""
    items = _items(cells, src)
    setters = frozenset(d["narrow"] if d.get("narrow") is not None else d["win"] for _, d in cells)

    def step(it: _Item) -> dict:
        r, by = rule(it.ix), (rule(it.by) if it.by is not None else None)
        eff = _effect(it.role, r, by, names)
        role = ROLE[it.role]
        return {"rule": it.ix, "role": role, "level": level_of(r, names), "words": r.says,
                "effect": t_origin(it.origin, eff) if it.origin else eff,
                "by": it.by if role in WITH_BY else None}

    other_keys = {rule(i.ix).key for i in items if i.role in OTHER}
    aside = lambda i: i.role in LOST and i.by is not None and rule(i.by).key in other_keys   # noqa: E731
    main = [i for i in items if i.role not in OTHER and i.role not in QUIET and not aside(i)]
    # stable: `src`'s order breaks ties, but of two limits of one level the one that sets the answer comes last
    last = lambda i: A_SETTING_LIMIT_IS_LAST and i.role == "narrows" and i.ix in setters   # noqa: E731
    main.sort(key=lambda i: (_layer(rule(i.ix), names), _order(i.role), last(i)))
    kept = _unique([(i, step(i)) for i in main], setters)
    kept.sort(key=lambda s: 0 if s[1]["role"] in LOST else 1)              # review 4: the deciding ones last
    steps = [s for _, s in kept]
    won_words = {_squash(s["words"]) for s in steps if s["role"] not in LOST}
    quiet = [step(i) for i in items if i.role in QUIET or aside(i)]
    # lists, as the file decodes them (the build's round trip compares the decoded answers with these)
    return {"answer": answer_of(cells, hatchery_only, rule, fish), "steps": steps,
            "other": [step(i) for i in items if i.role in OTHER],
            "aside": [s for s in quiet if _squash(s["words"]) not in won_words]}


# --------------------------------------------------------------------------------------------------------- the check

def check(flow: Mapping, fish: str, cells: Sequence[Tuple[Optional[str], Mapping]], rule: Callable[[int], object],
          where: str = "") -> None:
    """Gap 4: each step's rule holds for the fish, and each covered answer is set by the last deciding step it holds."""
    at = f"{where}: " if where else ""
    stored = [(o, {ix: role for ix, role, _ in d.get("roles") or ()}) for o, d in cells]
    for s in (*flow["steps"], *flow["other"], *flow["aside"]):
        r = rule(s["rule"])
        if A_CHECK_HOLDS:
            holds = [o for o, m in stored if s["rule"] in m and ROLE[m[s["rule"]]] == s["role"]]
            if not holds:
                raise DecidedStepsError(f"{at}{fish}: step {r.key} ({s['role']}) is no role the answer gives it")
            spp, exc, ro = getattr(r, "species", None), getattr(r, "except_", None), getattr(r, "origin", None)
            # the engine's own test (`engine._covers`): a size-free rainbow rule holds a steelhead too (T623 S12/S15;
            # the 2026-12-09 build refused the Similkameen's "Rainbow and cutthroat trout catch and release" on ST)
            covers = E._covers(r, fish) if getattr(r, "x", None) is not None else fish in spp
            if (spp and not covers) or (exc and fish in exc):
                raise DecidedStepsError(f"{at}{fish}: step {r.key} ({s['role']}) is a rule for other fish")
            if ro and not any(o in (None, ro) for o in holds):
                raise DecidedStepsError(f"{at}{fish}: step {r.key} ({s['role']}) holds for {ro} fish only")
    if not A_CHECK_LAST_DECIDING:
        return
    for o, d in cells:
        m = dict(next(x for x in stored if x[0] == o)[1])
        mine = [s for s in flow["steps"] if s["role"] in DECIDING and s["rule"] in m and ROLE[m[s["rule"]]] == s["role"]]
        setter = d["narrow"] if d.get("narrow") is not None else d["win"]
        if not mine or mine[-1]["rule"] != setter:
            last = rule(mine[-1]["rule"]).key if mine else "none"
            raise DecidedStepsError(f"{at}{fish}{'/' + o if o else ''}: the last deciding step is {last}, but the "
                                    f"answer is set by {rule(setter).key}")
        if d["status"] == "keep" and not re.search(rf"\bup to {most_of(d, rule, fish)}(\D|$)", flow["answer"]):
            raise DecidedStepsError(f"{at}{fish}{'/' + o if o else ''}: the answer {flow['answer']!r} does not say "
                                    f"the {most_of(d, rule, fish)} a day")
        part = re.search(r"part of the (\d+) ", flow["answer"])
        if part and int(part[1]) not in [x["daily"] for _o, x in cells if x["status"] == "keep"]:
            raise DecidedStepsError(f"{at}{fish}{'/' + o if o else ''}: the answer {flow['answer']!r} counts toward a "
                                    f"total no answer of the fish has")


# ------------------------------------------------------------------------------------------------------- the wiring

def trout_cells(row: Mapping, fa: Optional[Mapping]) -> List[Tuple[Optional[str], Mapping]]:
    """The answers a trout row speaks for: its origin's, else hatchery and wild (each that answers)."""
    if fa is None:
        return []
    o = row.get("origin")
    want = ("hatchery",) if o == "hatchery" else ("wild",) if o == "wild" else ("hatchery", "wild")
    return [(x, fa[x]) for x in want if fa.get(x) is not None]


def with_decided(table: dict, frame: Mapping, rule: Callable[[int], object], names: Sequence[str]) -> dict:
    """The trout table with `sheet.decided` on each row whose fish the rows frame answers (each checked)."""
    fish = frame.get("fish") or {}
    boxes = []
    for b in table["boxes"]:
        rows = []
        for r in b["rows"]:
            cells = trout_cells(r, fish.get(r["fish"]))
            if not cells:
                rows.append(r)
                continue
            only = bool(r.get("label") or b.get("label"))
            f = flow_of(cells if len(cells) > 1 else [(None, cells[0][1])], rule, names, r["src"], only, r["fish"])
            check(f, r["fish"], cells if len(cells) > 1 else [(None, cells[0][1])], rule, f"trout row {r['key']}")
            # tuples, as the trout table holds its lists before its own JSON round trip (`answers._trout_compose_key`)
            f = {**f, **{k: tuple(f[k]) for k in ("steps", "other", "aside")}}
            rows.append({**r, "sheet": {**r["sheet"], "decided": f}})
        boxes.append({**b, "rows": tuple(rows)})
    return {**table, "boxes": tuple(boxes)}


def fish_cells(fa: Mapping) -> List[Tuple[Optional[str], Mapping]]:
    """A fish answer's cells: hatchery and wild where both answer (each step then says whose where they differ), else
    the one that answers, untagged."""
    got = [(o, fa[o]) for o in ("hatchery", "wild") if fa.get(o) is not None]
    return got if len(got) > 1 else [(None, d) for _, d in got]


def with_rows_decided(frame: dict, rule: Callable[[int], object], names: Sequence[str],
                      memo: Optional[Dict[tuple, dict]] = None) -> dict:
    """A rows frame with `decided` on each fish answer: ONE flow per fish (its hatchery and wild answers together, as a
    trout row's), carried by each of its `Decided` (the wire's fish answer is [hatchery, wild, lead] indexes: a new field
    there would break the installed apps, a key inside each answer does not). Checked. The frame and its answers are
    shared between keys and segments: new dicts are returned, the inputs are not changed. `memo`: per key."""
    memo = {} if memo is None else memo
    fish = {}
    for S, fa in (frame.get("fish") or {}).items():
        cells = fish_cells(fa)
        if not cells:
            fish[S] = fa
            continue
        k = (S, id(fa.get("hatchery")), id(fa.get("wild")))
        got = memo.get(k)
        if got is None:
            f = flow_of(cells, rule, names, fish=S)
            check(f, S, cells, rule, f"rows answer {S}")
            got = memo[k] = {o: (None if fa.get(o) is None else {**fa[o], "decided": f}) for o in ("hatchery", "wild")}
        fish[S] = {**fa, **got}
    return {**frame, "fish": fish}
