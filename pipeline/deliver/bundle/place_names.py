"""Where a bound rule applies, in the book's words — the `place_of` a rule's label is built with.

`catalogue.label` names a rule's place only from `extent_text`, so a rule bound by a cut-point or an
area never said where it was: 226 labels read exactly "No fishing", and 18 pairs of rules in one
entry shared a label although they covered different water. The names are in the atlas — every
registry item carries its cut-points' labels (`boundaries`), and every area item its name — so the
label stays a pure function of the rule's fields plus the atlas's own names, and this module is the
one place that reads them.

THE BOOK'S NAMES, NEVER A GAUGE'S. A cut-point first written as a hydrometric station
(`gauge__08HB006 · Puntledge River At Courtenay`) was later authored where the book names it
("signs 75 m downstream of Puntledge River hatchery fence"); the registry keeps the authored split
canonical and the gauge id as its alias. A rule still naming the gauge id is named by that curated
label. Where no curated name exists the place is NOT printed — the label keeps the bare wording and
the rule is logged (`unnamed`) — rather than telling an angler to find a gauge number on the bank.
The same holds for a cut-point with no name at all ("lake 329465442", a `length:` id).
"""

from __future__ import annotations

import re

from pipeline.common.names import key as name_key
from pipeline.common.registry_kinds import area_key

#: A Water Survey of Canada station number at the head of a label: "08HB006 · …".
_GAUGE_LABEL = re.compile(r"^\d{2}[A-Z]{2}\d{3}\b")
#: A cut-point that has no name: an unnamed lake, a measure, or a label that is its own id.
_NO_NAME = re.compile(r"^(lake \d+|length:\S+|area:\S+|point|within)$", re.I)
#: A CURATOR'S NOTE, NOT A NAME. Cut-point labels were written as working notes — "boundary signs
#: = QFN", "Koocanusa Reservoir u/s end", "main logging road bridge ~2.4km d/s Chehalis Lk", "old
#: Robson Ferry landing ↔ south-bank sign", a label cut at "…and th", an offset pasted after a comma
#: or an "about". The book prints none of these (it spells out "upstream", "Creek", "approximately"),
#: so such a label names no place — the rule keeps its bare wording and is logged, as for a gauge.
_SHORTHAND = re.compile(r"~|=|↔|\bu/s\b|\bd/s\b|\b(Lk|Ck|confl)\b|\bup of\b|\bor within\b"
                        r"|\b(th|about)\s*\(|,\s*\(|^\s*\(|\bth$|^within\b")
#: "<place> (<n> m upstream)": a cut-point placed at an offset from a named place.
_OFFSET = re.compile(r"^(?P<base>.*?)\s*\((?P<off>\d[\d,.]*\s*m\s+(?:upstream|downstream)[^()]*)\)\s*$")
#: the same offset as the book prints it (T801 item 4): "<n> m|km upstream of <place>" — a confluence's offset is said so
_OFFSET_OF = re.compile(r"^(?P<off>\d[\d,.]*\s*k?m\s+(?:upstream|downstream))\s+of\s+(?P<base>.+)$", re.I)
#: a confluence's BARE offset in its label's tail: "(1500 m upstream)" — no "of …" description after it
_BARE_OFFSET = re.compile(r"^\((?P<n>\d[\d,]*)\s*m\s+(?P<dir>upstream|downstream)\)$")


def _distance(metres: int) -> str:
    """A distance as the book prints it: "100 m", "1.5 km", "5 km" (from 1,000 m, in km)."""
    if metres >= 1000:
        km = metres / 1000
        return f"{km:g} km"
    return f"{metres} m"

#: `area_kind` — a FAMILY of areas — in words. A region is no place in a label: the rule's region
#: is the page it is on, so "in Region 4" on every zone rule says nothing.
_AREA_KIND_WORDS = {
    "national_parks": "national parks", "ecological_reserves": "ecological reserves",
    "park": "provincial parks", "wma": "wildlife management areas",
    "indigenous_land": "Indian Reserve land", "restricted_land_access": "restricted-access land",
    "permit_land_access": "permit-access land",
}


#: Words that are acronyms or numerals in a name and stay in capitals when the name is re-cased
#: ("CNR bridge", "CFB Comox", "Creston Valley Wildlife Management Area (CVWMA) Waters"). Also the
#: allowlist of the "no displayed name is all caps" check (`is_shouting`).
ACRONYMS = frozenset({
    "BC", "BCR", "CFB", "CFS", "CNR", "CPR", "CVWMA", "FSR", "IPP", "MF", "MU", "MUS", "OSM", "PGE",
    "QFN", "RTA", "UBC", "US", "USA", "WMA", "WSC", "OMM", "CD", "II", "III", "IV", "VI", "VII", "VIII", "IX"})
#: (T2132) compass letters stay capitals ("SW DENISON" is "SW Denison"), as a word of their own only: never a syllable beside a hyphen
_COMPASS = frozenset({"NE", "NW", "SE", "SW"})
#: (T2132) how a source's hand spoiled a name that is not all capitals: compass letters as words ("Kentucky Ne Pothole"), a capital after an
#: apostrophe ("Cat'S Eye"), a Mc without its second capital ("Mccrae")
_LOW_COMPASS = re.compile(r"(?<![\w'’-])(Ne|Nw|Se|Sw)(?![\w'’-])")
_LOUD_S = re.compile(r"(?<=[^\W\d_])(['’])S(?!\w)")
_LOW_MC = re.compile(r"(?<!\w)Mc([a-z])(?=[a-z]{2})")
#: the space lost before the type word ("HelenaLake", "FourteenMileLake"): the word is parted at each capital, never after Mc, Mac or Bio ("BioPond")
_GLUED = re.compile(r"(?<!\w)[A-Z][A-Za-z]*[a-z](?:Lakes?|Creek|River|Pond)(?!\w)")
_SEAM = re.compile(r"(?<=[a-z])(?=[A-Z])(?<!\bMc)(?<!\bMac)(?<!\bBio)")
#: Small words a title keeps in lower case after its first word.
_SMALL = frozenset({"a", "an", "and", "at", "by", "de", "du", "for", "in", "la", "le", "of", "on",
                    "or", "the", "to"})
#: Ordinal suffixes after a numeral ("2ND", "3RD", "11TH").
_ORDINAL = frozenset({"ST", "ND", "RD", "TH"})
#: One run of letters (any script: "Nqw'elqw'elusten", "Brulé").
_WORD = re.compile(r"[^\W\d_]+")
#: Two or more consecutive all-capitals words (letters, apostrophes, hyphens; 2+ letters each) in a
#: name that is otherwise written in mixed case.
_SHOUTED_RUN = re.compile(r"\b[A-Z][A-Z'\-]+(?:\s+[A-Z][A-Z'\-]+)+\b")


#: The source layer cuts names at 50 characters; a cut-off last word is restored.
_CUT_OFF = {"RESER": "RESERVE", "Reser": "Reserve"}
#: The atlas appends an area's OpenStreetMap id to a name that is not from the provincial parks
#: layer, to keep area ids unique ("CFB Comox [12332677]"). It is never part of the name.
_OSM_ID = re.compile(r"\s*\[\d+\]\s*$")


#: (T1921, q-words-90, Dawson 2026-12-24: "As B.C. Parks writes it") THE PARKS WHOSE NAME THE PROVINCE'S LAYER BREAKS, as the park's own page on
#: bcparks.ca writes them (read 2026-12-24): a letter the layer could not store ("Ts'il?os"), an accent it dropped, a second name it cut off
#: at 50 characters. Keyed by the layer's name after the steps below, in lower case.
PARK_NAMES = {
    "ts'il?os park": "Ts’ilʔos Park",
    "ta ch'ila park (boya lake park)": "Tā Ch’ilā Park (Boya Lake Park)",
    "hathayim marine park (von donop marine park)": "Háthayim Marine Park (Von Donop Marine Park)",
    "khutzeymateen park (khutzeymateen/k'tzim-a-)":
        "Khutzeymateen Park (Khutzeymateen/K’tzim-a-deen Grizzly Sanctuary)",
    # its second name is cut off inside "Protected Area", the first name's own words: they are not said twice
    "dune za keyih protected area (frog-gataga p)": "Dune Za Keyih Protected Area (Frog-Gataga)",
}
#: (T1647) THE RESERVES WHOSE NAME THE FEDERAL LAYER BREAKS: it holds a "?" where it lost the glottal stop. Only that letter
#: is put back, written "ʔ" as in "Ts’ilʔos"; no page with the nation's own spelling was found (2026-12-26). Keyed as `PARK_NAMES`.
RESERVE_NAMES = {"che? tl'uk deh": "Cheʔ Tl'uk Deh", "aje? salaa deh": "Ajeʔ Salaa Deh"}
#: The layer's second name of a park, whole or cut off: "… Park [A.K.A. Indian Arm Park]" is "… Park (Indian Arm Park)".
_AKA = re.compile(r"\s*[\[(]\s*a\.k\.a\.?\s*([^\])]*)[\])]?\s*$", re.I)
#: "swiws PARK", "Nism̓aakqin PARK": a name in its own small letters keeps them, and its last word is "Park".
_PARK = re.compile(r"\bPARK$")
#: What no shown name holds: a "?" where a letter was lost, a square bracket of the source's notes.
_BROKEN = re.compile(r"[?\[\]]")


_SPACES = re.compile(r"\s+")


def _as_written(name: str) -> str:
    """(T1921) A cased area name as B.C. Parks writes it: its second name in round brackets (`_AKA`), "Park" (`_PARK`), and the names the layer
    breaks (`PARK_NAMES`; a reserve's: `RESERVE_NAMES`)."""
    name = _PARK.sub("Park", _AKA.sub(lambda m: f" ({m[1].strip()})", name))
    return (PARK_NAMES | RESERVE_NAMES).get(name.lower(), name)


def area_display(name: str) -> str:
    """An area's name as a reader sees it — THE ONE AREA DISPLAY NAME (T679 #4): the admin tile
    layers carry it as `name` (the map label), the bundle's access rows read that tile name and the
    boundary labels call this, so the map and the card cannot differ. No OpenStreetMap id, no word
    cut off by the source layer's 50-character limit ("… ECOLOGICAL RESER"), whitespace runs as one
    space (as `tiles.names.display`), then `display_case` and a park's name as B.C. Parks writes it (`_as_written`).
    Idempotent."""
    name = _SPACES.sub(" ", _OSM_ID.sub("", name or "")).strip()
    head, _, last = name.rpartition(" ")
    if head and last in _CUT_OFF:
        name = f"{head} {_CUT_OFF[last]}"
    return _as_written(display_case(name))


def case_core_names(con) -> list[tuple[str, str, str]]:
    """(T941) THE RELEASE'S CORE `item.name` AS THE WATER PAGE SHOWS IT: `display_case` (the one caser) of the
    registry's name, so a search row and an exit / continuation's water name read "Kitwanga Mill Pond", never
    "KITWANGA MILL POND". Cased HERE, on the core file's copy, never in the registry (the matchers key a name as its
    source gives it) nor in the bundle (the export keeps that spelling as `official_name`). The search key does not
    move: `name_key` is re-stored for the new name (`stored_key`) and a name whose key would change is refused, so
    search finds the same waters by the stored spelling. The water's `name_source` row (keyed by the shown name, read
    as `name_source.name = item.name`) follows its name. Returns [(item_id, before, after)], sorted."""
    from pipeline.common.search_key import search_key, stored_key
    moved = []
    for item_id, name in con.execute("SELECT item_id, name FROM item WHERE name <> '' ORDER BY item_id").fetchall():
        shown = display_case(name)
        if shown == name:
            continue
        # (T2132) the one key that moves: the space a source lost ("HelenaLake"), so that typing the name finds it
        if search_key(shown) != search_key(name) and search_key(shown).replace(" ", "") != search_key(name).replace(" ", ""):
            raise ValueError(f"case_core_names: casing {name!r} would change its search key ({item_id})")
        moved.append((item_id, name, shown))
    con.executemany("UPDATE item SET name = ?, name_key = ? WHERE item_id = ?",
                    [(shown, stored_key(shown), i) for i, _, shown in moved])
    if con.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'name_source'").fetchone():
        # (LF, review of T941) an item may already hold a row under the shown spelling (an alias that is the name
        # re-cased): the moving row would hit the (item_id, name) key. The name's own row is the one that says where
        # the shown name came from, so it takes the key and the other row goes — only where the name's own row exists
        con.executemany("DELETE FROM name_source WHERE item_id = ? AND name = ? AND EXISTS "
                        "(SELECT 1 FROM name_source o WHERE o.item_id = ? AND o.name = ?)",
                        [(i, shown, i, name) for i, name, shown in moved])
        con.executemany("UPDATE name_source SET name = ? WHERE item_id = ? AND name = ?",
                        [(shown, i, name) for i, name, shown in moved])
    return moved


def area_name_uncleaned(name: str) -> bool:
    """Whether a shown area name skipped `area_display`: its OpenStreetMap id still on, or the
    source's cut-off last word not restored; or (T1921) holds a "?" or a square bracket: a letter the source lost, for which
    `PARK_NAMES` or `RESERVE_NAMES` needs the real name. The tile export and the access rows refuse one."""
    return bool(_OSM_ID.search(name or "") or _BROKEN.search(name or "")) or (name or "").rpartition(" ")[2] in _CUT_OFF


def mend_mixed(name: str) -> str:
    """(T2132, owner 2026-12-29) A name with lower-case letters whose source spoiled it: "HelenaLake" is Helena Lake, "Cat'S Eye" Cat's Eye,
    "Sw Denison" SW Denison, "Mccrae" McCrae. "MacKenzieLake" is MacKenzie Lake; "MacLake" and any other name stay as they are."""
    name = _GLUED.sub(lambda m: _SEAM.sub(" ", m.group(0)), name)
    name = _LOW_COMPASS.sub(lambda m: m.group(0).upper(), name)
    return _LOW_MC.sub(lambda m: "Mc" + m.group(1).upper(), _LOUD_S.sub(r"\1s", name))


def display_case(name: str) -> str:
    """An ALL-CAPITALS name as a reader writes it, and every other name unchanged:
    "CLAYHURST ECOLOGICAL RESERVE" -> "Clayhurst Ecological Reserve".

    Small words stay small after the first ("Dewdney and Glide Islands"); acronyms stay capitals
    (`ACRONYMS`); a word after "-", "/", "(" or a quote starts a word ("Tsi-Ezish", "Blue/Dease
    Rivers"); "Mc" keeps its capital ("McKenny"); after an apostrophe the word goes on in lower
    case ("Field's Lease", "Arrow Lakes' Tributaries", an Indigenous "K'ómoks" or "K’ómoks") except after an
    O', D' or L' prefix ("O'Rourke Lake"), and after a ":" inside a word too ("Pekw'xe:yles"). A name with
    lower-case letters keeps them, and only its runs of two or more all-capitals words are re-cased — a book heading
    with a curator's note after it: "HART LAKE (Fort St. James)" -> "Hart Lake (Fort St. James)". A lone word of four
    letters or fewer is an acronym and stays one ("CPR")."""
    if not name or not any(c.isalpha() for c in name):
        return name
    if name != name.upper():
        return mend_mixed(_SHOUTED_RUN.sub(lambda m: display_case(m.group(0)), name))
    if len(name.split()) == 1 and len(name) <= 4:
        return name

    def one(m: re.Match) -> str:
        w, i = m.group(0), m.start()
        prev = name[i - 1] if i else ""
        if w in ACRONYMS:
            return w
        end = m.end()
        nxt = name[end] if end < len(name) else ""
        if w in _COMPASS and "-" not in (prev, nxt) and prev not in ("'", "’"):
            return w
        if prev.isdigit() and w in _ORDINAL:       # "2ND" is "2nd"
            return w.lower()
        if nxt.isdigit() or (prev.isdigit() and i >= 2 and name[i - 2].isalpha()):
            return w                                # "JAJI7EM": a digit inside a word keeps the spelling
        if prev == ":" and i >= 2 and name[i - 2].isalpha():
            return w.lower()                        # (T1647) "XWOXWELÁ:LHP": a ":" inside a word is a letter's length
        if prev and prev in "'’":                   # (T1647) the federal reserve names also write it "’" ("K’ÓMOKS")
            head = _WORD.findall(name[:i - 1])
            stem = head[-1] if head and name[:i - 1].endswith(head[-1]) else ""
            return w.capitalize() if stem in ("O", "D", "L") else w.lower()
        low = w.lower()
        if low in _SMALL and i and prev == " " and name[:i].strip():
            return low
        if low.startswith("mc") and len(w) > 2:
            return "Mc" + w[2:].capitalize()
        return w.capitalize()

    return _WORD.sub(one, name)


def words_display(words: str) -> str:
    """Lower-case WORDS (an id slug's, an area kind's: "creston valley", "national parks") as a title,
    by the one caser (`display_case`, T113) — never `str.title()`, which capitalises the small words
    and every letter after an apostrophe. A lone short word is a word here, not an acronym ("elk" ->
    "Elk"), unless `ACRONYMS` names it ("wma" -> "WMA")."""
    up = (words or "").upper()
    shown = display_case(up)
    if len(up.split()) == 1 and shown == up and up not in ACRONYMS:
        return up.capitalize()
    return shown


#: The words that say what KIND of water a name is, not which one: they never tell two names apart.
#: The plurals are NOT here — "Cameron Lakes" is the group, "South Cameron Lake" one of it.
_KIND_WORDS = frozenset({"lake", "river", "creek", "reservoir", "pond", "slough", "channel", "the",
                         "of", "and", "s"})


def _which_water(name: str, notes: bool = False) -> frozenset:
    """The words of a name that say WHICH water it is: THE name key's words (`names.key`: accents
    and case folded, apostrophes deleted), the kind words (`_KIND_WORDS`) left out, and a parenthetical
    note left out too unless `notes`."""
    s = name or ""
    while not notes:                               # nested notes: "(… Bighorn (Ram) Forest …)"
        t = re.sub(r"\([^()]*\)", " ", s)
        if t == s:
            break
        s = t
    return frozenset(w for w in name_key(s).split() if w not in _KIND_WORDS)


def row_name(name: str, display_name: str = "") -> str:
    """THE NAME A BOOK ROW IS SHOWN UNDER (owner 2026-10-22, "referring to the regs by their actual
    name"): the registry's tidy name for the row's water (`display_name`) when it names THE SAME
    water as the printed heading, else the heading's name — its parenthetical notes and an "[Includes
    Tributaries] …" tail dropped, re-cased (`display_case`).

    `display_name` is what the registry calls the water the row matched. Where that water is a GROUP
    the row is one member of, the registry name is the group's: Haynes, Hydraulic and Minnow lakes
    all read "McCulloch Reservoir", South Cameron "Cameron Lakes", Peckhams "Norbury Lakes", Chuchi
    "Nation Lakes" — the reader was told a row is the group's when the book prints it as the
    member's own. SAME WATER = the same `_which_water` words ("Big Lake" for "Big Lake (approx. 10 km
    west of 100 Mile House)"), or fewer of them (a row printed for two waters named by its main one:
    "Chilliwack River" for "CHILLIWACK / Vedder Rivers …"; "Buttle Lake" for "Buttle Lake's
    Tributaries"), or a lake part's authored name ("Kootenay Lake — Main Body"), or the heading's
    words plus only words of the heading's own note
    ("Williston Lake — Zone A" for "Williston Lake (in Zone A) (includes …)"): that tidier spelling is
    kept. Every other row is shown under the book's heading — "Haynes Lake", "South Cameron Lake",
    "Lonzo Creek" (whose registry name, "Marshall Creek", is its pointer row's). The book's quotes round
    an unofficial name are not kept (T80, T56 review): '"DIANA" CREEK' is shown as Diana Creek, as
    `rules.see_name` and search read it."""
    if not display_name:
        return name.replace('"', "")
    if " — " in display_name:
        # a LAKE PART's authored name ("Kootenay Lake — Main Body", "Shannon Lake — proper"): the part the row is
        # about, named by its curator, never a group's
        return display_name
    d, h = _which_water(display_name), _which_water(name)
    if d <= h or (h <= d <= _which_water(name, notes=True)):
        return display_name
    return heading_name(name, quotes=False)


def heading_name(name: str, quotes: bool = True) -> str:
    """A book heading's NAME, re-cased, without its notes: "NORBURY (Garbutt) LAKE" is Norbury Lake (what Garbutt's
    row says: "See Norbury Lake"), "CHILLIWACK / Vedder Rivers (does not include Sumas River) (see map on page 24)" the
    Chilliwack / Vedder Rivers. The notes stay in `full_name`. `quotes=False` drops the book's quotes round an
    unofficial name too ('"JONES" LAKE' is Jones Lake) — a name to be found by what a reader types."""
    bare = name if quotes else name.replace('"', "")
    while True:
        t = re.sub(r"\s*\([^()]*\)", "", bare)
        if t == bare:
            break
        bare = t
    # ...nor the extraction's "[Includes Tributaries]" and what follows it ("ATNARKO/Bella Coola Rivers [Includes
    # Tributaries] EXCEPT: Burnt Bridge Creek …" is the Atnarko/Bella Coola Rivers)
    bare = re.sub(r"\s*\[.*$", "", bare)
    bare = re.sub(r"\s+", " ", bare).strip() or name
    # a lone shouted word between written ones ("CHILLIWACK / Vedder Rivers") keeps no capitals
    return re.sub(r"\b[A-Z][A-Z'\-]+\b", lambda m: m.group(0) if m.group(0) in ACRONYMS else
                  ("Mc" + m.group(0)[2:].capitalize() if m.group(0).startswith("MC") else m.group(0).capitalize()),
                  display_case(bare))


def is_shouting(name: str) -> bool:
    """True when a displayed name still shouts: two or more consecutive all-capitals words of two
    or more letters that are not acronyms ("MITE LAKE", "CLAYHURST ECOLOGICAL RESERVE boundary").
    "CNR bridge", "CFB Comox" and "Creston Valley … (CVWMA) Waters" do not. A name with no
    lower-case letter at all shouts as soon as it has one such word ("BLUEY 1"), unless it is a
    lone short word `display_case` keeps as an acronym."""
    if name and name == name.upper() and display_case(name) != name:
        return True
    run = 0
    # A word is a whole run of letters AND digits: in SENĆOŦEN spelling a digit is a letter ("JAJI7EM", 7 = the
    # glottal stop), written in capitals by convention — never two shouting words, and never shouting at all.
    for w in re.findall(r"[^\W_]+(?:'[^\W_]+)?", name or ""):
        bare = w.replace("'", "")
        if any(c.isdigit() for c in bare):
            run = 0
            continue
        if len(bare) >= 2 and bare == bare.upper() and bare not in ACRONYMS:
            run += 1
            if run >= 2:
                return True
        else:
            run = 0
    return False


def _title(name: str) -> str:
    """An all-capitals name as a reader writes it: "TWEEDSMUIR PARK" -> "Tweedsmuir Park" — the
    one casing rule, `display_case`."""
    return display_case(name)


#: A CURATED LABEL IN TWO PARTS, "<place> — <what>": "Kitimat Hatchery outfall — d/s sign". Read
#: aloud in a run ("from the mouth up to the Kitimat Hatchery outfall — downstream sign, and from
#: the Kitimat Hatchery outfall — upstream sign") the place repeats and the dash reads as a pause
#: (UI consumer's report, 2026-10-03). `cut_name` says it as one phrase, the thing first.
_TWO_PART = re.compile(r"^(?P<place>.+?)\s+—\s+(?P<what>.+)$")
#: The curator's shorthand for a direction, spelled out as the book spells it.
_DIRECTION = ((re.compile(r"\bd/s\b"), "downstream"), (re.compile(r"\bu/s\b"), "upstream"))


def cut_name(label: str) -> str:
    """A curated cut-point label as a reader says it. "<place> — <what>" becomes "<what> at
    <place>" — "Kitimat Hatchery outfall — d/s sign" is "downstream sign at the Kitimat Hatchery
    outfall": the direction spelled out, and "the" before a place named by a common noun (its last
    word in lower case: "outfall", "bridge"), never before a proper name ("Maple Street"). Any
    other label — and a part's name, "Kootenay Lake — Main Body", whose second half is a proper
    name — is returned as it is. ONE function, read by the split table (`spans.split_rows`)
    and by a rule's place (`PlaceNamer.point`), so a run and a label name a cut alike."""
    m = _TWO_PART.match(label or "")
    if not m or not m["what"][:1].islower():
        # "Kootenay Lake — Main Body" is a lake PART's name, not a thing at a place: only a
        # marker named by a common noun ("d/s sign", "u/s sign") is said "at" its place.
        return label
    place, what = m["place"].strip(), m["what"].strip()
    for pat, word in _DIRECTION:
        what = pat.sub(word, what)
    words = place.split()
    if not place.lower().startswith("the ") and words and words[-1][:1].islower():
        place = f"the {place}"
    return f"{what} at {place}"


def area_boundary_name(area: str) -> tuple[str, str | None]:
    """(the name a reader sees, the source spelling when it differs) for an AREA's boundary cut,
    without " boundary". An area named "<water> — <zone>" ("Fraser River — Landstrom Bar sign
    zone") is on that water, so the cut says the zone alone ("Landstrom Bar sign zone") — said in
    a run on the Fraser, "from the Fraser River — Landstrom Bar sign zone boundary" repeats the
    river (UI consumer's report, 2026-10-03)."""
    shown = area_display(area)
    two = _TWO_PART.match(shown)
    if two:
        shown = two["what"]
    return shown, (area if shown != area else None)


#: "<what> at <place>" — two cut-points at one place say the place once (`_between`).
_AT_PLACE = re.compile(r"^(?P<what>.+?) at (?P<place>.+)$")


def _named(label: str, bid: str) -> bool:
    return bool(label) and label != bid and not _GAUGE_LABEL.match(label) \
        and not _NO_NAME.match(label) and not _SHORTHAND.search(label)


def _bare(name: str) -> str:
    """A place's name for comparison: "the cascade falls" and "cascade falls" are one place."""
    return re.sub(r"^the\s+", "", name.strip(), flags=re.I).lower()


def _between(a: str, b: str) -> str:
    """Two cut-points: "between A and B" — or, when both are offsets from ONE place, the place said
    once ("from Dickson Falls to 30 m downstream", not "between Dickson Falls and Dickson Falls
    (30 m downstream)")."""
    ma, mb = _OFFSET.match(a) or _OFFSET_OF.match(a), _OFFSET.match(b) or _OFFSET_OF.match(b)
    base_a, off_a = (ma["base"], ma["off"]) if ma else (a, None)
    base_b, off_b = (mb["base"], mb["off"]) if mb else (b, None)
    if _bare(base_a) == _bare(base_b) and (off_a or off_b):
        if off_a and off_b:
            return f"from {off_a} to {off_b} of {base_a}"
        return f"from {base_a} to {off_a or off_b}"
    pa, pb = _AT_PLACE.match(a), _AT_PLACE.match(b)
    if pa and pb and _bare(pa["place"]) == _bare(pb["place"]) \
            and _bare(pa["what"]) != _bare(pb["what"]):
        # TWO THINGS AT ONE PLACE say the place once: "between the downstream sign and the
        # upstream sign at the Kitimat Hatchery outfall" (`cut_name`).
        return f"between the {_bare(pa['what'])} and the {_bare(pb['what'])} at {pa['place']}"
    return f"between {a} and {b}"


#: False = the mutation pin: a place is named without the row's own water beside it (`PlaceNamer.__call__`, T2209)
A_ROWS_OWN_WATER_IS_NOT_LEFT_OUT = True


def _off_the_row(x: dict, matched) -> bool:
    """Whether the extent names a water the row does not hold."""
    return bool(set(x.get("item_ids") or ([x["item_id"]] if x.get("item_id") else ())) - set(matched))


class PlaceNamer:
    """`namer(extents, matched=()) -> str | None`: the place a rule's extents draw, or `None` when
    they draw none worth naming (the whole of the entry's own water, a region) or cannot be named
    in the book's words.

    `registry` maps item id -> an item with `.name` and `.boundaries` (each with `.id`, `.label`,
    `.kind`, `.aliases`), as `pipeline.atlas.registry.load_registry` returns it; `split_labels`
    maps a curated split id to its label (`splits.json`)."""

    def __init__(self, registry, split_labels: dict[str, str] | None = None,
                 area_names: dict[str, str] | None = None):
        self.registry = registry
        self.split_labels = dict(split_labels or {})
        #: {area id: its printed name} from the atlas's `area_catalog.gpkg` (`area_names`). A
        #: registry area's `name` is its own id, so without these no area could be named and
        #: "No Fishing within Garibaldi Park" read "No fishing".
        self.area_names = dict(area_names or {})
        self.by_id: dict[str, list[tuple[str, object]]] = {}
        self.by_alias: dict[str, list[tuple[str, object]]] = {}
        for iid, it in registry.items():
            for b in getattr(it, "boundaries", None) or ():
                self.by_id.setdefault(b.id, []).append((iid, b))
                for a in b.answers_to()[1:]:      # `RegistryBoundary.answers_to`, T125 item 3
                    self.by_alias.setdefault(a, []).append((iid, b))
        #: (split id, why) for every cut-point that could not be named — for the build's report.
        self.unnamed: set[tuple[str, str]] = set()

    # ------------------------------------------------------------------ points
    def point(self, sid: str, scope: list[str]) -> tuple[str | None, str | None]:
        """(the cut-point in words, the item it lies on) — words `None` when it has no book name."""
        cands = self.by_id.get(sid) or self.by_alias.get(sid) or []
        if scope:
            cands = [c for c in cands if c[0] in scope] or cands
        if not cands:
            self.unnamed.add((sid, "not a cut-point in this atlas"))
            return None, None
        iid, b = cands[0]
        labels = [b.label] + [self.split_labels.get(a, "") for a in b.answers_to()[1:]]
        if sid != b.id:
            labels.append(self.split_labels.get(b.id, ""))
        labels = [cut_name(x) for x in labels]
        name = next((x for x in labels if _named(x, b.id)), None)
        if name is None:
            self.unnamed.add((sid, f"no book name (atlas label {b.label!r})"))
            return None, iid
        kind = str(getattr(b, "kind", "") or "")
        if kind == "confluence" or "→" in name:
            # "Morrison Creek → Puntledge River (100 m downstream)" keeps its offset, said as the book prints it
            # (T801 item 4, the Skeena's weekend zone (b): "1.5 km upstream of Zymoetz River confluence", not "the
            # Zymoetz River confluence (1500 m upstream)"); any other tail stays a tail
            tail = re.search(r"\s*(\([^()]*\))\s*$", name)
            conf = f"the {name.split('→')[0].strip()} confluence"
            bare = _BARE_OFFSET.match(tail.group(1)) if tail else None
            name = (f"{_distance(int(bare['n'].replace(',', '')))} {bare['dir']} of {conf}" if bare
                    else conf + (f" {tail.group(1)}" if tail else ""))
        return _title(name), iid

    # ------------------------------------------------------------------ one extent
    def _item(self, iid: str) -> str | None:
        it = self.registry.get(iid)
        # " — " separates a label's parts, so a part-lake's name reads "Kootenay Lake, Main Body".
        return (_title(it.name).replace(" — ", ", ")
                if it is not None and getattr(it, "name", "") else None)

    def _area(self, aid: str) -> str | None:
        key = area_key(aid)
        if key.startswith("area:region:"):
            return None
        if key.startswith("area:basin:"):
            # A WATERSHED BY FWA CODE is named for its river ("Williams Lake River watershed"),
            # from the one table that names basins; an unnamed one names no place.
            from pipeline.atlas.registry.basins import basin_name
            name = basin_name(key)
            return _title(name) if name else None
        it = self.registry.get(key)
        name = getattr(it, "name", "") if it is not None else ""
        if not name or name == key:
            name = self.area_names.get(key, "")
            if not name:
                return None
            # a catalogue id in brackets is not part of the name ("… Research Forest
            # [1166294466]"), and " — " separates a label's parts, as in `_item`
            name = re.sub(r"\s*\[\d+\]$", "", name).replace(" — ", ", ")
            if key.startswith("area:watershed:"):
                name = f"{name} watershed"
        return _as_written(_title(name))

    def extent(self, x: dict, matched: tuple[str, ...]) -> str | None | bool:
        """The place one extent draws: words, `False` when it draws nothing to name (the entry's
        own water, a region), or `None` when it draws a place this cannot name."""
        op = x.get("op")
        scope = list(x.get("item_ids") or ([x["item_id"]] if x.get("item_id") else []))
        other = [i for i in scope if i not in matched]
        on = None
        if other:
            names = [self._item(i) for i in other]
            if any(n is None for n in names):
                return None
            on = " and ".join(names)
        if op == "whole":
            place = on or False
        elif op == "steelhead_waters":
            # THE BOOK'S STEELHEAD WATERS (`reach.steelhead`) — the reach builder's set, no one water
            place = "known steelhead waters"
        elif op == "within":
            if x.get("area_id"):
                aid = str(x["area_id"])
                if aid.startswith(("area:region:", "region:")):
                    return on or False
                area = self._area(aid)
                if area is None:
                    return None
                # a watershed IS a place ("Williams Lake River watershed"); anything else is
                # a place the water is within
                area = area if aid.startswith("area:basin:") else f"within {area}"
                place = (f"{on}, " if on else "") + area
            elif x.get("area_kind"):
                words = _AREA_KIND_WORDS.get(str(x["area_kind"]))
                if x["area_kind"] == "region":
                    return on or False
                if words is None:
                    return None
                place = (f"{on}, " if on else "") + f"in {words}"
            else:
                return None
        elif op in ("upstream_of", "downstream_of", "between"):
            pts = [self.point(s, scope or list(matched)) for s in (x.get("splits") or [])]
            if not pts or any(w is None for w, _ in pts):
                return None
            words = [w for w, _ in pts]
            if op == "between" and len(words) == 2 and words[0].lower() == words[1].lower():
                # Two cut-points under one name ("CNR bridge" and "CNR bridge") draw a reach the
                # words cannot tell apart; the book's own `extent_text` says it better.
                return None
            where = (_between(words[0], words[1]) if op == "between" and len(words) == 2
                     else f"{op.replace('_', ' ')} {words[0]}")
            if not on and not matched:
                # A zone rule names no water of its own; say which water the cut is on.
                on = " and ".join(sorted({n for _, i in pts if i for n in [self._item(i)] if n}))
            if x.get("watershed"):
                # A PART OF A WATERSHED (`Extent.watershed`) is the river's watershed on that side,
                # not the river: "Fraser River watershed, upstream of Williams Lake River".
                river = on or " and ".join(n for n in (self._item(i) for i in (scope or matched))
                                           if n)
                if not river:
                    return None
                on = f"{river} watershed"
            place = f"{on}, {where}" if on else where
        else:
            return None
        if x.get("within_area"):
            # THE WATER'S OWN WHOLE, WITHIN AN AREA, IS A PLACE: "No Fishing within Garibaldi
            # Park" drew nothing to name before the area, and its label read "No fishing".
            area = self._area(str(x["within_area"]))
            if area:
                place = f"{place}, within {area}" if place else f"within {area}"
        return place

    def __call__(self, extents, matched=()) -> str | None:
        got = [self.extent(x, tuple(matched)) for x in extents or [] if isinstance(x, dict)]
        if not got or any(g is None for g in got):
            return None
        # (T2209) THE ROW'S OWN WHOLE WATER BESIDE ANOTHER PLACE: naming the other one alone says the rule holds only there
        # ("No powered boats — Nemes Oxbow and Lougheed Oxbow", the Okanagan River's own row). No place is named. A place ON the
        # row's own water stays ("downstream of Seton Lake", whose row holds the Seton Canal whole and the river below the lake).
        if A_ROWS_OWN_WATER_IS_NOT_LEFT_OUT and any(g is False for g in got) and any(
                g and _off_the_row(x, matched) for g, x in zip(got, (x for x in extents if isinstance(x, dict)))):
            return None
        words = list(dict.fromkeys(g for g in got if g))
        if not words:
            return None
        # SEVERAL WHOLE WATERS read as one list ("Comox Lake, Cowichan Lake and Horne Lake");
        # anything else is a union of places, one per extent.
        if len(words) > 1 and all(isinstance(x, dict) and x.get("op") == "whole"
                                  and not x.get("within_area") for x in extents):
            return ", ".join(words[:-1]) + " and " + words[-1]
        return "; ".join(words)

    def for_entry(self, matched):
        """`place_of` for one entry's rules."""
        m = tuple(matched or ())
        return lambda extents: self(extents, m)


def area_names(build_dir) -> dict[str, str]:
    """{area id: name} from a build's `area_catalog.gpkg` — the names the atlas gave its areas.
    Read as plain SQLite (no geometry). A build without the catalogue is an error (P2)."""
    import sqlite3
    from pathlib import Path
    p = Path(build_dir) / "area_catalog.gpkg"
    if not p.exists():
        raise FileNotFoundError(f"{p} not found — an atlas build writes it")
    con = sqlite3.connect(f"file:{p}?mode=ro", uri=True)
    try:
        return {a: n for a, n in con.execute("select area_id, name from areas") if a and n}
    finally:
        con.close()


def split_labels(splits_json: dict) -> dict[str, str]:
    """{split id: label} from `splits.json` — for the REVIEW APP, which names cuts as a curator
    edits the file. The bundle reads the atlas's copy instead (`resolved_labels`)."""
    return {s["id"]: s.get("label") or "" for w in splits_json.get("waterbodies") or []
            for s in w.get("splits") or [] if s.get("id")}


def resolved_labels(build_dir) -> dict[str, str]:
    """{split id: its book label} for every CURATED cut the atlas resolved, from the build's
    `splits.resolved.json` (`source: "curated"` rows — the label is the curated one, carried by the
    sectionizer). The same dict `split_labels` makes from the curated file, read from the atlas so
    the bundle names a cut as the atlas that cut it did. REFUSED when no row carries `source`: the
    atlas predates the field (`python -m pipeline.atlas.sidecars`)."""
    import json
    from pathlib import Path
    p = Path(build_dir) / "splits.resolved.json"
    if not p.exists():
        raise SystemExit(f"place names: no {p} — the bundle cannot name the cuts without the "
                         f"atlas's resolved splits")
    rows = json.loads(p.read_text(encoding="utf-8"))
    if rows and not any("source" in r for r in rows):
        raise SystemExit(f"place names: {p} carries no `source` — the atlas predates it; write the "
                         f"sidecars (`python -m pipeline.atlas.sidecars --build {build_dir}`)")
    out: dict[str, str] = {}
    for r in rows:
        if r.get("source") == "curated":
            out.setdefault(r["split_id"], r.get("label") or "")
    return out
