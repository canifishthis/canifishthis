"""Group totals and the kept-elsewhere line (decision F14, answers 2.5): a shared limit's group
(`group_of`), its total, what is kept elsewhere (`elsewhere_of`, `over_elsewhere`), and which row holds a row
(`parent_of`)."""
from __future__ import annotations

import re

from typing import Dict, List, Optional, Sequence
from pipeline.common import entry_id as EID
from pipeline.deliver.answers import common
from pipeline.deliver.answers.common import AnswersError
from pipeline.deliver.answers.rows.rule import INF, R, _bands, _covers, _js, _keep_range, _keepish
from pipeline.deliver.answers.rows.evaluate import counts_toward, main_res
from pipeline.deliver.answers.rows.card_model import _icu_key
from pipeline.deliver.answers.rows.conds import _raise_of, pools
from pipeline.deliver.answers.rows.wire import _num, badge_of


def _kept(model: dict, S: str) -> Optional[dict]:
    """The fish's decided answer as the card reads it (the main origin's), when it keeps."""
    R_ = model["R"].get(S) or {}
    m = main_res(R_.get("H"), R_.get("W"))
    return m if m and _keepish(m["status"]) else None


def total_of(P: "Part", model: dict, row: dict) -> R:
    """The TOTAL a keep row's fish count toward (decisions F4, F14): the outer pool every member's
    answer is contained by (Vedder r9's hatchery rainbow: Region 2's 4), else the row's pool."""
    outs: Optional[List[str]] = None
    for S in row["members"]:
        m = _kept(model, S)
        ks = [k for k in m["roles"] if k != m["win"].key and counts_toward(m, k)] if m else []
        outs = ks if outs is None else [k for k in outs if k in ks]
    if not outs and A_RAISED_TOTAL_IS_ONE_BOX and row.get("pool") is not None:
        # T834 (owner 2026-11-17 12:29): a water's own quota that RAISED its region's total (`conds.pools`) is drawn in
        # that total's group — "5 trout a day; brook trout up to 20" — never as a box of its own beside it (20 + 5)
        up = _raised_total_by(P, row["pool"].key)
        if up is not None:
            return up.clause
    return P.by_key[outs[0]] if outs else row["pool"]


#: T834 (owner 2026-11-17 12:29, the one box): a region total a water's own quota RAISED (`conds.pools`: Jewel Lake's
#: brook trout 20 over Region 8's "Trout/char: 5") is ONE card group: the region's number is its headline ("5 trout/char a
#: day", a share-like cap over the fish no lift took out, with no water), the lifted fish its exception ("or 20 if they’re
#: brook trout"), the raised number the group's total. False = two groups that read as 25 (the trout check refuses it).
A_RAISED_TOTAL_IS_ONE_BOX = True


def _raised_total_by(P: "Part", lifter_key: str):
    """The raise (`conds.pools`) of a region TOTAL (not a share) by `lifter_key`, or None."""
    return next((x for x in pools(P) if x.lifter.key == lifter_key and x.clause.k == "pool"
                 and x.f.get("take") is not None), None)


def _names(codes: Sequence[str], conj: str = " or ") -> str:
    return common.lc_names(codes, conj)


def _names_short(codes: Sequence[str]) -> str:
    """RULINGS P26: the fish named shortly — a closed group by its name, one missing a member or two as the
    group "other than" them ("trout and char other than steelhead"), else each fish."""
    g = common.group_for(codes)
    if g:
        return common.lc(g)
    s = set(codes)
    for name, members in common._closed_groups():
        rest = sorted(members - s)
        if len(s) >= 3 and s < members and len(rest) <= 2:
            from pipeline.deliver.answers.card import book_order
            return (f"{common.lc(common.sp_name(name))} other than "
                    f"{common.each_name(book_order(rest), ' or ')}")
    return common.each_name(codes, " or ")


def _range_words(a, b) -> str:
    """A keep range in the book's words (bounds of a keep band are inclusive: "50 cm or less"), in cm AND inches
    (RULINGS P34: "50 cm (20 in) or less", "over 50 cm (20 in)", "20–30 cm (8–12 in)")."""
    if not a and (b is None or b == INF):
        return ""
    if not a:
        return f"{common.cm_in(b)} or less"
    if b is None or b == INF:
        return f"over {common.cm_in(a)}"
    return common.range_cm_in(a, b)


def _clauses(P: "Part", T: R) -> List[R]:
    """Every count or size clause of a total (`within` it, nested), in the part's rule order."""
    ids, out, grew = {T.rule_id}, [], True
    while grew:
        grew = False
        for r in P.cands:
            if r.f.get("within") and r.entry_id == T.entry_id and r.f["within"] in ids \
                    and r not in out:
                out.append(r)
                ids.add(r.rule_id)
                grew = True
    return [r for r in out if r.k in ("subcap", "sizecap")]


#: OWNER 2026-10-24 (T183 follow-ups): ON A PIECE IN TWO REGIONS, EVERY CAP IS THE STRICTER OF THE TWO REGIONS'.
#: A straddling piece binds both regions' tables; where both print the same total ("Trout/char: 5" in Region 3 and
#: Region 5) the reader shows one (`same_as_peer`, the lower entry id) and the other is `replaced` by it. Its
#: clauses still speak — Region 5's "2 from streams" is what holds an angler on the Fraser piece in Regions 3 and 5
#: to 2 — so the group of the winning total takes the PEER total's clauses too (`_peer_totals`), and of two clauses
#: saying the same thing the stricter, which the reader already kept (`stricter_region`). False = one table's
#: clauses only (the mutation pin: the card says 5 where 2 may be kept; the card gate refuses it).
STRADDLERS_TAKE_BOTH_TABLES_CAPS = True


def _peer_totals(P: "Part", model: dict, T: R, kinds: Sequence[str]) -> List[R]:
    """The OTHER REGION'S totals this zone total `T` stands for here: a zone table's total of another region,
    replaced by `T` (`same_as_peer`) for a fish counting toward `T`. Empty off a straddler."""
    if not (STRADDLERS_TAKE_BOTH_TABLES_CAPS and EID.is_zone(T.entry_id)):
        return []
    mine = EID.zone_region(T.entry_id)
    out: List[R] = []
    for S in kinds:
        m = _kept(model, S)
        for k, v in (m["roles"] if m else {}).items():
            r = P.by_key.get(k)
            if r is not None and r not in out and v.get("role") == "replaced" and v.get("by") == T.key \
                    and EID.is_zone(r.entry_id) and EID.zone_region(r.entry_id) != mine and r.k == T.k:
                out.append(r)
    return out


#: T2120 (owner 2026-12-29, hunt3-who-words "yes"): ON A WATER IN TWO REGIONS WHOSE TABLES PRINT THE SAME LIMIT BOTH ARE
#: NAMED, also where every number comes from one table: the Cottonwood River's 5 a day is Region 5's and Region 7A's, and
#: "counted across every Region 5 stream you fish" left out the region the other bank lies in. The group keeps the other
#: regions as `peer_regions` for `tables_words` (never shipped); a region with another number is not named.
#: False = the winning table's region alone (the mutation pin).
A_SAME_LIMIT_NAMES_BOTH_REGIONS = True


def same_limit_regions(P: "Part", model: dict, T: R, kinds: Sequence[str]) -> List[str]:
    """The other regions whose table prints the total `T` with the same number here (`_peer_totals`)."""
    if not A_SAME_LIMIT_NAMES_BOTH_REGIONS or T.f.get("take") is None:
        return []
    return sorted({EID.zone_region(r.entry_id) for r in _peer_totals(P, model, T, kinds)
                   if r.f.get("take") == T.f["take"]} - {None})


def _peer_entries(peers: Sequence[R]) -> set:
    return {r.entry_id for r in peers}


def _clause_take(c: R):
    """A clause's number: its own, or its band's ("[{min_cm: 50, take: 1}]")."""
    if c.f.get("take") is not None:
        return c.f["take"]
    return next((t for _, _, t in _bands(c) if t), None)


def _lift_words(P: "Part", by: str, fish: List[str], sized: bool = True) -> str:
    """The fish a water's rule lifts out of a sub-cap, said as that rule keeps them: "hatchery
    rainbow trout 50 cm or less" (Vedder r9), "rainbow trout" (Duncan r4). Out of a SIZE clause
    the fish alone (`sized` False): its own range is no part of an "over 50 cm" cap."""
    L = P.by_key[by]
    a, b = _keep_range(L)
    return " ".join(x for x in (L.f.get("origin") or "", _names(fish),
                                _range_words(a, b) if sized else "") if x)


def group_of(P: "Part", model: dict, T: R, own_row: bool = False) -> Optional[dict]:
    """One total on today's card (decision F14): `pool` the total's rule, `total` its number
    ("unlimited" for none), `kinds` every fish of the card counting toward it — the total's own
    row and every fish with its own row contained by it (F4; steelhead included, RULINGS Q23),
    `subcaps` each count or size clause of the total holding some of those kinds here
    ({r, take, water, over_cm, under_cm, of, lifted [{members, by}]} — `of` the kinds it holds,
    `lifted` those a water's own rule lifts out of it). None for a total of one kind with no
    sub-cap, unless that kind is a trout or char and the total is its row's own pool (`own_row`)
    on every kind of water (`A_TROUT_CHAR_TOTAL_OF_ONE_KIND_IS_A_GROUP`).
    THE DECISION ONLY: how the card SAYS it is `card.card_of` (answers 2.8 — the lead sentence
    and the items of 2.6/2.7 are gone: they restated the kind rows)."""
    kinds = [S for S in model["spp"] if counts_toward(_kept(model, S), T.key)]          # T127: the one predicate
    # T834 (`A_RAISED_TOTAL_IS_ONE_BOX`): the fish a water's own quota lifted out of this total and raised it for
    up = max((x for x in pools(P) if x.clause.key == T.key and x.f.get("take") is not None), default=None,
             key=lambda x: x.f["take"]) if A_RAISED_TOTAL_IS_ONE_BOX and not T.f.get("unlimited") else None
    up_fish = []
    if up is not None:
        for S in model["spp"]:
            m = _kept(model, S)
            if S not in kinds and m is not None and S in {F for F, _o in up.lifted} \
                    and (m["win"].key == up.lifter.key or m["win"].entry_id == up.lifter.entry_id):
                up_fish.append(S)
        if not up_fish:
            up = None
        kinds += up_fish
    kinds.sort(key=lambda S: _icu_key(P.sp_name(S)))
    if not kinds:
        return None
    # the stream (or lake) share first, then the count clauses, then the size clauses
    peers = _peer_totals(P, model, T, kinds)
    own = _clauses(P, T)
    theirs = [c for X in peers for c in _clauses(P, X) if c not in own]
    chain = sorted(own + theirs, key=lambda c: (0 if c.f.get("water") else 1 if c.k == "subcap"
                                                else 2, -sum(_covers(c, S) for S in kinds),
                                                _clause_take(c) or 0))
    in_chain = {c.key for c in chain} | {T.key} | {X.key for X in peers}
    tables = {T.entry_id} | _peer_entries(peers)
    unlimited = bool(T.f.get("unlimited"))
    total = "unlimited" if unlimited else _num(T.f.get("take"))
    subcaps = []
    if up is not None:
        total = _num(up.f["take"])
    for c in chain:
        held, lifted = [], {}
        for S in kinds:
            m = _kept(model, S)
            v = m["roles"].get(c.key) or {}
            by = P.by_key.get(v.get("by")) if v.get("by") else None
            if peers and v.get("role") == "replaced" and by is not None and by.entry_id in tables \
                    and by.entry_id != c.entry_id:
                # the other region's stricter clause replaced it (two tables, one piece): that one
                # holds the fish, and this one is not said
                continue
            if c in theirs and _covers(c, S) \
                    and ((P.verdict(S, m["o"]).get(c.key) or [None])[0] == "speaks"):
                # the other region's clause SPEAKS for the fish (the reader's word): it holds it,
                # though the fish's own line is the winning table's narrower clause
                held.append(S)
                continue
            # a clause the card's lines fold into an equal-sized one of the same total (Region 2's
            # "2 over 50 cm" beside "1 over 50 cm, not steelhead": Q16) still holds the fish
            if m.get("narrow") is c or v.get("role") in ("narrows", "limit") \
                    or (v.get("role") == "replaced" and v.get("by") in in_chain):
                held.append(S)
            elif v.get("role") in ("lifted", "replaced") and v.get("by") \
                    and v["by"] not in in_chain and v["by"] in P.by_key:
                lifted.setdefault(v["by"], []).append(S)
        if not held:
            continue
        hit = next(((a, b, t) for a, b, t in _bands(c) if t), None) if c.k == "sizecap" else None
        band = hit[:2] if hit else None
        take = _clause_take(c)
        if not take:
            # a slot ("none between 36 cm and 44 cm", Teslin) keeps no number: a release band the
            # row's lines and the item's bands show (F5a), never a sub-cap of the total
            continue
        sc = {"r": c.key, "take": _num(take), "water": c.f.get("water"),
              "over_cm": _num(band[0]) if band and band[0] else None,
              "under_cm": _num(band[1]) if band and band[1] != INF else None,
              "of": held,
              "lifted": [{"members": fish, "by": by} for by, fish in lifted.items()]}
        # a size clause another of the total makes redundant on this card — the same band, holding
        # every kind it holds, with no larger number (Region 1's "2 over 50 cm" beside "1 over 50
        # cm" on a lake with no steelhead) — is not said twice
        if any(o["over_cm"] == sc["over_cm"] and o["under_cm"] == sc["under_cm"]
               and set(held) <= set(o["of"]) and o["take"] <= sc["take"]
               and (band or (peers and o["water"] == sc["water"])) for o in subcaps):
            # (two tables, T183: the other region's same clause, no stricter, is not said twice either)
            continue
        subcaps.append(sc)
        # decision F17: the tally a water's steelhead quota raises the clause to, over every fish the clause
        # holds AND the steelhead it lifted ("+1 for steelhead"; the Vedder's r2b beside its r2), as that
        # quota's — a sub-cap the card says with the clause (`raise_of`), never on its own
        if band and band[1] == INF:
            for x in _raise_of(P, c):
                fish = [S for S in kinds if S in held or (S in {F for F, _o in x.lifted}
                                                          and S in lifted.get(x.lifter.key, []))]
                if set(fish) - set(held):
                    subcaps.append({"r": x.lifter.key, "take": _num(x.f["take"]), "water": None,
                                    "over_cm": sc["over_cm"], "under_cm": None, "of": fish, "lifted": []})
    if up is not None:
        # the raised total's own number holds the fish no lift took out: on a stream the share already does (its lift
        # names the fish), else a share-like cap with no water — the region's "5 a day" with the lifted fish past it
        share = next((x for x in subcaps if x["water"] and x["over_cm"] is None and x["under_cm"] is None
                      and set(x["of"]) | {S for L in x["lifted"] for S in L["members"]} == set(kinds)), None)
        if share is None:
            subcaps.insert(0, {"r": T.key, "take": _num(T.f.get("take")), "water": None, "over_cm": None,
                               "under_cm": None, "of": [S for S in kinds if S not in up_fish],
                               "lifted": [{"members": [S for S in kinds if S in up_fish], "by": up.lifter.key}]})
    # T834: a stream share a water's own quota RAISED below the total (the Peace River's lake trout 3 over Zone 7's "2
    # from streams") holds every kind of the card to the raised number: a count clause of the group, as that quota's
    for x in pools(P):
        if len(kinds) > 1 and not unlimited and x.f.get("take") is not None and x.clause.k == "subcap" \
                and x.clause.key in {c["r"] for c in subcaps if c["water"]} and x.f["take"] < (_num(T.f.get("take")) or INF):
            subcaps.append({"r": x.lifter.key, "take": _num(x.f["take"]), "water": None, "over_cm": None,
                            "under_cm": None, "of": [S for S in kinds if _covers(x, S)], "lifted": []})
    if A_ONE_KIND_INSIDE_ITS_SHARE_IS_ITS_ROW and len(kinds) == 1 and subcaps \
            and all(set(x["of"]) == set(kinds) and not x["lifted"] for x in subcaps):
        m = _kept(model, kinds[0])
        W = m["win"] if m else None
        if W is not None and W.key != T.key and EID.is_water_row(W.entry_id) \
                and isinstance(W.f.get("take"), (int, float)) and not W.f.get("unlimited") \
                and all(W.f["take"] <= x["take"] for x in subcaps):
            return None
    if len(kinds) < 2 and not subcaps \
            and not (A_TROUT_CHAR_TOTAL_OF_ONE_KIND_IS_A_GROUP and own_row and not T.f.get("water")
                     and set(kinds) <= _trout_char()):
        return None
    out = {"pool": T.key, "total": total, "kinds": kinds, "subcaps": subcaps}
    if same := same_limit_regions(P, model, T, kinds):
        out["peer_regions"] = same
    return out


#: T834 (RULINGS T17): ONE KIND inside a share no larger than its water's own number is that row's, never a group of the
#: region's total — the Duncan River on Jan 15 (bull trout 2 under Region 4's "2 from streams", every other trout under
#: the winter release): a group would say "5 a day across Region 4" over one kind that can never reach it (the card gate
#: refuses it). Before T834 the bull trout's lift emptied the share, so no group formed. False = the group (the pin).
A_ONE_KIND_INSIDE_ITS_SHARE_IS_ITS_ROW = True


#: D19 (a), T80 3 (owner call 11, Q11: the backend answers, the app only reads): a TROUT/CHAR total of ONE kind with
#: no sub-cap is still a group WHERE THE TOTAL IS ITS ROW'S OWN POOL — its row's headline is what the app's Keep tab
#: draws a pooled row by (core `keep.ts`: a group, else a plain row with no pool). Without it the row was drawn nowhere:
#: Kootenay Lake — Main Body's rainbow 10 a day (klmb_1010), Tranquille Lake's rainbow, the Region 7 brook trout
#: lakes, Ross Lake's and 14 other waters' own brook trout quotas. Other fish rows keep no group: the Other fish list
#: draws them by its own compact path. A one-kind row whose total is ANOTHER rule's (Duncan River's Dolly Varden 2,
#: inside Region 4's 5) is not covered: a group of that total would say "5" over one kind that can never reach it (the
#: card gate refuses it); nor is a total limited to a kind of water (Region 8's "20 brook trout from streams", z8 trout_char_quota.r5): the card gate proves a zone
#: total over fish kept on lakes too, and its worked "kept elsewhere" line is off by one there. Both stay drawn nowhere
#: until T80's follow-up (the gate's places for a water-limited total; a contained one-kind row).
A_TROUT_CHAR_TOTAL_OF_ONE_KIND_IS_A_GROUP = True


def _trout_char() -> frozenset:
    return common.trout_char()                          # the model (model.py) accepts by the same predicate


def raise_of(grp: dict, s: dict) -> Optional[dict]:
    """Decision F17: the size sub-cap of `grp` that sub-cap `s` RAISES — the clause at the same size whose
    fish `s`'s rule lifted out of it (`s` the tally over them all) — or None where `s` raises none."""
    return next((o for o in grp["subcaps"] if o is not s and o["over_cm"] is not None
                 and o["over_cm"] == s["over_cm"] and o["under_cm"] == s["under_cm"]
                 and any(L["by"] == s["r"] and set(L["members"]) <= set(s["of"]) for L in o["lifted"])
                 and set(o["of"]) < set(s["of"])), None)


def written_name_of(r: R) -> str:
    from pipeline.deliver.answers.display import written_name
    return written_name(r.x)


def _scope_name(sc: dict, pool: R) -> Optional[str]:
    """Whose count a badge says (the page's `scopeOf`): B.C., the region's or area's entry name."""
    if sc["of"] == "bc":
        return "B.C."
    if sc["of"] in ("region", "area"):
        return pool.x.get("entry_name") or ("the area" if sc["of"] == "area" else "the region")
    return None


def _kept_origin(model: dict, S: str) -> Optional[str]:
    m = _kept(model, S)
    if m is None:
        return None
    R_ = model["R"].get(S) or {}
    return "hatchery" if R_.get("H") is m else "wild"


def _line(q: str, a: str, model: dict, kinds: Sequence[str], kept, at: str, here,
          over_cm=None, most: str = "exactly", kind: str = "other_kind", of=None) -> dict:
    """One line of the card's one list (RULINGS P9): the question and answer, and the basket it starts
    from — `kept` fish of one kind of `kinds` (the gate takes the first it may keep there) kept at a
    `at` (another stream or lake, or "elsewhere": either; over `over_cm`) — and
    `here`, the most more here (the gate proves it: exactly, or `most` "at_most" for a ceiling the
    answer states; `of` the kinds that number counts, None every kind of the card). `kind`: the line's
    example — "stream_tally" (the share used up on another stream: a worked keep-N count already says
    it), "other_kind" (some kept on the other kind of water), "tally" (k kept anywhere, the total's
    number less k here), "over" (one over the size kept elsewhere)."""
    sp = [x for x in kinds if _kept_origin(model, x) is not None]
    return {"q": q, "a": a, "kept": kept, "at": at, "species": sp,
            "origin": _kept_origin(model, sp[0]) if sp else None, "over_cm": over_cm,
            "here": here if sp else None, "most": most, "kind": kind,
            "of": None if of is None else list(of)}


#: T810 L: a pool of one kind of water (Region 8's "20 brook trout from streams") says that kind in its kept-elsewhere
#: sentence and worked line. False = the mutation pin (`test_t810_cutover.py`)
A_ONE_WATER_POOL_SAYS_ITS_WATER = True
#: (the C2 proof bundle) the share's lake line counts a fish kept at a lake against the smaller cap every kind here sits
#: under. False = the pin ("Keep 2 more here" where the engine keeps 1)
A_LAKE_LINE_UNDER_ITS_CAP = True
#: (T1874) the share's lake line says the share's own number, and the bigger one only with the fish it holds for. False =
#: the pin (the Kitimat's bare "Keep 4 more here", where 4 cutthroat trout are 3 too many)
A_LAKE_LINE_NAMES_THE_LIFTED_FISH = True


def scope_words(s: str) -> str:
    """(T810 L) a scope's entry name as a sentence carries it: a qualifier the book writes after a comma or as "waters
    other than" goes in brackets — "Region 1, excluding Haida Gwaii" -> "Region 1 (excluding Haida Gwaii)", "BOWRON LAKE
    Park waters other than Bowron Lake" -> "BOWRON LAKE Park (other than Bowron Lake)"; a watershed's row heading is
    said as a place, its map page kept for the app to link (T1881, owner 2026-12-24 "yes": `core regs/trout.ts
    mapPageLine`) — "LIARD RIVER WATERSHED (see map on page 63)" -> "the Liard River watershed (map p.63)"; any other name as it is."""
    m = re.fullmatch(r"(.+?) WATERSHED(?: \(see map on page (\d+)\))?", s)
    if m:
        from pipeline.deliver.bundle.place_names import display_case
        return f"the {display_case(m[1])} watershed" + (f" (map p.{m[2]})" if m[2] else "")
    m = re.fullmatch(r"(.+?), (excluding .+)", s)
    if m:
        return f"{m[1]} ({m[2]})"
    m = re.fullmatch(r"(.+?) waters (other than .+)", s)
    if m:
        return f"{m[1]} ({m[2]})"
    return s


def every_of(s: str, wk: Optional[str], both: bool = False) -> str:
    """"every Region 2 stream", "every water in Region 6", "every stream in Regions 2 and 8" (a straddler's two regions,
    `both`), and a name with a qualifier always "every stream in Region 1 (excluding Haida Gwaii)": never spliced
    mid-sentence ("every Region 1, excluding Haida Gwaii stream" read as two lists; the coordinator 2026-11-18)."""
    label = scope_words(s)
    if wk is None:
        return f"every water in {label}"
    if both or label != s or "(" in label or "," in label:
        return f"every {wk} in {label}"
    return f"every {s} {wk}"


#: (the re-review of 5788a7914, owner "exact, not conservative") a worked kept-elsewhere line holds for EVERY trout and
#: char it covers: where keeping those fish there leaves a different number here by fish (Region 6's lake trout and Dolly
#: Varden under their own 3, Region 8's brook trout counted apart), the line names its fish, one line per answer — the
#: answer most fish share keeps its words for "other trout or char". False = the mutation pin (one line for any fish)
A_WORKED_LINE_EXACT_PER_FISH = True

_KEPT_Q = re.compile(r"Kept (\d+(?:\.\d+)?) (elsewhere|on another (stream|lake)|at a (stream|lake))( today)?\?")


def _more_words(k) -> str:
    return "None more here" if k == 0 else f"Keep {_js(k)} more here"


def _exact_lines(P, model: dict, row: dict, grp: Optional[dict], lines: List[dict]) -> List[dict]:
    """`A_WORKED_LINE_EXACT_PER_FISH`: each worked line "Kept n <place>? <answer>" checked by the engine for every trout
    and char kept there (each origin; a fish no basket of n can be kept of today is out of it); where the number here
    differs by fish the line splits, named: "Kept 2 lake trout or Dolly Varden/bull trout elsewhere? Keep 1 more here."
    and the original words for "Kept 2 other trout or char elsewhere? …"."""
    if not A_WORKED_LINE_EXACT_PER_FISH or P is None or not getattr(P, "cands", None):
        return lines
    from pipeline.deliver.answers.engine import Engine
    kinds = [S for S in ((grp or {}).get("kinds") or row["members"]) if _kept_origin(model, S) is not None]
    if not kinds or not set(row["members"]) <= common.trout_char():
        return lines                       # (trout and char only: another fish's lines speak of its own kinds)
    E = Engine(P, P.cands[0].key)
    other = "stream" if P.kind == "stream" else "lake"
    away = "lake" if P.kind == "stream" else "stream"
    # an unlabelled line reads as any trout or char (the re-review of f34069a91): checked over every one; a row of one
    # fish whose line is not true of every one names that fish ("Kept 2 brook trout on another stream? Keep 18 more")
    tc = sorted(common.trout_char())
    single = sorted(set(row["members"]))[0] if len(set(row["members"])) == 1 else None
    out: List[dict] = []
    for L in lines:
        m = _KEPT_Q.fullmatch(L["q"])
        said = re.match(r"(?:Keep (\d+(?:\.\d+)?) more here|None more here)", L["a"])
        claim = L.get("here")
        if claim is None and said:
            # (a line whose number the gate does not prove — "Keep 3 more here, but no more than 1 … from streams in
            # all" — still states one: the words' own)
            claim = float(said[1]) if said[1] else 0
            claim = int(claim) if float(claim).is_integer() else claim
        if not m or claim is None or L.get("over_cm") is not None or L.get("most", "exactly") != "exactly":
            out.append(L)
            continue
        n, place = float(m[1]), (m[3] or m[4] or "elsewhere")
        places = (other, away) if place == "elsewhere" else (place,)
        res: Dict[str, set] = {}
        for S in tc:
            for p in places:
                for o in common.ORIGINS:
                    got: list = []
                    for f in E.fish([S], (p,), (o,)):
                        while len(got) < n and E.can_keep(got, f):
                            got.append(f)
                    if len(got) == n:
                        res.setdefault(S, set()).add(E.most(E.fish(kinds), got, cap=int(claim) + 25))
        if not res or all(v == {claim} for v in res.values()):
            out.append(L)
            continue
        if single is not None:
            mine = res.get(single)
            if mine is None or len(mine) > 1:
                out.append(L)
                continue
            k0 = next(iter(mine))
            out.append({**L, "q": f"Kept {_js(n)} {common.lc_names([single])} {m[2] + (m[5] or '')}?",
                        "a": L["a"] if k0 == claim else _more_words(k0), "here": L.get("here") if k0 == claim else k0,
                        "species": [single]})
            continue
        if any(len(v) > 1 for v in res.values()):
            out.append(L)
            continue
        by: Dict[float, List[str]] = {}
        for S, v in res.items():
            by.setdefault(next(iter(v)), []).append(S)
        rest_k = claim if claim in by else max(by, key=lambda k: len(by[k]))
        where = m[2] + (m[5] or "")
        for k, fish in sorted(by.items(), key=lambda kv: kv[0] == rest_k):
            if k == rest_k:
                q = f"Kept {_js(n)} other trout or char {where}?"
                a = L["a"] if k == claim else _more_words(k)
            else:
                q = f"Kept {_js(n)} {common.lc_names(fish, ' or ')} {where}?"
                a = _more_words(k)
            out.append({**L, "q": q, "a": a, "here": L.get("here") if (k == rest_k and k == claim) else k,
                        "species": [S for S in fish if S in kinds] or list(fish)})
    return out


def elsewhere_of(P: "Part", model: dict, row: dict, sc: dict, T: R,
                 grp: Optional[dict]) -> dict:
    """The kept-elsewhere line of a keep row (rows F9, F14) — `says` one sentence, `ask`
    [[question, answer]] worked examples — qualified by what the total's sub-caps lift: on the
    Vedder, Oct 10, "Kept 2 on another stream? Keep 0 here, except hatchery rainbow trout 50 cm or
    less: up to 4 in all" (it was "Keep 0 here": p.22 lifts the stream share for them). `lines` the
    same examples with the basket each starts from and the number it states (`_line`, RULINGS P9: the
    card folds them into `group.worked`, its one list)."""
    n, pool, nw = row["daily"], row["pool"], row["narrow"]
    both = tables_words(grp)                     # T623 F14: a straddler's card names both regions, once
    if grp is None and (same := same_limit_regions(P, model, T, row["members"])):       # T2120: a fish with no card
        both = EID.region_words({EID.zone_region(T.entry_id), *same})
    s = _scope_name(sc, pool) if both is None or sc["of"] not in ("region", "area") else both
    lines: List[dict] = []
    if sc["share"] and nw is not None and all(_covers(nw, S) for S in row["members"]):
        wk = nw.f["water"]
        other = "lake" if wk == "stream" else "stream"
        mine = next((x for x in (grp or {}).get("subcaps", []) if x["r"] == nw.key), None)
        tot = "unlimited" if T.f.get("unlimited") else T.f.get("take")
        says = f"Your own limit, counted across {every_of(s, wk, bool(both and s == both))} you fish today."  # P44
        # RULINGS Q23b: the stream tally counts every trout/char kept from ANY
        # stream today; a kind THIS water lifts may still go past it here, to its own quota and the
        # total — after n kept on another stream, up to min(its own, total - n) more of it here
        # T834 (RULINGS T17): a water's own quota that RAISED the share (`conds.pools`, below the total: the Peace
        # River's lake trout 3 over Zone 7's 2 from streams) holds every fish of the share here to its number — the fish
        # kept on another stream count toward it, those kept on a lake do not
        up = next((x.f["take"] for x in pools(P) if x.clause.key == nw.key and x.f.get("take") is not None
                   and tot != "unlimited" and x.f["take"] < tot), None)
        ex = []
        for L in (mine or {}).get("lifted", []):
            own = P.by_key[L["by"]].f.get("take")
            more = (tot - n) if own is None or tot == "unlimited" else min(own, tot - n) \
                if tot != "unlimited" else own
            if up is not None and more is not None:
                more = min(more, max(0, up - n))
            ex.append((_lift_words(P, L["by"], L["members"]), more))
        # RULINGS P24: no bare "0" in an answer (it reads as a count): "None more here"
        a1 = "None more here"
        if ex and tot != "unlimited":
            a1 += ", except " + common.join([f"{w}: up to {_js(m)} more" for w, m in ex], "; ") \
                + f" ({_js(tot)} in all)"
        elif ex:
            a1 += ", except " + common.join([w for w, _m in ex], " or ")
        held = [S for S in row["members"] if S in (mine or {}).get("of", row["members"])]
        lifted_own = [P.by_key[L["by"]].f.get("take") for L in (mine or {}).get("lifted", [])]
        unl = tot == "unlimited" or any(x is None for x in lifted_own)
        here1 = None if unl else min(tot - n, sum(m for _w, m in ex)) if ex else 0
        here2 = None if unl else min(tot - 1, n + sum(lifted_own), INF if up is None else up)
        if here2 is not None and A_LAKE_LINE_UNDER_ITS_CAP and not lifted_own:
            # (the C2 proof bundle: Qualcho Creek in winter) every kind kept here under a smaller cap of the total (Region
            # 5's char): one kept at a lake is one of those, so at most the cap less 1 more here (no kind lifted past
            # the share: a lifted kind's own number is worked out above)
            caps = [x["take"] for x in (grp or {}).get("subcaps", []) if x.get("water") is None
                    and x.get("over_cm") is None and x.get("take") is not None
                    and set(row["members"]) <= set(x.get("of") or ())]
            capped = None
            if caps:
                capped = (here2, min(here2, max(0, min(caps) - 1)))       # (any other fish, one of the capped kinds)
        # RULINGS P41: the lake line says how many are left here after 1 kept there (the gate
        # proves `here`), then why: "Keep 2 more here. Fish from lakes count toward the 4 a day, not
        # toward the 2 from streams."
        else:
            capped = None

        # T1874 (owner 2026-12-24 "yes", r36-rest-1): the number left is the share's own; more only of a kind this water
        # lifts past it, named ("Keep 1 more here, or 4 if they’re hatchery rainbow trout", never a bare "Keep 4 more").
        # The lifting rule's own number counts the fish of the lake too (RULINGS T17), so it is one less, unless the
        # rule is for this kind of water alone: the Peace River's lake trout 3 is 2 more after one kept at a lake, which
        # is the share's number, and the line says that alone
        lift, shares = "", A_LAKE_LINE_NAMES_THE_LIFTED_FISH and here2 is not None and bool(lifted_own)
        if shares:
            alone = [(min(tot - 1, own - (P.by_key[L["by"]].f.get("water") != wk), INF if up is None else up), L)
                     for own, L in zip(lifted_own, (mine or {}).get("lifted", []))]
            past = max(k for k, _L in alone)
            best = [L for k, L in alone if k == past > n]
            if len({P.by_key[L["by"]].f.get("origin") for L in best}) > 1:
                # one origin before two kinds would read as both kinds'
                raise AnswersError(f"rows: no lake line for two lifts of different origins: {[L['by'] for L in best]}")
            if best:
                fish = [S for L in best for S in L["members"]]
                lift = f", or {_js(past)} if they’re {_lift_words(P, best[0]['by'], fish, sized=False)}"

        def lake_words(k):
            # (T1675, tests-3) P24 here too: "None more here. Fish from lakes count …", never "Keep 0 more here"
            return (f"{_more_words(n if shares else k)}{lift}. Fish from {other}s count toward the {_js(tot)} a day, not "
                    f"toward the {_js(n)} from {wk}s.")
        if capped is not None and capped[1] < capped[0]:
            # (the re-review of 3f273c172) the line names the fish: one of the capped kinds kept at a lake leaves the cap
            # less 1 here; any other trout or char leaves the share's own number ("Kept 1 lake trout at a lake? Keep 1
            # more here." / "Kept 1 other trout or char at a lake? Keep 2 more here.")
            mine = list(row["members"])
            rest = sorted(S for S in common.trout_char() if S not in mine)
            lines = [_line(f"Kept {_js(n)} on another {wk}?", a1, model, held, n, wk, here1, kind="stream_tally"),
                     _line(f"Kept 1 {common.lc_names(mine, ' or ')} at a {other}?", lake_words(capped[1]), model,
                           mine, 1, other, capped[1]),
                     {**_line(f"Kept 1 other trout or char at a {other}?", lake_words(capped[0]), model, mine, 1,
                              other, capped[0]), "species": rest}]
        elif tot == "unlimited":
            a2 = f"They don’t count toward the {_js(n)} from {wk}s"
        elif here2 is None:
            a2 = f"They count toward the {_js(tot)} a day, not toward the {_js(n)} from {wk}s"
        else:
            a2 = lake_words(here2 if capped is None else capped[1])
        if not (capped is not None and capped[1] < capped[0]):
            lines = [_line(f"Kept {_js(n)} on another {wk}?", a1, model, held, n, wk, here1, kind="stream_tally"),
                     _line(f"Kept 1 at a {other}?" if here2 is not None else f"Kept some at a {other}?", a2,
                           model, row["members"], 1, other, here2)]
    elif s:
        # T810 L (Region 8 p.68 "And you may retain: 20 brook trout from streams"): a pool of ONE kind of water counts
        # only the fish kept today from that kind — said so (the share's own form, RULINGS P44), and its worked line
        # keeps them on another water of that kind ("Kept 2 on another stream?"), never "elsewhere" (a lake's do not
        # count). False = the mutation pin (the sentence said "every water" and the line "elsewhere")
        wk = pool.f.get("water") if A_ONE_WATER_POOL_SAYS_ITS_WATER else None
        if wk is None and both is not None and sc["share"] and nw is not None:
            # on the line of two regions each prints its own "from streams" limit, for its own fish: the number shown is
            # still a stream limit (r3-gear-6)
            wk = nw.f["water"]
        if wk:
            says = f"Your own limit, counted across {every_of(s, wk, bool(both and s == both))} you fish today."
        else:
            says = f"Your own limit, counted across {every_of(s, None)} you fish today" + \
                (", lakes and streams alike." if not pool.f.get("water") else ".")
        if row["kind"] == "keep" and n is not None and n > 1:
            k = 2 if n > 2 else 1
            a = f"Keep {_js(n - k)} more here"
            # a stream (lake) share of the total holding some of the row's kinds here still binds
            # them (Region 6's "1 trout from streams", Kitimat's tributaries): said, with its lifts
            sh = next((x for x in (grp or {}).get("subcaps", []) if x["water"] == P.kind
                       and x["take"] < n and set(x["of"]) & set(row["members"])), None) \
                if grp is not None and grp["pool"] == T.key else None
            if sh is not None:
                of = "" if set(row["members"]) <= set(sh["of"]) else f" {_names(sh['of'])}"
                a += f", but no more than {_js(sh['take'])}{of} from {sh['water']}s in all"
                ex = common.join([_lift_words(P, L["by"], L["members"]) for L in sh["lifted"]])
                if ex:
                    # RULINGS Q23b: lifted fish count toward the tally; they may go past it here
                    a += f" ({ex} may go past it here)"
            lines = [_line(f"Kept {k} on another {wk}?" if wk else f"Kept {k} elsewhere today?", a, model,
                           (grp or {}).get("kinds") or row["members"], k, wk or "elsewhere",
                           None if sh is not None else n - k, kind="tally")]
    else:
        # RULINGS P26: SPECIFIC — whose limit, its number, and which fish kept elsewhere today count
        # toward it (the row's kinds: Ape Creek's char released on Oct 10 are not among them): "The Bella
        # Coola River’s rule: 1 a day here. Brown trout, cutthroat trout or rainbow trout you kept anywhere
        # else today count toward that 1." (was "This river’s own limit. Fish you kept elsewhere today count
        # toward it too." on a creek the river's rule reached by the walk)
        from pipeline.deliver.answers.card import _whose
        whose = common.cap(_whose(P, pool)[1])
        fish = _names_short(row["members"])
        if n is None:
            says = f"{whose}: no daily limit here."
        else:
            that = "that 1" if n == 1 else f"those {_js(n)}"
            says = (f"{whose}: {_js(n)} a day here. {common.cap(fish)} you kept anywhere else today count "
                    f"toward {that}.")
        if sc["apart"] and T is pool:
            # (RULINGS T17: a fish over the region's number still counts toward the total: never both sentences)
            says += " These fish are counted apart from the region’s total: they don’t use it up."
        if T is not pool and both is not None:
            # T623 F14: the total of two regions' tables (the stricter of each), said across both
            says += (f" They also count toward the {_js(T.f.get('take'))} {written_name_of(T)} a day across "
                     f"{both}." if not T.f.get("unlimited") else
                     f" They also count toward the {written_name_of(T)} across {both}, which has no daily limit.")
        elif T is not pool:
            whose = T.x.get("entry_name") if badge_of(T) != "water" else None
            if whose and badge_of(T) != "bc" and scope_words(whose) != whose:
                # a name with a qualifier takes no "’s" ("Region 1, excluding Haida Gwaii’s 4 trout"): said across it
                w = scope_words(whose)
                says += (f" They also count toward the {_js(T.f.get('take'))} {written_name_of(T)} a day across "
                         f"{w}." if not T.f.get("unlimited") else
                         f" They also count toward the {written_name_of(T)} across {w}, which has no daily limit.")
            else:
                whose = "B.C.’s" if badge_of(T) == "bc" else f"{whose}’s" if whose else "the"
                says += (f" They also count toward {whose} {_js(T.f.get('take'))} {written_name_of(T)} a "
                         f"day." if not T.f.get("unlimited") else
                         f" They also count toward {whose} {written_name_of(T)}, which has no daily "
                         f"limit.")
    lines = _exact_lines(P, model, row, grp, lines)
    lines += over_elsewhere(P, model, row, grp)
    if two_tables(grp):
        # A PIECE IN TWO REGIONS (T183): "kept 1 elsewhere today" has no one answer — a stream in which
        # region? Region 3's closed January streams and Region 5's open ones are both "elsewhere" to a
        # piece lying in both. No worked example is said; the group's caps say the day
        lines = []
    return {"says": says, "ask": [[x["q"], x["a"]] for x in lines], "lines": lines}


def _table_regions(grp: Optional[dict]) -> set:
    """The regions whose zone tables this group draws its total and caps from."""
    if not grp:
        return set()
    return {EID.zone_region(k.split("::", 1)[0]) for k in [grp["pool"], *(s["r"] for s in grp["subcaps"])]} - {None}


def two_tables(grp: Optional[dict]) -> bool:
    """Does this group draw its caps from TWO regions' tables (a straddling piece, `_peer_totals`)?"""
    return len(_table_regions(grp)) > 1


def tables_words(grp: Optional[dict]) -> Optional[str]:
    """T623 F14 (RULINGS Z4): WHOSE TABLES a straddling piece's group is counted across, said once for the whole card —
    "Regions 3 and 5" — so the total, the share, the ⓘ and the kept-elsewhere line never name one region each (the
    Fraser's part 14 read "across Region 3" beside "all Region 5 streams combined"). None off a straddler: each sentence
    keeps its rule's own entry name ("Region 3", "Zone A")."""
    named = _table_regions(grp) | set((grp or {}).get("peer_regions") or ())
    return EID.region_words(named) if len(named) > 1 else None


def _wide_sizes(P: "Part", model: dict, row: dict, said: Sequence[dict]) -> List[dict]:
    """The size clauses of a WIDER total that hold the row's fish here though the row's group is another total (T1675):
    Byers Lake's own "Trout/char daily quota = 2" is its group, and Zone A's "1 over 50 cm" still holds every fish of it
    — the table says "only 1 over 50 cm", so the kept-elsewhere list says it too. `said`: the group's own clauses. In a
    group's sub-cap form; a clause that one already there makes say nothing (the same fish, no
    larger number, over the same or a smaller size: Wahleach Lake's own "one over 40 cm") is left out."""
    out: List[dict] = []
    for c in getattr(P, "cands", None) or ():
        if c.k != "sizecap" or c.rank < 2 or c.f.get("water"):
            continue
        a, b, take = next(((a, b, t) for a, b, t in _bands(c) if t), (None, None, None))
        of = [S for S in row["members"] if ((_kept(model, S) or {}).get("roles", {}).get(c.key) or {}).get("role") == "limit"]
        if not a or b != INF or not of:
            continue
        if any(o["over_cm"] <= a and set(of) <= set(o["of"]) and o["take"] <= take for o in [*said, *out]):
            continue
        out.append({"r": c.key, "take": _num(take), "water": None, "over_cm": _num(a), "under_cm": None, "of": of,
                    "lifted": []})
    return out


def over_elsewhere(P: "Part", model: dict, row: dict, grp: Optional[dict]) -> List[dict]:
    """RULINGS Q16 across waters (answers 2.8, A2): a size clause of the total holding the row's kinds
    counts fish kept anywhere today — said in the kept-elsewhere sheet, never on the card: "Kept a fish
    over 50 cm elsewhere today?" — "It counts here too: at most 2 over 50 cm a day in all — only 1 of
    them may be anything other than a hatchery steelhead." The line's basket: one of the kinds the
    smaller clause holds (not a steelhead) kept over the size on another water of this kind; at most
    the larger clause's number less one more over the size here."""
    grp = grp or {"subcaps": []}
    sizes = [x for x in grp["subcaps"] if x["over_cm"] is not None and not x["water"]
             and set(x["of"]) & set(row["members"])]
    sizes += _wide_sizes(P, model, row, sizes)
    if not sizes:
        return []
    by_band: Dict[tuple, List[dict]] = {}
    for x in sizes:
        by_band.setdefault((x["over_cm"], x["under_cm"]), []).append(x)
    out = []
    for (a, b), xs in sorted(by_band.items(), key=lambda kv: (kv[0][0], kv[0][1] or 0)):
        xs.sort(key=lambda x: -x["take"])
        band = _range_words(a, INF if b is None else b)
        big = xs[0]
        say = f"It counts here too: at most {_js(big['take'])} {band} a day in all"
        small = big
        if len(xs) > 1 and set(xs[1]["of"]) < set(big["of"]):
            small = xs[1]
            rest = [S for S in big["of"] if S not in xs[1]["of"]]
            who = " ".join(w for w in ("hatchery" if "ST" in rest and P.steelhead_water else "",
                                       _names(rest)) if w)
            say += (f" — only {_js(xs[1]['take'])} of them may be anything other than "
                    f"{'a ' if len(rest) == 1 else ''}{who}")
        from pipeline.deliver.answers.display import written_name
        # ROUND UR5 (D1): the fish the clause holds HERE — Region 4's "rainbow trout or cutthroat trout" clause reaches the
        # Kootenay Lake main body's trout and char only for cutthroat (rainbow has its own row there); naming rainbow read as a
        # daily cap on big rainbows. The rule's own words where the clause holds every fish it names.
        # decision F17: a tally a water's quota raises a clause to is said in the clause's words (its fish)
        rx = P.by_key[(small if raise_of(grp, big) is small else big)["r"]].x
        rsp = list(rx.get("species") or [])
        narrower = rsp and all(c not in common._species().SPECIES_GROUPS for c in rsp) and set(rsp) - set(big["of"]) and set(big["of"]) <= set(rsp)
        who = _names([c for c in rsp if c in big["of"]]) if narrower else written_name(rx, " or ").replace(" and ", " or ")
        kinds = [S for S in small["of"] if S != "ST"] or list(small["of"])
        out.append(_line(f"Kept {who} {band} elsewhere today?", say + ".", model, kinds, 1, "elsewhere",
                         max(0, big["take"] - 1), over_cm=a if b is None else None, most="at_most",
                         kind="over", of=big["of"]))
        if b is not None:
            out[-1]["here"] = None
    return out


def parent_of(rows: Sequence[dict], i: int) -> Optional[int]:
    """RULINGS P46 (page v36 parentRow): THE POOL ROW THAT HOLDS A POOLED ROW — of the stored rows
    (`produce`'s, in card order), the first other pooled row holding every fish of row `i` (among its `all_members`,
    or in one of its fact groups) whose facts cross-reference one of them (an `xref` fact: the other pool counts
    them, decision F4); else (T139, `A_ROW_HELD_BY_ITS_TOTALS_GROUP`) the row that carries the group of row `i`'s
    total where that total is ANOTHER rule's (`total`: `total_of`'s key; `draws`: the totals whose group a row
    carries, `produce`'s `home`) — that group's kinds are row `i`'s fish too, and its article says them. The card
    draws no article for such a row: its fish are said inside that pool's; None for every other row (and every row
    with no pool)."""
    o = rows[i]
    if not o.get("pool"):
        return None
    M = o["members"]
    for j, r in enumerate(rows):
        if j == i or not r.get("pool"):
            continue
        holds = all(S in r["all_members"] or any(S in g["members"] for g in r["groups"]) for S in M)
        if holds and any(l["t"] == "xref" and any(S in g["members"] for S in M)
                         for g in r["groups"] for l in g["facts"]):
            return j
    T = o.get("total")
    if A_ROW_HELD_BY_ITS_TOTALS_GROUP and T is not None and T != o["pool"]:
        return next((j for j, r in enumerate(rows) if j != i and r.get("pool") and T in (r.get("draws") or ())),
                    None)
    return None


#: T139: a pooled row whose total is ANOTHER rule's, carried as a group on another row, is held by that
#: row. Beattie Lake (r7, in the Liard River watershed, wbk:329665706): the reader lets the Liard's "bull trout 1
#: (30-50 cm)" displace the lake's "trout 1" for bull trout, and both count toward Zone B's 5 (`contains`), whose group
#: sits on the lake's trout row and already says the bull trout (the bucket "LIARD RIVER WATERSHED's rule: Dolly
#: Varden/bull trout, 30-50 cm, 1, counts toward the 5 a day"). Until T127 the bull trout row was held through the lake
#: row's cross-reference of a pool the reader DISPLACED; T127 rightly removed that cross-reference, and the row was
#: left pooled, groupless and unheld — drawn nowhere (core `keep.ts`), a duplicate of the group's bucket. False only in
#: the mutation pin (test_answers_one_kind_group.py).
A_ROW_HELD_BY_ITS_TOTALS_GROUP = True
