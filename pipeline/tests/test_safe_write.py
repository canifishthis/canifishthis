"""T560 item 7: ONE SAFE WRITE (`pipeline.common.safe_write.atomic_write`).

The helper's contract (whole file or nothing, the mode a plain write gives, no temp left behind), then two guards:
  * where the helper is the rule (the gauge, in-season and review tools: hand-checked files, published feeds and review
    inputs), a production module writes no file any other way unless it is listed with why;
  * across the pipeline and the review backend, a module that does its OWN temp-and-replace (or folder swap) is
    listed with why the helper cannot do it; a new private copy fails until it uses the helper or says why.
"""
from __future__ import annotations

import ast
import os
import stat
from pathlib import Path

import pytest

from pipeline.common import curated_write, safe_write
from pipeline.common.safe_write import atomic_write
from pipeline.regs.parsing import io as parsing_io
from pipeline.tests.test_curated_writer import raw_writes

ROOT = Path(__file__).resolve().parents[2]


# ------------------------------------------------------------------------------------------------ the helper

def test_text_and_bytes_land_whole_and_the_folder_is_made(tmp_path):
    p = tmp_path / "a" / "b" / "x.json"
    atomic_write(p, '{"é": 1}\n')
    assert p.read_bytes() == '{"é": 1}\n'.encode("utf-8")
    atomic_write(p, b"\x00\x01")
    assert p.read_bytes() == b"\x00\x01"
    assert sorted(x.name for x in p.parent.iterdir()) == ["x.json"]


def test_a_failed_write_leaves_the_old_file_and_no_temp(tmp_path):
    p = tmp_path / "x.json"
    p.write_text("old\n", encoding="utf-8")
    with pytest.raises(TypeError):
        atomic_write(p, 12345)                                  # neither text nor bytes: the write itself fails
    assert p.read_text(encoding="utf-8") == "old\n"
    assert sorted(x.name for x in tmp_path.iterdir()) == ["x.json"]


def test_a_new_file_takes_the_umask_and_an_old_file_keeps_its_mode(tmp_path):
    new = tmp_path / "new.json"
    atomic_write(new, "{}\n")
    assert stat.S_IMODE(new.stat().st_mode) == 0o666 & ~safe_write._UMASK     # not a bare temp file's 0600
    old = tmp_path / "old.json"
    old.write_text("{}\n", encoding="utf-8")
    os.chmod(old, 0o640)
    atomic_write(old, "[]\n")
    assert stat.S_IMODE(old.stat().st_mode) == 0o640


def test_the_other_names_are_this_one():
    assert curated_write.atomic_write is atomic_write
    tree = ast.parse((ROOT / "pipeline/regs/parsing/io.py").read_text(encoding="utf-8"))
    names = {a.name for n in ast.walk(tree) if isinstance(n, ast.ImportFrom) and n.module == "pipeline.common.safe_write"
             for a in n.names}
    assert names == {"atomic_write"} and callable(parsing_io.atomic_write)


# ------------------------------------------------------------------------------------------------ guard 1

#: where every file a production module writes goes through the helper (T560 item 7's proposal)
HELPER_ONLY = ("pipeline/gauges", "pipeline/regs/inseason", "pipeline/regs/review")

#: a raw write the helper does not fit, with why
RAW_WRITE_ALLOWED = {
    "pipeline/gauges/feed/skill.py": "appends a month's run lines to the scoring archive (an append, not a whole file)",
    "pipeline/regs/inseason/resolve.py": "un-gzips a release file into its own TemporaryDirectory to open it (scratch)",
}


def _modules(*tops: str) -> list[tuple[str, ast.AST]]:
    out = []
    for top in tops:
        for p in sorted((ROOT / top).rglob("*.py")):
            rel = p.relative_to(ROOT).as_posix()
            if "/tests/" not in rel and "node_modules" not in rel:
                out.append((rel, ast.parse(p.read_text(encoding="utf-8"))))
    return out


def _to_stdout(tree: ast.AST) -> int:
    """`json.dump(x, sys.stdout, ...)` calls: printing, not a file write."""
    return sum(1 for n in ast.walk(tree) if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute)
               and n.func.attr == "dump" and len(n.args) >= 2 and isinstance(n.args[1], ast.Attribute)
               and n.args[1].attr == "stdout")


def file_writes(tree: ast.AST) -> set[str]:
    """The raw file writes a module makes, the helper and printing left out."""
    got = raw_writes(tree) - {"atomic_write"}
    if "json.dump" in got and _to_stdout(tree) == sum(
            1 for n in ast.walk(tree) if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute)
            and isinstance(n.func.value, ast.Name) and n.func.value.id == "json" and n.func.attr == "dump"):
        got.discard("json.dump")
    return got


def test_where_the_helper_is_the_rule_nothing_writes_another_way():
    got = {rel: sorted(w) for rel, t in _modules(*HELPER_ONLY) if (w := file_writes(t))}
    assert sorted(set(got) - set(RAW_WRITE_ALLOWED)) == [], (
        f"{ {k: v for k, v in got.items() if k not in RAW_WRITE_ALLOWED} }: write through "
        "pipeline.common.safe_write.atomic_write (or curated_write.write for a curated file), or list it here with why")
    assert sorted(set(RAW_WRITE_ALLOWED) - set(got)) == [], "listed but no longer writes raw: drop it"


def test_mutation_guard_1_catches_a_plain_write():
    assert file_writes(ast.parse("import json\np.write_text(json.dumps(x))\n")) == {"write_text"}
    assert file_writes(ast.parse("with open(p, 'w') as f:\n    f.write(t)\n")) == {"open(w)"}
    assert file_writes(ast.parse("import json, sys\njson.dump(x, sys.stdout)\n")) == set()
    assert file_writes(ast.parse("from pipeline.common.safe_write import atomic_write\natomic_write(p, t)\n")) == set()


# ------------------------------------------------------------------------------------------------ guard 2

#: a module with its own temp-and-replace or folder swap, with why the helper (one whole buffer in memory, one file)
#: cannot do it
OWN_REPLACE_ALLOWED = {
    "pipeline/common/safe_write.py": "THE helper",
    "pipeline/atlas/promote.py": "swaps whole atlas folders (rename, with an undo)",
    "pipeline/atlas/reach/io.py": "streams a gzip file into its temp",
    "pipeline/atlas/water_facts/__main__.py": "builds a SQLite file at its temp",
    "pipeline/bathymetry/compress.py": "an external tool writes the temp; checked page by page before it replaces",
    "pipeline/bathymetry/placed_contours.py": "streams two line files into their temps",
    "pipeline/deliver/__main__.py": "moves a finished delivery's files into the release (a staged move of many files)",
    "pipeline/deliver/bundle/forked_tables.py": "an unnamed scratch file (mkstemp then unlink), never a target",
    "pipeline/deliver/release/build.py": "renames a finished release folder into place",
    "pipeline/deliver/tiles/zstd_encode.py": "the PMTiles writer streams a 100+ MB archive into its .part file (T1445)",
    "pipeline/deliver/release/prod_prune.py": "a scratch key list for the remote tool, never a target",
    "pipeline/deliver/release/rebase.py": "renames a staged release folder into place",
    "pipeline/deliver/release/regs_fixture.py": "a scratch SQLite file, never a target",
    "pipeline/deliver/release/synopsis.py": "a tool writes the part; the render gate checks it before it replaces",
    "pipeline/deliver/store/build.py": "builds the store SQLite at its temp and checks it before it replaces",
    "pipeline/deliver/tiles/basemap.py": "renames a staged tiles folder into place",
    "pipeline/deliver/tiles/basemap_source.py": "the pmtiles tool writes and verifies each part and the merge",
    "pipeline/deliver/tiles/version.py": "renames a staged tiles folder into place; a scratch metadata file for pmtiles",
    "pipeline/release.py": "swaps the baseline folder (copied file by file into its temp folder)",
    "pipeline/tools/source_pins.py": "a download lands (and unpacks) as .part and is sha256-checked before it is renamed",
    "tools/curation-review/backend/writes.py": "the rollback's own temp + replace, deliberately not the writer it "
                                               "rolls back (its `_restore`)",
}


def own_replace(tree: ast.AST) -> set[str]:
    """The temp-and-replace moves a module makes itself: `os.replace` / `os.rename`, a path's one-argument
    `.replace` / `.rename`, and `tempfile.mkstemp` / `NamedTemporaryFile`."""
    out: set[str] = set()
    for n in ast.walk(tree):
        if not isinstance(n, ast.Call) or not isinstance(n.func, ast.Attribute):
            continue
        f = n.func
        base = f.value.id if isinstance(f.value, ast.Name) else None
        if base == "os" and f.attr in ("replace", "rename"):
            out.add(f"os.{f.attr}")
        elif base == "tempfile" and f.attr in ("mkstemp", "NamedTemporaryFile"):
            out.add(f"tempfile.{f.attr}")
        elif base not in ("os", "shutil") and f.attr in ("replace", "rename") and len(n.args) == 1 \
                and not n.keywords and not isinstance(f.value, ast.Constant):
            out.add(f"path.{f.attr}")
    return out


def test_no_new_private_copy_of_the_temp_and_replace():
    got = {rel for rel, t in _modules("pipeline", "tools/curation-review/backend") if own_replace(t)}
    assert sorted(got - set(OWN_REPLACE_ALLOWED)) == [], (
        "a module writes a temp and replaces it itself: use pipeline.common.safe_write.atomic_write, or list it in "
        "OWN_REPLACE_ALLOWED with why the helper cannot do it")
    assert sorted(set(OWN_REPLACE_ALLOWED) - got) == [], "listed but no longer has its own replace: drop it"


def test_mutation_guard_2_catches_a_private_copy():
    assert own_replace(ast.parse("import os\ntmp.write_text(t)\nos.replace(tmp, p)\n")) == {"os.replace"}
    assert own_replace(ast.parse("tmp.write_text(t)\ntmp.replace(p)\n")) == {"path.replace"}
    assert own_replace(ast.parse("s = 'a-b'.replace('-', '_')\nd = d.replace(tzinfo=None)\n")) == set()
