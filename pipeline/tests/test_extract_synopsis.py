import pytest
import pdfplumber
import os
import sys

from pipeline.common.curated import SOURCE

pytestmark = pytest.mark.slow

# Import the main class from v2 extraction package
from pipeline.regs.extraction.extract_synopsis import FishingSynopsisParser

# --- CONFIGURATION ---
# The configured path, not a literal: this read `data/fishing_synopsis.pdf` after the PDF moved to
# `data/source/`, and every test here silently had nothing to open.
PDF_PATH = str(SOURCE.synopsis_pdf)


# --- HELPER ---
def raw_regs_contain(row, text):
    """
    Helper to search for text within the raw regulation t
    Returns True if 'text' is found in the raw_regs string.
    Works with both dict and dataclass row objects.
    """
    if hasattr(row, "raw_regs"):
        return text in row.raw_regs
    elif isinstance(row, dict) and "raw_regs" in row:
        return text in row["raw_regs"]
    return False


@pytest.fixture(scope="module")
def parser(tmp_path_factory):
    """Fixture to provide a class instance. Its row images go to a temp dir: the parser's default
    is `output/`, a retired directory, and a test run recreated it in the repo root.

    EACH PAGE IS PARSED ONCE (test cleanup, 2026-10-22): `extract_rows` keeps no state between
    pages and no test changes a result, yet page 17 was parsed by nine tests and page 26 by four,
    about 2.5 s each. The first parse of a page is kept for the module and handed to every test."""
    p = FishingSynopsisParser(output_dir=str(tmp_path_factory.mktemp("extraction")))
    parsed, extract = {}, p.extract_rows

    def once(raw_page, *a, **k):
        key = (raw_page.page_number, a, tuple(sorted(k.items())))
        if key not in parsed:
            parsed[key] = extract(raw_page, *a, **k)
        return parsed[key]
    p.extract_rows = once
    return p


@pytest.fixture(scope="module")
def pdf():
    if not os.path.exists(PDF_PATH):
        pytest.fail(f"PDF not found at {PDF_PATH}")
    with pdfplumber.open(PDF_PATH) as p:
        yield p


# ==========================================
#      PART 1: PDF EXTRACTION TESTS
# ==========================================

EXPECTED_FIRST_ROWS = {
    17: {"water": "COMOX LAKE", "mu": "1-6", "regs_contains": "No wild rainbow trout"},
    19: {"water": "LIZARD LAKE", "mu": "1-3", "regs_contains": "electric motor only"},
    24: {"water": "ALICE LAKE", "mu": "2-7", "regs_contains": "No powered boats"},
    25: {"water": "COQUITLAM RIVER", "mu": "2-8", "regs_contains": "Hatchery trout"},
    26: {"water": "KOKOMO LAKE", "mu": "2-5", "regs_contains": "Electric motor only"},
    28: {"water": "SQUAMISH RIVER", "regs_contains": "Bait ban"},
    60: {"water": "TATSATUA CREEK", "regs_contains": "No Fishing"},
}

EXPECTED_LAST_ROWS = {
    17: {"water": "FORBUSH LAKE", "regs_contains": "No trout over 50 cm"},
    19: {"water": "PUNTLEDGE RIVER", "mu": "1-6", "regs_contains": "Fly fishing only"},
    24: {"water": "COQUIHALLA RIVER", "mu": "2-17", "regs_contains": "steelhead"},
    25: {"water": "KLEIN LAKE", "mu": "2-5", "regs_contains": "Electric motor only"},
    26: {"water": "NANTON LAKE", "mu": "2-12", "regs_contains": "Wild trout/char"},
    28: {"water": "WOLF LAKE", "mu": "2-19", "regs_contains": "No powered boats"},
    60: {
        "water": "ZYMOETZ (Copper) RIVER",
        "mu": "6-9",
        "regs_contains": "McDonell Lake",
    },
}

EXPECTED_SYMBOLS = {
    19: [
        {"water": "OYSTER RIVER", "has": ["Stocked"]},
        {"water": "PALLANT CREEK", "has": ["Incl. Tribs", "Classified"]},
        {"water": "LIZARD LAKE", "has": ["Stocked"]},
    ],
    24: [
        {"water": "ALICE LAKE", "has": ["Stocked"]},
        {"water": "ALOUETTE RIVER", "has": ["Incl. Tribs"]},
        {"water": "ALPHA LAKE", "has": ["Stocked"]},
        {"water": "COQUIHALLA RIVER", "has": ["Incl. Tribs"]},
    ],
    28: [
        {"water": "SQUAMISH RIVER", "has": ["Incl. Tribs"]},
    ],
    60: [
        {"water": "ZYMOETZ (Copper) RIVER", "has": ["Incl. Tribs", "Classified"]},
    ],
}


@pytest.mark.parametrize("page_num, expected", EXPECTED_FIRST_ROWS.items())
def test_first_row_content(parser, pdf, page_num, expected):
    """Verify the very first data row matches expectations (No-skip logic)."""
    result = parser.extract_rows(pdf.pages[page_num - 1])
    rows = result.rows
    actual = rows[0]

    assert expected["water"] in actual.water, f"Page {page_num} first row mismatch."
    if "mu" in expected:
        assert expected["mu"] in actual.mu
    # Use helper to search raw regulation text
    assert raw_regs_contain(
        actual, expected["regs_contains"]
    ), f"Expected '{expected['regs_contains']}' in {actual.raw_regs}"


@pytest.mark.parametrize("page_num, expected", EXPECTED_LAST_ROWS.items())
def test_last_row_content(parser, pdf, page_num, expected):
    """Verify the last row of the page is captured correctly."""
    result = parser.extract_rows(pdf.pages[page_num - 1])
    rows = result.rows
    actual = rows[-1]

    assert expected["water"] in actual.water, f"Page {page_num} last row mismatch."
    if "mu" in expected:
        assert expected["mu"] in actual.mu
    # Use helper to search raw regulation text
    assert raw_regs_contain(
        actual, expected["regs_contains"]
    ), f"Expected '{expected['regs_contains']}' in {actual.raw_regs}"


@pytest.mark.parametrize("page_num, symbol_checks", EXPECTED_SYMBOLS.items())
def test_symbol_logic(parser, pdf, page_num, symbol_checks):
    """Test Stocked, Classified, and Incl. Tribs detection."""
    result = parser.extract_rows(pdf.pages[page_num - 1])
    rows = result.rows

    for check in symbol_checks:
        matching_rows = [r for r in rows if check["water"] in r.water]
        assert (
            len(matching_rows) > 0
        ), f"Could not find {check['water']} on page {page_num}"

        actual_symbols = matching_rows[0].symbols
        for sym in check["has"]:
            assert (
                sym in actual_symbols
            ), f"{check['water']} missing symbol {sym}. Got: {actual_symbols}"


def test_page_metadata_extraction(parser, pdf):
    """Test that page metadata (Region/Number) is extracted correctly."""
    # Test Page 37 (Columbia River)
    page_37 = parser.extract_rows(pdf.pages[36])
    assert page_37.metadata.page_number == 37
    assert "REGION 4 - Kootenay" in page_37.metadata.region

    # Test Page 17 (Vancouver Island)
    page_17 = parser.extract_rows(pdf.pages[16])
    assert page_17.metadata.page_number == 17
    assert "REGION 1 - Vancouver Island" in page_17.metadata.region


def test_columbia_river_multiple_mus(parser, pdf):
    """
    Test specifically for COLUMBIA RIVER on Page 37.
    It lists multiple MUs: 4-8, 4-15, 4-26, 4-34, 4-38.
    The parser must return these as a list.
    """
    # Page 37 is index 36
    page = pdf.pages[36]
    result = parser.extract_rows(page)
    rows = result.rows

    # Find the Columbia River row
    columbia = next((r for r in rows if "COLUMBIA RIVER" in r.water), None)

    assert columbia is not None, "Could not find COLUMBIA RIVER on page 37"

    # Verify 'mu' is a list
    assert isinstance(
        columbia.mu, list
    ), f"Expected list for 'mu', got {type(columbia.mu)}"

    # Verify exact MUs are present
    expected_mus = ["4-8", "4-15", "4-26", "4-34", "4-38"]

    # Check that all expected MUs are in the extracted list
    for mu in expected_mus:
        assert mu in columbia.mu, f"Missing MU {mu} in extracted list: {columbia.mu}"

    # Optional: Verify it didn't grab extra garbage
    assert len(columbia.mu) == len(
        expected_mus
    ), f"Extracted unexpected MUs. Got: {columbia.mu}, Expected: {expected_mus}"


def test_embedded_mu_in_waterbody_name(parser, pdf):
    """
    Test that MUs appearing as suffix in waterbody names are properly extracted.
    Example: "COPPER CREEK 6-12" should extract as water="COPPER CREEK", mu=["6-12"]
    """
    # Page 17 is index 16
    page = pdf.pages[16]
    result = parser.extract_rows(page)
    rows = result.rows

    # Find COPPER CREEK (should not have 6-12 in the name)
    copper = next((r for r in rows if "COPPER CREEK" in r.water), None)
    assert copper is not None, "Could not find COPPER CREEK on page 17"
    assert (
        copper.water.strip() == "COPPER CREEK"
    ), f"Expected 'COPPER CREEK', got '{copper.water}'"
    assert "6-12" in copper.mu, f"Expected MU '6-12' in {copper.mu}"
    assert (
        "6-12" not in copper.water
    ), f"MU should not be in water name: '{copper.water}'"

    # Find DEENA CREEK (should not have 6-12 in the name)
    deena = next((r for r in rows if "DEENA CREEK" in r.water), None)
    assert deena is not None, "Could not find DEENA CREEK on page 17"
    assert (
        deena.water.strip() == "DEENA CREEK"
    ), f"Expected 'DEENA CREEK', got '{deena.water}'"
    assert "6-12" in deena.mu, f"Expected MU '6-12' in {deena.mu}"
    assert "6-12" not in deena.water, f"MU should not be in water name: '{deena.water}'"


def test_management_unit_lookbehind(parser, pdf):
    """Verify that MUs in notes like '(also in M.U. 5-15)' are NOT in the MU column."""
    page = pdf.pages[16]
    result = parser.extract_rows(page)
    rows = result.rows
    elk = next(r for r in rows if "ELK RIVER" in r.water)

    # Check list membership
    assert "1-9" in elk.mu
    assert "5-15" not in elk.mu


def test_parsing_separation(parser, pdf):
    """
    Verify that raw regulation text is captured for waterbodies.
    This test now checks raw data extraction rather than parsing logic.
    """
    page = pdf.pages[16]
    result = parser.extract_rows(page)
    rows = result.rows
    copper = next(r for r in rows if "COPPER CREEK" in r.water)

    # Check that we have raw regulation text
    assert copper.raw_regs, "Expected raw regulation text for Copper Creek"

    # Check specifically for regulation content in raw text
    assert raw_regs_contain(
        copper, "Bait ban"
    ), f"Expected 'Bait ban' in raw regulations for Copper Creek"


def test_within_bbox_buffer_check(parser, pdf):
    """Specifically check for CRAIGFLOWER CREEK which fails if buffers are missing."""
    page = pdf.pages[16]
    result = parser.extract_rows(page)
    rows = result.rows
    craig = [r for r in rows if "CRAIGFLOWER" in r.water]
    assert len(craig) > 0, "CRAIGFLOWER CREEK missing. within_bbox might be too strict."
    assert "1-1" in craig[0].mu


def test_canim_river_specific_logic(parser, pdf):
    """Verify Canim River on page 31 retains bracketed notes in water body but excludes from MU."""
    page = pdf.pages[30]
    result = parser.extract_rows(page)
    rows = result.rows

    canim = next((r for r in rows if "CANIM RIVER" in r.water), None)
    assert canim is not None, "CANIM RIVER not found on page 31"

    assert "3-46" in canim.mu

    assert "5-15" not in canim.mu
    assert "(also in M.U. 5-15)" in canim.water
    assert raw_regs_contain(canim, "catch and release")


# Build expected regions for all pages in each range
EXPECTED_REGIONS = []
for page in range(16, 22):
    EXPECTED_REGIONS.append((page, "REGION 1 - Vancouver Island"))
for page in range(24, 29):
    EXPECTED_REGIONS.append((page, "REGION 2 - Lower Mainland"))
for page in range(31, 35):
    EXPECTED_REGIONS.append((page, "REGION 3 - Thompson-Nicola"))
for page in range(37, 43):
    EXPECTED_REGIONS.append((page, "REGION 4 - Kootenay"))
for page in range(49, 54):
    EXPECTED_REGIONS.append((page, "REGION 5 - Cariboo"))
for page in range(56, 61):
    EXPECTED_REGIONS.append((page, "REGION 6 - Skeena"))
for page in range(65, 68):
    EXPECTED_REGIONS.append((page, "REGION 7A - Omineca"))
for page in range(71, 73):
    EXPECTED_REGIONS.append((page, "REGION 7B - Peace"))
for page in range(75, 78):
    EXPECTED_REGIONS.append((page, "REGION 8 - Okanagan"))

# Derive list of pages with tables from EXPECTED_REGIONS
PAGES_WITH_TABLES = [page_num for page_num, _ in EXPECTED_REGIONS]


@pytest.mark.parametrize("page_num, expected_region", EXPECTED_REGIONS)
def test_region_metadata_extraction(parser, pdf, page_num, expected_region):
    """Verify that region metadata is correctly extracted for each region."""
    result = parser.extract_rows(pdf.pages[page_num - 1])
    metadata = result.metadata

    assert metadata.region is not None, f"Page {page_num}: Region is None"
    # Use exact equality to ensure we're not capturing extra text
    assert (
        metadata.region == expected_region
    ), f"Page {page_num}: Expected '{expected_region}' but got '{metadata.region}'"


@pytest.mark.parametrize("page_num", PAGES_WITH_TABLES)
def test_row_extraction_integrity(parser, pdf, page_num):
    """Verify each page returns data and filters out headers."""
    raw_page = pdf.pages[page_num - 1]
    result = parser.extract_rows(raw_page)
    rows = result.rows

    assert len(rows) > 0, f"Page {page_num}: No rows extracted."

    for row in rows:
        assert "WATER BODY" not in row.water.upper()
        # Raw data has: water, mu, raw_regs, symbols, page, image
        assert hasattr(row, "water") and hasattr(row, "mu") and hasattr(row, "raw_regs")
        assert (
            hasattr(row, "symbols") and hasattr(row, "page") and hasattr(row, "image")
        )
        assert isinstance(row.symbols, list)
        # raw_regs should be a string (not parsed yet)
        assert isinstance(
            row.raw_regs, str
        ), f"raw_regs for {row.water} is not a string"


TOTAL_PAGES = 88
EMPTY_PAGES = [
    p for p in range(1, TOTAL_PAGES + 1) if p not in PAGES_WITH_TABLES and p != 6
]


@pytest.mark.parametrize("page_num", EMPTY_PAGES)
def test_no_false_positives_on_non_table_pages(parser, pdf, page_num):
    """Verify that pages not in the known list do not return data."""
    raw_page = pdf.pages[page_num - 1]
    result = parser.extract_rows(raw_page)
    rows = result.rows
    assert len(rows) == 0, f"Page {page_num} detected rows but should be empty."


# ==========================================
#      PART 2: REGULATION PARSER TESTS
# ==========================================

# Each tuple is (description, input_str, expected_list)
# ==========================================
#      PART 2: REGULATION PARSER TESTS
# ==========================================


def test_kootenay_river_waterbody_name_cleaning(parser, pdf):
    """
    Test that KOOTENAY RIVER (upstream of Koocanusa Reservoir) on page 39
    has extra numbers removed from the waterbody name.
    The raw extracted text is "1 KOOTENAY RIVER 2 (upstream of Koocanusa Reservoir) 4 5"
    but the water name should be "KOOTENAY RIVER (upstream of Koocanusa Reservoir)".
    """
    # Page 39 is index 38
    page = pdf.pages[38]
    result = parser.extract_rows(page)
    rows = result.rows

    # Find the Kootenay River (upstream) row
    kootenay = next(
        (r for r in rows if "KOOTENAY RIVER" in r.water and "Koocanusa" in r.water),
        None,
    )

    assert (
        kootenay is not None
    ), "Could not find KOOTENAY RIVER (upstream of Koocanusa Reservoir) on page 39"

    # The water name should NOT contain standalone numbers
    # Should be: "KOOTENAY RIVER (upstream of Koocanusa Reservoir)"
    # Should NOT be: "1 KOOTENAY RIVER 2 (upstream of Koocanusa Reservoir) 4 5"
    expected_name = "KOOTENAY RIVER (upstream of Koocanusa Reservoir)"
    assert (
        kootenay.water.strip() == expected_name
    ), f"Expected '{expected_name}', got '{kootenay.water}'"

    # Verify that the MUs are correctly extracted (these should NOT be in the water name)
    expected_mus = ["4-2", "4-21", "4-22", "4-24", "4-25", "4-35"]
    for mu in expected_mus:
        assert mu in kootenay.mu, f"Missing MU {mu} in extracted list: {kootenay.mu}"

    # Verify that the regulation text is present
    assert raw_regs_contain(
        kootenay, "Bait ban all year"
    ), f"Expected 'Bait ban all year' in raw regulations for Kootenay River"
    assert raw_regs_contain(
        kootenay, "White River"
    ), f"Expected 'White River' in raw regulations for Kootenay River"


@pytest.mark.parametrize("pdf_page, printed", [
    (16, 14),    # faux-bold footer: the raw text reads "1144" — dedupe or it is 1144
    (17, 15),
    (42, 40),    # last page before the centre gloss: printed = PDF - 2
    (48, 42),    # the Region 5 chapter page, first after the gloss and its map
    (49, 43),    # after it: printed = PDF - 6
    (77, 71),
])
def test_printed_page_is_read_off_the_footer(pdf, pdf_page, printed):
    from pipeline.regs.extraction.extract_synopsis import printed_page_number
    assert printed_page_number(pdf.pages[pdf_page - 1]) == printed


def test_a_row_carries_the_printed_page_and_keeps_the_pdf_index(parser, pdf):
    """`page` is what the book prints (its own cross-references say "see page 24"); the PDF
    index stays as `pdf_page`, which keys the row image."""
    result = parser.extract_rows(pdf.pages[48])
    assert result.rows
    assert {(r.page, r.pdf_page) for r in result.rows} == {(43, 49)}
    assert all(r.image.startswith("page_049_") for r in result.rows)
    assert result.metadata.page_number == 49


#: PDF p.18 as the December 2026 copy prints it (T415, in T239; T1179). Heber's last line "open" sits 5.0 pt under
#: "...confluence when" (tight leading); the 5 pt line rule joined them and the x sort interleaved the
#: two: "Folpye fnishing only ... when". The neighbours pin that the stacked-glyph rule moved nothing else.
HEBER_P18 = ("**No Fishing **upstream of top lower canyon, located 1.3km upstream of the Gold River "
             "confluence Nov 1-Aug 31\n**No Fishing **downstream of top lower canyon, located 1.3km "
             "upstream of the Gold River confluence Jan 1-Dec 31\nFly fishing only downstream of Saunders Creek to the top "
             "of the lower canyon, located 1.3km upstream of the Gold River confluence when\nopen")


def test_heber_river_tight_last_line_is_its_own_line(parser, pdf):
    rows = parser.extract_rows(pdf.pages[17]).rows
    assert len(rows) == 43
    by = {r.water: r for r in rows}
    assert by["HEBER RIVER"].raw_regs == HEBER_P18
    assert by["GOLD RIVER"].raw_regs.endswith(
        "fishing\nboundary signs approximately 80 m downstream\nNo powered boats")
    assert by["HEMMINGSEN CREEK"].raw_regs.startswith("**No Fishing**")


def test_unnumbered_pages_have_no_printed_number(pdf):
    from pipeline.regs.extraction.extract_synopsis import printed_page_number
    assert printed_page_number(pdf.pages[44]) is None      # the centre gloss (PDF 45)


class _Drawn:
    """a page whose picture is these colours, top to bottom: [(points high, colour)]"""
    def __init__(self, bands):
        from PIL import Image
        scale = 150 / 72
        self.width, self.height = 40, sum(h for h, _ in bands)
        self.original = Image.new("RGB", (int(self.width * scale), int(self.height * scale) + 1))
        y = 0.0
        for h, colour in bands:
            self.original.paste(colour, (0, round(y * scale), self.original.width, round((y + h) * scale)))
            y += h

    def to_image(self, resolution):
        assert resolution == 150
        return self


WHITE, BLUE, GREY = (255, 255, 255), (185, 230, 250), (164, 164, 164)


@pytest.mark.parametrize("bands, rows", [
    ([(20, WHITE), (20, BLUE)], [20, 20]),
    ([(20, WHITE), (20, BLUE), (1, GREY), (1, WHITE)], [20, 22]),       # the edge of a letter over the last row (page 24)
    ([(20, WHITE), (20, BLUE), (0.5, GREY)], [20, 20, 0.5]),            # inside the row's reading margin (page 56)
    ([(20, WHITE), (20, BLUE), (9, WHITE)], [20, 20, 9]),               # one line of print is a row
], ids=["plain", "letter-edge", "margin", "one-line-row"])
def test_the_tables_last_row_is_not_cut_by_a_letters_edge(parser, bands, rows):
    page = _Drawn(bands)
    got = parser.get_color_sections(page, 0, 0, page.height)
    assert [s["y1"] - s["y0"] for s in got] == pytest.approx(rows, abs=0.5)
    assert got[-1]["y1"] == page.height
