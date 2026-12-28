"""THE ONE KEYING MODULE of the answers layer: the bundle, the export pair it pairs with, the rule
order, the keys — and the words for fish and dates. Every
section producer (`answers.py`'s ladder and answer, `gear.py`, `licence.py`, `display.py`,
`rows.py`) reads its inputs through here; none opens the bundle or cuts a year on its own.

THE BUNDLE IS LOADED ONCE (`load`): every rule (the reader's own cache, `read._rules_of`), every
rule set's bindings, every section's rule key and its water kind, the meta digests.

THE RULE ORDER IS THE EXPORT'S. A rule is referred to by its index in the export's `rules` array,
which is the bundle's rules sorted by `entry_id::rule_id` (`pipeline.deliver.export.codec`: "in `rule_ids` order,
sorted by entry_id, then rule_id"). `Bundle.index` builds that order from the bundle itself, and
`check_export` holds it to the shipped export (an export pair cut from another bundle is refused).

THE KEYS. A section's rule answers depend on its rule set, whether a rainbow over 50 cm is a
steelhead there (`steelhead_water`) and whether the steelhead rules apply there
(`section_steelhead_rules`) — exactly `status_index.compute`'s key, `RuleKey`. A PART of a named
water (the export's `waters[item].parts`) is keyed by the PART KEY (`part_keys`, the reference
harness's `partKey`): (ruleset, licensing_set, steelhead_water, steelhead presence,
steelhead_rules, province_except, home_region) — the rule key plus what the other sections read.
Every section is keyed by the part key; each section's own `scope` says which of its fields its
answers depend on.

THE CALENDAR AND THE SEGMENTS are the delivery's one calendar (`pipeline.deliver.calendar`): the
leap calendar (Jan 1 = 1, Feb 29 = 60, Mar 1 = 61, Dec 31 = 366); a key's year cut where any `when`
the reader reads changes (`calendar.rule_vectors` + `calendar.segments`); the file's segments the
union of every section's cuts (`calendar.segments_of`).
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
from calendar import month_name
from collections import defaultdict
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

from pipeline.deliver.bundle import read
from pipeline.deliver.calendar import DAYS  # noqa: F401  (the answers' year)
from pipeline.deliver.calendar import MONTHS
from pipeline.deliver.calendar import WEEKDAYS

class AnswersError(RuntimeError):
    """A question the answers layer cannot answer: the build stops, naming it."""


# --------------------------------------------------------------------------------------------
# The bundle
# --------------------------------------------------------------------------------------------

def bundle_path(path: Optional[str] = None) -> str:
    """The bundle to read: the argument, else `UI_EXPORT_BUNDLE` (the tests' override, as
    `test_status_index` reads it), else the reader's default."""
    return str(path or os.environ.get("UI_EXPORT_BUNDLE") or read.BUNDLE)


def connect(path: str) -> sqlite3.Connection:
    return sqlite3.connect(f"file:{path}?mode=ro", uri=True)


def every_rule(path: str) -> dict:
    """`{(entry_id, rule_id): rule}` — the reader's own cache (`read._rules_of`), each rule with
    its ladder rank `_rank` (`read.source_of`)."""
    return read._rules_of(path)


def rule_id(k: Tuple[str, str]) -> str:
    return f"{k[0]}::{k[1]}"


#: One rule answer key: what a section contributes to `read.effective_rules_bound` (the delivery's
#: one definition, `types.RuleKey`).
from pipeline.deliver.types import RuleKey  # noqa: E402


@dataclass
class Bundle:
    """The bundle facts every producer reads, loaded once (`load`)."""
    path: str
    rules: dict                                   # (entry, rule) -> rule dict (the reader's)
    index: Dict[Tuple[str, str], int]             # (entry, rule) -> export `rules` index
    sets: Dict[int, List[Tuple[str, str, str]]]   # set_id -> [(entry, rule, via)]
    key_kind: Dict[RuleKey, str]                  # rule key -> its water kind, the bundle's (`water_kind`)
    digest: dict                                  # meta digests
    key_ix: Dict[RuleKey, int]                    # rule key -> the bundle's `rule_key.key_ix`
    _keys: Optional[Dict[RuleKey, int]] = field(default=None, repr=False, compare=False)

    @property
    def keys(self) -> Dict[RuleKey, int]:
        """Every section's rule key -> its section count. LAZY (DATAFLOW P1b, M5): a scan of
        every one of the ~1.96 M sections that no shipped producer reads; tests and tools ask."""
        if self._keys is None:
            db = connect(self.path)
            try:
                steel = {s for (s,) in db.execute("SELECT DISTINCT sid FROM steelhead_water")}
                st_rules = {s for (s,) in db.execute("SELECT sid FROM section_steelhead_rules")}
                keys: Dict[RuleKey, int] = defaultdict(int)
                for sid, set_id in db.execute("SELECT sid, set_id FROM section_ruleset ORDER BY sid"):
                    keys[RuleKey(set_id, sid in steel, sid in st_rules)] += 1
            finally:
                db.close()
            self._keys = dict(sorted(keys.items()))
        return self._keys

    @property
    def rule_ids(self) -> List[str]:
        """The export's `rule_ids`: every rule, in the export's order."""
        return [rule_id(k) for k in sorted(self.index, key=self.index.__getitem__)]


_LOADED: Dict[str, Bundle] = {}


def load(path: Optional[str] = None) -> Bundle:
    """The bundle, read once per path per process."""
    path = bundle_path(path)
    got = _LOADED.get(path)
    if got is not None:
        return got
    if not Path(path).is_file():
        raise AnswersError(f"answers: no bundle at {path}")
    db = connect(path)
    try:
        sets: Dict[int, list] = defaultdict(list)
        for set_id, e, r, via in db.execute("SELECT set_id, entry_id, rule_id, via FROM ruleset "
                                            "ORDER BY set_id, entry_id, rule_id"):
            sets[set_id].append((e, r, via))
        digest = dict(db.execute("SELECT k, v FROM meta WHERE k IN ('reach_digest', "
                                 "'section_handles', 'version')"))
        key_ix: Dict[RuleKey, int] = {}
        key_kind: Dict[RuleKey, str] = {}
        for k, s, sw, sr, kind in db.execute(
                "SELECT key_ix, set_id, steelhead_water, steelhead_rules, kind FROM rule_key"):
            rk = RuleKey(s, bool(sw), bool(sr))
            key_ix[rk] = k
            if kind is not None:                  # NULL only in a hand-built bundle with no places
                key_kind[rk] = kind
    finally:
        db.close()
    rules = every_rule(path)
    ids = sorted(rules, key=rule_id)
    B = Bundle(path=path, rules=rules, index={k: i for i, k in enumerate(ids)}, sets=dict(sets),
               key_kind=key_kind, digest=digest, key_ix=key_ix)
    _LOADED[path] = B
    return B


def water_kind(B: Bundle, key: RuleKey) -> str:
    """THE WATER KIND OF A RULE KEY (T1249; AGENTS 55: decided ONCE, read everywhere): the bundle's
    `rule_key.kind` — its named water's `item.kind`, else its unnamed sections' (`unnamed_part.kind`,
    the atlas's node kind, S1), one per key or the bundle build stops (`derived.write`). The answers
    never recompute it: they read it here. Until T1249 they took a SET's kind from its named items
    only, so a key no named water carries had none (on main's bundle of 2026-11-27, r-7d7848399e53:
    133 — 92 unnamed-stream, 6,584 sections; 31 wetland, 84,162; 10 lake, 32; the 0.9-era live
    bundle had 132), and its lake clauses read as "on a lake" on a stream. A key with no kind (a hand-built
    bundle with no places) is refused, naming it: never None passed on."""
    got = B.key_kind.get(key)
    if got is None:
        raise AnswersError(f"answers: rule key {key} has no water kind in {B.path} "
                           f"(`rule_key.kind` is NULL: a bundle built without places)")
    return got


# --------------------------------------------------------------------------------------------
# The export pair it pairs with
# --------------------------------------------------------------------------------------------

def load_export(export_dir: Path) -> Tuple[dict, dict]:
    d = Path(export_dir)
    data = json.loads((d / "ui-rules-export.json").read_text(encoding="utf-8"))
    guide = json.loads((d / "ui-rules-guide.json").read_text(encoding="utf-8"))
    return data, guide


def check_export(B: Bundle, data: dict, guide: dict, model: Optional[dict] = None) -> Dict[str, int]:
    """The export pair must be ONE pair, cut from THIS bundle, and its rule sets must be the
    bundle's — otherwise its integer rule refs would point at other rules. Returns the export's
    rule index, `{"entry::rule": index}`."""
    from pipeline.deliver.export.codec import FORMAT, expand
    if data.get("about", {}).get("format") != FORMAT or guide.get("about", {}).get("format") != FORMAT:
        raise AnswersError(f"answers: the export pair is not format {FORMAT}")
    if data["about"]["bundle"] != guide["about"]["bundle"]:
        raise AnswersError("answers: ui-rules-export.json and ui-rules-guide.json carry different "
                           "about.bundle digests — not one pair")
    stamp = data["about"]["bundle"]
    for k in ("reach_digest", "section_handles"):
        if B.digest.get(k) != stamp.get(k):
            raise AnswersError(f"answers: the export's about.bundle.{k} {stamp.get(k)!r} is not "
                               f"the bundle's meta.{k} {B.digest.get(k)!r}")
    ids = data["rule_ids"]
    if ids != sorted(ids) or len(set(ids)) != len(ids):
        raise AnswersError("answers: the export's rule_ids are not the codec's order (sorted, unique)")
    if ids != B.rule_ids:
        mine = set(B.rule_ids)
        miss = sorted(mine - set(ids))[:3] + sorted(set(ids) - mine)[:3]
        raise AnswersError(f"answers: the export's rules are not the bundle's (e.g. {miss})")
    model = model if model is not None else expand(data, guide)
    for sid, s in model["rulesets"].items():
        want = sorted((i.split("::", 1)[0], i.split("::", 1)[1], via)
                      for via, members in s.items() if via != "sections" for i in members)
        if want != sorted(B.sets.get(int(sid), [])):
            raise AnswersError(f"answers: export rule set {sid} is not the bundle's set {sid}")
    if len(model["rulesets"]) != len(B.sets):
        raise AnswersError("answers: the export and the bundle hold different numbers of rule sets")
    return {k: i for i, k in enumerate(ids)}


# --------------------------------------------------------------------------------------------
# Part keys: the export's parts, keyed by what their answers can depend on
# --------------------------------------------------------------------------------------------

#: The part key's fields, in order: the v35 harness's `partKey` (`archive/pipeline/answers-reference-v35/golden.js`),
#: with `steelhead_rules` the bundle's fact, then what the licence and the card read beyond it: the
#: water's KIND (lake, stream, wetland — `item.kind`) and whether the part is TIDAL water. Every
#: section of a part agrees on both, or the build stops.
PART_KEY_FIELDS = ("ruleset", "licensing_set", "steelhead_water", "steelhead", "steelhead_rules",
                   "province_except", "home_region", "kind", "tidal")


#: TIDAL WATER IS A DIFFERENT REGULATION SYSTEM (user ruling 2026-10-06, FIX D12): no provincial rule,
#: quota, closure, gear rule, licence or stamp holds on a part the book calls tidal (Nitinat Lake,
#: p.17). Its answers are a DOCUMENTED STATE, never an empty or computed one: the display, gear and
#: licence frames of a tidal part key are `TIDAL_STATE` (its ladder, answer and rows hold no rule by
#: definition — the key's `tidal` says why). The export's `waters[].tidal.guide` says the same words.
#: THE BOOK BY ITS TITLE (ROUND13 P: a line citing "the book" names it) — the footer every numbered page of
#: the repo's synopsis prints ("2025-2027 BC Freshwater Fishing Regulations Synopsis",
#: `pipeline.common.synopsis_pages`), the year range with an en dash
BOOK_TITLE = "2025–2027 BC Freshwater Fishing Regulations Synopsis"
TIDAL_NOTE = ("Tidal water: a different regulation system. The B.C. freshwater fishing regulations do "
              "not apply here: no provincial rule, quota, closure, gear rule, licence or stamp. See "
              "the federal (DFO) tidal waters sport fishing regulations or the Fishing BC app; a "
              "federal Tidal Waters Sport Fishing Licence is required.")
TIDAL_STATE = {"tidal": True, "note": TIDAL_NOTE,
               "see": ["DFO tidal waters sport fishing regulations", "Fishing BC app"],
               "licence": "federal Tidal Waters Sport Fishing Licence"}
#: The one scope every tidal part key shares in the sections that answer it with `TIDAL_STATE`
#: (no rule set has a negative id).
TIDAL_SCOPE = RuleKey(-1, False, False)

#: The statuses that keep a fish (a quota, or no limit).
KEEPS = ("keep", "no_limit")


def lead_origin(h: Optional[dict], w: Optional[dict]) -> Optional[dict]:
    """T120, THE ONE LEADING ORIGIN (page `mainRes`): of a fish's two origin answers — hatchery `h`, wild `w`, each
    with a `status` — the one that leads: the keepable one (keep / no_limit), hatchery first; else hatchery, else
    wild; None when neither answers. The main row (`rows.main_res`), the year strip (`year.leading_answer`) and the
    weekday split (`rows._week_answer`) all read it; no other function in `answers/` picks a leader
    (`test_answers_lead_origin`)."""
    if h and h["status"] in KEEPS:
        return h
    if w and w["status"] in KEEPS:
        return w
    return h or w or None


#: T161: the origin words a stored leading origin is named by (`FishAnswer.lead`).
ORIGINS = ("hatchery", "wild")


def lead_name(h: Optional[dict], w: Optional[dict]) -> Optional[str]:
    """T161, THE LEADING ORIGIN AS SHIPPED: which origin `lead_origin` picks — "hatchery", "wild", or None when neither
    answers. The rows frame stores it per fish (`FishAnswer.lead`, rows 33) so the app's `mainRes` only READS it
    (decision Q66); it names the pick, it never re-decides it (`test_answers_lead_origin`)."""
    m = lead_origin(h, w)
    if m is None:
        return None
    return "hatchery" if m is h else "wild"


def is_tidal(key: tuple) -> bool:
    """Whether a part key is tidal water (`PART_KEY_FIELDS` `tidal`)."""
    return bool(key_dict(key)["tidal"])


def key_dict(key: tuple) -> dict:
    return dict(zip(PART_KEY_FIELDS, key))


def rule_key(key: tuple) -> RuleKey:
    """The part key's rule key: all the ladder and the decided answer read of a part."""
    k = key_dict(key)
    return RuleKey(k["ruleset"], k["steelhead_water"], k["steelhead_rules"])


def part_keys(B: Bundle, data: dict) -> Tuple[List[tuple], Dict[str, List[Optional[int]]]]:
    """(keys, parts): `keys` the distinct part tuples (`PART_KEY_FIELDS`), `parts` {item_id: [key
    index per export part, in the export's order]}. A part with no rule set is `None` (wholly
    outside B.C.: the bundle refuses otherwise).

    The parts are THE BUNDLE'S (`part`, DATAFLOW P2, `derived.parts`): this only pairs them with
    the export's, refusing an export whose parts are not exactly the bundle's."""
    from pipeline.deliver.bundle.derived import parts as bundle_parts
    db = connect(B.path)
    try:
        P = bundle_parts(db)
    finally:
        db.close()
    keys: List[tuple] = []
    index: Dict[tuple, int] = {}
    parts: Dict[str, List[Optional[int]]] = {}
    for item, w in data["waters"].items():
        mine = P.get(item, [])
        if len(mine) != len(w["parts"]):
            raise AnswersError(f"answers: water {item} has {len(w['parts'])} export parts, the "
                               f"bundle {len(mine)}")
        row: List[Optional[int]] = []
        for pi, (arr, p) in enumerate(zip(w["parts"], mine)):
            flags = arr[4] if len(arr) > 4 else {}
            shipped = (arr[0], arr[1], tuple(flags.get("province_except") or ()),
                       bool(flags.get("anadromous_rainbow")), flags.get("steelhead"),
                       tuple(flags.get("home_region") or ()))
            own = (None if p.set_id is None else int(p.set_id), p.licensing_set,
                   p.province_except, p.steelhead_water, p.steelhead, p.home_regions)
            if shipped != own:
                raise AnswersError(f"answers: water {item} part {pi}: the export's {shipped} is "
                                   f"not the bundle's {own}")
            if p.set_id is None:
                row.append(None)
                continue
            if flags.get("steelhead_rules") is not p.steelhead_rules:
                raise AnswersError(f"answers: water {item} part {pi}: the export's "
                                   f"steelhead_rules {flags.get('steelhead_rules')!r} is not the "
                                   f"bundle's {p.steelhead_rules}")
            rk = RuleKey(int(p.set_id), bool(p.steelhead_water), bool(p.steelhead_rules))
            if w.get("kind") != p.kind or B.key_kind.get(rk) != p.kind:
                raise AnswersError(f"answers: water {item} part {pi}: kind {w.get('kind')!r} is "
                                   f"not its part's {p.kind!r} or its rule key's "
                                   f"{B.key_kind.get(rk)!r}")
            key = (p.set_id, p.licensing_set, p.steelhead_water, p.steelhead, p.steelhead_rules,
                   p.province_except, p.home_regions, p.kind, p.tidal)
            if key not in index:
                index[key] = len(keys)
                keys.append(key)
            row.append(index[key])
        parts[item] = row
    return keys, parts


def unnamed_keys(B: Bundle, keys: List[tuple], ups: Optional[Iterable[int]] = None
                 ) -> Tuple[List[tuple], List[int], list]:
    """THE UNNAMED WATER'S KEYS (answers 2.4, S1 — user ruling 2026-10-10: "unnamed or named but
    unregulated waters should always show base regs/zone and any area they are in, tiered
    properly"; S1b: KEYED BY CONTENT). `(keys, part_keys, region_places)`: `keys` the named part
    keys (unchanged, so no named key index moves) followed by every DISTINCT unnamed part content
    no named part has; `part_keys` the key index of each unnamed part of the bundle (`unnamed_part`,
    in `up` order — all of them, or only `ups`); `region_places` the bundle's region sets
    (`types.RegionPlace`, the place index is the list index) — where a section lies is not a key
    fact (`section_ruleset.place`, the regs store's `section_place`).

    An unnamed part's key content is its PART_KEY_FIELDS exactly as a named part's (its kind the
    atlas's, `water_kind.kind_of`), so where it equals a named part's key it IS that key: the
    frames are the scope's, the same either way. Its rule set already holds the zone base and every
    area row the sections lie in; nothing is added here."""
    from pipeline.deliver.bundle.derived import region_places, unnamed_parts
    db = connect(B.path)
    try:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name = 'region_place'").fetchone():
            raise AnswersError(f"answers: {B.path} predates the unnamed water keyed by content (S1b: "
                               "no `region_place`) — rebuild it: python -m pipeline.deliver bundle")
        U = unnamed_parts(db)
        W = region_places(db)
    finally:
        db.close()
    if ups is not None:
        want = set(ups)
        unknown = sorted(want - {u.up for u in U})
        if unknown:
            raise AnswersError(f"answers: no such unnamed part in the bundle: {unknown[:5]}")
        U = [u for u in U if u.up in want]
    out = list(keys)
    index: Dict[tuple, int] = {}
    for i, k in enumerate(out):
        index.setdefault(k, i)
    part_keys: List[int] = []
    for u in U:
        rk = RuleKey(u.set_id, u.steelhead_water, u.steelhead_rules)
        if B.key_ix.get(rk) != u.key:
            raise AnswersError(f"answers: unnamed part {u.up}'s rule key is not the bundle's")
        if B.key_kind.get(rk) != u.kind:                 # T1249: gear reads the key's kind
            raise AnswersError(f"answers: unnamed part {u.up} is {u.kind!r}, its rule key "
                               f"{B.key_kind.get(rk)!r}")
        k = (u.set_id, u.licensing_set, u.steelhead_water, u.steelhead, u.steelhead_rules,
             u.province_except, u.home_regions, u.kind, u.tidal)
        if k not in index:
            index[k] = len(out)
            out.append(k)
        part_keys.append(index[k])
    return out, part_keys, W


# --------------------------------------------------------------------------------------------
# Interning (format-2 style: a table of distinct values, referred to by index)
# --------------------------------------------------------------------------------------------

class Interner:
    """An interned list: `add(value)` (or calling it) -> its index; equal values (canonical JSON)
    share one."""

    def __init__(self):
        self.rows: list = []
        self._ix: dict = {}

    def add(self, value) -> int:
        s = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        i = self._ix.get(s)
        if i is None:
            i = self._ix[s] = len(self.rows)
            self.rows.append(value)
        return i

    __call__ = add


def dumps(x) -> str:
    return json.dumps(x, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


# --------------------------------------------------------------------------------------------
# Words: fish and dates, as the export's species table and the page write them
# --------------------------------------------------------------------------------------------

def _species():
    from pipeline.regs.parsing import catalogue as C
    return C


def sp_name(code: str) -> str:
    """A fish or group's display name (`catalogue._SPECIES_WORDS`, the export's `species` names).
    A code with no name is refused (L1: it used to print the code itself)."""
    got = _species()._SPECIES_WORDS.get(code)
    if not got:
        raise AnswersError(f"answers: the fish or group {code!r} has no name")
    return got


_PROPER = re.compile(r"^(Dolly|Arctic|Nooksack|Salish|Cultus|Enos|Coastal|Westslope|Misty|Vananda"
                     r"|Paxton|Hadley|Morrison|Rocky|Speckled|Charlotte)")


def lc(s: str) -> str:
    """Lower-case a name in a sentence, except one starting with a proper noun."""
    return s if _PROPER.match(s) else s[:1].lower() + s[1:]


def cap(s: str) -> str:
    return s[:1].upper() + s[1:] if s else s


#: ROUND15 8: the head nouns that take "the" before a water's name ("the Bella Coola River", "the Powerhouse
#: Channel"); a lake, creek or pond takes none ("Trout Lake’s rule", "Ape Creek’s rule")
_THE_NOUNS = ("river", "rivers", "channel", "canal", "slough", "arm", "narrows")


def the_name(name: str) -> str:
    """A water's name as it reads inside a sentence (ROUND15 8, owner: no "the Trout Lake’s rule"): "the"
    only where the name's head noun — its last word before any " — part" or "(…)" — is a river, channel,
    canal, slough, arm or narrows; "Kootenay Lake — Lower West Arm" is the lake's ("Kootenay Lake")."""
    name = (name or "").strip()
    if re.match(r"(?i)^the\s", name):
        return name
    head = re.split(r"\s+[—–-]\s+|\s*\(", name)[0]
    last = re.sub(r"[^a-z]", "", (head.split() or [""])[-1].lower())
    return f"the {name}" if last in _THE_NOUNS else name


def poss(name: str) -> str:
    """A name's possessive: "Trout Lake’s", "Chilko Lake’s tributary streams’" (T1658: never "streams’s")."""
    return f"{name}’" if name.endswith("s") else f"{name}’s"


def the_poss(name: str) -> str:
    """`the_name`, possessive: "the Quinsam River’s"."""
    return poss(the_name(name))


def inches(cm) -> int:
    """ROUND18 2 (owner): a length in WHOLE INCHES, the nearest (half up) — 30 cm → 12 in, 50 → 20, 25 → 10,
    33 → 13, 60 → 24, 90 → 35: a kind's `sizes.in` numbers. The WORDS say `inch_words` (T1871)."""
    import math
    return int(math.floor(float(cm) / 2.54 + 0.5))


def inch_words(cm) -> str:
    """(T1871, owner 2026-12-24, `q-words-70`: "One digit more: “80 cm (31.5 in)”") a length in inches as every size says
    it: to the nearest tenth (half up), as the app's Settings write it (`units.ts`) — 80 cm → 31.5, 50 → 19.7, 33 → 13.
    Whole inches told the reader that a 31 in fish passes an 80 cm minimum; it is 1.3 cm too short."""
    import math
    v = math.floor(float(cm) / 2.54 * 10 + 0.5) / 10
    return str(int(v)) if v.is_integer() else str(v)


def m_ft(m) -> str:
    """UR3 2 (user panel: "how far is 23 m?"): a distance in metres with its feet in brackets, the nearest 5 ft (half
    up) — 23 m → "23 m (75 ft)", 100 → "100 m (330 ft)". The metres are the book's; the feet only help an angler."""
    import math
    ft = int(math.floor(float(m) * 3.28084 / 5 + 0.5)) * 5
    return f"{_cm(m)} m ({ft:,} ft)"


def _cm(v) -> str:
    return str(int(v)) if float(v).is_integer() else str(v)


def cm_in(cm) -> str:
    """ROUND19 2 (owner: "over 50 cm / 20 in, if you haven't…" read like "20 in a day"): a size in cm with its
    inches in brackets, "50 cm (19.7 in)" — everywhere a size is said."""
    return f"{_cm(cm)} cm ({inch_words(cm)} in)"


def range_cm_in(a, b) -> str:
    """ROUND19 2: a range in cm with its inches in brackets, "25–33 cm (9.8–13 in)"."""
    return f"{_cm(a)}–{_cm(b)} cm ({inch_words(a)}–{inch_words(b)} in)"


def band_words(a, b, from_in: bool = True, to_in: bool = True) -> str:
    """ROUND19 5 (owner, RULINGS P37): THE BOUNDARY STANDARD — a band of lengths in words that say which end it
    holds: "X or less" / "X or longer" include X; "under X" / "over X" exclude X; a fish exactly at a cut belongs
    to the band whose words include it. [a, b] with `to` None (or inf) for no top; `from_in` / `to_in` whether the
    band holds its ends. "under 30 cm (11.8 in)", "30–50 cm (11.8–19.7 in)" (both ends), "over 50 cm (19.7 in)",
    "60 cm (23.6 in) or longer"; a band holding NEITHER end (a slot) is the book's "between": "between 60 cm (23.6 in) and
    90 cm (35.4 in)" (owner 2026-10-28, Q62: "between" leaves both ends out, as the book's "none between 60 cm and 90 cm"
    keeps a fish of exactly 60 or 90 cm)."""
    import math
    top = b is None or b == math.inf
    if not a and top:
        return "any size"
    if not a:
        return f"{cm_in(b)} or less" if to_in else f"under {cm_in(b)}"
    if top:
        return f"{cm_in(a)} or longer" if from_in else f"over {cm_in(a)}"
    if from_in and to_in:
        return range_cm_in(a, b)
    if not from_in and not to_in:
        return f"between {cm_in(a)} and {cm_in(b)}"
    lo = cm_in(a) if from_in else f"over {cm_in(a)}"
    hi = f"up to {cm_in(b)}" if to_in else f"under {cm_in(b)}"
    return f"{lo}, {hi}" if not from_in else f"{lo} to {hi}"


def join(names: Sequence[str], conj: str = " and ") -> str:
    names = list(names)
    if len(names) < 2:
        return "".join(names)
    return ", ".join(names[:-1]) + conj + names[-1]


@lru_cache(maxsize=None)
def _closed_groups() -> Tuple[Tuple[str, frozenset], ...]:
    C = _species()
    out = []
    for g in sorted(C.SPECIES_GROUPS):                   # the export's `species.groups` order
        if g in C.OPEN_SUBJECTS:
            continue
        out.append((g, frozenset(C.expand_species([g]))))
    return tuple(out)


def trout_char() -> frozenset:
    """The TROUT_CHAR closed group's members: the ONE predicate behind T80 3's one-kind group (a trout/char total of
    one kind with no sub-cap is a group on its own row) — `rows.group_of` makes it, `model.GroupTotal` / `RowsFrame`
    accept it."""
    return dict(_closed_groups())["TROUT_CHAR"]


def group_for(codes: Sequence[str]) -> Optional[str]:
    """The closed group whose members are exactly these fish, by name ("Trout and char")."""
    s = set(codes)
    if len(s) < 2:
        return None
    for g, members in _closed_groups():
        if members == s:
            return sp_name(g)
    return None


def expand(codes: Optional[Sequence[str]]) -> List[str]:
    """A species list with each CLOSED group replaced by its members (the page's `expand`); an
    open subject (ALL_FIN_FISH, PROTECTED_SPECIES, SALMON) has no members and drops out."""
    C = _species()
    out: List[str] = []
    for c in codes or []:
        if c in C.SPECIES_GROUPS:
            ms = [] if c in C.OPEN_SUBJECTS else C.expand_species([c])
        else:
            ms = [c]
        for m in ms:
            if m not in out:
                out.append(m)
    return out


def each_name(codes: Sequence[str], conj: str = " and ") -> str:
    """Each fish by its own name, never a group's (ROUND15 1 / RULINGS P19: a size group names exactly the
    kinds it binds). THE one fish-list wording; `lc_names` is it with a closed group said by its name."""
    return join([lc(sp_name(c)) for c in codes], conj)


def lc_names(codes: Sequence[str], conj: str = " and ") -> str:
    """The fish in words: a closed group by its name ("trout and char"), else `each_name`."""
    g = group_for(codes)
    if g:
        return lc(g)
    return each_name(codes, conj)


MON = MONTHS


def when_dates(when: Optional[dict]) -> List[Tuple[int, int]]:
    """`when.dates` as (MMDD, MMDD) pairs; a pair whose start is after its end wraps New Year."""
    return [(d["from_month"] * 100 + d["from_day"], d["to_month"] * 100 + d["to_day"])
            for d in (when or {}).get("dates") or []]


def fmt_md(md: int) -> str:
    return f"{MON[md // 100 - 1]} {md % 100}"


def range_txt(a: int, b: int) -> str:
    if a == b:
        return fmt_md(a)
    if a // 100 == b // 100:
        return f"{fmt_md(a)}–{b % 100}"
    return f"{fmt_md(a)}–{fmt_md(b)}"


#: T104: the styles `when_words` says a `when` in — a rule's title ("Aug 1–Dec 31, Sat–Sun"), its plain sentence
#: ("Aug 1–Dec 31, on Saturdays and Sundays"), the catalogue's label ("Aug 1-Dec 31, on Saturdays and Sundays"), and
#: a weekday window's status ("Weekends") and day-part ("Saturday and Sunday") — the last two say weekdays only
WHEN_STYLES = ("title", "plain", "label", "long", "status", "days")


def _clock_words(c: dict) -> str:
    """One end of an hours window: "21:00", "sunset", "one hour after sunset", "30 minutes before sunrise"
    (a negative offset is BEFORE the solar event)."""
    if c.get("at"):
        return c["at"]
    off = c.get("offset_min") or 0
    n = abs(off)
    if not n:
        return c["solar"]
    unit = f"{n} minutes" if n % 60 else ("one hour" if n == 60 else f"{n // 60} hours")
    return f"{unit} {'before' if off < 0 else 'after'} {c['solar']}"


#: a weekday named in a text, whole or in short ("Monday", "Mon"): the trout table's date lines may name none
#: (`answers/trout/words.py`, contract 2.5); the weekday words stay here, the one module that spells them
_NAMES_A_WEEKDAY = re.compile(r"\b(?:" + "|".join(sorted({w for d in WEEKDAYS for w in (d, d[:3])}, key=len,
                                                          reverse=True)) + r")\b", re.I)


def names_a_weekday(text: str) -> bool:
    return bool(_NAMES_A_WEEKDAY.search(text))


def _weekday_words(days: Sequence[str], style: str) -> str:
    """A set of weekdays (calendar names) in one style. A RUN is consecutive days Monday first."""
    if style == "label":                       # the catalogue's label: the stored order, each in the plural
        return "on " + " and ".join(f"{d}s" for d in days)
    ix = sorted(WEEKDAYS.index(d) for d in days)
    names = [WEEKDAYS[i] for i in ix]
    run = len(ix) >= 2 and ix == list(range(ix[0], ix[0] + len(ix)))
    if style == "status":
        if set(names) == {"Saturday", "Sunday"}:
            return "Weekends"
        if set(names) == {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday"}:
            return "Weekdays"
        style = "title"
    if style == "title":                       # "Sat–Sun", "Mon–Fri" (a run), "Mon, Wed"
        ab = [n[:3] for n in names]
        return f"{ab[0]}–{ab[-1]}" if run else ", ".join(ab)
    if run and len(ix) >= 3:                   # plain / days: "Monday to Friday"
        return f"{names[0]} to {names[-1]}"
    if style == "plain":                       # "on Saturdays and Sundays", "on Mondays and Wednesdays"
        return "on " + join([n + "s" for n in names])
    return join(names)                         # days: "Saturday and Sunday"


def when_words(when: Optional[dict], style: str) -> str:
    """T104 — THE ONE place a rule's `when` is said in words: its dates, weekdays, hours and any season nobody could
    read ("as printed: …" — an unread season is never shown as all year by being left out), joined by commas, in
    that order. `when` is the rule's `when` as dumped (`dates` [{from_month, from_day, to_month, to_day}],
    `weekdays` calendar names, `hours` {start, end} each {at} or {solar, offset_min}, `unparsed`); "" for none.

      title   "Aug 1–Dec 31, Sat–Sun, 21:00 to 05:00"                        (`display._title`)
      plain   "Aug 1–Dec 31, on Saturdays and Sundays, 21:00 to 05:00"       (`display._plain`)
      label   "Aug 1-Dec 31, on Saturdays and Sundays, 21:00 to 05:00"       (`labels._when_words`, the catalogue)
      long    "May 1 to October 1"   (T1723, the owner's words: a dated place under "Where you can't fish"; dates alone)
      status  "Weekends" / "Weekdays" / "Mon, Wed"                            (`rows.weekdays_label`)
      days    "Saturday and Sunday" / "Monday to Friday"                      (`rows.weekdays_when`)

    `status` and `days` say a weekday set alone and refuse a `when` holding more. Nothing else in the answers
    layer (nor the catalogue's label) spells a weekday or a time of day (`test_one_when_words.py`)."""
    if style not in WHEN_STYLES:
        raise AnswersError(f"when_words: no style {style!r} (one of {', '.join(WHEN_STYLES)})")
    w = when or {}
    dates, days, hours, unread = w.get("dates") or [], w.get("weekdays") or [], w.get("hours"), \
        w.get("unparsed") or []
    if style in ("status", "days"):
        if dates or hours or unread or not days:
            raise AnswersError(f"when_words: the {style!r} style says weekdays alone, not {w!r}")
        return _weekday_words(days, style)
    if style == "long":
        if days or hours or unread or not dates or w.get("open_ended"):
            raise AnswersError(f"when_words: the {style!r} style says dates alone, not {w!r}")
        return " and ".join(f"{month_name[d['from_month']]} {d['from_day']} to {month_name[d['to_month']]} {d['to_day']}" for d in dates)
    bits = []
    if dates:
        if style == "label":
            said = [f"{MON[d['from_month'] - 1]} {d['from_day']}-{MON[d['to_month'] - 1]} {d['to_day']}" for d in dates]
        else:
            said = [range_txt(a, b) for a, b in when_dates(w)]
        if w.get("open_ended"):
            # (T676) a DFO row dated "<day> until further notice": its last range runs on from its start, no end — the
            # live feed says it the same (`salmon.ts` `whenWords`)
            a = when_dates(w)[-1][0]
            said[-1] = "until further notice" if a == 101 else f"from {fmt_md(a)} until further notice"
        bits.append((" and " if style == "label" else ", ").join(said))
    if days:
        bits.append(_weekday_words(days, style))
    if hours:
        bits.append(f"{_clock_words(hours['start'])} to {_clock_words(hours['end'])}")
    if unread:
        bits.append("as printed: " + "; ".join(unread))
    return ", ".join(bits)


def clean(s) -> str:
    return re.sub(r"\s+", " ", re.sub(r"\*+", "", str(s or ""))).strip()


def full_stop(text: str) -> str:
    """A sentence ends in exactly ONE full stop (ROUND20: `caps.py` appended "." to a sentence that may already end
    in "B.C." — "No wild steelhead may be kept in B.C..", 48 live occurrences)."""
    return text if text.endswith(".") else text + "."
