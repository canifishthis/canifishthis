"""THE GLOSSARY (answers 2.2, user decision J 2026-10-08): "what does this mean" for every piece of
jargon the consumer page shows — classified waters, the regions, the daily and possession quotas,
catch and release, single barbless hook, bait ban, tributaries, hatchery and wild, steelhead, the
stamps, set lining, guided anglers, under-16 anglers.

GENERATED, NEVER WRITTEN PER WATER. Each term is one generator below: its words are a template
filled from the data — the export's rules (the possession multiplier, the quotas used in the
examples, the annual steelhead quota), its licensing records (fees, the classes, the stamps, the
under-16 paths) and entries (the region-wide tables and their pages) — and from the book's own
text (the p.80 definitions, the p.4 legend, the region titles), quoted VERBATIM in `quote`. The
book's text is READ FROM THE BUNDLE (`glossary_source`, plan 2.14: the bundle is the only run-time
source), which copied it from the curated transcription when it was built. Every term names its book pages (PRINTED page numbers: the export's entry `pages` are
printed; the definitions are p.80, the legend p.4, the adipose diagram p.13). A generator whose
data is missing raises: no term is ever written from a guess.

Model: `model.GlossaryTerm` / `schemas["top.glossary"]`. Version `VERSION`.
"""
from __future__ import annotations

import re
from collections import Counter
from typing import Callable, Dict, List, Optional, Sequence, Tuple

from pipeline.deliver.answers.common import AnswersError
from pipeline.common import entry_id as EID

#: 2 (ROUND11 A2): `fly_fishing`, `artificial_fly` — the gear sentence's terms
#: 3 (ROUND20g 3): the possession quota in one short line and one short example (the book's words stay in `quote`)
#: 4 (ROUND20h 2): the possession term says only WHERE it holds — the rule's plain line says the number and the exception
#: 5 (ROUND20i 4): fly fishing only names the gear the p.80 definitions exclude
#: (T288, still 5: same term shape, more terms) every p.80 definition is a term — `t_definitions`
#: (owner 2026-11-04, still 5: same term shape, more terms) one term per Conservation Surcharge Stamp — `t_surcharge_stamps`
#: (T1380, still 5: one optional field) `boxes`: where a term's p.80 definitions and p.4 legend lines stand on their page
VERSION = 5

#: The p.4 legend lines whose words the PDF's text flow does not hold in one piece (`passage_boxes.locate`): their page opens
#: with nothing marked. Any other line a term quotes, and every p.80 definition, must be located, or the build stops (`Pages.boxes`).
LEGEND_NOT_LOCATED = frozenset({"bait ban", "tributaries"})


# --------------------------------------------------------------------------------------------
# The book's text (verbatim, from the bundle's glossary_source)
# --------------------------------------------------------------------------------------------

def _clean(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("**", "")).strip()


class Book:
    """The book's words the glossary quotes: the p.80 definitions, the p.4 legend, the region titles — the bundle's
    `glossary_source` rows (`Book.from_bundle`); a test may hand it rows itself
    (`pipeline.deliver.bundle.glossary_source.rows_from_book`)."""

    def __init__(self, rows):
        by = {k: {} for k in ("definition", "legend", "region")}
        for kind, term, text in rows:
            if kind not in by:
                raise AnswersError(f"glossary: unknown glossary_source kind {kind!r}")
            by[kind][term] = text
        if not by["definition"] or not by["legend"] or not by["region"]:
            raise AnswersError("glossary: the book's text is incomplete — "
                               + ", ".join(k for k, v in by.items() if not v) + " missing")
        self.defs = by["definition"]          # p.80
        self.legend = by["legend"]            # p.4
        self.regions: Dict[str, str] = by["region"]
        #: (T1380) what has been quoted since `cited` was last read: [(printed page, the term, its text)]
        self._cited: List[Tuple[int, str, str]] = []

    def cited(self) -> List[Tuple[int, str, str]]:
        """What was quoted (`define`, `legend_of`) since the last call."""
        got, self._cited = self._cited, []
        return got

    @classmethod
    def from_bundle(cls, path) -> "Book":
        from pipeline.deliver.bundle import glossary_source
        return cls(glossary_source.read(path))

    def define(self, term: str) -> str:
        t = self.defs.get(term.lower())
        if not t:
            raise AnswersError(f"glossary: the p.80 definitions have no {term!r}")
        self._cited.append((80, term.lower(), t))
        return t

    def legend_of(self, term: str) -> str:
        t = self.legend.get(term.lower())
        if not t:
            raise AnswersError(f"glossary: the p.4 legend has no {term!r}")
        self._cited.append((4, term.lower(), t))
        return t


class Pages:
    """(T1380) The synopsis PDF the release ships, to say WHERE a quoted definition stands (`passage_boxes`: found by its words,
    exactly once on its page, never guessed). `pdf_pages`: the export guide's {printed page: PDF page}."""

    def __init__(self, book, pdf_pages: Dict[str, int]):
        self.book, self.pdf_pages = book, pdf_pages

    def boxes(self, cited: Sequence[Tuple[int, str, str]]) -> List[dict]:
        from pipeline.regs.extraction.passage_boxes import locate
        out: List[dict] = []
        for printed, term, text in cited:
            pdf = self.pdf_pages.get(str(printed))
            if pdf is None:
                raise AnswersError(f"glossary: printed page {printed} is not in the guide's pdf_pages")
            why, got = locate(self.book.page(int(pdf)), f"{term} {text}")
            if not got and not (printed == 4 and term in LEGEND_NOT_LOCATED):
                raise AnswersError(f"glossary: {term!r} is not located on printed page {printed} ({why}): its page would "
                                   f"open with nothing marked")
            out += [b for b in got if b not in out]
        return out


# --------------------------------------------------------------------------------------------
# The data (the decoded export)
# --------------------------------------------------------------------------------------------

class Data:
    def __init__(self, doc: dict):
        self.doc = doc
        self.rules = doc["rules"]
        self.entries = doc["entries"]
        self.lic = doc["licensing"]
        self.licences = doc["licences"]

    def entry(self, eid: str) -> dict:
        e = self.entries.get(eid)
        if e is None:
            raise AnswersError(f"glossary: the export has no entry {eid}")
        return e

    def pages(self, eid: str) -> List[int]:
        return list(self.entry(eid)["pages"])

    def fee(self, key: str) -> dict:
        r = self.lic.get(key)
        if r is None or not (r["fields"].get("fees_cad")):
            raise AnswersError(f"glossary: the export has no fee record {key}")
        return r["fields"]["fees_cad"]

    def zone_rules(self, pred: Callable[[dict], bool]) -> List[dict]:
        return [r for rid, r in sorted(self.rules.items())
                if EID.is_zone(r["entry_id"])
                and pred(r)]

    def zone_chapters(self) -> Dict[str, List[int]]:
        """{region code ("1", "7a", …): the printed pages of its region-wide tables}."""
        out: Dict[str, List[int]] = {}
        for eid, e in self.entries.items():
            if e.get("kind") == "zone" and EID.zone_region(eid) is not None:
                ch = e["chapter"][1:]
                out.setdefault(ch, []).extend(e["pages"])
        return {k: sorted(set(v)) for k, v in sorted(out.items())}


def _money(x) -> str:
    return f"${x:,.2f}"


def _one(values, what: str):
    c = Counter(values)
    if not c:
        raise AnswersError(f"glossary: no {what} in the data")
    return c.most_common(1)[0][0]


# --------------------------------------------------------------------------------------------
# The terms
# --------------------------------------------------------------------------------------------

def _term(id_, term, says, pages, quote, source, example=None) -> dict:
    t = {"id": id_, "term": term, "says": says, "pages": sorted(set(pages)), "quote": quote,
         "source": source}
    if example:
        t["example"] = example
    return t


def _trout_totals(D: Data) -> Dict[str, int]:
    """{region: its trout/char daily total} from the region-wide tables (`…:trout_char_quota.r1`)."""
    out = {}
    for r in D.zone_rules(lambda r: r["rule_id"].endswith("quota.r1")
                          and "TROUT_CHAR" in (r["fields"].get("species") or [])
                          and isinstance(r["fields"].get("take"), int)):
        out[r["entry_id"].split(":")[0][1:]] = r["fields"]["take"]
    if not out:
        raise AnswersError("glossary: no region-wide trout/char total in the data")
    return out


def t_daily(B: Book, D: Data) -> dict:
    totals = _trout_totals(D)
    n = _one(totals.values(), "trout/char total")
    regs = [k.upper() for k, v in totals.items() if v == n]
    return _term(
        "daily_quota", "Daily quota (a day's limit)",
        "The most fish you may keep in one day, midnight to midnight — of one kind, a group of kinds "
        "or one size class. It counts every fish you keep that day, wherever you keep it: a "
        "region's quota is shared by all its waters.",
        [80], f"daily quota: {B.define('daily quota')} day: {B.define('day')}",
        "definitions p.80; region-wide trout/char totals",
        example=f"Region {regs[0]}'s trout/char quota is {n}: keep 2 at one lake in the morning and "
                f"you may keep {n - 2} more anywhere that day.")


def t_possession(B: Book, D: Data) -> dict:
    ks = [r["fields"]["per_daily"] for r in D.zone_rules(lambda r: r["fields"].get("per_daily"))]
    k = _one(ks, "possession multiplier")
    totals = _trout_totals(D)
    n = _one(totals.values(), "trout/char total")
    # ROUND20g 3 (owner: one plain line and one short example; the book's definition, verbatim, is `quote`)
    return _term(
        "possession_quota", "Possession quota",
        # ROUND20h 2 (owner: said twice beside the rule's plain line, which says the number and the home exception):
        # what that line does not say — where possession holds; the multiplier stays in the example
        "The fish you have with you at any time — in camp, a cooler or a vehicle.",
        sorted({80} | {p for e in ("z1:possession_quota",) for p in D.pages(e)}),
        f"possession quota: {B.define('possession quota')}",
        "definitions p.80; every region-wide 'Possession quotas = N daily quotas' rule",
        example=f"With a daily quota of {n} trout you may have {n * k}: {k} days' fish.")


def t_release(B: Book, D: Data) -> dict:
    return _term("catch_and_release", "Catch and release (release)",
                 "You may fish for it, but every one you catch must go back into the water, "
                 "quickly and carefully. You can't keep any.",
                 [4], f"Catch and Release: {B.legend_of('catch and release')}", "legend p.4")


def t_no_fishing_for(B: Book, D: Data) -> dict:
    return _term("no_fishing_for", "No fishing for (closed)",
                 "You may not fish for it at all, not even to release it. If you catch one by "
                 "accident, release it at once.",
                 [4], f"No fishing for: {B.legend_of('no fishing for')}", "legend p.4")


def t_hook(B: Book, D: Data) -> dict:
    e = D.entry("zp:barbless_single_hook_streams")
    return _term("single_barbless_hook", "Single barbless hook",
                 "A hook with one point (no treble) and no barb — you may pinch the barb flat. "
                 "Every river, stream, creek and slough in B.C. requires it; on a lake only where "
                 "its row says so.",
                 [80] + list(e["pages"]),
                 f"barbless hook: {B.define('barbless hook')} single hook: "
                 f"{B.define('single hook')} {_clean(e['printed'])}",
                 "definitions p.80; zp:barbless_single_hook_streams")


def t_treble_and_barbed(B: Book, D: Data) -> dict:
    """T1051 (review of #144): the ⓘ of the Gear tab's "Treble and barbed hooks allowed" and "Barbed hooks allowed": p.80's
    treble note ("use of a treble hook is permitted unless 'single hook' is specified") and p.8's barbed-in-lakes sentence,
    under a title the line does not contradict (the single barbless hook term's did)."""
    e = D.entry("zp:barbless_single_hook_streams")
    return _term("treble_and_barbed_hooks", "Treble and barbed hooks",
                 "A treble hook has three points on one shank. On a lake, treble hooks and barbed hooks are allowed unless "
                 "the lake's own rules say single hook or barbless. Every river, stream, creek and slough in B.C. needs a "
                 "single barbless hook.",
                 [80] + list(e["pages"]),
                 f"single hook: {B.define('single hook')} {_clean(e['printed'])}",
                 "definitions p.80; zp:barbless_single_hook_streams")


def t_fly_fishing(B: Book, D: Optional[Data] = None) -> dict:
    """ROUND11 A2: the gear sentence's "Fly fishing only" (`gear.FLY_MODES`)."""
    return _term("fly_fishing", "Fly fishing only",
                 # ROUND20i 4 (UR4: name the common gear): p.80 "fly fishing" (only an artificial fly; no floats,
                 # sinkers or attracting devices) and "artificial fly" (a single-pointed hook)
                 "Only an artificial fly on the line (one single-pointed hook) — no bait or lure, no float or strike "
                 "indicator, no sinker or split shot, no spinner or other attracting device. Where a water is fly "
                 "fishing only, that is the only way to fish it.",
                 [80], f"fly fishing: {B.define('fly fishing')} artificial fly: "
                 f"{B.define('artificial fly')}", "definitions p.80")


def t_artificial_fly(B: Book, D: Optional[Data] = None) -> dict:
    """ROUND11 A2: the gear sentence's "Artificial fly only" (`gear.FLY_MODES`)."""
    return _term("artificial_fly", "Artificial fly",
                 "A single-pointed hook dressed only with fur, feathers, hair, textiles, tinsel or wire, "
                 "with no weight or attractor of its own. Where flies only are allowed, no lure or bait "
                 "hook — but a float or sinker may still be on the line.",
                 [80], f"artificial fly: {B.define('artificial fly')}", "definitions p.80")


def t_bait(B: Book, D: Data) -> dict:
    return _term("bait_ban", "Bait ban",
                 "No natural bait of any kind — worms, roe, insects, fish parts — for any fish, "
                 "while the ban runs. Lures and flies are fine.",
                 [4] + D.pages("zp:bait"), f"Bait Ban: {B.legend_of('bait ban')}",
                 "legend p.4; zp:bait")


def t_tributaries(B: Book, D: Data) -> dict:
    n = sum(1 for e in D.entries.values() if "Incl. Tribs" in (e.get("symbols") or []))
    return _term("tributaries", "Tributaries (Incl. Tribs, ✱)",
                 "The streams that flow into a water. A rule marked for tributaries also applies "
                 "on every stream flowing into the named water, and the streams flowing into "
                 "those — streams only, not the lakes on them. On this page, rules reached that "
                 "way say 'From downstream'.",
                 [4, 80], f"tributaries: {B.define('tributaries')} Tributaries: "
                          f"{B.legend_of('tributaries')}",
                 f"definitions p.80; legend p.4; {n} rows carry the tributary symbol")


def t_hatchery(B: Book, D: Data) -> dict:
    return _term("hatchery_wild", "Hatchery or wild (adipose fin)",
                 "Hatchery trout and steelhead are marked before release by removing the adipose "
                 "fin — the small fleshy fin on the back between the dorsal fin and the tail — so "
                 "a hatchery fish has a healed scar there. A fish with its adipose fin (or a fresh, "
                 "unhealed wound) is wild. Where only hatchery fish may be kept, every wild one goes "
                 "back.",
                 [13, 80], f"hatchery trout: {B.define('hatchery trout')} wild trout: "
                           f"{B.define('wild trout')}", "definitions p.80; adipose diagram p.13")


def t_steelhead(B: Book, D: Data) -> dict:
    annual = [r["fields"]["take"] for r in D.rules.values()
              if r["entry_id"] == "zp:steelhead" and r["fields"].get("period") == "annual"
              and r["fields"].get("take")]
    n = _one(annual, "annual hatchery steelhead quota")
    return _term("steelhead", "Steelhead",
                 f"A rainbow trout that went to sea and came back: on waters where they run, any "
                 f"rainbow over 50 cm is a steelhead and follows the steelhead rules. Every wild "
                 f"steelhead must be released; you may keep at most {n} hatchery steelhead a "
                 f"licence year in all of B.C.",
                 [80] + D.pages("zp:steelhead"),
                 f"steelhead: {B.define('steelhead')} {_clean(D.entry('zp:steelhead')['printed'])}",
                 "definitions p.80; zp:steelhead")


def t_stamp(B: Book, D: Data) -> dict:
    f = D.fee("zp:licence_fees#steelhead_stamp")
    return _term("steelhead_stamp", "Steelhead Stamp",
                 f"A Steelhead Conservation Surcharge Stamp, added to your basic licence. You need "
                 f"it to fish for steelhead anywhere in B.C., even if you release them — and on "
                 f"many Classified Waters, on set dates, whatever you fish for. "
                 f"{_money(f['resident'])} a year for B.C. residents, "
                 f"{_money(f['non_resident'])} for everyone else.",
                 D.pages("zp:steelhead") + D.pages("zp:classified_waters_licence") + [5],
                 _clean(D.entry("zp:steelhead")["printed"]),
                 "zp:steelhead; zp:classified_waters_licence; fee zp:licence_fees#steelhead_stamp")


#: the stamp a written term already explains (`t_stamp`): every OTHER provincial Conservation Surcharge Stamp in the
#: export's licences gets its own generated term (`t_surcharge_stamps`)
_OWN_TERM_STAMPS = {"steelhead_stamp"}
_SURCHARGE = re.compile(r"(?i)conservation surcharge")


def _surcharge_stamps(D: Data) -> List[tuple]:
    """[(licence key, name)] of every provincial Conservation Surcharge Stamp in the export's licences."""
    return sorted((k, v["name"]) for k, v in D.licences.items()
                  if _SURCHARGE.search(v["name"]) and v.get("provincial"))


def _stamp_what(name: str) -> str:
    """What a stamp names: "Conservation Surcharge Stamp for salmon" -> "salmon"."""
    return re.sub(r"(?i)^conservation surcharge stamp for | conservation surcharge stamp$", "", name)


def stamp_term_id(key: str) -> str:
    """A stamp's own glossary term id, from its licence key (the app's `docGi` builds the same id)."""
    return f"stamp_{key}"


def _stamp_requirement(D: Data, key: str) -> dict:
    """The stamp's own province-wide requirement record — the one the book's stamp entry states (`zp:<entry>#<key>`,
    satisfied by holding this stamp alone). Its `parts.doing` is the pipeline's words for when the stamp is needed
    ("to keep salmon (not kokanee)"), the same record the Licence tab's "Only if you keep …" line is made from."""
    got = [r for k, r in sorted(D.lic.items())
           if r["kind"] == "requirement" and EID.is_province(r["entry_id"])
           and r["fields"].get("satisfied_by") == [{"hold": [key]}]
           and (r.get("parts") or {}).get("doing")]
    doings = {r["parts"]["doing"] for r in got}
    if len(doings) != 1:
        raise AnswersError(f"glossary: the stamp {key} has {len(doings)} province-wide conditions ({sorted(doings)}); "
                           f"its term needs exactly one")
    return got[0]


def _stamp_fee(D: Data, key: str) -> dict:
    """The stamp's fee record (p.5): the `licence_terms` record whose `document` is the stamp."""
    fees = [r["fields"]["fees_cad"] for _k, r in sorted(D.lic.items())
            if r["kind"] == "licence_terms" and r["fields"].get("document") == key and r["fields"].get("fees_cad")]
    if len(fees) != 1:
        raise AnswersError(f"glossary: the stamp {key} has {len(fees)} fee records; its term needs exactly one")
    f = fees[0]
    if "resident" not in f or "non_resident" not in f:
        raise AnswersError(f"glossary: the stamp {key}'s fee record has no resident / non-resident fee: {sorted(f)}")
    return f


def _recorded(D: Data, entry_id: str) -> List[str]:
    """The fish the stamp's entry says must be recorded on the licence when kept (its `record_retention` rules, in the
    rule's own words: "adult chinook", "rainbow trout over 50 cm")."""
    out = []
    for rid in D.entry(entry_id).get("rules") or []:
        r = D.rules.get(rid)
        if not r or not r["fields"].get("record_retention"):
            continue
        what = r["parts"]["what"]
        what = what[:1].lower() + what[1:]
        size = r["parts"].get("size")
        out.append(f"{what} {size}" if size else what)
    return list(dict.fromkeys(out))


def t_surcharge_stamps(B: Book, D: Data) -> List[dict]:
    """Owner 2026-11-04: one term per provincial Conservation Surcharge Stamp (the steelhead stamp has `t_stamp`), so
    each stamp's ⓘ on the Licence tab explains that stamp alone. Generated from the export: the stamp's name, its own
    requirement record's condition, its entry's record duty, its fee record — a stamp missing any of them stops the
    build."""
    out = []
    for key, name in _surcharge_stamps(D):
        if key in _OWN_TERM_STAMPS:
            continue
        req = _stamp_requirement(D, key)
        f = _stamp_fee(D, key)
        rec = _recorded(D, req["entry_id"])
        doing = req["parts"]["doing"]
        says = (f"An add-on to your basic licence that pays for {_stamp_what(name)} conservation. "
                f"You need it only {doing}. ")
        if [x.lower() for x in rec] == [doing.lower().removeprefix("to keep ")]:
            says += "You must record each one you keep on your licence right away. "     # the fish it is needed for
        elif rec:
            says += f"You must record every {' or '.join(rec)} you keep on your licence right away. "
        says += (f"{_money(f['resident'])} a year for B.C. residents, {_money(f['non_resident'])} for everyone else.")
        e = D.entry(req["entry_id"])
        out.append(_term(stamp_term_id(key), name, says, [5] + list(e["pages"]), _clean(e["printed"]),
                         f"{req['id']}; {req['entry_id']}; the stamp's fee record (p.5)"))
    return out


def t_surcharge(B: Book, D: Data) -> dict:
    """The general term (running text): what a Conservation Surcharge Stamp is; each stamp has its own term
    (`t_surcharge_stamps`, `t_stamp`)."""
    if not _surcharge_stamps(D):
        raise AnswersError("glossary: no Conservation Surcharge Stamp in the export's licences")
    return _term("conservation_surcharge", "Conservation Surcharge Stamp",
                 "An add-on to your basic licence that pays for the conservation of one kind of fish. Your basic "
                 "licence can carry up to five of these stamps; you need one only for the fish it names. Keeping some "
                 "of these fish also means recording them on your licence right away.",
                 [5, 7], "Your basic angling licence can be validated with up to five annual "
                         "Conservation Surcharge Stamps, plus a White Sturgeon Conservation Licence.",
                 "the export's licences (provincial stamps); fees p.5")


def t_classified(B: Book, D: Data) -> dict:
    classes = Counter(r["fields"].get("classified") for r in D.lic.values()
                      if r["kind"] == "designation" and r["fields"].get("classified"))
    res = D.fee("zp:licence_fees#classified_annual")["resident"]
    c1 = D.fee("zp:licence_fees#classified_class_i_day")["non_resident"]
    c2 = D.fee("zp:licence_fees#classified_class_ii_day")["non_resident"]
    return _term("classified_waters", "Classified Waters (Class I, Class II)",
                 f"Highly productive trout streams listed in the tables as Class I or Class II "
                 f"({classes.get('I', 0)} and {classes.get('II', 0)} designations). While a water "
                 f"is classified you need a Classified Waters Licence on top of your basic "
                 f"licence: B.C. residents buy one a year ({_money(res)}) for every classified "
                 f"water; anyone else buys it per day and per water ({_money(c1)} Class I, "
                 f"{_money(c2)} Class II).",
                 D.pages("zp:classified_waters_licence") + [5],
                 _clean(D.entry("zp:classified_waters_licence")["printed"])[:600],
                 "zp:classified_waters_licence; every designation record; fees p.5")


def t_set_line(B: Book, D: Data) -> dict:
    return _term("set_line", "Set line (set lining)",
                 "A line left in the water unattended. Allowed only in some lakes, with one line "
                 "and one hook, and any game fish but burbot must be released.",
                 [80] + D.pages("zp:set_lining"),
                 f"set line: {B.define('set line')} {_clean(D.entry('zp:set_lining')['printed'])}",
                 "definitions p.80; zp:set_lining")


def t_guided(B: Book, D: Data) -> dict:
    keys = [k for k in D.lic if k.startswith("zp:classified_waters_licence#cwl_non_resident")]
    if not keys:
        raise AnswersError("glossary: no non-resident Classified Waters records")
    return _term("guided", "Guided / non-guided angler",
                 "Guided means you fish with a licensed angling guide. Some rules differ for "
                 "non-residents depending on it: Classified Waters Licences are sold per day "
                 "(guided anglers give the guide's number), and on some rivers people from outside "
                 "Canada may not fish on set days without a licensed guide.",
                 D.pages("zp:classified_waters_licence"),
                 "GUIDED Non-Resident or Non-Resident Alien: per day, date- and water-specific; a "
                 "valid angling guide number must be entered; max 8 consecutive days",
                 "; ".join(keys))


def t_under_16(B: Book, D: Data) -> dict:
    r = D.lic.get("zp:basic_licence#under_16_non_resident")
    if r is None:
        raise AnswersError("glossary: no under-16 non-resident record")
    paths = r["fields"].get("satisfied_by") or []
    if not any(p.get("accompanied_by") for p in paths):
        raise AnswersError("glossary: the under-16 record has no accompanied path")
    return _term("under_16", "Anglers under 16",
                 "B.C. residents under 16 need no licence or stamp and have their own quota. "
                 "Under-16s from elsewhere need no licence either, but must fish with someone 16 or "
                 "older who holds the licences and stamps the fishing needs — and what they keep "
                 "counts toward that person's quota. To have their own quota, they buy the licences "
                 "a 16+ angler would.",
                 D.pages("zp:basic_licence"),
                 "If you are under 16 and NOT a resident of B.C.: You do not require any licence or "
                 "stamp, but you must be accompanied by a person 16 years or older who holds the "
                 "appropriate licences and stamps. Any fish you keep must be counted as part of the "
                 "catch and possession of your accompanying licence holder.",
                 "zp:basic_licence#under_16_non_resident")


def t_stream(B: Book, D: Data) -> dict:
    return _term("stream", "Stream (from streams)",
                 "Any flowing water — river, creek, slough, canal or side channel. 'From streams' "
                 "limits count only the fish you keep from flowing water; a lake's fish count "
                 "toward the region's total but not that share.",
                 [80], f"streams: {B.define('streams')} slough: {B.define('slough')}",
                 "definitions p.80")


def t_mu(B: Book, D: Data) -> dict:
    return _term("management_unit", "Management Unit (M.U.)",
                 "A numbered piece of a region (2-4, 6-25 …). The tables list it only to help you "
                 "find a water and tell apart waters with the same name.",
                 [4, 80], f"Management Unit: {B.define('management unit')}", "definitions p.80")


def t_year(B: Book, D: Data) -> dict:
    return _term("licence_year", "Licence year (a year)",
                 "April 1 to March 31. Annual licences, stamps and yearly quotas run on it, not on "
                 "the calendar year.",
                 [80], f"licence year: {B.define('licence year')}", "definitions p.80")


def t_regions(B: Book, D: Data) -> List[dict]:
    out = []
    chapters = D.zone_chapters()
    for code, pages in chapters.items():
        name = B.regions.get(code)
        if not name:
            raise AnswersError(f"glossary: the book has no title for Region {code.upper()}")
        out.append(_term(
            f"region_{code}", f"Region {code.upper()} – {name}",
            f"One of B.C.'s fishing regions. Region {code.upper()}'s region-wide quotas and "
            f"closures (p.{pages[0]}) apply on every water in it; a water's own row in the "
            f"region's tables adds to them or changes them for that water.",
            pages[:2], f"Region {code.upper()} — {name}", f"zone tables z{code}:*"))
    return out


#: T288: the p.80 terms a written term above already explains under its own name (its `term` is that word) — every
#: other p.80 definition becomes a term of its own, in the book's words (`t_definitions`). The completeness test
#: (`pipeline/tests/test_glossary_complete.py`) pins that every term the page prints is one or the other.
COVERED = {"daily quota": "daily_quota", "possession quota": "possession_quota", "fly fishing": "fly_fishing",
           "artificial fly": "artificial_fly", "tributaries": "tributaries", "steelhead": "steelhead",
           "set line": "set_line", "management unit": "management_unit", "licence year": "licence_year",
           "classified waters": "classified_waters", "streams": "stream"}


def _slug(term: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", term.lower()).strip("_")


def t_definitions(B: Book, D: Optional[Data] = None) -> List[dict]:
    """T288: every p.80 definition no written term covers, VERBATIM — the book's words are the plain words (`says` and
    `quote` alike); its page is p.80, plus any page the definition sends the reader to ("see page 13")."""
    out = []
    for term, text in sorted(B.defs.items()):
        if term in COVERED:
            continue
        pages = [80] + [int(n) for n in re.findall(r"\bpages? (\d{1,3})\b", text)]
        B.define(term)                                      # (T1380) quoted: `build` says where it stands
        out.append(_term(f"def_{_slug(term)}", term[:1].upper() + term[1:], text, pages, text, "definitions p.80"))
    return out


GENERATORS = (t_daily, t_possession, t_release, t_no_fishing_for, t_hook, t_treble_and_barbed, t_fly_fishing,
              t_artificial_fly, t_bait, t_tributaries, t_hatchery, t_steelhead, t_stamp, t_surcharge,
              t_classified, t_set_line, t_guided, t_under_16, t_stream, t_mu, t_year)


def build(doc: dict, book: Book, pages: Optional[Pages] = None) -> dict:
    """The glossary: {version, terms} — every term generated from the export (`doc`, decoded) and
    the book's text (`book`: `Book.from_bundle(<the bundle>)`). `pages`: the PDF, for the terms' `boxes` (T1380); without it
    no term carries any."""
    B, D = book, Data(doc)
    B.cited()
    terms = []
    for g in GENERATORS:
        t = g(B, D)
        cited = B.cited()
        if pages is not None and (boxes := pages.boxes(cited)):
            t["boxes"] = boxes
        terms.append(t)
    terms += t_surcharge_stamps(B, D) + t_regions(B, D)
    B.cited()
    defs = t_definitions(B, D)
    for t, c in zip(defs, B.cited(), strict=True):
        if pages is not None:
            t["boxes"] = pages.boxes([c])
        terms.append(t)
    ids = [t["id"] for t in terms]
    if len(set(ids)) != len(ids):
        raise AnswersError("glossary: two terms share an id")
    return {"version": VERSION, "terms": terms}
