"""(T1021) pipeline-ci's "No hardcoded curated or source paths" gate, run as CI runs it (the step's own `run`, read
from the workflow) on a planted tree and on this one.

The gate matched `"data/<one segment>.<ext>"` and two allowlisted forms, so `Path("data/source/eccc/hydat.sqlite3")` and
`Path("cache/dfo_salmon/history")` lived (T994 finding 7). It now refuses (scripts/check_data_paths.py, by the AST) any
string that starts a path under data/ or cache/, with no file allowlisted and only docstrings and comments exempt: a
string that only names a path carries `# path-label: <why>` on its line, and the labels let through are pinned here.
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest
import yaml

REPO = Path(__file__).resolve().parents[2]
STEP = "No hardcoded curated or source paths"


def _step() -> str:
    jobs = yaml.safe_load((REPO / ".github/workflows/pipeline-ci.yml").read_text())["jobs"]
    runs = [s["run"] for j in jobs.values() for s in j["steps"] if s.get("name") == STEP]
    assert len(runs) == 1, f"pipeline-ci.yml: step {STEP!r} found {len(runs)} times"
    return runs[0]


def _gate(cwd: Path) -> subprocess.CompletedProcess:
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env["PATH"] = f"{Path(sys.executable).parent}{os.pathsep}{env.get('PATH', '')}"     # `python`, as CI's setup-python
    return subprocess.run(["bash", "-e", "-c", _step()], cwd=cwd, env=env, capture_output=True, text=True)


def _tree(tmp_path: Path, files: dict[str, str]) -> Path:
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    subprocess.run(["git", "init", "-q", str(tmp_path)], check=True, env=env)
    files = {"scripts/check_data_paths.py": (REPO / "scripts/check_data_paths.py").read_text(), **files}
    for rel, text in files.items():
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text(text)
    subprocess.run(["git", "add", "."], cwd=tmp_path, check=True, env=env)        # the gate reads tracked files only
    return tmp_path


#: each a line the gate must refuse in pipeline code: the T994 7 forms, the ones the old allowlist let through, and
#: (the #97 review) the forms the grep missed: a bare tree name starting a path, `./`, a concatenation, another case,
#: and a code line holding a backtick
PLANTED = [
    'X = Path("data/source/x.json")',
    'ap.add_argument("--source", type=Path, default=Path("data/source/bc_fisheries_data.gpkg"))',
    'HISTORY = Path("cache/dfo_salmon/history")',
    'paths = glob.glob(str(repo / "cache/dfo_salmon/raw/region*-eng.html"))',
    'ap.add_argument("--releases", type=Path, default=Path("data/release"))',
    "out = f'data/generated/side/{name}'",
    'PDF = os.path.join("data", "source", "fishing_synopsis.pdf")',
    'sys.path.insert(0, str(Path("data").resolve()))',
    'X = Path("data") / "source" / "x.json"',
    'X = Path("./data/source/x.json")',
    'X = Path("data/" + "source/x.json")',
    'X = Path("Cache/Dfo_salmon")',
    'X = Path("data/source/x.json")  # see `SOURCE`',
    'X = Path("data/curated/waters/cuts.json")  # path-label: short',          # a reason under 10 characters
    'X = Path("data/curated/waters/cuts.json")  # path-label:',
]


@pytest.mark.parametrize("where", ["pipeline", "pipeline/regs/dfo_salmon", "tools/curation-review/backend"])
def test_the_gate_refuses_a_planted_data_or_cache_literal(tmp_path, where):
    """Each planted line in a file of its own, under a top folder and nested. Mutations: narrow the pattern, exempt a
    file or a folder, drop the bare-name rule, take a marker without a reason, or exempt backtick lines: one plant
    passes the gate and this fails."""
    tree = _tree(tmp_path, {f"{where}/p{i}.py": f"import os, sys\nfrom pathlib import Path\n{line}\n"
                            for i, line in enumerate(PLANTED)})
    got = _gate(tree)
    assert got.returncode == 1, got.stdout + got.stderr
    refused = got.stdout.split("data/… or cache/… string in code")[0]          # the offenders, before the labels
    missed = [line for i, line in enumerate(PLANTED) if f"{where}/p{i}.py:3:" not in refused]
    assert missed == [], got.stdout


#: (T1192) each a named source file spelt by its file name in pipeline code: the forms the ~20 gpkg readers had
NAMED = [
    'G = SOURCE / "fwa.gpkg"',
    'G = Path(data_dir) / "fwa.gpkg"',
    'G = os.path.join(d, "fwa.gpkg")',
    "G = f'{d}/fwa.gpkg'",
    'SPEC = {"dest": "coast.gpkg", "as": "river_polygons"}',
    'G = SOURCE / "fwa/coast.gpkg"',
]


@pytest.mark.parametrize("where", ["pipeline", "data", "tools/curation-review/backend"])
def test_the_gate_refuses_a_named_source_file_spelt_by_its_file_name(tmp_path, where):
    """Each planted line in a file of its own: refused, naming the accessor to read it through. Mutations: drop the
    name rule, match only a whole string, skip f-string parts: one plant passes and this fails."""
    tree = _tree(tmp_path, {f"{where}/n{i}.py": f"import os\nfrom pathlib import Path\n{line}\n"
                            for i, line in enumerate(NAMED)})
    got = _gate(tree)
    assert got.returncode == 1, got.stdout + got.stderr
    missed = [line for i, line in enumerate(NAMED) if f"{where}/n{i}.py:3:" not in got.stdout]
    assert missed == [], got.stdout
    assert "(a named source file: read it as SOURCE.fwa_coast)" in got.stdout
    assert f"named source file spelt in code          {len(NAMED)}" in got.stdout


def test_the_gate_lets_prose_that_mentions_a_named_file_through(tmp_path):
    tree = _tree(tmp_path, {"pipeline/ok.py": "\n".join([
        '"""Reads `fwa.gpkg` (SOURCE.fwa)."""',
        "# copies into fwa.gpkg",
        'HELP = "Skip copy to fwa.gpkg"',
        'WHY = "an FWA lake polygon (fwa.gpkg lakes)"',
        'SAID = "the lake outlines are read from the FWA gpkg, fwa/fwa.gpkg"',   # prose ending in a path
        'G = SOURCE.fwa',
    ]) + "\n"})
    got = _gate(tree)
    assert got.returncode == 0, got.stdout + got.stderr


def test_each_offender_carries_its_kind():
    import importlib.util
    spec = importlib.util.spec_from_file_location("check_data_paths", REPO / "scripts" / "check_data_paths.py")
    cdp = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cdp)
    bad, _let, _stale = cdp.check("pipeline/x.py", 'A = SOURCE / "coast.gpkg"\nB = Path("data/source/x.json")\n')
    assert [k for k, _ in bad] == [cdp.NAMED_FILE, cdp.PATH]
    assert bad[0][1] == "pipeline/x.py:1: 'coast.gpkg'  (a named source file: read it as SOURCE.fwa_coast)"


def test_the_gate_names_the_gpkg_files_the_schema_declares():
    """The gate is standard library only, so it holds the file names itself: pinned to the schema's `source:` names
    (`curated.Source`, through `read_config`: every .gpkg there), so a renamed or retired file moves the gate too; the
    schema that declares them spells each only as the string of its `At("…")`: anywhere else there, it is refused."""
    import importlib.util
    from pipeline.common.curated import read_config
    spec = importlib.util.spec_from_file_location("check_data_paths", REPO / "scripts" / "check_data_paths.py")
    cdp = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cdp)
    declared = {Path(v).name: f"SOURCE.{k}" for k, v in read_config()["source"].items() if v.endswith(".gpkg")}
    assert cdp.NAMED == declared
    assert not {"bc_fisheries_data.gpkg", "fwa_coast.gpkg"} & set(cdp.NAMED)      # (T1333 step 5) retired files
    for old in cdp.RETIRED:                                                          # refused, naming the replacement
        (kind, line), = cdp.check("pipeline/x.py", f'X = SOURCE / "{old}"\n')[0]
        assert kind == cdp.NAMED_FILE and "a retired source file, T1333 step 5" in line, line
    declaring = 'fwa_coast: Annotated[Path, At("fwa/coast.gpkg")]\n'
    assert cdp.check(cdp.DECLARES, declaring)[0] == []
    assert [k for k, _ in cdp.check(cdp.DECLARES, 'X = "fwa/coast.gpkg"\n')[0]] == [cdp.NAMED_FILE]
    assert [k for k, _ in cdp.check(cdp.DECLARES, 'X = SOURCE / "fwa.gpkg"\n')[0]] == [cdp.NAMED_FILE]
    assert [k for k, _ in cdp.check("pipeline/x.py", declaring)[0]] == [cdp.NAMED_FILE]
    assert [k for k, _ in cdp.check("pipeline/x.py", 'X = "coast.gpkg"\n')[0]] == [cdp.NAMED_FILE]


def test_the_gate_takes_comments_docs_tests_labels_and_other_words(tmp_path):
    """What the gate leaves alone: a comment, a docstring, a test file, a string that says why it only names a path
    (listed), a help text whose path is not where its string starts, and strings that are not a path under data/ or
    cache/ (`ROOT / "data" / …` is anchored at the root: the step's older checks hold that form). A label on a line with
    no such string is stale and refused."""
    tree = _tree(tmp_path, {
        "pipeline/ok.py": "\n".join([
            '"""`data/curated/waters/cuts.json` is CURATED.waters.cuts."""',
            "# reads data/source/x.json through SOURCE",
            "from pathlib import Path",
            'HELP = ("the folder (default "',
            '        "data/release/LATEST)")',
            'LABEL = "data/source/x.json"  # path-label: provenance written into an output',
            'X = "metadata/source/x.json"',
            'Y = "app/packages/data/src/pack.generated.ts"',
            'Z = Path("cached/dfo_salmon")',
            'W = {"data": 1}["data"]',
            'def f():',
            '    """data/source/x.json in a function docstring."""',
        ]) + "\n",
        "pipeline/tests/test_x.py": 'X = Path("data/source/x.json")\n',
    })
    got = _gate(tree)
    assert got.returncode == 0, got.stdout + got.stderr
    assert "path-labels let through                  1" in got.stdout
    assert "pipeline/ok.py:6: 'data/source/x.json'  (provenance written into an output)" in got.stdout
    stale = _tree(tmp_path / "stale", {"pipeline/s.py": 'X = 1  # path-label: nothing here to name a path\n'})
    got = _gate(stale)
    assert got.returncode == 1 and "pipeline/s.py:1: a path-label on no data/cache string" in got.stdout


#: (the #97 review) EVERY string the gate lets through on its label, by file and text (line numbers move with edits):
#: a new label is a diff here, read in review
LABELS = {
    ("pipeline/atlas/build.py", "data/source/osm/streams.geojson"),
    ("pipeline/atlas/build.py", "data/curated/waters/manual_streams.geojson"),
    ("pipeline/atlas/build.py", "data/source/"),
    ("pipeline/common/sources.py", "data/LICENSE-ODbL.md"),
    ("pipeline/common/sources.py", "data/source/osm/places.json"),
    ("pipeline/common/sources.py", "data/source/osm/streams.geojson"),
    ("pipeline/common/sources.py", "data/curated/waters/added_streams.json"),
    ("pipeline/common/sources.py", "data/curated/waters/added_lakes.geojson"),
    ("pipeline/common/sources.py", "data/curated/waters/found_names.json"),
    ("pipeline/common/sources.py", "data/curated/waters/name_variants.json"),
    ("pipeline/common/sources.py", "data/curated/waters/cuts.json"),
    ("pipeline/common/sources.py", "data/curated/waters/fwa_corrections.json"),
    ("pipeline/common/sources.py", "data/generated/review/tidal/tidal-osm-landmarks.json"),
    ("pipeline/common/sources.py", "data/fetch_data.py"),
    ("pipeline/deliver/release/published_tiles.py", "data/r-0aec88ed3edb"),
    ("pipeline/deliver/release/published_tiles.py", "data/r-5fdc1a49235d"),
    ("pipeline/deliver/release/published_tiles.py", "data/r-cb33c6f1a341"),
    ("pipeline/deliver/release/published_tiles.py", "data/r-cdf4f2afe5fe"),
    ("pipeline/deliver/release/regs_fixture.py", "data/release/r-*"),
    ("pipeline/regs/review/split_suggest.py", "data/curated/waters/cuts.json anchor: "),
    ("pipeline/regs/review/tidal.py", "data/source/dfo/tidal_area_pages/2026-10-28/fm-gp/rec/definitions-eng.html"),
    ("pipeline/regs/steelhead/known_waters.py", "data/generated/steelhead/steelhead_waters.json"),
    ("pipeline/release.py", "data/curated"),
    ("pipeline/release.py", "data/"),
    ("pipeline/release.py", "data/<r-id> only (a data-only release, app "),
    ("pipeline/release.py", "data/<r-id> + v"),
    ("pipeline/rc.py", "data/r-* tag"),
    ("pipeline/tools/audit/tidal_candidates.py", "data/curated/gauges/tidal_stations.json + HYDAT remarks"),
}


def test_the_labels_let_through_are_the_pinned_list():
    import importlib.util
    spec = importlib.util.spec_from_file_location("check_data_paths", REPO / "scripts" / "check_data_paths.py")
    cdp = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cdp)
    got = []
    for rel in cdp.files(REPO):
        bad, let, stale = cdp.check(rel, (REPO / rel).read_text(encoding="utf-8"))
        assert not bad and not stale, (bad, stale)
        got += [(rel, eval(x.split(": ", 1)[1].rsplit("  (", 1)[0])) for x in let]   # noqa: S307 (its own repr)
    assert set(got) == LABELS and len(got) == 28


def test_the_live_tree_passes_the_gate():
    got = _gate(REPO)
    assert got.returncode == 0, got.stdout + got.stderr


def test_the_dfo_cache_has_one_name():
    """(T1021) the DFO page cache was `Path("cache/dfo_salmon")` (the cwd's) in the scrape and `parents[N] / "cache" /
    "dfo_salmon"` in the review readers: from the repo root one directory, now one config key for all of them."""
    from project_config import get_config
    from pipeline.regs.dfo_salmon import churn, fetch, splitwork
    from pipeline.regs.review import dfo as RD
    cache = get_config().dfo_salmon_cache
    assert cache.is_absolute() and cache == get_config().project_root / "cache" / "dfo_salmon"
    assert fetch.DEFAULT_CACHE == cache and RD.default_history_dir() == cache / "history"
    assert churn._HISTORY == splitwork.HISTORY == cache / "history" and splitwork.RAW == cache / "raw"
