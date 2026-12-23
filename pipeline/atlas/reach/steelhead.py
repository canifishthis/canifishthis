"""HOW SURE WE ARE THAT STEELHEAD ARE HERE — `steelhead: known | possible` per section — THE
WATERS THE BOOK MAKES STEELHEAD WATER (`Extent` op `steelhead_waters`), and WHERE A RAINBOW OVER
50 CM IS A STEELHEAD (`anadromous`).

User rulings 2026-10-01 (third), 2026-10-02 (revised) and 2026-10-03 (a big rainbow is a steelhead
only where steelhead rules apply; a slough is a stream). Two different things, kept apart:

REGULATIONS COME ONLY FROM THE BOOK. A STEELHEAD ROW (`steelhead_row`) is a water row that PRINTS
steelhead in any rule or licensing record (`prints_steelhead`): a rule naming steelhead `ST`, or the
Steelhead Stamp in any form — "Steelhead Stamp mandatory <dates>" (Kingcome, Babine, ...), the
outright waiver "(Steelhead Stamp not required)" (Chilko, Dean, Horsefly, West Road, Stellako),
"not required unless fishing for steelhead" (Seymour, Ecstall, Skeena) — or one flagged
`CatalogueEntry.anadromous_rainbow` (Chilliwack/Vedder, Tenas Lake). A Classified Water designation that prints
no steelhead (Region 4's "Class II water when open") is not one.
A steelhead row's OWN WATER (`OWN_WATER_RULE`: its matched waters within its scope, held as its rules
are — no tributaries) and every STREAM section ANY rule of it binds are BOOK-KNOWN (`Presence.close`):
Khartoum and Lois lakes (their own rows print "hatchery steelhead"); the Vedder Canal; the Kingcome,
whose row prints only its Class II water and 'Steelhead Stamp mandatory'. A LAKE (or wetland) is
book-known only as a steelhead row's own water (`LAKES_ONLY_BY_OWN_ROW`, user ruling 2026-10-06):
a lake another row's closure reaches is not. Tenas Lake is one by its own flagged row (owner 2026-12-23, S16), not by
the Atnarko/Bella Coola spring closure. There is NO tributary walk: a row's tributaries are
book-known only where one of its own rules binds them. The book-known set is what the `steelhead_waters` twins bind
(the provincial set beyond the steelhead-region streams, each zone's wild release on its region's
book-known lakes).

THE CURATED LIST IS A PRESENCE INDICATOR
(`data/curated/waters/steelhead_waters.json`, `load_list` / `resolve_list`): each listed
water's own sections are KNOWN. It binds no rule, adds no twin and no stamp. In the steelhead
regions (1, 2, 3, 5, 6) it flips a stream from "possible" to "known"; elsewhere (the Okanagan River
in Region 8, the Fraser in Zone 7A) it marks steelhead as present on a water no steelhead rule
binds (`rules`: false).

WHERE STEELHEAD RULES APPLY (`Presence.rules_apply`): a section bound by
every member of the provincial steelhead set (`PROVINCE_SET_RULES`, each by its base rule or its
twin) — the streams of the steelhead regions and every book-known water.

WHERE A RAINBOW OVER 50 CM IS A STEELHEAD (`anadromous`, the bundle's `steelhead_water`, p.80):
KNOWN ∧ a STREAM (`water_kind.kind_of`: a slough or canal is one) ∧ STEELHEAD RULES APPLY (user
ruling 2026-10-03: "if no steelhead rules exist, rainbow rules still apply to a steelhead" — a
steelhead is a rainbow). Known by the book or by the list alike (the Cowichan River); never a lake,
never a "possible" stream, never a known water no steelhead rule binds (the Okanagan River: its
"Rainbow trout catch and release" speaks for every rainbow, however big). ONE EXCEPTION, the T153
widening (`Presence.anadromous`): an unnamed pond a steelhead row's OWN river takes as its widening
(`extent.river_widenings`) IS that river — the Kitimat's pond: p.80 "a rainbow trout longer than 50 cm
in WATERS where anadromous rainbow trout are found", and the row's own size split ("Hatchery rainbow
trout (adipose clipped, <50 cm)" / "Hatchery steelhead (adipose clipped, >50 cm)", p.51) reads only so.

  known     book-known (above), listed, or a PACIFIC STREAM of the steelhead regions (S14,
            `PACIFIC_STREAMS_ARE_STEELHEAD_WATER`: every stream the base rules bind whose FWA basin
            reaches the Pacific); each row says which (`regulations`, `listed`, `pacific`), whether
            steelhead rules apply (`rules`), and `anadromous`.
  possible  any other stream section a provincial steelhead base rule binds (`zp:steelhead`, the
            streams of the steelhead regions): since S14 the Arctic and Yukon drainage of Region 6
            and a stream with no watershed code — "steelhead rules apply; steelhead may not be
            present in this water".
  absent    everywhere else.

THE PROVINCIAL SET ON A BOOK-KNOWN WATER. The base rules bind streams of the steelhead regions only;
a book-known water they miss (a lake, a stream past those regions) is bound by the base's TWIN,
whose one extent is `{op: steelhead_waters, siblings: [<base>]}` — the book-known set minus the
base's sections (`build.build_reaches` resolves it after every row, `_bind_steelhead_waters`); a
zone's twin also names its own area (`area_id`, `outside_area`). A twin of its own, so the base's
competition key and extents never change (S/SHK, S/SHC).

Kept apart from the rule bindings (and their digest): this is a fact about the water, not a rule.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

from pipeline.atlas.reach import extent as _resolve
from pipeline.common import entry_id as EID
from pipeline.common.names import key

#: The provincial steelhead entry: the streams its base rules bind are the streams that carry the
#: steelhead rules, and those not known are "possible".
PROVINCE_STEELHEAD = "zp:steelhead"

KNOWN, POSSIBLE = "known", "possible"

#: The source the export names for a water the curated list makes known (`steelhead_source`).
CURATED_LIST = "curated list"

#: The op of the twins' one extent (`entry_models.Op.STEELHEAD_WATERS`).
STEELHEAD_WATERS = "steelhead_waters"

#: A LAKE-TYPED WATER WHOSE NAME SAYS IT FLOWS is a stream (user rulings 2026-10-02/03): decided
#: ONCE in the registry (`pipeline.common.water_kind.flows` -> `registry.flowing`), read here as
#: the owner's kind (`water_kind.kind_of`). Nothing here recomputes it from a name.

#: THE PROVINCIAL STEELHEAD SET's rules (book p.6: the annual hatchery 10, the wild release, the
#: record duty), each bound by its base (`<id>`, the steelhead regions' streams) or its twin
#: (`<id>b`, the book-known water the base misses). A section bound by all three is where
#: STEELHEAD RULES APPLY (the stamp, a licensing record, goes with them: the export checks it).
PROVINCE_SET_RULES = ("steelhead.r1", "steelhead.r2", "steelhead.r4")


def require_province_set(rule_ids, where: str) -> None:
    """REFUSE A MISSING PROVINCIAL SET RULE ID (T679 #9). `rule_ids` are the `zp:steelhead` rule ids
    a run (or the export) holds; each member of `PROVINCE_SET_RULES` must be among them, by its base
    or its `b` twin. A re-parse that renamed one would otherwise empty "steelhead rules apply" (and
    every `anadromous`) with no word said."""
    have = {r[:-1] if r.endswith("b") else r for r in rule_ids} | set(rule_ids)
    missing = [r for r in PROVINCE_SET_RULES if r not in have]
    if missing:
        raise ValueError(
            f"{where}: the provincial steelhead set names {PROVINCE_STEELHEAD} rule ids "
            f"{missing} that no rule carries (have {sorted(set(rule_ids))}); a re-parse renamed "
            f"them? Fix `steelhead.PROVINCE_SET_RULES` or the corpus, never read it as empty")

#: A LAKE IS STEELHEAD WATER ONLY BY ITS OWN ROW (user ruling 2026-10-06, FIX D13): steelhead rules,
#: the stamp and the zone's steelhead release reach a LAKE (any water that is not a stream: lake,
#: wetland) only where that lake's OWN row is a steelhead row — the lake is the steelhead row's own
#: water (`OWN_WATER_RULE`: Khartoum and Lois, "Rainbow trout/hatchery steelhead quota = 6"). A lake
#: another line of a steelhead row merely binds is not (Tenas Lake is one by its own flagged row, S16,
#: not by the Atnarko's spring closure): big resident rainbow there are rainbow. Streams are unchanged (every section any rule of a steelhead row binds). The curated list
#: never brings a lake in either (it binds no rule).
LAKES_ONLY_BY_OWN_ROW = True

#: A STEELHEAD RIVER'S WIDENING IS ANADROMOUS (T153 follow-up, 2026-10-23, the card gate on the Kitimat's
#: pond `lake:329233923`): an unnamed pond a steelhead row's OWN river takes as its widening
#: (`extent.river_widenings`) is the river, so a rainbow over 50 cm in it is a steelhead (p.80) — read only
#: by `Presence.anadromous`. False: the pond is a lake, its wild 60 cm rainbow keepable under the zone's lake
#: quota while the river's own row splits rainbow from steelhead at 50 cm.
A_STEELHEAD_RIVERS_WIDENING_IS_ANADROMOUS = True

#: A PACIFIC STREAM OF THE STEELHEAD REGIONS IS STEELHEAD WATER (T1250, owner 2026-11-27: "Pacific streams now,
#: barriers in 0.11.0 (Recommended)"; RULINGS S14). p.80: "steelhead: a rainbow trout longer than 50 cm in waters
#: where anadromous rainbow trout are found"; "anadromous: swimming up rivers from the ocean to spawn". Every STREAM
#: section the provincial steelhead base rules bind (the streams of Regions 1, 2, 3, 5 and 6) whose water reaches the
#: Pacific (`pacific_basin`) is KNOWN (`PACIFIC_STREAM` its source), so a rainbow over 50 cm there is a steelhead
#: where steelhead rules apply (S6, `Presence.anadromous`). Decided by the water's FWA basin, never by a list of
#: waters. Stays "possible": a stream the curated barrier list holds out (`steelhead_barriers.json`, `load_barriers`:
#: the Arctic and Yukon basins, and by the owner's word "Hold both but make sure it will be compatible with a larger
#: barrier list" the Columbia and the Skagit above Ross Dam; T1257 adds dams and falls), and a section with no
#: watershed code (counted, `possible_no_basin_code`). A stream in a basin that is neither Pacific nor held out stops
#: the run. Lakes stay out (S3). False: only the book's rows and the curated list make water known (the S4 model).
PACIFIC_STREAMS_ARE_STEELHEAD_WATER = True

#: The source a stream known by `PACIFIC_STREAMS_ARE_STEELHEAD_WATER` carries (`steelhead_source`), beside the
#: steelhead rows' entry ids and `CURATED_LIST`.
PACIFIC_STREAM = "Pacific stream"

#: WHAT "PACIFIC" MEANS, the one basin constant the code keeps: the FIRST group of a section's FWA watershed code
#: names its drainage (`common.utils.wsc.root`), and these reach the Pacific: 100 the Fraser, 300 the Columbia, 400
#: the Skeena, 500 the Nass, 600 the Stikine, 700 the Taku, and the Coastal Rivers groups 900-995
#: (`wsc.COASTAL_ROOTS`). Every hold-out (a basin that does not reach it, or water cut off from the sea) is a row of
#: the curated barrier list, never a constant here.
PACIFIC_BASINS = frozenset({"100", "300", "400", "500", "600", "700"})


def pacific_basin(wsc: str) -> bool | None:
    """Does a water with this FWA watershed code reach the Pacific? True by the code's first group
    (`PACIFIC_BASINS`, the Coastal Rivers `wsc.COASTAL_ROOTS`), False for any other group, None when the code places
    nothing (no code, or FWA's `999` no-watershed sentinel, `wsc.is_unknown`)."""
    from pipeline.common.utils import wsc as W
    if W.is_unknown(str(wsc or "").strip()):
        return None
    head = W.root(str(wsc).strip())
    return head in PACIFIC_BASINS or head in W.COASTAL_ROOTS


# ----------------------------------------------------------------------------- the barrier list
#: THE CURATED STEELHEAD BARRIER LIST (`data/curated/waters/steelhead_barriers.json`): water a steelhead cannot
#: reach from the sea, held out of `PACIFIC_STREAMS_ARE_STEELHEAD_WATER` (it stays "possible"). Two kinds of row,
#: one file: `basin` (every stream whose FWA code is at or below `selector.basin`) and `upstream_of` (everything
#: upstream of a point on a blue line: `selector.blk` and `selector.measure`, the pieces wholly above it and all
#: that flows into them). T1257 grows it with dams and falls.
BARRIER_KINDS = ("basin", "upstream_of")


class Barrier(BaseModel):
    """One row of the barrier list. Every field is required; `selector` is checked per `kind`."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str = Field(..., pattern=r"^[a-z0-9_]+$")
    what: str = Field(..., min_length=1)
    kind: str
    selector: dict
    reason: str = Field(..., min_length=1)
    source: str = Field(..., min_length=1)
    added_by: str = Field(..., min_length=1)
    added: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")

    @model_validator(mode="after")
    def _selector(self) -> "Barrier":
        if self.kind not in BARRIER_KINDS:
            raise ValueError(f"barrier {self.id}: kind {self.kind!r}, one of {BARRIER_KINDS}")
        want = {"basin": {"basin"}, "upstream_of": {"blk", "measure"}}[self.kind]
        if set(self.selector) != want:
            raise ValueError(f"barrier {self.id}: a {self.kind} selector holds exactly {sorted(want)}, "
                             f"not {sorted(self.selector)}")
        if self.kind == "basin" and not re.fullmatch(r"\d{3}(-\d{6})*", str(self.selector["basin"])):
            raise ValueError(f"barrier {self.id}: basin {self.selector['basin']!r} is no FWA code")
        if self.kind == "upstream_of":
            int(self.selector["blk"]), float(self.selector["measure"])
        return self


class BarrierList(BaseModel):
    """The file: `barriers` REQUIRED (a misspelled or missing key is refused, never read as no rows), `$comment`
    allowed, nothing else."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    comment: object = Field(default=None, alias="$comment")
    barriers: List[Barrier]


def load_barriers(path: Path | None = None) -> list[Barrier]:
    """The curated barrier list, validated (an unknown kind or field, a missing field, a bad selector, an id twice
    are refused by name). A missing file RAISES (AGENTS 37)."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.waters.steelhead_barriers
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(f"the steelhead barrier list {path} is missing")
    rows = list(BarrierList.model_validate(json.loads(path.read_text(encoding="utf-8"))).barriers)
    ids = [r.id for r in rows]
    if len(ids) != len(set(ids)):
        raise ValueError(f"{path}: a barrier id twice: {sorted(i for i in set(ids) if ids.count(i) > 1)}")
    return rows


def barrier_sections(graph, row: Barrier) -> frozenset[str]:
    """The sections a barrier row holds out — every graph node, a lake-typed node too (a polygon the registry makes a
    stream, `water_kind.flows`, is a "possible" stream all the same). `basin`: every node whose trimmed FWA code is at
    or below the selector's code. `upstream_of`: the pieces of `blk` wholly above `measure` (`down_m >= measure`; the
    piece the point falls in is partly below it and stays) and everything that flows into them, through lakes."""
    from pipeline.common.utils import wsc as W
    nodes = getattr(graph, "nodes", {})
    if row.kind == "basin":
        code = str(row.selector["basin"])
        return frozenset(s for s, n in nodes.items()
                         if W.is_at_or_below(W.trim_wsc(str(getattr(n, "wsc", "") or "")), code))
    blk, m = str(int(row.selector["blk"])), float(row.selector["measure"])
    todo = [s for s, n in nodes.items() if str(getattr(n, "blk", "")) == blk and float(n.down_m) >= m]
    seen = set(todo)
    up, edges = getattr(graph, "up_adj", {}), getattr(graph, "edges", [])
    while todo:
        for i in up.get(todo.pop(), ()):
            f = edges[i].from_node
            if f not in seen:
                seen.add(f)
                todo.append(f)
    return frozenset(s for s in seen if s in nodes)


#: A STEELHEAD ROW'S OWN WATER: its matched waters within its own scope, as its rules are held (its
#: region, its border) — the water the row is written for, with NO tributaries. Only what
#: resolution reads.
OWN_WATER_RULE = {"rule_id": "steelhead_own_water", "type": "steelhead_presence",
                  "extents": [{"op": "whole"}], "includes_tributaries": False,
                  "tributary_excludes": []}


def _kind(item) -> str:
    k = getattr(item, "kind", "")
    return str(getattr(k, "value", k) or "").lower()


def _get(x, k):
    return x.get(k) if isinstance(x, dict) else getattr(x, k, None)


def names_steelhead(e) -> bool:
    """A water row (not a zone or provincial entry) with a rule whose fish names steelhead."""
    return (not EID.is_table(str(_get(e, "entry_id") or ""))
            and any("ST" in (_get(r, "species") or []) for r in _get(e, "rules") or []))


def _says_steelhead(text) -> bool:
    return "steelhead" in str(text or "").lower()


def prints_steelhead(e) -> bool:
    """A water row ANY of whose rules or licensing records PRINTS steelhead: a rule whose fish names
    `ST` or whose words say "steelhead", or a licensing record whose words do — the Steelhead Stamp
    in every form: "Steelhead Stamp mandatory <dates>" (`steelhead_stamp_during`), the outright
    waiver "(Steelhead Stamp not required)" and "not required unless fishing for steelhead"
    (`steelhead_stamp_waived`). A Classified Water designation that prints no steelhead ("Class
    II water when open, including tributaries" — the Elk, the Bull, the Kootenay) does not."""
    if EID.is_table(str(_get(e, "entry_id") or "")):
        return False
    for r in _get(e, "rules") or []:
        if "ST" in (_get(r, "species") or []) or _says_steelhead(_get(r, "verbatim")):
            return True
    for x in _get(e, "licensing") or []:
        quotes = [_get(x, "verbatim")] + [_get(_get(x, k), "verbatim") for k in (
            "steelhead_stamp_during", "steelhead_stamp_waived") if _get(x, k) is not None]
        if _get(x, "steelhead_stamp_during") is not None \
                or _get(x, "steelhead_stamp_waived") is not None \
                or any(_says_steelhead(q) for q in quotes):
            return True
    return False


def steelhead_row(e) -> bool:
    """A STEELHEAD ROW: a water row that PRINTS steelhead (`prints_steelhead`: any rule or
    licensing record — stamp wording included, "Steelhead Stamp mandatory", "(Steelhead Stamp not
    required)", "not required unless fishing for steelhead"; user ruling 2026-10-02 as corrected),
    or one flagged `anadromous_rainbow` (the Chilliwack/Vedder and Tenas Lake, by ruling: their rows
    print no steelhead). A Classified Water designation printing no steelhead is not one. A dict (the
    corpus) or a `CatalogueEntry`."""
    return (not EID.is_table(str(_get(e, "entry_id") or ""))
            and (bool(_get(e, "anadromous_rainbow")) or prints_steelhead(e)))


def steelhead_waters_extent(rule: dict) -> dict | None:
    """The rule's (or licensing record's) `steelhead_waters` extent, or None. `CatalogueEntry`
    holds it to be the only extent."""
    for x in rule.get("extents") or []:
        if isinstance(x, dict) and x.get("op") == STEELHEAD_WATERS:
            return x
    return None


# ----------------------------------------------------------------------------- the curated list
class ListWater(BaseModel):
    """One water on the user's known-steelhead list (see the file's `$comment`)."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    item_id: Optional[str] = None
    name: Optional[str] = None
    region: Optional[str] = None
    mu: Optional[str] = None
    note: str = ""

    @model_validator(mode="after")
    def _one_key(self) -> "ListWater":
        if bool(self.item_id) == bool(self.name):
            raise ValueError("a listed water has exactly one of item_id or name")
        if self.region is not None and not re.fullmatch(r"[1-8][AB]?", self.region.upper()):
            raise ValueError(f"region {self.region!r}: one of 1..8 (7A/7B read as 7)")
        if self.mu is not None and not re.fullmatch(r"[1-8]-\d{1,2}", self.mu):
            raise ValueError(f"mu {self.mu!r}: a management unit like '1-4'")
        return self

    @property
    def label(self) -> str:
        where = ", ".join(x for x in (f"region {self.region}" if self.region else "",
                                      f"MU {self.mu}" if self.mu else "") if x)
        return (self.item_id or repr(self.name)) + (f" ({where})" if where else "")


class Generated(BaseModel):
    """Where a copied list came from: the generator's output (`pipeline.regs.steelhead.
    known_waters` writes `data/generated/steelhead/steelhead_waters.json`) and the FINGERPRINT of
    its `waters` (`fingerprint`). A human copies the output here; the test compares the two."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    source: str
    generator: str
    date: str
    fingerprint: str = Field(..., pattern=r"^[0-9a-f]{16}$")


class SteelheadList(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    comment: object = Field(default=None, alias="$comment")
    #: present when the list was copied from the generator's output
    generated: Optional[Generated] = None
    waters: List[ListWater]


def fingerprint(waters) -> str:
    """The list's identity: sha256 of its `waters` (canonical JSON), 16 hex. The same for the
    generator's output and the curated copy of it."""
    import hashlib
    rows = [w.model_dump(exclude_none=True) if isinstance(w, BaseModel) else w for w in waters]
    rows = [{k: v for k, v in r.items() if v not in (None, "") or k == "note"} for r in rows]
    return hashlib.sha256(json.dumps(rows, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()[:16]


def load_document(path: Path | None = None) -> SteelheadList:
    """The curated list's whole document. A missing file RAISES (AGENTS 37)."""
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.waters.steelhead_waters
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(f"the known-steelhead list {path} is missing")
    return SteelheadList.model_validate(json.loads(path.read_text(encoding="utf-8")))


def load_list(path: Path | None = None) -> list[ListWater]:
    """The curated list. A missing file RAISES (AGENTS 37: absent curated data is a bug)."""
    return list(load_document(path).waters)


def _norm(s: str) -> str:
    """THE name key (`pipeline.common.names.key`, T61 2.8)."""
    return key(str(s or ""))


def _regions(item) -> set[str]:
    return {str(m).split("-")[0] for m in (getattr(item, "mus", None) or ())}


def resolve_list(waters, registry) -> list[tuple[ListWater, str]]:
    """Each listed water -> exactly one registry item, or SystemExit naming every entry that is
    unknown, ambiguous, contradicted, or listed twice. Deterministic: list order kept."""
    out: list[tuple[ListWater, str]] = []
    bad: list[str] = []
    by_name: dict[str, list[str]] = {}
    if any(w.name for w in waters):
        for k, it in registry.items():
            if str(k).startswith("area:"):
                continue
            for n in {getattr(it, "name", "") or "", *(getattr(it, "variants", ()) or ())}:
                if n:
                    by_name.setdefault(_norm(n), []).append(k)

    def fits(w: ListWater, it) -> bool:
        if w.mu and w.mu not in (getattr(it, "mus", None) or ()):
            return False
        if w.region and w.region.upper().rstrip("AB") not in _regions(it):
            return False
        return True

    from pipeline.atlas.registry.flowing import canonical
    for w in waters:
        if w.item_id:
            # The list's one read point for item ids: an id the registry ABSORBED (a river's
            # polygon folded into its river, `registry.flowing`) names its river — and two list
            # entries that now name one item are refused below, so the file gets fixed.
            iid = canonical(w.item_id, registry)
            it = registry.get(iid) if hasattr(registry, "get") else (
                registry[iid] if iid in registry else None)
            if it is None or str(iid).startswith("area:"):
                bad.append(f"{w.label}: no such water in the registry")
                continue
            if not fits(w, it):
                bad.append(f"{w.label}: the registry puts {it.name!r} in MU(s) "
                           f"{list(getattr(it, 'mus', ()) or ())}")
                continue
            out.append((w, iid))
            continue
        cands = sorted(set(by_name.get(_norm(w.name), ())))
        hit = [k for k in cands if fits(w, registry[k])]
        if not hit:
            bad.append(f"{w.label}: no water of that name"
                       + (f" there (the name is on {cands[:6]})" if cands else ""))
        elif len(hit) > 1:
            bad.append(f"{w.label}: ambiguous — " + ", ".join(
                f"{k} {registry[k].name!r} MU {list(registry[k].mus)}" for k in hit[:8])
                + " — add region or mu, or give the item_id")
        else:
            out.append((w, hit[0]))
    seen: dict[str, str] = {}
    for w, k in out:
        if k in seen:
            bad.append(f"{w.label}: {k} is already listed as {seen[k]}")
        seen.setdefault(k, w.label)
    if bad:
        raise SystemExit("the known-steelhead list (data/curated/waters/steelhead_waters.json) "
                         "does not resolve:\n  " + "\n  ".join(bad))
    return out


# ----------------------------------------------------------------------------- presence
class Presence:
    """Collects the steelhead rows (`add_row`, inside `build_reaches`' loop), the curated list
    (`add_list`), then the BOOK-KNOWN sections — each steelhead row's own water and every section
    a rule of one binds
    (`close`, after every row has bound) — and the attribute (`finish`)."""

    def __init__(self, registry, graph):
        self.registry, self.graph = registry, graph
        #: the steelhead rows (`steelhead_row`)
        self.rows: set[str] = set()
        #: each steelhead row's own water (`OWN_WATER_RULE`)
        self.own: dict[str, frozenset[str]] = {}
        #: sections the curated list names (its waters' own sections — no walk)
        self.listed: set[str] = set()
        self.curated: list[dict] = []
        #: the list the run was given (`fingerprint`) — the bundle refuses a run made with another
        self.list_fingerprint: str = fingerprint([])
        #: T153: the unnamed ponds each steelhead row's OWN water took as its river's widenings
        #: (`extent.river_widenings`, reported as the own-water binding's `river_widening` diagnostic)
        self.widened: set[str] = set()
        #: section -> the steelhead row that binds it (the lowest entry id)
        self._book: dict[str, str] | None = None
        self.by_entry: dict[str, dict[str, int]] = {}
        #: the curated barrier list (`add_barriers`): section -> the row holding it out, and each row's sections
        self.held: dict[str, str] = {}
        self.barriers: list[dict] = []

    def add_barriers(self, rows) -> None:
        """THE CURATED BARRIER LIST (`load_barriers`): each row's stream sections (`barrier_sections`) stay out of
        `PACIFIC_STREAMS_ARE_STEELHEAD_WATER`. A row that holds nothing of this graph is REFUSED by name: a stale
        or mistyped selector never passes as "nothing to hold"."""
        for r in rows:
            secs = barrier_sections(self.graph, r)
            if not secs:
                raise ValueError(f"steelhead barrier {r.id} ({r.what}): its {r.kind} selector {r.selector} "
                                 f"holds nothing of this graph — fix data/curated/waters/steelhead_barriers.json")
            for x in sorted(secs):
                self.held.setdefault(x, r.id)
            self.barriers.append({"id": r.id, "kind": r.kind, "sections": len(secs)})

    def add_row(self, e: dict, own=None) -> None:
        """`own()` is `build_reach` of `OWN_WATER_RULE` in this entry's own context (covered items,
        scope, region limit, border, tidal water): the row's own water, no tributaries."""
        if not steelhead_row(e):
            return
        self.rows.add(e["entry_id"])
        if own is not None:
            binding, diags = own()
            trib = frozenset(binding.via_tributary)
            self.own[e["entry_id"]] = frozenset(s for s in binding.sections if s not in trib)
            self.widened.update(p for d in diags if d.kind == "river_widening"
                                for p in d.payload.get("polygons") or () if p in self.own[e["entry_id"]])

    def add_list(self, resolved, outside=frozenset()) -> None:
        """The curated list: each water's own sections in B.C. (`outside` — the border, as every
        binding has it: the Taku's Alaska reach is not marked). A presence indicator — never a
        rule; `anadromous` follows where steelhead rules apply (`finish`)."""
        self.list_fingerprint = fingerprint([w for w, _ in resolved])
        for w, item in resolved:
            secs = tuple(s for s in self.registry[item].section_ids if s not in outside)
            self.listed.update(secs)
            self.curated.append({"item_id": item, "listed": w.label, "sections": len(secs)})

    def close(self, bindings) -> frozenset[str]:
        """THE BOOK-KNOWN SET: every steelhead row's own water and every STREAM section any rule of
        one binds (a lake only as a row's own water, `LAKES_ONLY_BY_OWN_ROW`). Called once, after every row has bound; what the `steelhead_waters` twins bind (less
        their siblings)."""
        if self._book is None:
            book: dict[str, str] = {}
            per_row: dict[str, set[str]] = {e: set(v) for e, v in self.own.items() if v}
            for b in bindings:
                if b.entry_id in self.rows and b.sections:
                    mine = self.own.get(b.entry_id, frozenset())
                    per_row.setdefault(b.entry_id, set()).update(
                        s for s in b.sections
                        if not LAKES_ONLY_BY_OWN_ROW or s in mine or self.kind(s) == "stream")
            for eid in sorted(per_row):
                for s in per_row[eid]:
                    book.setdefault(s, eid)
            self.by_entry = {e: {"sections": len(v)} for e, v in sorted(per_row.items())}
            self._book = book
        return frozenset(self._book)

    def wsc(self, s: str) -> str:
        """The section's FWA watershed code (`StreamNode.wsc`), "" when the graph holds none."""
        node = getattr(self.graph, "nodes", {}).get(s)
        return str(getattr(node, "wsc", "") or "")

    def kind(self, s: str) -> str:
        """The section's water kind (`water_kind.kind_of`: a slough or canal is a stream)."""
        return _resolve._kind_of(self.graph, s, self.registry)

    def anadromous(self, s: str, kind: str, apply) -> bool:
        """WHERE A RAINBOW OVER 50 CM IS A STEELHEAD (p.80) — the one place it is decided: steelhead
        rules apply here (`rules_apply`), and the section is a STREAM (user ruling 2026-10-03) or a
        pond a steelhead row's own river took as its widening (T153, `self.widened`): the pond is
        the river, so the river's size split holds in it (the Kitimat's "hatchery rainbow trout
        <50 cm" / "hatchery steelhead >50 cm" — a wild 60 cm rainbow in it is a wild steelhead)."""
        return s in apply and (kind == "stream" or (A_STEELHEAD_RIVERS_WIDENING_IS_ANADROMOUS
                                                    and s in self.widened))

    @staticmethod
    def rules_apply(bindings) -> frozenset:
        """WHERE STEELHEAD RULES APPLY: the sections bound by every member of the provincial set
        (`PROVINCE_SET_RULES`, by its base or its twin)."""
        per: dict[str, set] = {r: set() for r in PROVINCE_SET_RULES}
        # a run of part of the corpus (a test's rows, one entry) holds no `zp:steelhead` row at all;
        # one that holds the row holds every member of its set. A whole corpus missing the row is
        # refused by the export (`steelhead_presence_problems`), which reads the full rule table.
        ps = [b.rule_id for b in bindings if b.entry_id == PROVINCE_STEELHEAD]
        if ps:
            require_province_set(ps, "the reach's steelhead presence")
        for b in bindings:
            if b.entry_id == PROVINCE_STEELHEAD:
                r = b.rule_id[:-1] if b.rule_id.endswith("b") else b.rule_id
                if r in per:
                    per[r].update(b.sections)
        sets = list(per.values())
        return frozenset(set.intersection(*sets)) if sets else frozenset()

    def finish(self, bindings, twins=frozenset()) -> tuple[list[dict], dict]:
        """Every section's row, sorted, and the report's counts. `twins` are the (entry, rule)
        keys of the `steelhead_waters` rules — they bind book-known water, so not "possible"."""
        self.close(bindings)
        book = self._book or {}
        known = set(book) | self.listed
        # the BASE provincial rules (streams of the steelhead regions)
        base = {s for b in bindings if b.entry_id == PROVINCE_STEELHEAD
                and (b.entry_id, b.rule_id) not in twins for s in b.sections}
        possible = {s for s in base if s not in known and self.kind(s) == "stream"}
        # PACIFIC_STREAMS_ARE_STEELHEAD_WATER (S14): a "possible" stream whose water reaches the Pacific is known
        pacific: set[str] = set()
        no_code = 0
        held: dict[str, int] = {}
        if PACIFIC_STREAMS_ARE_STEELHEAD_WATER:
            outside: dict[str, list[str]] = {}
            for s in possible:
                if s in self.held:
                    held[self.held[s]] = held.get(self.held[s], 0) + 1
                    continue
                got = pacific_basin(self.wsc(s))
                if got is None:
                    no_code += 1
                elif got:
                    pacific.add(s)
                else:
                    from pipeline.common.utils import wsc as W
                    outside.setdefault(W.root(str(self.wsc(s)).strip()), []).append(s)
            if outside:
                raise ValueError(
                    "steelhead: streams of a basin that is neither Pacific (`steelhead.PACIFIC_BASINS`) nor held out "
                    "by the barrier list (data/curated/waters/steelhead_barriers.json): "
                    + "; ".join(f"basin {b}: {len(v):,} section(s), e.g. {sorted(v)[:3]}"
                                for b, v in sorted(outside.items())))
            possible -= pacific
            known |= pacific
        apply = self.rules_apply(bindings)
        rows = []
        for s in known:
            kind = self.kind(s)
            rows.append({"section_id": s, "steelhead": KNOWN,
                         "entry_id": book.get(s, CURATED_LIST if s in self.listed else PACIFIC_STREAM),
                         "regulations": s in book, "listed": s in self.listed,
                         "pacific": s in pacific,
                         "rules": s in apply,
                         # p.80 where steelhead rules apply, on a stream (user ruling 2026-10-03) or
                         # a steelhead river's widening (T153)
                         "anadromous": self.anadromous(s, kind, apply),
                         "kind": kind})
        rows += [{"section_id": s, "steelhead": POSSIBLE, "entry_id": PROVINCE_STEELHEAD,
                  "regulations": False, "listed": False, "pacific": False, "rules": s in apply,
                  "anadromous": False, "kind": "stream"}
                 for s in possible]
        rows.sort(key=lambda r: r["section_id"])
        kinds: dict[str, int] = {}
        for r in rows:
            if r["steelhead"] == KNOWN:
                kinds[str(r["kind"])] = kinds.get(str(r["kind"]), 0) + 1
        report = {
            "known": len(known),
            #: known by the book (a steelhead row's rule binds it) — the twins' water
            "known_regulations": len(book),
            #: known by the curated list alone: the presence indicator, no rule
            "known_list_only": len(self.listed - set(book)),
            "known_streams": kinds.get("stream", 0),
            "known_lakes": kinds.get("lake", 0),
            "known_other": sum(v for k, v in kinds.items() if k not in ("stream", "lake")),
            #: where a rainbow over 50 cm is a steelhead (known stream, steelhead rules apply)
            "anadromous": sum(1 for r in rows if r["anadromous"]),
            #: ... of it, known by the curated list alone (user ruling 2026-10-03)
            "anadromous_list_only": sum(1 for r in rows if r["anadromous"]
                                        and not r["regulations"] and r["listed"]),
            #: known as a Pacific stream of the steelhead regions alone (S14, `PACIFIC_STREAMS_ARE_STEELHEAD_WATER`)
            "known_pacific": len(pacific),
            #: ... of it, where a rainbow over 50 cm is a steelhead
            "anadromous_pacific": sum(1 for r in rows if r["anadromous"] and r["pacific"]),
            #: streams of the steelhead regions left "possible" with no FWA watershed code: never guessed (S14)
            "possible_no_basin_code": no_code,
            #: "possible" streams each barrier row holds out of S14 (`add_barriers`), and every row's selection
            "possible_held": {k: held[k] for k in sorted(held)},
            "barriers": list(self.barriers),
            #: known, and no steelhead rule applies (the Okanagan River, the Fraser in 7A)
            "known_no_rules": sum(1 for r in rows if r["steelhead"] == KNOWN and not r["rules"]),
            #: book-known sections the stream-only base rules do not bind — the twins' water
            "known_beyond_the_base": sum(1 for s in book if s not in base),
            "possible": len(possible),
            "steelhead_rows": len(self.rows),
            "list_fingerprint": self.list_fingerprint,
            "curated": list(self.curated),
            "by_entry": {k: self.by_entry[k] for k in sorted(self.by_entry)},
        }
        return rows, report
