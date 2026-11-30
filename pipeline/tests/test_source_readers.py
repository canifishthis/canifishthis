"""T1333: EVERY READER NAMES A LAYER OF THE LAYOUT. A source layer is opened by its `SOURCE_LAYERS` name
(`SOURCE.require("lakes")`, `fwa.get_layer("lakes")`); a layer name retired by the split (the old one-file gpkg's
`wmu`, `parks_bc`, `pfma_areas`, ...) or deleted as stale data (owner 2026-11-30: "remove all the stale data") is named
by no code, in Python or in the SQL it runs. A reader that still asks for an old name would raise at run time, in a
hand-run tool no other test drives (the stage 2d review: 19 of 21 reader mutations passed every test); this finds it
in the source."""
from __future__ import annotations

import ast
import re
import subprocess
from pathlib import Path

from pipeline.common.curated import SOURCE_LAYERS

REPO = Path(__file__).resolve().parents[2]

#: the code that opens source layers (tests excluded: a test may build an old-shaped fixture on purpose)
READERS = ("pipeline", "tools/curation-review/backend", "data")
#: the one module that names the old layers: the one-off copy out of them (gone in step 5)
ALLOWED = {"pipeline/tools/split_source_gpkg.py"}
#: the names the split retired (renamed) or deleted (stale); a few renamed ones (`manmade`, `watersheds`, `rivers`,
#: `land`) are words other code uses for other things, so they are left to the call-site check below
RETIRED = {"wmu", "wma", "parks_bc", "parks_nat", "pfma_areas", "bathymetry_polygons", "land_access",
           "land_parcels_crown", "land_parcels_private", "osm_admin_boundaries", "water_access_points",
           "forest_service_roads"}
#: a call that opens a source layer by a literal name
CALLS = {"require", "layer", "get_layer", "iter_layer"}
#: of those, the ones other code also uses as words of its own (`wma` is the area kind and its tile layer;
#: `land_access` a key of the mini world): checked in SQL and at the layer calls, not as any string
WORDS_TOO = {"wma", "land_access"}
SQL_FROM = re.compile(r"\b(?:FROM|JOIN)\s+[\"'`]?(\w+)", re.I)


def _sources() -> list[tuple[str, ast.AST]]:
    out = subprocess.run(["git", "ls-files", "--", *READERS], cwd=REPO, capture_output=True, text=True,
                         check=True).stdout.split()
    files = [f for f in out if f.endswith(".py") and "/tests/" not in f and f not in ALLOWED]
    return [(f, ast.parse((REPO / f).read_text(encoding="utf-8"), f)) for f in files]


def _strings(tree: ast.AST):
    for node in ast.walk(tree):
        if isinstance(node, ast.Constant) and isinstance(node.value, str):
            yield node


def test_every_literal_layer_a_reader_opens_is_a_layout_layer():
    bad = []
    for f, tree in _sources():
        for node in ast.walk(tree):
            if (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in CALLS
                    and node.args and isinstance(node.args[0], ast.Constant) and isinstance(node.args[0].value, str)
                    and node.args[0].value not in SOURCE_LAYERS):
                bad.append(f"{f}:{node.lineno}: {node.func.attr}({node.args[0].value!r})")
    assert bad == [], "a reader opens a layer no source file holds:\n" + "\n".join(bad)


def test_no_code_names_a_retired_layer_in_python_or_in_its_sql():
    bad = []
    for f, tree in _sources():
        for node in _strings(tree):
            names = ({node.value} - WORDS_TOO) | {m.group(1) for m in SQL_FROM.finditer(node.value)}
            if hit := sorted(names & RETIRED):
                bad.append(f"{f}:{node.lineno}: {', '.join(hit)}")
    assert bad == [], "a retired source layer is still named:\n" + "\n".join(bad)


#: the retired one-file files: `SOURCE.fwa_gpkg`, `SOURCE.coast_gpkg` and the old obstacles gpkg. Only their
#: declaration (curated.py) and the one-off copy out of them name them, until step 5 deletes all three
OLD_FIELDS = {"fwa_gpkg", "coast_gpkg"}
OLD_FILE = "fish_obstacles.gpkg"
DECLARES = "pipeline/common/curated.py"


def test_no_reader_opens_the_retired_one_file_gpkgs():
    """A reader that still opened the old one-file gpkg would work on a machine that has it and parity would not
    see it (the files are identical); it breaks only when step 5 deletes it. (The 2b/2c review: two such breaks
    passed every test.)"""
    bad = []
    for f, tree in _sources():
        if f == DECLARES:
            continue
        for node in ast.walk(tree):
            if isinstance(node, ast.Attribute) and node.attr in OLD_FIELDS:
                bad.append(f"{f}:{node.lineno}: .{node.attr}")
        bad += [f"{f}:{n.lineno}: {OLD_FILE}" for n in _strings(tree) if OLD_FILE in n.value]
    assert bad == [], "code still opens a retired one-file gpkg:\n" + "\n".join(bad)


def test_the_guard_sees_what_it_guards(tmp_path):
    """The two checks fire on the shapes they look for (a scanner that finds nothing proves nothing)."""
    tree = ast.parse('SOURCE.require("wmu")\nfwa.get_layer("lakes")\ndb.execute("SELECT * FROM pfma_areas")\n')
    calls = [n.args[0].value for n in ast.walk(tree) if isinstance(n, ast.Call) and getattr(n.func, "attr", "") in CALLS]
    assert [c for c in calls if c not in SOURCE_LAYERS] == ["wmu"]
    assert {m.group(1) for n in _strings(tree) for m in SQL_FROM.finditer(n.value)} & RETIRED == {"pfma_areas"}
    old = ast.parse('gpd.read_file(SOURCE.fwa_gpkg)\np = SOURCE / "fish_obstacles" / "fish_obstacles.gpkg"\n')
    assert [n.attr for n in ast.walk(old) if isinstance(n, ast.Attribute) and n.attr in OLD_FIELDS] == ["fwa_gpkg"]
    assert [n.value for n in _strings(old) if OLD_FILE in n.value] == [OLD_FILE]
