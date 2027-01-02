"""THE LICENCE ANSWER — the documents each angler needs, per (licence key, segment, profile).
Consumer Stage 7.7; gap G5.

WHICH REQUIREMENTS HOLD is the reader's (`read.requirements_in_force`): placement, `on` a
classified or stamp period, the record's dates, an outright stamp waiver, the undrawn part, one
obligation printed twice folded into one key (`also_printed`, RU-12), a requirement for the other
KIND of water (`wrong_water`; a restating record binds as the record it restates, `read.as_bound`)
and a SUPERIOR authority's requirement displacing the provincial ones (`displaced`) — gap G5,
adopted into the reader 2026-10-06 (the page also drops a steelhead-only requirement on any lake;
we do NOT: AGENTS 54 puts the whole provincial steelhead set, stamp included, on a book-known lake
such as Khartoum Lake, and the stream-only steelhead requirement already says `water: stream`).

WHO NEEDS WHAT is decided for every one of the 60 angler profiles (residency 3 x age 2 x guided 2
x status 5, Métis included — DESIGN.md D5): the angler is always unknown, so every answer ships
and the page picks the one the user describes (licensing-rewrite-decisions). A requirement is
the angler's when its `who` matches and its `who_except` does not; an exemption matching the
angler frees its documents; each `satisfied_by` path (and each `alternative` accepted here) is one
way to satisfy it, a `hold` path needing all its documents not freed. The documents to buy are
every document still needed by the angler's non-guiding, non-displaced requirements, base licence
first, each with WHEN it is needed and its PRICES for the angler's residency (`licence_terms`).
"""
from __future__ import annotations

import itertools
import json
import sqlite3
from collections import defaultdict
from dataclasses import dataclass
from typing import Callable, Dict, Iterable, List, Optional, Sequence, Tuple  # noqa: F401

from pipeline.deliver.answers.common import Interner, connect, dumps
from pipeline.deliver.calendar import month_day, segments, when_vector
from pipeline.deliver.bundle import read
from pipeline.deliver.bundle.read.licensing import closure_key

#: The profile dimensions, in the page's picker order. Index = mixed-radix over this order.
PROFILE_DIMS: Tuple[Tuple[str, Tuple[str, ...]], ...] = (
    ("residency", ("resident", "non_resident", "non_resident_alien")),
    ("age", ("16_plus", "under_16")),
    ("guidance", ("non_guided", "guided")),
    ("status", ("none", "indian_bc_resident", "metis", "disabled", "aged_65_plus")),
)


#: ROUND15 2 (owner): every profile dimension's value in the page's words — the licence answer says whose it is
RESIDENCY_LABELS = {"resident": "B.C. resident", "non_resident": "Canadian, other province",
                    "non_resident_alien": "From outside Canada"}
AGE_LABELS = {"16_plus": "16 or older", "under_16": "under 16"}
STATUS_LABELS = {"none": None, "indian_bc_resident": "status First Nations, living in B.C.", "metis": "Métis",
                 "disabled": "disabled", "aged_65_plus": "65 or older"}


def profile_labels() -> List[str]:
    """ROUND15 2: each profile's answer labelled in words, in `profiles` order — "B.C. resident, 16 or older",
    "From outside Canada, under 16, guided, Métis"."""
    out = []
    for p in profiles():
        bits = [RESIDENCY_LABELS[p["residency"]], AGE_LABELS[p["age"]]]
        if p["guidance"] == "guided":
            bits.append("guided")
        if STATUS_LABELS[p["status"]]:
            bits.append(STATUS_LABELS[p["status"]])
        out.append(", ".join(bits))
    return out


def _price_words(p: dict) -> str:
    return " · ".join(([f"${p['year']:.2f} a year"] if "year" in p else []) + [f"${x:.2f} a day" for x in p.get("day") or []]
                      + [f"${x:.2f} for 8 days" for x in p.get("eight_days") or []])


def under_16_summary(answers: Sequence[dict], names: Dict[str, str]) -> List[dict]:
    """ROUND15 2 (owner): WHAT AN UNDER-16 ANGLER NEEDS, per residency, in one compact list — read off the
    profile answers already decided (not guided, no status), never decided again: [{residency, label,
    none_needed, with_adult {who, counts} | null (fish with a licensed adult; `counts`: what they keep counts
    toward the adult's limit), buy [{doc, name, prices, or?}] (the documents to buy: the under-16's own, and
    what the 16-or-older angler of the same residency buys to fish here, when the record lets the youth fish
    as one — T1658: both, a child who needs the Creston Valley permit needs a licence or a licensed adult too; licence 7: `or` each alternative's documents and names, as the 16+ answer's `or`), own_limit (the youth keeps a limit of their own: needing nothing and no companion, or by buying),
    says}] — ROUND16 4, the book's p.6 said exactly: "Fish with someone 16 or older who holds the licences and
    stamps this fishing needs: what you keep counts toward their limit. Or buy your own basic angling licence
    ($62.87 a year · …) and any supplementary licences and stamps you need, and keep your own limit."; B.C.
    residents "No licence or stamp needed, and you don’t have to fish with a licence holder. You keep your own
    limit."."""
    P = profiles()
    ix = {(p["residency"], p["age"]): i for i, p in enumerate(P)
          if p["guidance"] == "non_guided" and p["status"] == "none"}
    nm = lambda d: names.get(d) or d.replace("_", " ")
    out = []
    for res in RESIDENCY_LABELS:
        a, adult = answers[ix[(res, "under_16")]], answers[ix[(res, "16_plus")]]
        if a.get("tidal"):
            continue
        fish = next((x for x in a.get("requirements") or [] if x["when"]["act"] == "fishing"
                     and any(q.get("accompanied_by") or q.get("as") for q in x["paths"])), None)
        acc = next((q for q in (fish or {}).get("paths") or [] if q.get("accompanied_by")), None)
        as_ = next((q for q in (fish or {}).get("paths") or [] if q.get("as")), None)
        with_adult = None
        if acc is not None:
            who = ((acc["accompanied_by"].get("who") or {}).get("age") or ["16_plus"])
            with_adult = {"who": " or ".join(AGE_LABELS[w] for w in who),
                          "counts": acc.get("quota") == "counts_to_companion"}
        own = [b for b in a.get("documents") or [] if b.get("base")]
        mine = {b["doc"] for b in own}
        src = own + [b for b in ((adult.get("documents") or []) if as_ is not None else []) if b["doc"] not in mine]
        # licence 7: a document's alternatives come with it, as the 16+ answer holds them (DocumentNeed `or`, decision
        # L9: Teslin's "Basic angling licence or Yukon angling licence") — each the documents it needs and their names
        buy = [{"doc": b["doc"], "name": common_cap(nm(b["doc"])), "prices": b.get("prices") or {},
                **({"or": [{"need": list(o["need"]), "names": [nm(d) for d in o["need"]]} for o in b["or"]]}
                   if b.get("or") else {})}
               for b in src if b.get("base")]
        none = bool(a.get("none_needed")) and not buy and with_adult is None
        # ROUND16 4 (owner, the book p.6): an under-16 who needs nothing and no companion keeps their OWN limit
        # ("You do not need to be accompanied by a licence holder. You are entitled to your own quota of
        # fish." — B.C. residents); one who may fish as a 16-or-older angler keeps their own by buying
        own_limit = none or bool(as_ is not None and as_.get("quota") == "own")
        parts = []
        if none:
            parts.append("No licence or stamp needed, and you don’t have to fish with a licence holder. "
                         "You keep your own limit.")
        if with_adult is not None:
            parts.append(f"Fish with someone {with_adult['who']} who holds the licences and stamps this fishing "
                         f"needs" + (": what you keep counts toward their limit." if with_adult["counts"] else "."))
        said = lambda bs: " + ".join(f"{nm(b['doc'])} ({_price_words(b['prices'])})" if b["prices"] else nm(b["doc"])      # noqa: E731
                                     for b in bs)
        if with_adult is not None and mine:            # needed whichever of the two ways the child fishes
            parts.insert(0, f"Buy {said([b for b in buy if b['doc'] in mine])}.")
        rest = [b for b in buy if with_adult is None or b["doc"] not in mine]
        if rest:
            docs = said(rest)
            if with_adult is not None:
                parts.append(f"Or buy your own {docs} and any supplementary licences and stamps you need"
                             + (", and keep your own limit." if own_limit else "."))
            else:
                parts.append(f"Buy {docs}.")
        out.append({"residency": res, "label": RESIDENCY_LABELS[res], "none_needed": none,
                    "with_adult": with_adult, "buy": buy, "own_limit": own_limit,
                    "says": " ".join(parts) or "No licence needed."})
    return out


#: T789 G8 (reviewer 2026-11-17, owner rule: Python decides the words): a closure a part holds BY THE TRIBUTARY WALK
#: is its water's, not the part's own — said with the water's name ("Lakelse River and its tributaries: …")
ALIEN_OF_TRIBS = "{water} and its tributaries: {line}"
#: the synopsis: "When no date is listed, the regulations apply ALL YEAR" — and each of these rows prints it (pp.52-53:
#: Kitseguecla, Kitsumkalum, Kitwanga, Lakelse, Suskwa)
ALL_YEAR = "all year"


def alien_line(parts: dict, when: Optional[dict]) -> str:
    """T789 G8: an alien closure's own line — the catalogue's composer (`labels.compose`, the rule label's) over the
    rule's parts, its `when` saying "all year" where the rule has no dates (none unread): "People from outside Canada
    may not fish here on Saturdays and Sundays, all year, without a licensed guide" (T1885), "… here all year without a
    licensed guide — between Lakelse Lake and power line crossing"; a dated one as its label."""
    from pipeline.regs.parsing.catalogue_parts.labels import compose
    w = when or {}
    p = dict(parts)
    if not w.get("dates") and not w.get("unparsed"):
        p["when"] = f"{p['when']}, {ALL_YEAR}" if p.get("when") else ALL_YEAR
    return compose(p)


def alien_says(line: str, of: Optional[str]) -> str:
    """The whole sentence a part says: its own line, or (a closure it holds by the tributary walk) its water's —
    "Lakelse River and its tributaries: People from outside Canada may not fish here all year without a licensed guide —
    between Lakelse Lake and power line crossing"."""
    return line if of is None else ALIEN_OF_TRIBS.format(water=of, line=line)


def alien_candidates(db) -> Dict[int, List[dict]]:
    """T789 G8: each rule set's `angler_closure`s naming the non-resident alien, as the bundle binds them (`ruleset`:
    the reach run's binding, the tributary walk included) — {set_id: [{rule, of, says}]}, by export index (`rule_ix`):
    `of` the rule's water (its entry's name) where the set holds it BY THE TRIBUTARY WALK (`via` trib), else null (the
    part is that water); `says` the whole sentence (`alien_says` over `alien_line`). A set with none is absent. These
    sets carry their rule set in the licence key (`keyed_sets`); which closures a part SAYS is the ladder's
    (`alien_closures`)."""
    out: Dict[int, List[dict]] = defaultdict(list)
    for set_id, ix, via, name, parts, when, cond in db.execute(
            "SELECT s.set_id, x.ix, s.via, e.name, r.parts, r.when_, r.conditions FROM ruleset s "
            "JOIN rule r ON r.entry_id = s.entry_id AND r.rule_id = s.rule_id "
            "JOIN rule_ix x ON x.entry_id = s.entry_id AND x.rule_id = s.rule_id "
            "JOIN entry e ON e.entry_id = s.entry_id "
            "WHERE r.type = 'angler_closure' ORDER BY s.set_id, x.ix"):
        to = json.loads(cond or "{}").get("closed_to") or {}
        if "non_resident_alien" in (to.get("residency") or ()):
            of = name if via == "trib" else None
            line = alien_line(json.loads(parts), json.loads(when) if when else None)
            out[set_id].append({"rule": ix, "of": of, "says": alien_says(line, of)})
    return dict(out)


def alien_closures(db, speaking: Callable[[Sequence[int], Sequence[int]], set]) -> Dict[int, List[dict]]:
    """T789 G8 (owner 2026-11-17: "Should each of these waters just have their own info? Don't want this on waters it
    doesn't apply to"; Lakelse and Telkwa "Same thing applies to these"): EACH RULE SET'S CLOSURES TO THE NON-RESIDENT
    ALIEN THAT THE LADDER LEAVES STANDING — {set_id: [{rule, says}]}: of `alien_candidates`, those that speak in some
    stored verdict of one of the set's rule keys (`speaking(keys, rules)`, `VerdictStore.speaking`: the verdicts the Keep
    tab's "Closed to some anglers" caveat is read from, never re-decided here). On the Telkwa, the Morice and the
    Suskwa and their tributaries the Bulkley's inherited closure loses to the own or nearer row's (RULINGS T4 / T14):
    only theirs is said. A set with none standing is absent."""
    keys_of: Dict[int, List[int]] = defaultdict(list)
    for k, s in db.execute("SELECT key_ix, set_id FROM rule_key ORDER BY key_ix"):
        keys_of[s].append(k)
    out: Dict[int, List[dict]] = {}
    for set_id, cs in sorted(alien_candidates(db).items()):
        up = speaking(keys_of.get(set_id, []), [c["rule"] for c in cs])
        keep = [c for c in cs if c["rule"] in up]
        if keep:
            out[set_id] = keep
    return out


def alien_of(key: "LicenceKey", alien: Dict[int, List[dict]]) -> Optional[List[dict]]:
    """T789 G8: the closures to the non-resident alien of THIS key's rule set — the rule set is in the key only where it
    holds one or a designation of its licensing set can sleep (`part_licence_key`); every other key has none."""
    return alien.get(key.ruleset) if key.ruleset is not None else None


def document_names(bundle_path: str) -> Dict[str, str]:
    """Every licence document's name, by id (the bundle's `licence` table: the export's `licences[].name`, the page's
    DOC) — the words a stamp line names its document by (`stamps.py`)."""
    db = connect(bundle_path)
    try:
        return dict(db.execute("SELECT doc_id, name FROM licence"))
    finally:
        db.close()


def common_cap(s: str) -> str:
    return s[:1].upper() + s[1:]


def profiles() -> List[Dict[str, str]]:
    return [dict(zip((d for d, _ in PROFILE_DIMS), combo))
            for combo in itertools.product(*(v for _, v in PROFILE_DIMS))]


def profile_index(p: Dict[str, str]) -> int:
    """The page's arithmetic: the profile's row in every `documents` table."""
    i = 0
    for d, vals in PROFILE_DIMS:
        i = i * len(vals) + vals.index(p[d])
    return i


class UnknownAxis(ValueError):
    """A `who` naming an angler axis the profiles do not model — matching it would be a guess."""


def who_match(who: Optional[dict], p: Dict[str, str]) -> bool:
    if not who:
        return True
    for axis in who:
        if axis not in p:
            raise UnknownAxis(f"licence: `who` names the axis {axis!r}; the profiles model "
                              f"{', '.join(p)}")
    return all(p[axis] in (v if isinstance(v, list) else [v]) for axis, v in who.items())


DECISIONS = [
    "L1 A restating record carries the restated record's `who`, `satisfied_by` AND `water` (one "
    "obligation, RU-12; `read.as_bound`); the page carries only the first two.",
    "L2 A displaced requirement (a superior authority holds) contributes NO document to buy; the "
    "page marks it 'Not valid here' but still lists its documents.",
    "L3 A steelhead-only requirement on a lake is NOT dropped (AGENTS 54: a book-known lake "
    "carries the stamp); the page drops it. The stream-only one says `water: stream` and drops "
    "by kind.",
    "L4 A key of unknown water kind keeps a kind-scoped requirement (`read.requirements_in_force`). "
    "Since answers 2.4 (S1) every section in B.C. has a kind — an unnamed section its place's "
    "(`water_kind.kind_of`, the graph node's) — so no key reaches this; it remains for a "
    "hand-built bundle with no places.",
    "L5 Métis is its own status (60 profiles): no record names it, so it answers as 'none' today.",
    "L6 Prices are numbers per document for the profile's residency: the annual price written for "
    "this angler first (65+, disabled), each day price, each 8-day price; a term's `classified` "
    "or `units` must match a designation in force. {} when none is printed.",
    "L7 On tidal water no province-wide record holds (the reader: `province_except` tidal); the "
    "page still lists the angling guide licence there (Nitinat Lake) — a page bug.",
    "L8 A document is BASE when the angler needs it to fish here at all (`doing.act` fishing), "
    "whether or not only while the water is classified (`when.on` says that): the Classified "
    "Waters Licence is base on a classified water, as the page's 'To fish here' group has it.",
    "L9 (2.2, user ruling 2026-10-08) A requirement's paths are ALTERNATIVES: the first path that "
    "buys something is the document to buy, every other one rides on it as `or` (with its own "
    "`alt` record and prices) — never a second document. Teslin and the 14 other Yukon-border "
    "waters: 'B.C. or Yukon licence', not both. An alternative holds only where every "
    "requirement needing the document offers it.",
    "L10 (2.2, user ruling 2026-10-08) A document needed by several requirements is needed when "
    "the BROADEST holds (to fish at all > to fish for a kind > to keep one); the narrower whens "
    "are `also_when`. Babine Sep 1-Oct 31: the Steelhead Stamp to fish at all (p.50 'Steelhead "
    "Stamp mandatory', p.7 'even when fishing for species other than steelhead'); the rest of "
    "the year only to fish for steelhead (p.7).",
]

@dataclass(frozen=True, order=True)
class LicenceKey:
    licensing_set: Optional[int]
    province_except: str
    tidal: bool
    kind: Optional[str]
    ruleset: Optional[int]          # only where a designation of the set can be put to sleep, or (T789 G8) the set
                                    # holds a closure to the non-resident alien

    def as_list(self) -> list:
        return [self.licensing_set, self.province_except, int(self.tidal), self.kind,
                self.ruleset]


@dataclass
class Corpus:
    """Every licensing record, by key `entry_id#id`, and the export's index for each."""
    records: Dict[str, dict]        # key -> record (with `kind`, `placement`, `entry_id`)
    index: Dict[str, int]           # key -> export `licensing` index
    requirements: Dict[str, dict]
    exemptions: List[Tuple[str, dict]]
    alternatives: List[Tuple[str, dict]]
    terms: List[Tuple[str, dict]]


#: Every licensing table and its id column (the reader's list, one definition).
_TABLES = read.LICENSING_TABLES


def corpus(db: sqlite3.Connection) -> Corpus:
    recs: Dict[str, dict] = {}
    for tab, idcol in _TABLES:
        cols = [r[1] for r in db.execute(f"PRAGMA table_info({tab})")]
        for row in db.execute(f"SELECT * FROM {tab}"):
            d = dict(zip(cols, row))
            r = json.loads(d["record"])
            r.setdefault("kind", tab)
            r["entry_id"] = d["entry_id"]
            r["_placement"] = d.get("placement")
            recs[f"{d['entry_id']}#{d[idcol]}"] = r
    ids = sorted(recs)
    return Corpus(records=recs, index={k: i for i, k in enumerate(ids)},
                  requirements={k: r for k, r in recs.items() if r["kind"] == "requirement"},
                  exemptions=sorted((k, r) for k, r in recs.items() if r["kind"] == "exemption"),
                  alternatives=sorted((k, r) for k, r in recs.items()
                                      if r["kind"] == "alternative"),
                  terms=sorted((k, r) for k, r in recs.items() if r["kind"] == "licence_terms"))


# --------------------------------------------------------------------------------------------
# Keys
# --------------------------------------------------------------------------------------------

def part_licence_key(p, sleepy: set, alien: Iterable[int] = ()) -> LicenceKey:
    """A part's licence key (`types.Part`, the bundle's `part`): what `requirements_in_force`
    reads of its sections — read off the part, never off a scan of every section (M4). The rule set is in the key
    where a designation of its licensing set can sleep (`sleepy`), or (T789 G8) where the set holds a closure to the
    non-resident alien (`alien`, `alien_candidates`' sets): that part's frame says the ones standing, no other's."""
    keyed = p.licensing_set in sleepy or p.set_id in alien
    return LicenceKey(p.licensing_set, ",".join(p.province_except), p.tidal, p.kind,
                      p.set_id if keyed else None)


def section_licence_keys(db, sids: Iterable[int], schema: str = "") -> Dict[int, Tuple[LicenceKey, ...]]:
    """(T973 review, LF) Each section's licence key(s), as `part_licence_key` gives the part holding it: its licensing
    set, province exceptions, tidal water, the water kind (its named water's `item.kind`, one key per water it is a
    section of; an unnamed section its unnamed part's kind) and its rule set where that is keyed (`keyed_sets`). Read
    per section, for a caller holding sections and no parts (`release.build.cw_through`). `schema` names an attached
    bundle (its tables are read there; `keyed_sets` reads the unqualified names, which resolve to it)."""
    from pipeline.deliver import types as T
    s = f"{schema}." if schema else ""
    sleepy, alien = keyed_sets(db)
    out: Dict[int, Tuple[LicenceKey, ...]] = {}
    for sid in sorted(set(sids)):
        ls = (db.execute(f"SELECT set_id FROM {s}section_licensing WHERE sid = ?", (sid,)).fetchone() or (None,))[0]
        rs, up = db.execute(f"SELECT set_id, up FROM {s}section_ruleset WHERE sid = ?", (sid,)).fetchone() or (None, None)
        pe = ",".join(T.ProvinceExceptKind(k).value for (k,) in db.execute(
            f"SELECT area_kind FROM {s}province_except WHERE sid = ? ORDER BY area_kind", (sid,)))
        tidal = db.execute(f"SELECT 1 FROM {s}tidal WHERE sid = ?", (sid,)).fetchone() is not None
        kinds = sorted({k for (k,) in db.execute(f"SELECT i.kind FROM {s}item_section x JOIN {s}item i ON i.ord = x.ord "
                                                   f"WHERE x.sid = ?", (sid,))})
        if not kinds and up is not None:
            kinds = [k for (k,) in db.execute(f"SELECT kind FROM {s}unnamed_part WHERE up = ?", (up,))]
        keyed = rs if (ls in sleepy or rs in alien) else None
        out[sid] = tuple(LicenceKey(ls, pe, tidal, k, keyed) for k in (kinds or [None]))
    return out


def change_days(db: sqlite3.Connection) -> List[int]:
    """Every day on which any `when` the licence answer reads changes: requirements',
    designations', their stamp periods' and the rules a designation sleeps under. Between two of
    these days every answer is the same."""
    whens = []
    for tab in ("requirement", "designation"):
        for (rec,) in db.execute(f"SELECT record FROM {tab}"):
            r = json.loads(rec)
            whens.append(r.get("when"))
            if r.get("steelhead_stamp_during"):
                whens.append(r["steelhead_stamp_during"].get("when"))
    # a designation's `suspended_while` names a rule of its own entry, or of the one it names (`closure_key`)
    for e, rec in db.execute("SELECT entry_id, record FROM designation"):
        for s in json.loads(rec).get("suspended_while") or []:
            for (w,) in db.execute("SELECT when_ FROM rule WHERE entry_id = ? AND rule_id = ?",
                                   closure_key(e, s)):
                whens.append(json.loads(w) if w else None)
    runs, _ = segments([when_vector(w) for w in whens])
    return [d for d, _ in runs]


# --------------------------------------------------------------------------------------------
# One key, one day
# --------------------------------------------------------------------------------------------

def _resolved(C: Corpus, key: str) -> dict:
    """A requirement as it binds (`read.as_bound`: a restating record reads the restated one's
    `who`, `satisfied_by` and `water`)."""
    return read.as_bound(C.requirements[key], C.requirements)


def _order(C: Corpus, keys) -> List[str]:
    """Requirements in the answer's order: placed on the water's sections first, then by key."""
    return sorted(keys, key=lambda k: (C.requirements[k]["_placement"] != "sections", k))


def holds(db, C: Corpus, sid: int, md) -> dict:
    """The reader's answer for the section on the day (`read.requirements_in_force`, which drops
    a requirement for the other kind of water and displaces the provincial ones where a superior
    authority's holds, and `read.designations_in_force`), in the answer's order:
    {holds: [key], displaced: {key: [superior key]}, wrong_water: [key], waived: [key],
     not_yet_mapped: [key], also_printed: {key: [key]}, designations: [key], stamp_period: bool,
     rows: [key] — the requirements the angler is shown (held and displaced), in order}."""
    got = read.requirements_in_force(db, sid, md)
    desig = read.designations_in_force(db, sid, md)
    rows = _order(C, list(got["holds"]) + list(got["displaced"]))
    return {"holds": [k for k in rows if k in got["holds"]],
            "considered": got["considered"],
            "displaced": {k: got["displaced"][k] for k in rows if k in got["displaced"]},
            "wrong_water": _order(C, got["wrong_water"]),
            "waived": sorted(got["waived"]), "not_yet_mapped": sorted(got["not_yet_mapped"]),
            # (T973 review, LF) which designation(s) waive each waived requirement (`carried_holds` takes only a carried
            # designation's own waiver); internal, never on the wire
            "_waived_by": {k: sorted(v) for k, v in got["waived"].items()},
            "also_printed": {k: v for k, v in sorted(got["also_printed"].items())},
            "designations": sorted(f"{d['entry_id']}#{d['id']}" for d in desig),
            "rows": rows,
            "_desig": desig,
            "stamp_period": read.steelhead_stamp_period(desig, md)}


def _alternatives_here(db, C: Corpus, sid: int) -> List[Tuple[str, dict]]:
    placed = {f"{e}#{a}" for e, a in db.execute(
        "SELECT entry_id, alternative_id FROM alternative_section WHERE sid = ?", (sid,))}
    return [(k, r) for k, r in C.alternatives
            if k in placed or r.get("_placement") in ("province", "not_placed",
                                                       "on_designation")]


#: The acts, broadest first (decision L10): to fish at all, to fish for a kind, to keep one.
_ACT_ORDER = ("fishing", "targeting", "retaining", "retaining_recorded", "guiding")


def _breadth(w: dict) -> tuple:
    """Broadest first (decision L10): the act, then a when with no period, no fish and no size
    before one with them."""
    return (_ACT_ORDER.index(w["act"]), "on" in w, bool(w.get("species")), bool(w.get("lengths")),
            json.dumps(w, sort_keys=True))


def _when(r: dict) -> dict:
    d = r.get("doing") or {"act": "fishing"}
    out = {"act": d.get("act", "fishing")}
    for f in ("species", "lengths"):
        if d.get(f):
            out[f] = d[f]
    if r.get("on"):
        out["on"] = r["on"]
    return out


def _term_holds(t: dict, p: Dict[str, str], desig: Sequence[dict]) -> bool:
    """A licence term applies to this angler here (the page's `termsFor`): its `who` matches, and
    its `classified` class or `units` match a designation in force."""
    return (who_match(t.get("who"), p)
            and (not t.get("classified") or any(d.get("classified") == t["classified"]
                                                for d in desig))
            and (not t.get("units") or any(d.get("unit") in t["units"] for d in desig)))


def _prices(C: Corpus, doc: str, p: Dict[str, str], desig: Sequence[dict]) -> dict:
    """{year?, day?, eight_days?} in dollars for the angler's residency; {} when the book prints
    no price for this document and angler (a stated state, not a gap)."""
    res = p["residency"]
    ts = [r for _, r in C.terms if r.get("document") == doc and _term_holds(r, p, desig)
          and (r.get("fees_cad") or {}).get(res) is not None]
    out: dict = {}
    yr = sorted((r for r in ts if r.get("sold") == "per_licence_year"),
                key=lambda r: not r.get("who"))
    if yr:
        out["year"] = yr[0]["fees_cad"][res]
    day = list(dict.fromkeys(r["fees_cad"][res] for r in ts
                             if r.get("valid_days") == 1 or r.get("sold") == "per_day"))
    if day:
        out["day"] = day
    eight = list(dict.fromkeys(r["fees_cad"][res] for r in ts if r.get("valid_days") == 8))
    if eight:
        out["eight_days"] = eight
    return out


def printed(r: dict, req: int) -> dict:
    """GAP G2 (answers 2.3): ANOTHER angler's or a guide's requirement — not this angler's to meet,
    so nothing is freed or bought — with HOW IT IS MET as the record prints it (`satisfied_by`,
    each way an alternative: `need` the documents it holds, `accompanied_by`, `as`, `quota`), so
    the page decides nothing: `{req, paths}`."""
    paths = []
    for x in r.get("satisfied_by") or []:
        q: dict = {"need": list(x.get("hold") or [])}
        for f in ("accompanied_by", "as", "quota"):
            if x.get(f) is not None:
                q[f] = x[f]
        paths.append(q)
    return {"req": req, "paths": paths}


def documents(C: Corpus, h: dict, alts: Sequence[Tuple[str, dict]], p: Dict[str, str],
              ref: Callable[[str], int]) -> dict:
    """What one angler needs on one key and day (consumer 7.7 steps 4.6-7)."""
    freed: List[str] = []
    exempt = []
    for k, x in C.exemptions:
        if who_match(x.get("who"), p):
            exempt.append(ref(k))
            for d in x.get("documents") or []:
                if d not in freed:
                    freed.append(d)
    mine, others, guiding = [], [], []
    buy: Dict[str, dict] = {}
    fish_needs_any = False
    for k in h["rows"]:
        r = _resolved(C, k)
        is_mine = who_match(r.get("who"), p) and not (r.get("who_except")
                                                      and who_match(r["who_except"], p))
        act = (r.get("doing") or {}).get("act", "fishing")
        if not is_mine:
            others.append(printed(r, ref(k)))
            continue
        if act == "guiding":
            guiding.append(printed(r, ref(k)))
            continue
        pres = r.get("presumes") or []
        presumes_freed = bool(pres) and all(d in freed for d in pres)
        paths = [dict(x) for x in r.get("satisfied_by") or []] + \
            [dict(x, alt=ref(ak)) for ak, a in alts
             if f"{a['alternative_to']['entry_id']}#{a['alternative_to']['id']}" == k
             for x in a.get("satisfied_by") or []]
        out_paths = []
        for x in paths:
            q: dict = {}
            if "hold" in x:
                q["need"] = [d for d in x["hold"] if d not in freed]
                fr = [d for d in x["hold"] if d in freed]
                if fr:
                    q["freed"] = fr
            for f in ("accompanied_by", "as", "quota", "alt"):
                if x.get(f) is not None:
                    q[f] = x[f]
            out_paths.append(q)
        displaced = k in h["displaced"]
        row = {"req": ref(k), "when": _when(r), "paths": out_paths}
        if displaced:
            row["displaced_by"] = [ref(s) for s in h["displaced"][k]]
        if presumes_freed:
            row["presumes_freed"] = True
        if pres:
            # "Not needed if you are …": the exemption that frees every presumed document
            by = next((ek for ek, x in C.exemptions
                       if all(d in (x.get("documents") or []) for d in pres)), None)
            if by is not None:
                row["presumes_by"] = ref(by)
        terms = [ref(tk) for tk, t in C.terms if not t.get("fees_cad")
                 and t.get("document") in {d for q in out_paths for d in q.get("need") or []}
                 and _term_holds(t, p, h["_desig"])]
        if terms:
            row["terms"] = terms
        mine.append(row)
        # (T1280) the first way holds only documents an exemption frees: met as they stand, whatever another way asks for
        # ("or a Yukon angling licence" beside the basic licence a status First Nations resident does not need)
        met = bool(out_paths) and out_paths[0].get("need") == [] and not (
            out_paths[0].get("accompanied_by") or out_paths[0].get("as"))
        if act == "fishing" and not presumes_freed and not displaced and not met and any(
                q.get("need") or q.get("accompanied_by") or q.get("as") for q in out_paths):
            fish_needs_any = True
        if displaced:
            continue                                         # decision L2
        # decision L9: the FIRST path that buys something is what to buy; every other path
        # buying something is an ALTERNATIVE to it ("or a Yukon angling licence", Teslin), never
        # a second document to buy
        buying = [q for q in out_paths if q.get("need")]
        if not buying or (out_paths and "need" in out_paths[0] and not out_paths[0]["need"]):
            continue                    # nothing to buy, or the first way is already satisfied
                                        # (every document it holds is freed: exempt)
        first, rest = buying[0], buying[1:]
        for d in first["need"]:
            b = buy.setdefault(d, {"doc": d, "whens": [], "ors": []})
            w = _when(r)
            if w not in b["whens"]:
                b["whens"].append(w)
            b["ors"].append([{"need": list(q["need"]), **({"alt": q["alt"]} if "alt" in q else {})}
                             for q in rest])
    docs = []
    for b in buy.values():
        # decision L10: one document needed by several requirements is needed WHEN THE BROADEST
        # of them holds (to fish at all, before to fish for a kind, before to keep one); the
        # narrower ones ride along (`also_when`): Babine's Steelhead Stamp Sep 1-Oct 31 "whatever
        # you fish for" (p.50; p.7 "even when fishing for species other than steelhead"), and at
        # any time to fish for steelhead (p.7)
        ws = sorted(b["whens"], key=_breadth)
        e = {"doc": b["doc"], "when": ws[0]}
        # a narrower when the broadest already covers (same act, every condition of the broadest
        # in it too) says nothing more
        more = [w for w in ws[1:] if not (w["act"] == ws[0]["act"] and
                                          all(w.get(k) == v for k, v in ws[0].items()))]
        if more:
            e["also_when"] = more
        # an alternative holds only where EVERY requirement needing the document offers it
        alts = b["ors"][0] if all(o == b["ors"][0] for o in b["ors"]) else []
        if alts:
            e["or"] = [dict(a, prices={d: _prices(C, d, p, h["_desig"]) for d in a["need"]})
                       for a in alts]
        docs.append(e)
    docs.sort(key=lambda b: (b["when"]["act"] != "fishing", "on" in b["when"]))
    for b in docs:
        b["base"] = b["when"]["act"] == "fishing"           # decision L8
        b["prices"] = _prices(C, b["doc"], p, h["_desig"])
    out: dict = {"documents": docs, "none_needed": not fish_needs_any, "requirements": mine}
    if exempt:
        out["exempt"] = {"by": exempt, "from": freed}
    if others:
        out["others"] = others
    if guiding:
        out["guiding"] = guiding
    return out


# --------------------------------------------------------------------------------------------
# The year of every key
# --------------------------------------------------------------------------------------------

def key_year(db, C: Corpus, key: LicenceKey, sid: int, days: Sequence[int],
             P: Sequence[Dict[str, str]], contested: set, ref: Callable,
             memo: Dict[str, list], stats: Optional[dict] = None,
             alien: Optional[Dict[int, List[dict]]] = None,
             holds_of: Optional[Callable[[tuple], dict]] = None) -> Dict[int, dict]:
    """One licence key's answers over the year, `{start_day: {"holds", "profiles"}}`, read at one
    of its sections (`sid`; every section of a key answers alike, pinned by the tests), cut on
    `days` (`change_days`) with equal neighbours merged. `holds_of(month_day)` replaces `holds` at the section (T973:
    the answer as if a carried designation held, `carried_holds`)."""
    alts = _alternatives_here(db, C, sid)
    year: Dict[int, dict] = {}
    last = None
    for d in days:
        h = holds(db, C, sid, month_day(d)) if holds_of is None else holds_of(month_day(d))
        if stats is not None:
            stats["key_days_wrong_water"] = stats.get("key_days_wrong_water", 0) + \
                bool(h["wrong_water"])
            stats["key_days_displaced"] = stats.get("key_days_displaced", 0) + \
                bool(h["displaced"])
        wire: dict = {"holds": [ref(k) for k in h["holds"]],
                      "designations": [ref(k) for k in h["designations"]],
                      "stamp_period": h["stamp_period"],
                      "contested": key.licensing_set in contested,
                      "considered": [ref(k) for k in h["considered"]]}
        for f in ("wrong_water", "waived", "not_yet_mapped"):
            wire[f] = [ref(k) for k in h[f]]
        wire["displaced"] = {str(ref(k)): [ref(s) for s in v]
                             for k, v in h["displaced"].items()}
        wire["also_printed"] = {str(ref(k)): [ref(x) for x in v]
                                for k, v in h["also_printed"].items()}
        mk = dumps([wire, [a for a, _ in alts]])
        if mk not in memo:
            memo[mk] = [documents(C, h, alts, p, ref) for p in P]
        names = memo.get("_names")
        if names is None:
            names = memo["_names"] = dict(db.execute("SELECT doc_id, name FROM licence"))
        # ROUND15 2: the under-16 summary per residency, read off the profiles' answers
        ans = {"holds": wire, "profiles": memo[mk], "under_16": under_16_summary(memo[mk], names)}
        aw = alien_of(key, alien) if alien is not None else None
        if aw:
            ans["alien_closures"] = aw

        s = dumps(wire)
        if s != last:
            year[d] = ans
            last = s
    return year


# --------------------------------------------------------------------------------------------
# The `licence` section of the answers file
# --------------------------------------------------------------------------------------------

def carried_holds(C: Corpus, here: dict, source: dict, designation: str, md) -> dict:
    """(T973, owner 2026-11-20 13:22) THE ANSWER AS IF A CARRIED DESIGNATION HELD: a section's own `holds` (`here`) with
    the carried designation added on the days it is in force at its own water (`source`, `holds` read at one of its
    own sections) — the designation box, and every requirement that holds where a designation does
    (`on_designation`: the Classified Waters Licence, the classified steelhead stamp) as the source holds it, and the
    stamp waivers the designation prints (the source's `waived` BY THIS DESIGNATION, `_waived_by`: the Stellako's "no
    Steelhead Stamp required" takes the steelhead stamp off, as its box says; a waiver another designation prints at the
    source water stays there, T973 review). The classified water's own answer is the model, so a carried unit is the same
    row, for the same anglers, at the same price; only what the source holds or waives BECAUSE of its designation moves."""
    if designation not in source["designations"]:
        return here
    add = [k for k in source["rows"] if C.requirements[k].get("_placement") == "on_designation"]
    extra = [k for k in add if k not in here["rows"]]
    desig = list(here["_desig"]) + [d for d in source["_desig"] if f"{d['entry_id']}#{d['id']}" == designation
                                    and f"{d['entry_id']}#{d['id']}" not in here["designations"]]
    gone = {k for k, by in source["_waived_by"].items()                       # the designation's own stamp waiver
            if designation in by and k in here["rows"]}
    return {**here, "holds": _order(C, [k for k in here["holds"] if k not in gone]
                                    + [k for k in extra if k in source["holds"]]),
            "displaced": {**{k: v for k, v in here["displaced"].items() if k not in gone},
                          **{k: v for k, v in source["displaced"].items() if k in extra}},
            "rows": _order(C, [k for k in here["rows"] if k not in gone] + extra),
            "waived": sorted(set(here.get("waived") or ()) | gone),
            "designations": sorted(set(here["designations"]) | {designation}), "_desig": desig,
            "stamp_period": read.steelhead_stamp_period(desig, md)}


def carried_year(db, C: Corpus, sid: int, source_sid: int, designation: str, set_id: Optional[int], kind: Optional[str],
                 days: Sequence[int], P: Sequence[Dict[str, str]], contested: set, memo: Dict[str, list]) -> Dict[int, dict]:
    """(T973) `key_year` at a carried section `sid` with `designation` held as at its own section `source_sid`
    (`carried_holds`): {start_day: {"holds", "profiles", "under_16"}}, the licence frame's own shape. No
    `alien_closures`: those are the part's rule set's, and the app keeps the part's own."""
    key = LicenceKey(set_id, "", False, kind, None)
    return key_year(db, C, key, sid, days, P, contested, C.index.__getitem__, memo,
                    holds_of=lambda md: carried_holds(C, holds(db, C, sid, md), holds(db, C, source_sid, md),
                                                      designation, md))


def sleepy_sets(db) -> set:
    """Licensing sets holding a designation a closure can put to sleep (`suspended_while`): there
    the rule set is part of the licence key."""
    sleepy = {(e, d) for e, d, rec in db.execute(
        "SELECT entry_id, designation_id, record FROM designation")
        if json.loads(rec).get("suspended_while")}
    return {s for s, e, r in db.execute(
        "SELECT set_id, entry_id, record_id FROM licensing_set") if (e, r) in sleepy}


def keyed_sets(db) -> Tuple[set, frozenset]:
    """(the sleepy licensing sets, the rule sets holding a closure to the non-resident alien): where the rule set is in
    the licence key (`part_licence_key`, `section_scope`) — one reading for both."""
    return sleepy_sets(db), frozenset(alien_candidates(db))


_KEYED: Dict[str, Tuple[set, frozenset]] = {}


def section_scope(key: tuple, B) -> LicenceKey:
    """The part key's licence key: what `requirements_in_force` reads of a part (and, T789 G8, its rule set where that
    holds a closure to the non-resident alien)."""
    from pipeline.deliver.answers.common import key_dict
    k = key_dict(key)
    if B.path not in _KEYED:
        db = connect(B.path)
        try:
            _KEYED[B.path] = keyed_sets(db)
        finally:
            db.close()
    sleepy, alien = _KEYED[B.path]
    ls = k["licensing_set"]
    return LicenceKey(ls, ",".join(k["province_except"]), bool(k["tidal"]), k["kind"],
                      k["ruleset"] if ls in sleepy or k["ruleset"] in alien else None)


def representatives(path: str, wanted) -> Dict[LicenceKey, int]:
    """The LOWEST section of each wanted licence key (every section of a key answers alike): the
    lowest `rep_sid` of the bundle's NAMED parts carrying it (`part`, DATAFLOW P6 — no scan of the
    sections), else — for a key only the unnamed water has (S1) — of its unnamed parts
    (`unnamed_part`): a key a named part has keeps the named part's section, so no named answer
    moves. Read once in the build's parent and handed to the workers."""
    from pipeline.deliver.answers.common import AnswersError
    from pipeline.deliver.bundle.derived import parts, unnamed_parts
    wanted = set(wanted)
    db = connect(path)
    try:
        sleepy, alien = keyed_sets(db)
        out: Dict[LicenceKey, int] = {}
        for ps in parts(db).values():
            for p in ps:
                if p.set_id is None:
                    continue
                k = part_licence_key(p, sleepy, alien)
                if k in wanted and (k not in out or p.rep_sid < out[k]):
                    out[k] = p.rep_sid
        loose: Dict[LicenceKey, int] = {}
        if wanted - set(out):
            for p in unnamed_parts(db):
                k = part_licence_key(p, sleepy, alien)
                if k in wanted and k not in out and (k not in loose or p.rep_sid < loose[k]):
                    loose[k] = p.rep_sid
        out.update(loose)
    finally:
        db.close()
    missing = sorted(wanted - set(out), key=lambda k: json.dumps(k.as_list()))
    if missing:
        raise AnswersError(f"licence: no part of the bundle has the licence key {missing[0]}")
    return out


def _section_cache(ctx) -> dict:
    c = ctx.cache.get("licence")
    if c is None:
        db = connect(ctx.bundle)
        C = corpus(db)
        c = ctx.cache["licence"] = {"db": db, "C": C, "days": change_days(db),
                                    "P": profiles(), "contested": contested_sets(db), "memo": {}}
    return c


#: FIX D12: a tidal licence key ships the documented tidal state only (`common.TIDAL_STATE`).
#: Named so a test can switch it off and see the computed answer ("no licence needed") return.
TIDAL_IS_DOCUMENTED = True


def section_prepare(scope: LicenceKey, ctx):
    """(reading per day, [value per reading]) for one licence key; records by export index."""
    from pipeline.deliver.answers.common import AnswersError
    c = _section_cache(ctx)
    sid = (ctx.licence_reps or {}).get(scope)
    if sid is None:
        raise AnswersError(f"licence: the build handed no section for the licence key {scope}")
    if "alien" not in c:
        # T789 G8: the closures to the non-resident alien each rule set says — the stored verdicts' (`ctx.store`)
        if ctx.store is None:
            raise AnswersError("licence: no verdicts store to read the closures to the non-resident alien from")
        c["alien"] = alien_closures(c["db"], ctx.store.speaking)
    year = key_year(c["db"], c["C"], scope, sid, c["days"], c["P"], c["contested"],
                    c["C"].index.__getitem__, c["memo"], alien=c["alien"])
    if scope.tidal and TIDAL_IS_DOCUMENTED:
        # TIDAL WATER (FIX D12, code review A-7): no provincial licence or stamp holds (L7) — and
        # none is "not needed": the federal Tidal Waters Sport Fishing Licence is. The frame is the
        # documented state ONLY, every profile, all year: no computed provincial field ships beside
        # it. The computed year is still read, to refuse a provincial record that would hold here.
        from pipeline.deliver.answers.common import TIDAL_STATE
        for v in year.values():
            h = v["holds"]
            if h.get("holds") or h.get("designations"):
                raise AnswersError(f"licence: a provincial requirement or designation holds on "
                                   f"tidal water {scope}")
        n = len(next(iter(year.values()))["profiles"])
        year = {1: {"holds": {"tidal": dict(TIDAL_STATE)}, "profiles": [{"tidal": True}] * n}}
    starts = sorted(year)
    values = [json.loads(json.dumps(year[d])) for d in starts]
    per: List[int] = []
    for i, d in enumerate(starts):
        end = starts[i + 1] if i + 1 < len(starts) else 367
        per += [i] * (end - d)
    return per, values


def section_static(ctx, data: dict, guide: dict, keys, parts) -> dict:
    """What every licence frame refers to: the 60 profiles (index = mixed radix over
    `PROFILE_DIMS`). The licensing refs are the export's `licensing` indexes — held to the
    export's `licensing_ids` here."""
    from pipeline.deliver.answers.common import AnswersError
    C = _section_cache(ctx)["C"]
    if sorted(C.index, key=C.index.__getitem__) != list(data.get("licensing_ids") or []):
        raise AnswersError("licence: the bundle's licensing records are not the export's "
                           "licensing_ids, in order")
    return {"profiles": ["/".join(p[d] for d, _ in PROFILE_DIMS) for p in profiles()],
            "profile_dims": [[d, list(v)] for d, v in PROFILE_DIMS],
            # ROUND15 2: whose answer it is, in words — every residency, and every profile
            "residency_labels": dict(RESIDENCY_LABELS), "profile_labels": profile_labels()}


def contested_sets(db) -> set:
    """Licensing sets the page flags "Check: part of this water is also marked 'not a Classified
    Water'": a `not_classified` record or a `contested` designation in the set."""
    return {s for s, kind, via in db.execute("SELECT set_id, kind, via FROM licensing_set")
            if kind == "not_classified" or via == "contested"}
