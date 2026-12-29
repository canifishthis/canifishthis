"""T113 — ONE NAME CASER. A water's or place's name is cased for display by
`pipeline.deliver.bundle.place_names.display_case` and by nothing else, so the map label (tiles) and
the card (the export's `waters[].name`) are the same words for the same item."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from pipeline.deliver.bundle.place_names import display_case, is_shouting, words_display
from pipeline.deliver.tiles.names import display

DELIVER = Path(__file__).resolve().parents[1] / "deliver"
#: The one module allowed to call `str.title()` / `str.capitalize()`: the caser itself.
CASER = DELIVER / "bundle" / "place_names.py"


@pytest.mark.parametrize("raw, shown", [
    ("O'ROURKE LAKE", "O'Rourke Lake"),
    ("MCDONALD CREEK PARK", "McDonald Creek Park"),
    ("#14A", "#14A"),
    ('"MOSS POTHOLE" LAKES', '"Moss Pothole" Lakes'),
    ("HART LAKE (Fort St. James)", "Hart Lake (Fort St. James)"),
    ("McArthur Island Slough", "McArthur Island Slough"),
    ("Sts'a'í:les / Sts'ailes", "Sts'a'í:les / Sts'ailes"),
    ("  EAST   WHITE RIVER ", "East White River"),
])
def test_the_map_label_is_the_card_name(raw, shown):
    """The tile's `display` is `display_case` (whitespace aside) — the function the export cases the
    card's name with — so label == card for every registry name, by construction."""
    assert display(raw) == shown
    assert display(raw) == display_case(" ".join(raw.split()))
    assert not is_shouting(display(raw))


def test_words_display_is_the_caser_not_str_title():
    assert words_display("lake of the woods") == "Lake of the Woods"     # .title(): "Of The"
    assert words_display("elk") == "Elk"                                 # a lone word, not an acronym
    assert words_display("wma") == "WMA"


def test_no_other_deliver_module_title_cases_a_name():
    """The pin: `.title()` / `.capitalize()` appear in `pipeline/deliver` only inside the caser."""
    pat = re.compile(r"\.(title|capitalize)\(\)")
    offenders = [f"{p.relative_to(DELIVER)}:{n}" for p in sorted(DELIVER.rglob("*.py")) if p != CASER
                 for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1)
                 if pat.search(line.split("#", 1)[0])]
    assert not offenders, f"a second name caser: {offenders} — use place_names.display_case"


def test_a_shouting_tile_name_fails_the_export(tmp_path, monkeypatch):
    """Mutation: a name that reaches a tile without `display` (here, written raw) stops the export."""
    from pipeline.deliver.tiles import export
    from pipeline.deliver.tiles.layers import BY_NAME

    write, close = export._writer(tmp_path, BY_NAME["lake"])
    write({"type": "Point", "coordinates": [0, 0]}, {"section_id": 1, "name": "O'ROURKE LAKE"}, 4)
    with pytest.raises(SystemExit, match="capitals"):
        close()
    write, close = export._writer(tmp_path, BY_NAME["lake"])
    write({"type": "Point", "coordinates": [0, 0]}, {"section_id": 1, "name": display("O'ROURKE LAKE")}, 4)
    assert close() == 1


def test_a_digit_inside_a_word_is_a_letter_not_a_break():
    # SENĆOŦEN spelling (T113 tiles guard, 2026-10-25): "JAJI7EM" is one word written in capitals by convention.
    from pipeline.deliver.bundle.place_names import is_shouting
    assert not is_shouting("JAJI7EM and Kw'ulh Marine Park [a.k.a Sandy Island")
    assert is_shouting("MITE LAKE") and is_shouting("BLUEY 1")


def test_ordinals_lower_and_digit_inside_a_word_kept():
    from pipeline.deliver.bundle.place_names import display_case
    assert display_case("BLACK CREEK 2ND") == "Black Creek 2nd"
    assert display_case("JAJI7EM") == "JAJI7EM"
    assert display_case("LOT #14A") == "Lot #14A"


# ── T679 #4: ONE AREA DISPLAY NAME ──────────────────────────────────────────────────────────────────────────────────
# An area's name is cleaned once, by `place_names.area_display`; the admin tile layers carry that name, and the bundle's
# access rows read it off the tiles (never cleaning again), so the map label and the card are one value.

@pytest.mark.parametrize("raw, shown", [
    ("CFB Comox [12332677]", "CFB Comox"),
    ("HMCS Quadra - Cadet Summer Training Centre [1673575]", "HMCS Quadra - Cadet Summer Training Centre"),
    ("VLADIMIR J. KRAJINA (PORT CHANAL) ECOLOGICAL RESER", "Vladimir J. Krajina (Port Chanal) Ecological Reserve"),
    ("SHUSWAP LAKE MARINE PARK -  BUGHOUSE BAY SITE", "Shuswap Lake Marine Park - Bughouse Bay Site"),
    ("Capilano 5", "Capilano 5"),
    # (T1647) the federal map's reserve names: all capitals, "’" for "'", a ":" inside a Halkomelem word
    ("KAMLOOPS 1", "Kamloops 1"),
    ("BLACKWATER INDIAN RESERVE NO. 1", "Blackwater Indian Reserve No. 1"),
    ("SALMON RIVER 1 (K’ÓMOKS)", "Salmon River 1 (K’ómoks)"),
    ("NZAW’T INDIAN RESERVE NO. 4A", "Nzaw’t Indian Reserve No. 4A"),
    ("PEKW'XE:YLES (PECKQUAYLIS) INDIAN RESERVE", "Pekw'xe:yles (Peckquaylis) Indian Reserve"),
    ("CHE? TL'UK DEH", "Cheʔ Tl'uk Deh"),                    # its source lost the glottal stop, as in "Ts'il?os"
    ("AJE? SALAA DEH", "Ajeʔ Salaa Deh"),
    # T1921: as B.C. Parks writes it
    ("TS'IL?OS PARK", "Ts’ilʔos Park"),
    ("TA CH'ILA PARK [A.K.A. BOYA LAKE PARK]", "Tā Ch’ilā Park (Boya Lake Park)"),
    ("HATHAYIM MARINE PARK [A.K.A. VON DONOP MARINE PARK", "Háthayim Marine Park (Von Donop Marine Park)"),
    ("KHUTZEYMATEEN PARK [A.K.A. KHUTZEYMATEEN/K'TZIM-A-", "Khutzeymateen Park (Khutzeymateen/K’tzim-a-deen Grizzly Sanctuary)"),
    ("SAY NUTH KHAW YUM PARK [A.K.A. INDIAN ARM PARK]", "Say Nuth Khaw Yum Park (Indian Arm Park)"),
    ("DUNE ZA KEYIH PARK [A.K.A. FROG-GATAGA PARK]", "Dune Za Keyih Park (Frog-Gataga Park)"),
    ("DUNE ZA KEYIH PROTECTED AREA (A.K.A. FROG-GATAGA P", "Dune Za Keyih Protected Area (Frog-Gataga)"),
    ("swiws PARK", "swiws Park"),
])
def test_an_area_name_is_cleaned_by_one_function(raw, shown):
    from pipeline.deliver.bundle.place_names import area_display, area_name_uncleaned
    assert area_display(raw) == shown
    assert area_display(area_display(raw)) == shown          # cleaning a clean name changes nothing
    assert not area_name_uncleaned(shown)


def test_a_rules_place_says_the_same_park_name():
    """T1921 (review): "within Ts’ilʔos Park" in a rule's place label, never the layer's "Ts'il?Os"."""
    from types import SimpleNamespace
    from pipeline.deliver.bundle.place_names import PlaceNamer
    me = SimpleNamespace(registry={}, area_names={"area:park:tsil_os_park": "TS'IL?OS PARK"})
    assert PlaceNamer._area(me, "area:park:tsil_os_park") == "Ts’ilʔos Park"


@pytest.mark.parametrize("shown", ["S?ec Park", "Ts'il?Os Park", "Green Park [A.K.A. Blue Park", "Green Park]"])
def test_a_name_its_source_broke_stops_the_build(shown):
    """T1921: a "?" or a square bracket in a shown name is refused by name, in the map's areas and in `display.areas`."""
    import sqlite3
    from pipeline.deliver.answers.place.facts import check_part_place
    from pipeline.deliver.bundle.place_names import area_name_uncleaned
    assert area_name_uncleaned(shown)
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE part (item_ord, part_ix)")
    assert check_part_place(con, [], {"area:park:x": {"kind": "provincial_park", "long": shown, "short": "Green Park"}}) == [
        f"area_name: area:park:x is shown as {shown!r}, a name its source broke (`place_names.PARK_NAMES`, T1921)"]
    assert check_part_place(con, [], {"area:park:x": {"kind": "provincial_park", "long": "Green Park", "short": "Green Park"}}) == []


@pytest.mark.parametrize("name", ["CFB Comox [12332677]", "Vladimir J. Krajina (Port Chanal) Ecological Reser"])
def test_an_uncleaned_area_tile_name_fails_the_export(tmp_path, name):
    """Mutation: an admin feature whose `name` did not go through `area_display` (its OpenStreetMap id still on, or the
    source's cut-off word) stops the tile export; the cleaned name passes."""
    from pipeline.deliver.bundle.place_names import area_display
    from pipeline.deliver.tiles import export
    from pipeline.deliver.tiles.layers import BY_NAME

    spec = BY_NAME["no_access"]
    write, close = export._writer(tmp_path, spec)
    write({"type": "Point", "coordinates": [0, 0]}, {"area_id": name, "name": name, "kind": "closed"}, 4)
    with pytest.raises(SystemExit, match="area_display"):
        close()
    write, close = export._writer(tmp_path, spec)
    write({"type": "Point", "coordinates": [0, 0]}, {"area_id": name, "name": area_display(name), "kind": "closed"}, 4)
    assert close() == 1


def test_no_second_area_name_cleaner():
    """The pin: the OpenStreetMap-id pattern is spelled in `pipeline/deliver` only inside `place_names` (the bundle's
    access rows had their own copy, `access.display_name`, which also missed the cut-off word)."""
    pat = re.compile(r"\\\[\\d\+\\\]")
    offenders = [f"{p.relative_to(DELIVER)}:{n}" for p in sorted(DELIVER.rglob("*.py")) if p != CASER
                 for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1) if pat.search(line)]
    assert not offenders, f"a second area-name cleaner: {offenders} — use place_names.area_display"


@pytest.mark.parametrize("raw, shown", [
    ("HelenaLake", "Helena Lake"), ("CoxCreek", "Cox Creek"), ("OgLake", "Og Lake"), ("FourteenMileLake", "Fourteen Mile Lake"),
    ("MacKenzieLake", "MacKenzie Lake"), ("McLake", "McLake"), ("MacLake", "MacLake"), ("Beaver Creek BioPond North", "Beaver Creek BioPond North"),
    ("Cat'S Eye", "Cat's Eye"), ("Kentucky Ne Pothole", "Kentucky NE Pothole"), ("Collier Lower (Nw)", "Collier Lower (NW)"),
    ("SW DENISON (UPPER)", "SW Denison (Upper)"), ("CLARK 2 (SE) LOWER LAKE", "Clark 2 (SE) Lower Lake"),
    ("Mccrae", "McCrae"), ("Mckay Creek", "McKay Creek"),
    ("SE-AISH", "Se-Aish"), ("Se-Aish", "Se-Aish"), ("McArthur Lake", "McArthur Lake"),       # no compass, nothing to mend
])
def test_a_name_its_source_spoiled_is_mended(raw, shown):
    """(T2132) About 20 waters were shown as "HelenaLake", "Cat'S Eye", "Sw Denison"."""
    assert display_case(raw) == shown == display(raw)
    assert display_case(shown) == shown


def test_a_mended_name_is_found_as_it_reads():
    """(T2132) The search key moves with the space put back, and with nothing else."""
    import sqlite3
    from pipeline.deliver.bundle import place_names as P
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE item (item_id TEXT, name TEXT, name_key TEXT)")
    con.executemany("INSERT INTO item VALUES (?, ?, NULL)", [("a", "HelenaLake"), ("b", "Mccrae"), ("c", "Mabel Lake")])
    assert P.case_core_names(con) == [("a", "HelenaLake", "Helena Lake"), ("b", "Mccrae", "McCrae")]
