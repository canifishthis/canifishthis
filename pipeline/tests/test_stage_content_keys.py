"""T1229 THE STAGE-KEY GUARD: every curated file a build stage reads has its CONTENT in that stage's key, or a reason it
needs none. A stage's config record (T1192) says WHERE a file is; only a content part of its key says what is IN it, so
a read with neither ships a stale output (the sign-zone tile layer, the atlas's override-named items: the two holes).

NET 1, what a stage RECORDS reading: the `curated.<a>.<b>` config reads (C lines) of each stage's processes in the mini
chain (`mini_chain.built`, every stage under the recorder) and in its flag parse; clim, which the mini has no HYDAT for,
in its own `main` up to the envelope's arithmetic (`CLIM_READS`); facts, whose fetched sources the mini has not, in its
builders' imports and their curated reader (`FACTS_READS`).
NET 2, what a stage's CODE names: every `CURATED.<a>.<b>` in every module those runs imported (their M lines, run or
not), and every site reaching a leaf by a computed name (`DYNAMIC`, each with its reason).
COVERED: the curated files `build.curated_parts(stage)` OPENS, traced (the key's own reads: no second list); the atlas's
`ATLAS_INPUTS`; and what a stage it depends on covers (`build.DEPENDS`: that stage's run reruns this one).
EXEMPT: `build.NOT_CONTENT_KEYED[stage]`, the atlas's `NOT_ATLAS_INPUTS`, each with its reason.

WHAT IT DOES NOT SEE: a read in a module no mini stage and no flag parse imports; a leaf reached by a computed name at a
site that is not `CURATED` / `load_repo()` (a path passed in from elsewhere); `generated.*` and `source.*` reads; the
`inseason` stage (made when missing, never by its key); clim past its curated reads (`climatology.build`, HYDAT only); a module
that opens a curated file when `curated_parts` first imports it would count as keyed.
"""
from __future__ import annotations

import ast
import functools
import json
import os
import subprocess
import sys
import textwrap
import uuid
from pathlib import Path

import pytest

from pipeline import build as B
from pipeline.atlas import inputs as I
from pipeline.atlas.splits.area_splits import area_files, load_area_split_defs
from pipeline.common import stepcache as SC
from pipeline.common.curated import REPO_ROOT, Curated, make_root
from pipeline.tests import mini_chain
from pipeline.tests.conftest import curated_root

PY = sys.executable
SCRATCH = REPO_ROOT / ".test-scratch"

#: build stage -> its production module and sub-command (`build.commands`; the atlas is started by hand, rule 17)
STAGE_MODULES = {"atlas": ("pipeline.atlas.build",), "clim": ("pipeline.gauges.feed.climatology",),
                 "reach": ("pipeline.atlas.reach.cli",), "tiles": ("pipeline.deliver.tiles",),
                 "facts": ("pipeline.atlas.water_facts",), "deliver": ("pipeline.deliver", "all")}
#: stages the guard leaves out, and why
NOT_GUARDED = {"inseason": "made only when missing (`build.MADE_WHEN_MISSING`), never rerun by its key"}
#: the mini chain's stages (`mini_release.stage_commands`) that are no build stage
NOT_A_STAGE = {"check_curated": "the preflight's audit (`build.preflight`), in the `pipeline build` process",
               "facts_invented": "(T1332) the invented world's facts sidecar, written from a fixture through the runner's "
                                 "`write`: the mini has no fetched sources, so the `facts` stage's builders never run "
                                 "there (the stage is held by its flag parse and `FACTS_READS`)"}

#: SITES THAT REACH A CURATED LEAF BY A COMPUTED NAME: {(module, function): what that leaf is and what keys it}
DYNAMIC = {
    ("pipeline/common/curated.py", "<module>"): "the tree's own definition (`CURATED = _Lazy(load)`)",
    ("pipeline/atlas/inputs.py", "curated_path"): "resolves `ATLAS_INPUTS` / `RECORD_NAME_OF` keys: the atlas record",
    ("pipeline/atlas/splits/area_splits.py", "_resolve_area_file"):
        "an areas def's `file`: held by the tiles and atlas keys (`test_every_area_file_is_in_the_tiles_and_atlas_keys`)",
    # imported by the production stages (their manifest records), not by the mini chain's
    ("pipeline/build.py", "not_build_inputs"): "resolves the exclusion lists `NOT_BUILD_INPUTS` / `NOT_DELIVER_INPUTS`",
    ("pipeline/build.py", "_bytes_digest"): "the leaves of `REACH_FILES` and the areas file: the key parts themselves",
    ("pipeline/build.py", "curated_digest"): "the whole tree (`model_dump`): the deliver key itself",
    ("pipeline/regs/review/proposals.py", "side_commands"): "a side copy's paths (`proposals side`), run by no stage",
    ("pipeline/regs/review/proposals.py", "write_side"): "a side copy's root (`proposals side`), run by no stage",
}

#: a stage stand-in: the real stage module's flag parse (`--help`)
FLAG_PARSE = textwrap.dedent("""
    import runpy, sys
    import pipeline                                  # installs the recorder (PIPELINE_TRACE), as every stage does
    sys.argv = [sys.argv[1], *sys.argv[2:], "--help"]
    try:
        runpy.run_module(sys.argv[0], run_name="__main__")
    except SystemExit:
        pass
""")

#: (T1455) the clim stage's real `main`, stopped where the HYDAT arithmetic starts: every curated file it opens is opened
#: before that. Its flag parse alone reads no curated path (none is fixed at import any more)
CLIM_READS = textwrap.dedent("""
    import sys
    import pipeline                                  # installs the recorder (PIPELINE_TRACE), as every stage does
    from pipeline.gauges.feed import climatology

    class Reached(Exception):
        pass

    def stop(*_a, **_k):
        raise Reached

    climatology.build = stop
    try:
        climatology.main()
    except Reached:
        sys.exit(0)
    sys.exit("climatology.main never reached build")
""")

#: (T1648) the facts stage's builders, which the mini has no fetched sources for: every one of their modules imported (net 2
#: then sees each curated leaf they name), and the one curated file they read, through the reader `lakes.build` calls
FACTS_READS = textwrap.dedent("""
    import importlib
    import pipeline                                  # installs the recorder (PIPELINE_TRACE), as every stage does
    from pipeline.atlas.water_facts.__main__ import BUILDERS
    for name in BUILDERS:
        importlib.import_module(f"pipeline.atlas.water_facts.{name}")
    from pipeline.atlas.water_facts import lakes
    lakes.load_corrections()
""")

#: {curated leaf: its file} on stdout, for the tree `CURATED_ROOT` names
LEAVES = textwrap.dedent("""
    import json
    from pipeline.common import curated as C
    tree = C.load()
    print(json.dumps({f"{b}.{k}": str(getattr(getattr(tree, b), k))
                      for b in type(tree).model_fields for k in type(getattr(tree, b)).model_fields}))
""")
#: one stage's curated key parts under the recorder, then the leaves
COVER = "import sys\nimport pipeline\nfrom pipeline import build as B\nB.curated_parts(sys.argv[1])\n" + LEAVES


def _env(**extra) -> dict:
    env = {k: v for k, v in os.environ.items() if k not in ("PYTHONPYCACHEPREFIX", "PIPELINE_TRACE")}
    return {**env, "PYTHONPATH": str(REPO_ROOT), **extra}


def _leaves(trace: SC.Trace) -> set[str]:
    return {k.split(".", 1)[1] for k in trace.config if k.startswith("curated.") and k.count(".") >= 2}


def _mini_stages() -> dict[str, tuple[str, ...]]:
    from pipeline.deliver.__main__ import CACHED_STEPS
    return {"atlas": ("atlas",), "reach": ("reach",), "tiles": ("tiles",), "deliver": (*CACHED_STEPS, "lake_facts", "water_facts",
                                                                                          "release")}


@pytest.fixture(scope="module")
def runs(tmp_path_factory) -> dict[str, list[SC.Trace]]:
    """{stage: the traces of its runs}: its mini chain stages, then its flag parse."""
    traces = mini_chain.traces(tmp_path_factory)
    out = {st: [SC.Trace(traces / name) for name in names] for st, names in _mini_stages().items()}
    tmp = tmp_path_factory.mktemp("flag-parse")
    for st, mod in STAGE_MODULES.items():
        subprocess.run([PY, "-c", FLAG_PARSE, *mod], check=True, cwd=REPO_ROOT, capture_output=True,
                       env=_env(PIPELINE_TRACE=str(tmp / st)))
        out.setdefault(st, []).append(SC.Trace(tmp / st))
    subprocess.run([PY, "-c", CLIM_READS, "--hydat", str(_remarks_only_hydat(tmp)), "--out", str(tmp / "clim.json"),
                    "--stations", str(tmp / "no-roster.json")], check=True, cwd=REPO_ROOT, capture_output=True,
                   env=_env(PIPELINE_TRACE=str(tmp / "clim-reads")))
    out["clim"].append(SC.Trace(tmp / "clim-reads"))
    subprocess.run([PY, "-c", FACTS_READS], check=True, cwd=REPO_ROOT, capture_output=True,
                   env=_env(PIPELINE_TRACE=str(tmp / "facts-reads")))
    out["facts"].append(SC.Trace(tmp / "facts-reads"))
    return out


def _remarks_only_hydat(tmp: Path) -> Path:
    """A HYDAT holding only the station remarks the datum change file quotes (`datum.check_remarks` asks for them)."""
    import sqlite3
    from pipeline.gauges.feed import datum
    p = tmp / "hydat.sqlite3"
    with sqlite3.connect(p) as con:
        con.execute("CREATE TABLE STN_REMARKS (STATION_NUMBER TEXT, REMARK_EN TEXT, YEAR INT, REMARK_TYPE_CODE INT)")
        con.executemany("INSERT INTO STN_REMARKS (STATION_NUMBER, REMARK_EN) VALUES (?, ?)",
                        [(r["station"], r["remark"]) for r in datum.load() if r.get("remark")])
    con.close()
    return p


def _cover_tree() -> Path:
    """This process's curated tree copied INSIDE the repo (the recorder skips the temp dir), every file a leaf names
    that is absent written empty (`{}`): a key part that reads a file only when it exists (the closed areas) is seen."""
    root = make_root(SCRATCH / f"t1229-{uuid.uuid4().hex[:8]}")
    got = subprocess.run([PY, "-c", LEAVES], check=True,
                         cwd=REPO_ROOT, capture_output=True, text=True, env=_env(CURATED_ROOT=str(root)))
    for p in map(Path, json.loads(got.stdout).values()):
        if p.suffix in (".json", ".jsonl") and not p.exists():
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text("" if p.suffix == ".jsonl" else "{}\n", encoding="utf-8")
    return root


@pytest.fixture(scope="module")
def covered() -> dict[str, set[str]]:
    """{stage: the curated leaves its key holds by content}."""
    import shutil
    root = _cover_tree()
    try:
        own: dict[str, set[str]] = {}
        for st in ("clim", "reach", "tiles", "facts", "deliver"):
            tr = root / f"trace-{st}"
            got = subprocess.run([PY, "-c", COVER, st], check=True, cwd=REPO_ROOT, capture_output=True, text=True,
                                 env=_env(CURATED_ROOT=str(root), PIPELINE_TRACE=str(tr)))
            t = SC.Trace(tr)
            opened = set(t.reads) | set(t.lists)
            own[st] = set()
            for leaf, p in json.loads(got.stdout).items():
                r = SC._rel(p)
                if r in opened or any(x.startswith(r + "/") for x in opened):
                    own[st].add(leaf)
    finally:
        shutil.rmtree(root, ignore_errors=True)
    own["atlas"] = {I.RECORD_NAME_OF.get(k, k.split(":", 1)[1]) for k in I.ATLAS_INPUTS if k.startswith("curated:")}
    out = {}
    for st, leaves in own.items():                       # a dependency's run reruns this stage: its cover is this one's
        todo, seen = list(B.DEPENDS.get(st, ())), set(leaves)
        while todo:
            d = todo.pop()
            seen |= own[d]
            todo += list(B.DEPENDS.get(d, ()))
        out[st] = seen
    return out


def _exempt(stage: str) -> dict[str, str]:
    if stage == "atlas":
        return {k.split(":", 1)[1]: v for k, v in I.NOT_ATLAS_INPUTS.items()}
    return B.NOT_CONTENT_KEYED[stage]


def _named(path: Path) -> tuple[set[str], set[tuple[str, str]]]:
    """(every `CURATED.<a>.<b>` / `load_repo().<a>.<b>` leaf the module names, every site that reaches the tree without
    naming a leaf: (module, function))."""
    rel = str(path.relative_to(REPO_ROOT))
    tree = ast.parse(path.read_text(encoding="utf-8"))
    parent, func = {}, {}
    for n in ast.walk(tree):
        for c in ast.iter_child_nodes(n):
            parent[c] = n

    def where(n) -> str:
        while n in parent:
            n = parent[n]
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
                return n.name
        return "<module>"
    leaves, sites = set(), set()
    for n in ast.walk(tree):
        is_tree = (isinstance(n, ast.Name) and n.id == "CURATED") or (
            isinstance(n, ast.Call) and getattr(n.func, "id", getattr(n.func, "attr", "")) == "load_repo")
        if not is_tree or isinstance(parent.get(n), (ast.alias, ast.ImportFrom)):
            continue
        chain, x = [], n
        while isinstance(parent.get(x), ast.Attribute) and parent[x].value is x:
            x = parent[x]
            chain.append(x.attr)
        if chain[:1] == ["base"]:
            continue                                     # the root: a directory, never a leaf's content
        if len(chain) >= 2 and chain[0] in Curated.model_fields:
            leaves.add(".".join(chain[:2]))
        else:
            sites.add((rel, where(n)))
    return leaves, sites


def _modules(runs, stage) -> set[str]:
    return {m for t in runs[stage] for m in t.modules if m.endswith(".py")}


# ------------------------------------------------------------------------------------------------------- the guard

def test_every_stage_is_guarded():
    """A new build stage, or a new mini chain stage, is placed here or the guard says so."""
    assert set(STAGE_MODULES) | set(NOT_GUARDED) == set(B.STAGES) | {"atlas"}
    from pipeline.tools import mini_release as M
    names = [n for n, _ in M.stage_commands(Path("o"), Path("s"))]
    placed = [n for ns in _mini_stages().values() for n in ns] + list(NOT_A_STAGE)
    assert sorted(names) == sorted(placed)
    assert set(B.NOT_CONTENT_KEYED) == set(STAGE_MODULES) - {"atlas"}


@pytest.mark.parametrize("stage", sorted(STAGE_MODULES))
def test_net1_every_curated_file_a_stage_records_reading_is_content_keyed(runs, covered, stage):
    read = set().union(*(_leaves(t) for t in runs[stage]))
    assert read, f"{stage} recorded no curated read: the trace is broken"
    loose = sorted(read - covered[stage] - set(_exempt(stage)))
    assert not loose, (f"{stage} reads curated file(s) whose CONTENT is in no part of its key: {loose} — add each to "
                       "its key (`build.curated_parts`; the atlas: `ATLAS_INPUTS`), or to `build.NOT_CONTENT_KEYED` "
                       "(the atlas: `NOT_ATLAS_INPUTS`) with the reason it needs none")


@pytest.mark.parametrize("stage", sorted(STAGE_MODULES))
def test_net2_every_curated_leaf_a_stage_s_modules_name_is_content_keyed(runs, covered, stage):
    named, sites = {}, set()
    for m in sorted(_modules(runs, stage)):
        leaves, s = _named(REPO_ROOT / m)
        for leaf in leaves:
            named.setdefault(leaf, m)
        sites |= s
    loose = {leaf: m for leaf, m in sorted(named.items()) if leaf not in covered[stage] | set(_exempt(stage))}
    assert not loose, (f"{stage} imports code naming curated file(s) whose CONTENT is in no part of its key: {loose} — "
                       "key it (`build.curated_parts`; the atlas: `ATLAS_INPUTS`) or exempt it with its reason")
    assert not sites - set(DYNAMIC), (f"{stage}: a curated leaf reached by a computed name: {sorted(sites - set(DYNAMIC))}"
                                      " — name the leaf, or declare the site in DYNAMIC with what keys it")


def test_the_clim_stage_records_the_files_it_opens(runs):
    """(T1455; T1827: the authored tidal gauges too) What the clim run records is what it OPENS, not what a module named at import."""
    assert set().union(*(_leaves(t) for t in runs["clim"])) == {"gauges.datum_change_stations", "gauges.tidal_stations"}


def test_every_declared_site_and_exemption_is_live(runs, covered):
    """A DYNAMIC site that is gone from its module, an exemption naming no leaf, or one the key holds anyway, is refused
    (no rot). A site is checked in its module's source: some are imported only on production paths."""
    sites = set().union(*(_named(REPO_ROOT / m)[1] for m in {m for m, _ in DYNAMIC}))
    assert set(DYNAMIC) <= sites, f"DYNAMIC names sites that are gone: {sorted(set(DYNAMIC) - sites)}"
    leaves = {f"{b}.{k}" for b, f in Curated.model_fields.items() for k in f.annotation.model_fields}
    for st in STAGE_MODULES:
        ex = set(_exempt(st))
        assert ex <= leaves, f"{st}: exemptions name no curated leaf: {sorted(ex - leaves)}"
        assert not ex & covered[st], f"{st}: exempt yet content-keyed: {sorted(ex & covered[st])}"


def test_every_area_file_is_in_the_tiles_and_atlas_keys(covered):
    """THE DYNAMIC SITE THE MINI NEVER TAKES (it has no `file` def): the atlas cuts and the tiles draw every areas def's
    polygons (`load_area_polys`), and a def naming a file by `file` reads that file. Its content must be in both keys,
    or a moved vertex ships a stale `sign_zone` layer (hole 1) and leaves the atlas's cut where it was."""
    named = {f"waters.{ad['file']}" for ad in load_area_split_defs() if ad.get("file")}
    assert named, "no areas def names a file: this pin has nothing to hold"
    for st in ("atlas", "tiles"):
        assert named <= covered[st], f"areas defs name file(s) the {st} key does not hold: {sorted(named - covered[st])}"


# ------------------------------------------------------------------------------------------------- the two holes

def test_hole1_the_tiles_key_holds_every_file_an_areas_def_names(tmp_path, monkeypatch):
    """A one-byte change of the sign zones' file moves the tiles key; a def naming a second file is in it too."""
    from pipeline.tests.test_build_key_holes import _fake_tools, _tiles_build
    curated_root(monkeypatch, tmp_path / "curated")
    build = _tiles_build(tmp_path, monkeypatch)
    _fake_tools(tmp_path / "bin", "tippecanoe v2.79.0")
    monkeypatch.setenv("PATH", f"{tmp_path / 'bin'}{os.pathsep}/usr/bin{os.pathsep}/bin")
    files = area_files()
    assert set(files) == {"added_areas", "wildlife_areas"}
    before = B.tiles_key(build)
    assert set(before["area_files"]) == {"added_areas", "wildlife_areas"}
    sign = files["added_areas"]
    sign.write_bytes(sign.read_bytes() + b" ")
    after = B.tiles_key(build)
    assert after != before and after["areas"] == before["areas"]
    second = tmp_path / "more_areas.geojson"
    second.write_text('{"type": "FeatureCollection", "features": []}')
    defs_file = Path(B.CURATED.waters.area_closures)
    doc = json.loads(defs_file.read_text(encoding="utf-8"))
    doc["areas"].append({"id": "t1229", "file": str(second), "name_field": "name", "not_drawn": "a test"})
    defs_file.write_text(json.dumps(doc), encoding="utf-8")
    with_second = B.tiles_key(build)
    assert set(with_second["area_files"]) == {"added_areas", "wildlife_areas", str(second)}
    second.write_text('{"type": "FeatureCollection", "features": [] }')
    assert B.tiles_key(build)["area_files"] != with_second["area_files"]
    second.unlink()
    with pytest.raises(FileNotFoundError):
        B.tiles_key(build)


def test_hole2_the_atlas_records_the_book_name_links():
    """`pinned_by_override` makes and names items from the overrides: their content is an atlas input."""
    assert "curated:regulations.book_name_links" in I.ATLAS_INPUTS
    assert I.LISTED_AFTER.keys() <= I.ATLAS_INPUTS.keys()


def test_hole3_the_reach_key_holds_the_cuts_a_closed_area_lands_in(covered):
    """Found by net 2 over the production reach run's modules (the mini has no confirmed closed area): a confirmed
    closed area's new end binds once it has landed as a cut in the curated cuts file (`dfo_salmon.landed_resolver` ->
    `review.proposals.landed_cut`, which reads that file itself)."""
    from pipeline.atlas.reach import dfo_salmon
    assert callable(dfo_salmon.landed_resolver)
    assert "waters.cuts" in covered["reach"]


# ------------------------------------------------------------------------- the source registry is no code of the map data

#: (T1493) the credit, licence and notice words, and the module that writes them into files
REGISTRY = {"pipeline/common/sources.py", "pipeline/common/licence.py"}
#: stages whose output no word of the registry can reach (facts and deliver do read it: `schema`, `release.manifest`)
WORDLESS = ("atlas", "clim", "reach", "tiles")
#: {(module, function): why its registry import is no read of a stage}
REGISTRY_WRITERS = {("pipeline/atlas/waters/added_streams/build_dataset.py", "write"):
                    "the by-hand generator of `added_streams.json` (its own `main`); no stage calls it"}


def _file_of(module: str) -> str | None:
    p = REPO_ROOT.joinpath(*module.split("."))
    f = p / "__init__.py" if (p / "__init__.py").is_file() else p.with_suffix(".py")
    return str(f.relative_to(REPO_ROOT)) if f.is_file() else None


@functools.cache
def _imports(rel: str) -> frozenset[tuple[str, str]]:
    """{(function or "<module>", repo file)}: every import of a module, one inside a function too, each package's
    `__init__` on the way included."""
    out = set()

    def walk(n, fn):
        for c in ast.iter_child_nodes(n):
            got = set()
            if isinstance(c, ast.Import):
                got = {a.name for a in c.names}
            elif isinstance(c, ast.ImportFrom):
                base = c.module or ""
                if c.level:
                    base = ".".join([*rel.split("/")[:-c.level], *([base] if base else [])])
                got = {base, *(f"{base}.{a.name}" for a in c.names)}
            for m in got:
                parts = m.split(".")
                out.update((fn, f) for i in range(1, len(parts) + 1) if (f := _file_of(".".join(parts[:i]))))
            walk(c, c.name if isinstance(c, (ast.FunctionDef, ast.AsyncFunctionDef)) else fn)
    walk(ast.parse((REPO_ROOT / rel).read_text(encoding="utf-8")), "<module>")
    return frozenset(out)


def _ways_to_registry(mods: set[str], home: str) -> set[tuple[str, str]]:
    """{(module, function)}: each import, on a path the mini does not take, that would load the registry. Followed from
    every module the stage loaded and, through imports inside functions too, every module of its own package (`home`);
    past any other module only what its import runs (module level). NOT SEEN: an import inside a function of a module
    outside both, and one by a computed name."""
    @functools.cache
    def loads(rel: str) -> frozenset[str]:                 # what importing `rel` runs
        seen, todo = set(), [rel]
        while todo:
            if (f := todo.pop()) not in seen:
                seen.add(f)
                todo += [d for fn, d in _imports(f) if fn == "<module>"]
        return frozenset(seen)
    out, seen, todo = set(), set(), sorted(mods)
    while todo:
        if (m := todo.pop()) in seen:
            continue
        seen.add(m)
        for fn, d in _imports(m):
            if (m, fn) in REGISTRY_WRITERS:
                out.add((m, fn))
                continue
            got = loads(d)
            if got & REGISTRY:
                out.add((m, fn))
            todo += [x for x in got if x.startswith(home)]
    return out


@pytest.mark.parametrize("stage", WORDLESS)
def test_no_map_data_stage_loads_the_source_registry(runs, stage):
    """(T1493) A new credit line once asked for a new atlas (an hour and more), because a list reader stood beside the
    registry: what a stage loads is its code. None loads it in its run, nor could on a path the mini does not take (the
    tiles' town labels, their archive's dictionary; `_ways_to_registry` says what it cannot see). It stays code of any
    stage that does load it: nothing is left out."""
    mods = {m for m in _modules(runs, stage) if m.startswith("pipeline/")}
    assert mods and not mods & REGISTRY
    home = str(Path(_file_of(STAGE_MODULES[stage][0])).parent) + "/"
    found = _ways_to_registry(mods, home)
    assert found <= REGISTRY_WRITERS.keys()
    if stage == "atlas":
        assert found == REGISTRY_WRITERS.keys(), "a listed writer is gone: take it out"


def test_the_bundle_does_not_load_the_source_registry(tmp_path_factory):
    mods = set(SC.Trace(mini_chain.traces(tmp_path_factory) / "bundle").modules)
    assert "pipeline/common/licensed_file.py" in mods and not mods & REGISTRY


def test_every_module_the_atlas_loads_still_makes_it_behind(tmp_path_factory, tmp_path, monkeypatch):
    """(T1493) The other half: the record of a real (mini) atlas run, each of its modules edited in turn. Every one is
    named, the licensed file's reader too; the source registry's words are not."""
    code = I.code_stamp(mini_chain.traces(tmp_path_factory) / "atlas")
    assert {"pipeline/common/licensed_file.py", "pipeline/atlas/graph/names.py",
            "pipeline/common/curated.py"} <= code["modules"].keys()
    (tmp_path / I.META).write_text(json.dumps({I.CODE: code}), encoding="utf-8")
    assert I.code_behind(tmp_path) == []
    real, edited = SC._abs, tmp_path / "edited.py"

    def behind_after_editing(rel: str) -> list[str]:
        edited.write_bytes(real(rel).read_bytes() + b"\n# edited\n")
        monkeypatch.setattr(SC, "_abs", lambda r: edited if r == rel else real(r))
        return I.code_behind(tmp_path)
    for rel in sorted(code["modules"]):
        assert behind_after_editing(rel) == [f"{rel} (code): changed since the atlas was built"]
    for rel in sorted(REGISTRY):
        assert behind_after_editing(rel) == []
