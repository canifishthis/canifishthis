"""T1942: B.C.'S OWN LIST OF CLASSIFIED WATERS, HELD AGAINST THE CORPUS (owner 2026-12-24, q-words-100 "a": "yes, only that
list (Schedule A). We save a copy with its date, compare it with the book in each data build, and stop the build when the
two differ"; his note: "Yes except before 1.1 to make sure it is right as a test").

    python -m pipeline.regs.classified_waters --check          # runs this check too: fast-fail, the release preflight
    python -m pipeline.regs.classified_law --read PAGE.html    # write the copy again from a saved copy of the law's page

THE COPY (`CURATED.regulations.classified_waters_law`): B.C. Reg. 125/90 (Angling and Scientific Collection Regulation),
Schedule A, one row per item: its number, class, waters word for word, its *, its periods, and its steelhead stamp period.
The guides, the angler day quotas and the rest of the law are left out. The page says to what date it is current; the copy
keeps that date and the day we read it. To read it again: save the page, `--read` it, and read what it prints as moved.

THE CHECK (`problems`): each classified water of the corpus is read to the law's item it belongs to (`ITEMS`), and held to
that item's class, its days, its stamp's days, and its word on tributaries (`head`: "includes unspecified tributaries unless
indicated by an * before the name"); every item has a water; and where a record carries the law's words
(`Designation.law`) they are the copy's words. Where the book and the law differ and the corpus rightly follows the book,
the difference is named in `DIFFERS` with its reason, and a named one that is gone is a problem too.

A PERSON READS the prose of an item: where a stretch ends ("downstream of Limonite Creek"; `classified_waters.BOOK` holds
the cuts) and which tributaries it leaves out by name. `WORDS_READ` pins those words, so a change stops the check until read.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
from datetime import date, timedelta
from pathlib import Path
from typing import Mapping, Optional, Sequence

from pipeline.common import calendar_spec

#: One corpus row -> the law's items of each of its designations, in print order. Two items on one designation: the law
#: cuts the stretch in two for its guides, with one class and one period.
ITEMS: dict[tuple[str, str], tuple[tuple[str, ...], ...]] = {
    ("1", "AHNUHATI RIVER"): (("10",),),
    ("1", "COPPER CREEK"): (("37",),),
    ("1", "DATLAMEN CREEK"): (("37",),),
    ("1", "DEENA CREEK"): (("37",),),
    ("1", "HONNA RIVER"): (("37",),),
    ("1", "KAKWEIKEN RIVER"): (("11",),),
    ("1", "KINGCOME RIVER"): (("12",),),
    ("1", "MAMIN RIVER"): (("37",),),
    ("1", "PALLANT CREEK"): (("37",),),
    ("1", "SEYMOUR RIVER"): (("13",),),
    ("1", "TLELL RIVER"): (("37",),),
    ("1", "WAKEMAN RIVER"): (("14",),),
    ("1", "YAKOUN RIVER"): (("36",),),
    ("3", "THOMPSON RIVER (downstream of signs at Kamloops Lake outlet to the confluence with Fraser River)"): (("15",),),
    # the Elk's, the Michel's, the St. Mary's, the Wigwam's and the Bull's creeks have rows of their own in the book
    ("4", "ABRUZZI CREEK"): (("39",),),
    ("4", "ALEXANDER CREEK (downstream of the easternmost Hwy 3 bridge)"): (("40.1",),),
    ("4", "ALEXANDER CREEK (upstream of the easternmost Hwy 3 bridge)"): (("40.1",),),
    ("4", "BULL RIVER"): (("38",),),
    ("4", "CADORNA CREEK"): (("39",),),
    ("4", "ELK RIVER (downstream of Elko Dam)"): (("39",),),
    ("4", "ELK RIVER'S TRIBUTARIES (see exceptions)"): (("39",),),
    ("4", "ELK RIVER (upstream of Elko Dam)"): (("39",),),
    ("4", "FORDING RIVER (downstream of Josephine Falls)"): (("39",),),
    ("4", "FORSYTH CREEK"): (("39",),),
    ("4", "HELLROARING CREEK"): (("42",),),
    ("4", "KOOTENAY RIVER (upstream of Koocanusa Reservoir)"): (("40",),),
    ("4", "LODGEPOLE CREEK (downstream of falls near the km 26 post on Lodgepole Road)"): (("45",),),
    ("4", "LODGEPOLE CREEK (upstream of falls)"): (("45",),),
    ("4", "MICHEL CREEK (downstream of the easternmost Hwy 3 bridge)"): (("40.1",),),
    ("4", "MICHEL CREEK (upstream of the easternmost Hwy 3 bridge)"): (("40.1",),),
    ("4", "MORRISSEY CREEK"): (("39",),),
    ("4", "NORTH (Fork) WHITE RIVER"): (("44",),),
    ("4", "PERRY CREEK"): (("42",),),
    ("4", "QUINN CREEK"): (("38",),),
    ("4", "SKOOKUMCHUCK CREEK"): (("41",),),
    ("4", "ST. MARY RIVER"): (("42",),),
    ("4", "WHITE RIVER (see also east White & North White Rivers)"): (("44",),),
    ("4", "WIGWAM RIVER (downstream of the access road adjacent to km 42 on the Bighorn (Ram) Forest Service Road)"): (
        ("45",),),
    ("4", "WIGWAM RIVER (upstream of the Forest Service recreation site adjacent to km 42 on the Bighorn (Ram) Forest "
          "Service Road)"): (("45",),),
    ("5", "ATNARKO/BELLA COOLA RIVERS [Includes Tributaries] EXCEPT: Burnt Bridge Creek upstream of Sitkatapa Creek, "
          "Hunlen Creek upstream of Hunlen Falls, and Young Creek upstream of Hwy 20 (see separate entries for these three "
          "waters)"): (("16",),),
    ("5", "BURNT BRIDGE CREEK (upstream of Sitkatapa Creek)"): (("16",),),
    ("5", "CHILCOTIN RIVER"): (("17",),),
    ("5", "CHILKO RIVER"): (("46",),),
    ("5", "CHUCKWALLA RIVER"): (("18",),),
    ("5", "DEAN RIVER"): (("3", "4"), ("2",), ("47",)),
    ("5", "HORSEFLY RIVER (from Quesnel Lake to Horsefly River Falls)"): (("48",),),
    ("5", "KILBELLA RIVER"): (("18",),),
    ("5", "MCKINLEY CREEK"): (("48",),),
    ("5", "NEKITE RIVER"): (("19",),),
    ("5", 'WEST ROAD ("Blackwater") RIVER'): (("49",),),
    ("6", "BABINE RIVER"): (("1",),),
    ("6", "BULKLEY RIVER"): (("20", "21"),),
    ("6", "DAMDOCHAX CREEK"): (("22",),),
    ("6", "ECSTALL RIVER"): (("23",),),
    ("6", "GITNADOIX RIVER"): (("5",),),
    ("6", "KISPIOX RIVER"): (("24",),),
    ("6", "KITSEGUECLA RIVER"): (("25",),),
    ("6", "KITSUMKALUM (Kalum) RIVER"): (("26",),),
    ("6", "KITWANGA RIVER"): (("27",),),
    ("6", "KLUATANTAN RIVER"): (("28",),),
    ("6", "KSI X'ANMAS RIVER (formerly Kwinamass River)"): (("30",),),
    ("6", "KWINAGEESE RIVER"): (("29",),),
    ("6", "LAKELSE RIVER"): (("6",),),
    ("6", "MORICE RIVER"): (("31",),),
    ("6", "SKEENA RIVER (mainstem only)"): (("32",), ("33", "34")),
    ("6", "STELLAKO RIVER"): (("50",),),
    ("6", "SUSKWA (Bear) RIVER"): (("7",),),
    ("6", "SUSTUT RIVER"): (("8",),),
    ("6", "TELKWA RIVER"): (("20",),),          # a tributary of the Bulkley that item 20 does not leave out
    ("6", "ZYMOETZ (Copper) RIVER"): (("9",), ("35",)),
    ("7", "STELLAKO RIVER"): (("50",),),
}

_ATNARKO = ("from reopening to steelhead fishing; the period is not printed", "Exempt",
            "the book (p.43): no licence or stamp \"until reopened to steelhead fishing\"")
#: Where the corpus rightly follows the book past the law: (region, row, what differs) -> (what stands here, what stands
#: there, why). Only that very pair passes: a later change on either side is a problem again. `what` is one of "class",
#: "days", "stamp", "tributaries". An owner's ruling or a printed word stands behind each.
DIFFERS: dict[tuple[str, str, str], tuple[str, str, str]] = {
    ("5", "ATNARKO/BELLA COOLA RIVERS [Includes Tributaries] EXCEPT: Burnt Bridge Creek upstream of Sitkatapa Creek, "
          "Hunlen Creek upstream of Hunlen Falls, and Young Creek upstream of Hwy 20 (see separate entries for these three "
          "waters)", "stamp"): _ATNARKO,
    ("5", "BURNT BRIDGE CREEK (upstream of Sitkatapa Creek)", "stamp"): _ATNARKO,
    ("5", "HORSEFLY RIVER (from Quesnel Lake to Horsefly River Falls)", "tributaries"): (
        "creeks that flow in count", "the * leaves them out",
        "the row prints \"[Includes Tributaries]\": its creeks with no row stay in, the three rowed ones are carved out "
        "(owner 2026-12-24, q-words-80; RULINGS Li5b)"),
}

#: The words of every item's waters as a person last read them against ITEMS (`words_digest`): a new exclusion or another end
#: of a stretch is prose no rule here reads, so changed words stop the check until someone has read them. Last read
#: 2026-12-24, twice (T1942 and its review).
WORDS_READ = "fec76f7750fdfb76"

_MONTHS = tuple(m[:3].lower() for m in calendar_spec.MONTHS)
#: The words of the table's head that make a tributary count, or not.
HEAD = "Waters (includes unspecified tributaries unless indicated by an * before the name)"
EXEMPT = "Exempt"


def _day(words: str) -> tuple[int, int]:
    """A date as the law prints it, "Sept. 1", "April 30"."""
    m = re.fullmatch(r"([A-Z][a-z]{2,})\.? (\d{1,2})", words)
    if not m:
        raise ValueError(f"not a date of the law's table: {words!r}")
    return _MONTHS.index(m[1][:3].lower()) + 1, int(m[2])


def _span(first: tuple[int, int], last: tuple[int, int]) -> frozenset[tuple[int, int]]:
    """Every day of the year from `first` to `last`, both in, over the new year where it runs on."""
    d, end, out = date(2024, *first), date(2024, *last), set()       # a leap year: Feb 29 is a day
    while True:
        out.add((d.month, d.day))
        if d == end:
            return frozenset(out)
        d = d + timedelta(days=1) if (d.month, d.day) != (12, 31) else date(2024, 1, 1)


ALL_YEAR = _span((1, 1), (12, 31))


def law_days(periods: Sequence[Sequence[str]]) -> frozenset[tuple[int, int]]:
    return frozenset().union(*(_span(_day(a), _day(b)) for a, b in periods))


def corpus_days(when: Optional[Mapping]) -> frozenset[tuple[int, int]]:
    """A `When`'s days; no dates is all year."""
    ds = (when or {}).get("dates") or []
    if not ds:
        return ALL_YEAR
    return frozenset().union(*(_span((d["from_month"], d["from_day"]), (d["to_month"], d["to_day"])) for d in ds))


def load(path: Optional[Path] = None) -> dict:
    if path is None:
        from pipeline.common.curated import CURATED
        path = CURATED.regulations.classified_waters_law
    got = json.loads(Path(path).read_text(encoding="utf-8"))
    validate(got)
    return got


def validate(got: Mapping) -> None:
    """The copy is whole: its dates, its head, and every item with a class, waters and periods that read as dates."""
    for k in ("law", "url", "current_to", "read", "head", "items"):
        if not got.get(k):
            raise ValueError(f"the copy of the law's list has no {k!r}")
    if got["head"] != HEAD:
        raise ValueError(f"the law's list has a new head, read it: {got['head']!r}")
    seen = [x["item"] for x in got["items"]]
    if len(seen) != len(set(seen)):
        raise ValueError("the copy of the law's list holds an item twice")
    for x in got["items"]:
        if x["class"] not in ("I", "II") or not x["waters"] or not x["periods"]:
            raise ValueError(f"item {x['item']}: no class, waters or periods")
        if x["star"] != x["waters"].startswith("*"):
            raise ValueError(f"item {x['item']}: its * and its words disagree")
        law_days(x["periods"])
        if x["stamp"] != EXEMPT:
            law_days([x["stamp"]])


def problems(entries: Mapping[str, Mapping], law: Optional[Mapping] = None,
             items: Optional[Mapping] = None, differs: Optional[Mapping] = None) -> list[str]:
    """Every way the corpus and the law's list disagree, past the named differences (see the module doc). [] when none."""
    from pipeline.regs import classified_waters as CW
    law, items, differs = law or load(), ITEMS if items is None else items, DIFFERS if differs is None else differs
    by_item = {x["item"]: x for x in law["items"]}
    out: list[str] = []
    if words_digest(law) != WORDS_READ:
        out.append(f"the law's words for its waters are not the ones last read: read what `--read` said moved (exclusions, "
                   f"ends of stretches) against ITEMS, then set WORDS_READ to {words_digest(law)}")
    met: set[tuple[str, str, str]] = set()
    rows: set[tuple[str, str]] = set()
    for e in sorted(entries.values(), key=lambda x: x.get("entry_id", "")):
        if not CW.is_water_row(e) or not CW.designations(e):
            continue
        key, ds = CW._key(e.get("region", ""), e.get("name", "")), CW.designations(e)
        rows.add(key)
        want = items.get(key)
        if want is None or len(want) != len(ds):
            out.append(f"{e['entry_id']}: {len(ds)} class record(s); ITEMS names the law's items of "
                       f"{len(want) if want else 0}")
            continue
        for d, nums in zip(ds, want):
            gone = [n for n in nums if n not in by_item]
            if gone:
                out.append(f"{e['entry_id']}#{d['id']}: the law has no item {', '.join(gone)}")
                continue
            for n in nums:
                for what, here, there in _differences(e, d, by_item[n]):
                    if differs.get((*key, what), ())[:2] == (here, there):
                        met.add((*key, what))
                    else:
                        out.append(f"{e['entry_id']}#{d['id']}, item {n} of the law, {what}: here {here!r}; the law {there!r}")
            words = d.get("law")
            if words and not (str(words["item"]) in nums and _row_of(words["verbatim"], by_item[str(words["item"])])):
                out.append(f"{e['entry_id']}#{d['id']}: its `law` words are not item {words['item']} of the copy")
    out += [f"ITEMS names {r} {n!r}, which has no class record" for r, n in sorted(set(items) - rows)]
    used = {n for ds in items.values() for nums in ds for n in nums}
    out += [f"item {x['item']} of the law has no water here: {x['waters']}" for x in law["items"] if x["item"] not in used]
    out += [f"{r} {n!r}: the named difference ({w}) is gone, take it out of DIFFERS"
            for r, n, w in sorted(k for k in differs if k not in met and k[:2] in rows)]
    return out


def words_digest(law: Mapping) -> str:
    return hashlib.sha256("\n".join(f"{x['item']} {x['waters']}" for x in law["items"]).encode()).hexdigest()[:16]


def _unread(when: Optional[Mapping]) -> Optional[str]:
    """What a `When` holds besides dates (unparsed words, weekdays, hours): the law's table has only dates."""
    more = {k: v for k, v in (when or {}).items() if k != "dates" and v}
    return "; ".join(more["unparsed"]) if set(more) == {"unparsed"} else str(more) if more else None


def _differences(e: Mapping, d: Mapping, item: Mapping):
    """(what, what stands here, what stands in the law) for each point where a class record and its item differ."""
    from pipeline.regs import classified_waters as CW
    if d.get("classified") != item["class"]:
        yield "class", f"Class {d.get('classified')}", f"Class {item['class']}"
    odd = _unread(d.get("when"))
    if odd or corpus_days(d.get("when")) != law_days(item["periods"]):
        yield "days", odd or CW.period_words(d.get("when")) or "all year", ", ".join(f"{a} to {b}" for a, b in item["periods"])
    st = d.get("steelhead_stamp_during")
    odd = _unread((st or {}).get("when"))
    here = "no stamp" if not st else odd or CW.period_words(st.get("when")) or "all year"
    if item["stamp"] == EXEMPT:
        if st:
            yield "stamp", here, EXEMPT
    elif not st or odd or corpus_days(st.get("when")) != law_days([item["stamp"]]):
        yield "stamp", here, " to ".join(item["stamp"])
    reach = CW.reaches_tributaries(e, d)
    if reach == "only" and CW._key(e["region"], e["name"]) not in {CW._key(r.region, r.name) for r in CW.BOOK
                                                                  if r.tributaries == "only"}:
        yield "tributaries", "only the creeks that flow in count, not the water itself", "the water itself"
    elif bool(reach) == item["star"]:
        yield ("tributaries", "creeks that flow in count", "the * leaves them out") if item["star"] else (
            "tributaries", "creeks that flow in do not count", "no *: they count")


def _row_of(verbatim: str, item: Mapping) -> bool:
    """Is `verbatim` the item's row as the page prints it: its waters, then its guides and days, then its periods?"""
    tail = " ".join([*item["periods"][-1], *([EXEMPT] if item["stamp"] == EXEMPT else item["stamp"])])
    return verbatim.startswith(item["waters"] + " ") and verbatim.endswith(" " + tail)


# ------------------------------------------------------------------------------------------------- reading the page
def read_page(page: str, read: str) -> dict:
    """The copy, from the law's page: every row of Schedule A's table. A row it cannot read stops it."""
    cell = lambda x: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x))).strip()  # noqa: E731
    at = re.search(r'<a name="ScheduleA"></a>', page)
    now = re.search(r"current to ([A-Z][a-z]+ \d{1,2}, \d{4})", page)
    if not at or not now:
        raise ValueError("this is not the law's page: no Schedule A, or no date")
    table = re.search(r"<table.*?</table>", page[at.end():], re.S)
    if not table:
        raise ValueError("Schedule A has no table")
    cls = head = None
    items: list[dict] = []
    for tr in re.findall(r"<tr.*?</tr>", table[0], re.S):
        c = [cell(x) for x in re.findall(r"<td.*?</td>", tr, re.S)]
        if len(c) == 1:
            m = re.match(r"Class (II|I|1|2)\b", c[0])
            cls = {"1": "I", "2": "II"}.get(m[1], m[1]) if m else cls
            if c[0] and not m and not re.fullmatch(r"REGION \d", c[0]):
                raise ValueError(f"a heading of Schedule A that is not read: {c[0]!r}")
        elif c[0] == "Item":
            head = c[1]
        elif c[0] == "" and c[1:2] == ["Column 1"]:
            continue
        elif re.fullmatch(r"\d+(\.\d+)?", c[0]) and len(c) >= 7:
            if c[1].startswith("Repealed"):
                continue
            stamp = EXEMPT if c[6:] == [EXEMPT] else c[6:8]
            items.append({"item": c[0], "class": cls, "waters": c[1], "star": c[1].startswith("*"),
                          "periods": [c[4:6]], "stamp": stamp})
        elif len(c) == 3 and items:                       # a second period of the item above: its days, then from and to
            items[-1]["periods"].append(c[1:3])
        else:
            raise ValueError(f"a row of Schedule A that is not read: {c}")
    from pipeline.regs.parsing.catalogue_parts.licensing import LAW_URL
    got = {"law": "B.C. Reg. 125/90, Angling and Scientific Collection Regulation, Schedule A (Classified Waters)",
           "url": LAW_URL, "current_to": now[1], "read": read, "head": head, "items": items}
    validate(got)
    return got


def text_of(got: Mapping) -> str:
    """The copy's file: one item a line."""
    top = {k: v for k, v in got.items() if k != "items"}
    lines = ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in got["items"])
    return json.dumps(top, ensure_ascii=False, indent=1)[:-2] + ',\n "items": [\n' + lines + "\n ]\n}\n"


def what_moved(old: Mapping, new: Mapping) -> list[str]:
    a, b = ({x["item"]: x for x in g["items"]} for g in (old, new))
    return ([f"item {n} is gone: {a[n]['waters']}" for n in a if n not in b]
            + [f"item {n} is new: {b[n]['waters']}" for n in b if n not in a]
            + [f"item {n}: {k} was {a[n][k]!r}, is {b[n][k]!r}" for n in b if n in a for k in b[n] if a[n][k] != b[n][k]])


def main(argv: Optional[list[str]] = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.regs.classified_law", description=__doc__.split("\n")[0])
    ap.add_argument("--read", type=Path, required=True, metavar="PAGE.html", help="a saved copy of the law's page")
    a = ap.parse_args(argv)
    from pipeline.common import curated_write
    from pipeline.common.curated import CURATED
    path = CURATED.regulations.classified_waters_law
    new = read_page(a.read.read_text(encoding="utf-8"), date.today().isoformat())
    for m in what_moved(load(path), new) or ["nothing moved"]:
        print(m)
    curated_write.write(path, text_of(new), source=f"B.C. Reg. 125/90, current to {new['current_to']}")
    print(f"{len(new['items'])} items, current to {new['current_to']} -> {path}\nNow: python -m pipeline.regs.classified_waters --check")
    return 0


if __name__ == "__main__":
    sys.exit(main())
