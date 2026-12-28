"""T547 / T599 step 1: the atlas records the curated inputs it was built from (`pipeline.atlas.inputs`), and no cheap
build step writes the curated tree.

Pinned: every input key digests; a byte change of any input names that file; a cut's label is not a cut but its anchor
is; a skipped input (`--no-splits`) is "behind"; an empty record is refused with the backfill command; the backfill
writes only what it proved; every `CURATED.` key the atlas build's modules name is an input or a listed non-input;
`write_artifact` writes the same pickle bytes with or without a record (the record moves only the meta file).
"""
from __future__ import annotations

import copy
import hashlib
import json
import os
import pickle
import re
import stat
import subprocess
import sys
from pathlib import Path

import pytest

from pipeline.atlas import inputs as I
from pipeline.common.curated import CURATED, make_root
from pipeline.common.io.serialize import write_artifact

REPO = Path(__file__).resolve().parents[2]


@pytest.fixture(autouse=True)
def _own_source_hash_cache(tmp_path, monkeypatch):
    """(T1605) The atlas record reads the live build's source-hash cache. These tests hash a stand-in file, so they get
    their own (absent) cache: under `--with-data` the live `data/generated/source-hashes.json` is a real, untracked file
    the isolation guard refuses an unmarked test."""
    from pipeline.common import source_hash
    monkeypatch.setattr(source_hash, "live_cache", lambda: tmp_path / "source-hashes.json")


@pytest.fixture
def gpkg(tmp_path):
    p = tmp_path / "fwa.gpkg"
    p.write_bytes(b"not a real gpkg")
    return p


#: the source files (T1333: one key per file the atlas reads; no FWA file in a test: the stand-in file is hashed for each)
SOURCES = I.SOURCE_KEYS


def _src(gpkg) -> dict:
    return {k: gpkg for k in SOURCES}


def _atlas(tmp_path: Path, hashes: dict) -> Path:
    """An atlas recording `hashes` and (T1171) a code stamp that is current (test_build_key_holes.py moves it)."""
    from pipeline.common import stepcache as SC
    d = tmp_path / "atlas"
    d.mkdir(exist_ok=True)
    write_artifact({"g": 1}, str(d / "graph.pkl"), input_hashes=hashes)
    meta = I.read_meta(d)
    # (a real record always names a package and a config value: an empty set is refused, test_build_key_holes.py)
    meta[I.CODE] = {"modules": SC.code_now(["pipeline/atlas/graph/graph.py"]), "reads": {},
                    "packages": SC.package_versions(["pyyaml"]), "config": SC.config_now(["curated"]), **SC.stage_env()}
    I.write_meta(d, meta)
    return d


def test_every_input_digests_and_a_current_atlas_is_not_behind(tmp_path, gpkg):
    now = I.digests(_src(gpkg))
    assert list(now) == list(I.ATLAS_INPUTS)
    assert now["curated:waters.cuts"].startswith("anchors:")
    assert all(v.startswith("sha256:") for k, v in now.items() if k != "curated:waters.cuts")    # (T1223) sources too
    assert I.behind(_atlas(tmp_path, now), now) == []


@pytest.mark.parametrize("key", [k for k in I.ATLAS_INPUTS if k.startswith("curated:")])
def test_a_changed_input_is_named(tmp_path, gpkg, key):
    now = I.digests(_src(gpkg))
    old = dict(now, **{key: now[key][:-4] + "0000"})
    got = I.behind(_atlas(tmp_path, old), now)
    assert len(got) == 1
    assert got[0].startswith(f"{I.curated_path(key).name} ({key}): changed since the atlas was built — rebuild: ")
    assert I.REBUILD in got[0]


def test_an_empty_record_is_refused_with_the_backfill_command(tmp_path, gpkg):
    got = I.behind(_atlas(tmp_path, {}), I.digests(_src(gpkg)))
    assert len(got) == 1 and "records no inputs" in got[0] and "--backfill" in got[0]


def test_a_skipped_or_unrecorded_input_is_behind(tmp_path, gpkg):
    now = I.digests(_src(gpkg))
    rec = dict(now, **{"curated:waters.cuts": I.not_read("--no-splits")})
    del rec["curated:waters.slough_calls"]
    got = I.behind(_atlas(tmp_path, rec), now)
    assert [g.split(" (")[0] for g in got] == [I.curated_path("curated:waters.cuts").name,
                                                I.curated_path("curated:waters.slough_calls").name]
    assert "built without it, not read (--no-splits)" in got[0]
    assert "records no digest" in got[1]


def test_an_atlas_recorded_before_an_input_was_listed_says_so(tmp_path, gpkg):
    """(T1229) An atlas recorded before an input was listed (`regulations.book_name_links`, T1242's
    `waters.loop_exemptions`) is behind on it, saying why: never a crash, never "changed"."""
    now = I.digests(_src(gpkg))
    got = I.behind(_atlas(tmp_path, {k: v for k, v in now.items() if k not in I.LISTED_AFTER}), now)
    assert got == [f"{I.curated_path(key).name} ({key}): the atlas was recorded before this input was listed "
                   f"({I.LISTED_AFTER[key]}) — rebuild: {I.REBUILD}" for key in I.LISTED_AFTER]


def test_build_paths_follow_the_build_flags(gpkg):
    import argparse
    from pipeline.common.curated import SOURCE
    a = argparse.Namespace(source="/x", no_splits=True, splits=None,
                           name_variants=None, no_added_lakes=False, added_lakes="/x/lakes.geojson",
                           no_added_streams=True, added_streams=None)
    got = I.build_paths(a)
    # (T1333) every source key is its file under the `--source` tree
    assert {k: got[k] for k in SOURCES} == {k: Path(getattr(SOURCE.under("/x"), k.split(":", 1)[1])) for k in SOURCES}
    assert got["source:fwa"] == SOURCE.under("/x").fwa and got["source:fwa_coast"] == SOURCE.under("/x").fwa_coast
    assert {k: v for k, v in I.build_paths(argparse.Namespace(**dict(vars(a), source=None))).items()
            if k in SOURCES} == {k: I.default_path(k) for k in SOURCES}          # no flag: the configured files
    assert got["curated:waters.cuts"] == got["curated:waters.tidal"] == "not read (--no-splits)"
    assert got["curated:waters.added_streams"] == "not read (--no-added-streams)"
    assert got["curated:waters.added_lakes"] == Path("/x/lakes.geojson")
    assert "curated:waters.name_variants" not in got     # the default file


def test_every_area_layer_and_area_cut_layer_is_keyed_by_its_file():
    """(T1333) The atlas key holds the file of every fetched layer `area_closures.json` names (derived from the file:
    `area_source_keys`) and of every layer an `area_boundary` cut names (`get_area_polys`); each resolves through
    `SOURCE.layer` (an old one-file name does not)."""
    from pipeline.common.curated import SOURCE, SOURCE_LAYERS
    areas = json.loads(Path(CURATED.waters.area_closures).read_text(encoding="utf-8"))["areas"]
    layers = {a["layer"] for a in areas if a.get("layer")}
    cuts = json.loads(Path(CURATED.waters.cuts).read_text(encoding="utf-8"))
    from pipeline.atlas.splits.splits import split_index
    layers |= {sp["anchor"]["area_layer"] for sp in split_index(cuts).values()
               if (sp.get("anchor") or {}).get("area_layer")}
    assert layers, "no area layer named: the test reads nothing"
    for layer in sorted(layers):
        SOURCE.layer(layer)                                             # a known name (raises otherwise)
        assert f"source:{SOURCE_LAYERS[layer]}" in I.ATLAS_INPUTS, f"{layer}: its file is no atlas input"
    with pytest.raises(KeyError, match="no source layer 'parks_bc'"):
        I.area_source_keys([{"id": "x", "layer": "parks_bc"}], cuts={})
    # (2a review) a cut's own area layer is keyed even when no areas def names it: derived, never by coincidence
    cut = {"waterbodies": [{"splits": [{"anchor": {"type": "area_boundary", "area_layer": "waterfalls"}}]}]}
    assert set(I.area_source_keys([], cuts=cut)) == {"source:waterfalls"}
    with pytest.raises(KeyError, match=r"cuts.json 'area_boundary': no source layer 'parks_bc'"):
        I.area_source_keys([], cuts={"x": [{"type": "area_boundary", "area_layer": "parks_bc"}]})


def test_a_cut_label_is_not_a_cut_but_its_anchor_is(tmp_path):
    doc = json.loads(Path(CURATED.waters.cuts).read_text(encoding="utf-8"))
    wb = next(w for w in doc["waterbodies"] if w.get("splits"))
    base = tmp_path / "base.json"
    base.write_text(json.dumps(doc))
    relabel = copy.deepcopy(doc)
    next(w for w in relabel["waterbodies"] if w.get("splits"))["splits"][0]["label"] = "renamed by a test"
    moved = copy.deepcopy(doc)
    sp = next(w for w in moved["waterbodies"] if w.get("splits"))["splits"][0]
    sp["anchor"] = dict(sp["anchor"], _test_moved=1, offset_m=float(sp["anchor"].get("offset_m") or 0) + 7)
    k = "curated:waters.cuts"
    for name, d in (("relabel", relabel), ("moved", moved)):
        (tmp_path / f"{name}.json").write_text(json.dumps(d))
    assert wb["splits"]
    assert I.digest(k, tmp_path / "relabel.json") == I.digest(k, base)
    assert I.digest(k, tmp_path / "moved.json") != I.digest(k, base)


def test_backfill_writes_only_what_it_proved(tmp_path, gpkg, monkeypatch):
    d = _atlas(tmp_path, {})
    monkeypatch.setattr(I, "default_path", lambda key: gpkg if key in SOURCES else I.curated_path(key))
    # the cuts are proven by git AND by split_anchors.json equal to the anchors now
    from pipeline.atlas.splits.splits import anchor_digests
    (d / "split_anchors.json").write_text(json.dumps(anchor_digests(json.loads(
        Path(CURATED.waters.cuts).read_text(encoding="utf-8")))))
    unproven_key = "curated:waters.found_names"
    monkeypatch.setattr(I, "git_proof", lambda p, ts: None if Path(p) == I.curated_path(unproven_key) else "git: test")
    os.utime(gpkg, (0, 0))                      # before any build_ts
    got, unproven = I.backfill(d, log=lambda *_: None)
    assert unproven == [f"{I.curated_path(unproven_key).name} ({unproven_key})"]
    assert set(got) == set(I.ATLAS_INPUTS) - {unproven_key}
    meta = I.read_meta(d)
    assert meta["input_hashes"] == got and set(meta["input_hashes_backfilled"]["proof"]) == set(got)
    left = I.behind(d, I.digests())
    assert len(left) == 1 and f"({unproven_key}): the atlas records no digest" in left[0]
    # a second run proves only what is still missing, and keeps every recorded digest as it was
    monkeypatch.setattr(I, "git_proof", lambda p, ts: "git: test")
    again, unproven = I.backfill(d, log=lambda *_: None)
    assert set(again) == {unproven_key} and unproven == []
    assert I.read_meta(d)["input_hashes"] == {k: {**got, **again}[k] for k in I.ATLAS_INPUTS}
    with pytest.raises(SystemExit, match="already records"):
        I.backfill(d, log=lambda *_: None)


def test_backfill_adds_only_the_inputs_a_record_lacks(tmp_path, gpkg, monkeypatch):
    """T678: the first coast-cut atlas records the older inputs as built; its coast inputs are added by proof and
    a recorded digest is never rewritten, even one the tree has moved past (the release must still see it behind)."""
    monkeypatch.setattr(I, "default_path", lambda key: gpkg if key in SOURCES else I.curated_path(key))
    monkeypatch.setattr(I, "git_proof", lambda p, ts: "git: test")
    os.utime(gpkg, (0, 0))
    now = I.digests()
    added = ("curated:waters.tidal_split_authority", "curated:waters.shore_held", "source:fwa_coast")
    rec = {k: v for k, v in now.items() if k not in added}
    rec["curated:waters.tidal"] = "sha256:" + "0" * 64          # an input the tree moved past
    d = _atlas(tmp_path, rec)
    got, unproven = I.backfill(d, log=lambda *_: None)
    assert set(got) == set(added) and unproven == []
    meta = I.read_meta(d)
    assert meta["input_hashes"]["curated:waters.tidal"] == "sha256:" + "0" * 64
    assert list(meta["input_hashes"]) == list(I.ATLAS_INPUTS)
    assert [b.split(" (")[1].split(")")[0] for b in I.behind(d, now)] == ["curated:waters.tidal"]


def test_backfill_refuses_cuts_whose_anchor_record_differs(tmp_path, gpkg, monkeypatch):
    d = _atlas(tmp_path, {})
    (d / "split_anchors.json").write_text(json.dumps({"some_cut": "0" * 16}))
    monkeypatch.setattr(I, "default_path", lambda key: gpkg if key in SOURCES else I.curated_path(key))
    monkeypatch.setattr(I, "git_proof", lambda p, ts: "git: test")
    _got, unproven = I.backfill(d, log=lambda *_: None)
    assert unproven == [f"{I.curated_path('curated:waters.cuts').name} (curated:waters.cuts)"]


def test_the_record_moves_only_the_meta_file(tmp_path):
    a, b = tmp_path / "a" / "graph.pkl", tmp_path / "b" / "graph.pkl"
    obj = {"nodes": list(range(50)), "name": "x"}
    write_artifact(obj, str(a))
    write_artifact(obj, str(b), input_hashes={"curated:waters.cuts": "anchors:00"})
    assert a.read_bytes() == b.read_bytes() == pickle.dumps(obj, protocol=pickle.HIGHEST_PROTOCOL)
    assert json.loads((b.parent / "graph.pkl.meta.json").read_text())["input_hashes"] == {
        "curated:waters.cuts": "anchors:00"}


#: modules under pipeline/atlas that are not the build: promote reads the corpus to check the rules' boundary ids
NOT_THE_BUILD = ("promote.py",)
#: modules the atlas build imports from outside pipeline/atlas to read a curated file. (T1229) `pipeline/atlas/reach/` is
#: the reach stage, skipped above; the atlas imports `covered` (its `default_overrides()`, `pinned_by_override`), `extent`,
#: `models` and the package from it, and only `covered` names a curated key. `test_stage_content_keys.py` scans every
#: module the atlas really imports.
INDIRECT = ("pipeline/tools/slough_calls.py", "pipeline/gauges/matches.py", "pipeline/gauges/review.py",
            "pipeline/atlas/reach/covered.py")


def test_every_curated_key_the_atlas_build_names_is_an_input_or_a_listed_non_input():
    files = [p for p in (REPO / "pipeline/atlas").rglob("*.py")
             if not {"reach", "tests", "__pycache__"} & set(p.relative_to(REPO / "pipeline/atlas").parts)
             and p.name not in NOT_THE_BUILD]
    files += [REPO / f for f in INDIRECT]
    named = set()
    for p in files:
        named |= {f"curated:{m}" for m in re.findall(r"CURATED\.(\w+\.\w+)", p.read_text(encoding="utf-8"))}
    named |= {"curated:waters.added_areas", "curated:waters.wildlife_areas"}     # by name, from an areas.json def's `file` (`_resolve_area_file`)
    recorded = {f"curated:{I.RECORD_NAME_OF[k]}" if k in I.RECORD_NAME_OF else k for k in I.ATLAS_INPUTS}
    missing = sorted(named - recorded - set(I.NOT_ATLAS_INPUTS))
    assert not missing, f"the atlas build reads curated key(s) it does not record: {missing} — add each to " \
                        "atlas.inputs.ATLAS_INPUTS, or to NOT_ATLAS_INPUTS with the reason"
    assert not set(I.ATLAS_INPUTS) & set(I.NOT_ATLAS_INPUTS)


def test_a_renamed_key_keeps_its_record_name(tmp_path, gpkg):
    """(T1192) `waters.areas` / `waters.tidal` became `area_closures` / `tidal_limits`. An atlas meta keeps the names its
    inputs were recorded under, so the record names stay and resolve to the renamed keys (`RECORD_NAME_OF`): the live
    atlas's record is not stranded as "records no digest" of files whose bytes never moved."""
    from pipeline.common import curated as C
    assert I.RECORD_NAME_OF == {"curated:waters.areas": "waters.area_closures",
                                "curated:waters.tidal": "waters.tidal_limits"}
    for record, key in I.RECORD_NAME_OF.items():
        old, new = record.split(".", 1)[1], key.split(".", 1)[1]
        assert record in I.ATLAS_INPUTS and new in C.Waters.model_fields and old not in C.Waters.model_fields
        assert I.curated_path(record) == Path(getattr(CURATED.waters, new))
    now = I.digests(_src(gpkg))
    assert {"curated:waters.areas", "curated:waters.tidal"} <= set(now)
    assert I.behind(_atlas(tmp_path, now), now) == []


# --------------------------------------------------------------------------- T599 §4.4: no cheap step writes curated

def _tree_digest(root: Path) -> str:
    h = hashlib.sha256()
    for p in sorted(root.rglob("*")):
        h.update(str(p.relative_to(root)).encode())
        if p.is_file():
            h.update(p.read_bytes())
    return h.hexdigest()


#: (command, the return codes that are an answer, not a failure). The cheap steps a build / release starts with.
CHEAP_STEPS = (
    (["pipeline.tools.audit.check_curated", "--waters"], {0}),
    (["pipeline.atlas.inputs"], {0, 1}),                       # 1 = the atlas is behind (an answer)
    (["pipeline", "build", "--dry-run"], {0}),
    (["pipeline.regs.review.apply", "--check"], {0, 1}),       # 1 = marks not landed (an answer)
)


@pytest.mark.needs_atlas
@pytest.mark.needs_source
def test_no_cheap_build_step_writes_the_curated_tree(tmp_path):
    root = make_root(tmp_path / "curated")
    for p in [root, *root.rglob("*")]:
        p.chmod(p.stat().st_mode & ~(stat.S_IWUSR | stat.S_IWGRP | stat.S_IWOTH))
    before = _tree_digest(root)
    env = {**os.environ, "CURATED_ROOT": str(root)}
    try:
        for cmd, ok in CHEAP_STEPS:
            got = subprocess.run([sys.executable, "-m", *cmd], cwd=REPO, env=env, capture_output=True, text=True)
            said = (got.stdout + got.stderr)[-1500:]
            assert got.returncode in ok, f"{' '.join(cmd)} rc={got.returncode} under a read-only curated tree:\n{said}"
            assert "PermissionError" not in said and "Read-only" not in said, f"{' '.join(cmd)} tried to write:\n{said}"
        assert _tree_digest(root) == before
    finally:
        for p in [root, *root.rglob("*")]:
            p.chmod(p.stat().st_mode | stat.S_IWUSR)


# --------------------------------------------------------------- T547 §3: a rule's boundary id must keep its place

def _reg(d: Path, bounds: dict[str, str]) -> Path:
    from pipeline.common.section_handles import FILENAME
    d.mkdir(parents=True)
    (d / FILENAME).write_text(d.name)
    (d / "registry.json").write_text(json.dumps({"items": [
        {"id": "gnis:1", "boundaries": [{"id": i, "ref": r} for i, r in bounds.items()]}]}))
    (d / "split_unplaced.json").write_text("[]")           # T743: every cut placed
    I.write_complete(d, {})
    return d


def test_promote_refuses_a_rule_boundary_that_moved_to_another_lake(tmp_path, monkeypatch):
    from pipeline.atlas import promote as PR
    named = "nanaimo_river__nanaimo_lakes_2"
    target = _reg(tmp_path / "full", {"nanaimo_river__nanaimo_lakes": "lake:329101304", named: "lake:329101307",
                                      "x__gone": "lake:1", "y__unnamed": "lake:5"})
    cand = _reg(tmp_path / "full_next", {"nanaimo_river__nanaimo_lakes": "lake:329101307", named: "lake:329101304",
                                         "y__unnamed": "lake:6", "z__new": "lake:7"})   # no net loss
    monkeypatch.setattr(PR, "curated_boundary_ids", lambda: {named, "x__gone"})
    kw = dict(target=target, tiles=tmp_path / "tiles", bundle=tmp_path / "b.sqlite", log=lambda *_: None)
    assert PR.promote(cand, dry_run=True, **kw)["moved"] == [f"{named}: lake:329101307 -> lake:329101304"]
    with pytest.raises(SystemExit, match="1 boundary id"):
        PR.promote(cand, **kw)
    assert (target / "registry.json").exists() and cand.exists()          # nothing renamed
    got = PR.promote(cand, accept_moved=True, **kw)
    assert got["moved"] and json.loads((target / "registry.json").read_text())["items"][0]["boundaries"][1]["ref"] \
        == "lake:329101304"


def test_the_curated_rules_name_the_suffixed_lake_boundary():
    from pipeline.atlas import promote as PR
    assert "nanaimo_river__nanaimo_lakes_2" in PR.curated_boundary_ids()


# ------------------------------------------------------- T547 §4: only a finished build is promoted, and safely

def test_promote_refuses_an_unfinished_candidate(tmp_path):
    from pipeline.atlas import promote as PR
    target = _reg(tmp_path / "full", {"a__lake": "lake:1"})
    cand = _reg(tmp_path / "full_next", {"a__lake": "lake:1"})
    kw = dict(target=target, tiles=tmp_path / "tiles", bundle=tmp_path / "b.sqlite", log=lambda *_: None)
    I.clear_complete(cand)                                  # a build that started and died
    with pytest.raises(SystemExit, match="not a finished atlas: no COMPLETE.json"):
        PR.promote(cand, **kw)
    # a dry run is refused before it answers, and an empty folder too (T866 D5: was test_one_data_flow.py's copy)
    with pytest.raises(SystemExit, match="not a finished atlas: no COMPLETE.json"):
        PR.promote(cand, dry_run=True, **kw)
    (tmp_path / "empty").mkdir()
    with pytest.raises(SystemExit, match="not a finished atlas"):
        PR.promote(tmp_path / "empty", dry_run=True, **kw)
    I.write_complete(cand, {})
    (cand / "registry.json").rename(cand / "registry.json.gone")   # listed, then missing: refused by the handles check
    with pytest.raises(SystemExit, match="not a finished atlas"):
        PR.promote(cand, **kw)
    (cand / "registry.json.gone").rename(cand / "registry.json")
    (cand / "extra.json").write_text("{}")
    I.write_complete(cand, {})
    (cand / "extra.json").unlink()
    with pytest.raises(SystemExit, match="extra.json is listed in COMPLETE.json and missing"):
        PR.promote(cand, **kw)
    I.clear_complete(cand)
    assert PR.promote(cand, no_marker="a sidecars --out farm", **kw)["to"] == str(target.resolve())


def test_a_net_boundary_loss_is_refused_unless_accepted(tmp_path, monkeypatch):
    from pipeline.atlas import promote as PR
    assert PR.boundary_loss("items  ...\nboundaries  before 27,197   after 27,190   delta -7\n") == 7
    assert PR.boundary_loss("boundaries  before 10   after 12   delta +2") == 0
    target = _reg(tmp_path / "full", {"a__lake": "lake:1"})
    cand = _reg(tmp_path / "full_next", {"a__lake": "lake:1"})

    class Done:
        returncode, stdout, stderr = 0, "boundaries  before 2   after 1   delta -1\n\nDIFFERS\n", ""
    monkeypatch.setattr(PR.subprocess, "run", lambda *a, **k: Done)
    kw = dict(target=target, tiles=tmp_path / "tiles", bundle=tmp_path / "b.sqlite", log=lambda *_: None)
    with pytest.raises(SystemExit, match="1 fewer boundaries"):
        PR.promote(cand, **kw)
    assert cand.exists()
    PR.promote(cand, accept_loss=True, **kw)
    assert not cand.exists()


@pytest.mark.parametrize("code, said, why", [
    (1, "items  before 1   after 1\n", "ended with an error (exit 1)"),
    (0, "items  before 1   after 1\n", "has no line for the boundaries"),
    (0, "boundaries  before 1   after 1   delta +0\n", "stopped before its result"),
])
def test_a_parity_report_that_did_not_finish_is_refused(tmp_path, monkeypatch, code, said, why):
    """`boundary_loss` reads a report with no boundaries line as 0 lost, so a crashed report promoted the candidate."""
    from pipeline.atlas import promote as PR
    target = _reg(tmp_path / "full", {"a__lake": "lake:1"})
    cand = _reg(tmp_path / "full_next", {"a__lake": "lake:1"})

    class Done:
        returncode, stdout, stderr = code, said, "Traceback"
    monkeypatch.setattr(PR.subprocess, "run", lambda *a, **k: Done)
    with pytest.raises(SystemExit) as e:
        PR.promote(cand, target=target, tiles=tmp_path / "tiles", bundle=tmp_path / "b.sqlite", log=lambda *_: None,
                   accept_loss=True)
    assert str(e.value) == (f"promote: refused — the parity report against full {why} (its output is above), so nobody "
                            "knows which cuts the candidate lost. Fix that and promote again; nothing was moved")
    assert cand.exists() and target.exists()


def test_a_failed_second_rename_restores_the_served_atlas(tmp_path, monkeypatch):
    from pipeline.atlas import promote as PR
    target = _reg(tmp_path / "full", {"a__lake": "lake:1"})
    cand = _reg(tmp_path / "full_next", {"a__lake": "lake:1"})
    real = Path.rename

    def rename(self, dst):
        if self.name == "full_next":
            raise OSError("disk said no")
        return real(self, dst)
    monkeypatch.setattr(Path, "rename", rename)
    with pytest.raises(OSError, match="disk said no"):
        PR.promote(cand, target=target, tiles=tmp_path / "tiles", bundle=tmp_path / "b.sqlite", log=lambda *_: None)
    assert (target / "registry.json").exists() and not (tmp_path / "full.prev").exists() and cand.exists()



def test_a_missing_source_file_is_never_an_empty_layer(tmp_path):
    """(T1333 2a review, W46) the one-file gpkg was always whole; the split files can go missing one at a time: a
    reader asking `has_layer` of a missing FILE is told so (raises naming its fetch), never "no such layer" (which
    read as an empty park, no units, no wetlands). A present file without the layer is False."""
    import sqlite3

    from pipeline.atlas.fwa import FWADataAccessor
    from pipeline.common.curated import SOURCE
    tree = SOURCE.under(tmp_path)
    with pytest.raises(FileNotFoundError, match=r"provincial_parks\.gpkg is missing; fetch it"):
        FWADataAccessor(tree).has_layer("provincial_parks")
    tree.fwa.parent.mkdir(parents=True)
    with sqlite3.connect(tree.fwa) as db:
        db.execute("CREATE TABLE gpkg_contents (table_name TEXT)")
        db.execute("INSERT INTO gpkg_contents VALUES ('streams')")
    fwa = FWADataAccessor(tree)
    assert fwa.has_layer("streams") and not fwa.has_layer("wetlands")
    assert fwa.layer_names == ["streams"]                       # a listing of the tree: what a scratch tree has

def test_promote_onto_a_folder_with_no_registry_has_nothing_to_compare(tmp_path):
    from pipeline.atlas import promote as PR
    cand = _reg(tmp_path / "full_next", {"a__lake": "lake:1"})
    (tmp_path / "full").mkdir()
    got = PR.promote(cand, target=tmp_path / "full", tiles=tmp_path / "tiles", bundle=tmp_path / "b.sqlite",
                     log=lambda *_: None, dry_run=True)
    assert got["parity"] == ""


def _parity_word(tmp_path, before: dict, after: dict) -> str:
    import subprocess
    import sys
    for name, item in (("a", before), ("b", after)):
        (tmp_path / name).mkdir(exist_ok=True)
        (tmp_path / name / "registry.json").write_text(json.dumps({"items": [item]}))
    got = subprocess.run([sys.executable, "-m", "pipeline.tools.audit.build_parity", str(tmp_path / "a"),
                          str(tmp_path / "b")], capture_output=True, text=True, check=True)
    return got.stdout.strip().split("\n")[-1]


def test_parity_reads_every_field_of_an_item(tmp_path):
    """It compared a chosen few: a cut that lost the alias a rule binds by, or whose label moved it 9 km, was IDENTICAL."""
    cut = {"id": "x__s", "ref": "split:x__s", "kind": "point", "label": "100 m above the bridge", "aliases": ["old__s", "o2"]}
    item = {"id": "gnis:1", "name": "X", "section_ids": ["1:0", "1:5"], "aliases": ["gnis:2"], "boundaries": [cut]}

    def with_cut(**kw):
        return {**item, "boundaries": [{**cut, **kw}]}
    assert _parity_word(tmp_path, item, item) == "IDENTICAL"
    assert _parity_word(tmp_path, item, {**item, "section_ids": ["1:5", "1:0"], "ref_ids": []}) == "IDENTICAL"
    assert _parity_word(tmp_path, item, with_cut(aliases=["o2", "old__s"])) == "IDENTICAL"
    assert _parity_word(tmp_path, item, with_cut(aliases=["o2"])) == "DIFFERS"
    assert _parity_word(tmp_path, item, with_cut(label="9,000 m above the bridge")) == "DIFFERS"
    assert _parity_word(tmp_path, item, {**item, "aliases": []}) == "DIFFERS"
    assert _parity_word(tmp_path, item, {**item, "ref_ids": ["gnis:3"]}) == "DIFFERS"


# --------------------------------------------------------------- T1713 (facts-1): a promoted atlas holds its own files

def _own_atlas(d: Path, words: str) -> Path:
    from pipeline.common.section_handles import FILENAME
    d.mkdir(parents=True)
    (d / FILENAME).write_text("h")
    (d / "registry.json").write_text(json.dumps({"items": []}))
    (d / "split_unplaced.json").write_text("[]")
    (d / "graph.pkl").write_text(words)
    I.write_complete(d, {})
    return d


def _linked(d: Path, over: Path) -> Path:
    d.mkdir()
    for p in over.iterdir():
        (d / p.name).symlink_to(p)
    return d


def test_an_atlas_of_links_into_the_live_one_is_promoted_with_its_own_files(tmp_path):
    from pipeline.atlas import promote as PR
    live = _own_atlas(tmp_path / "full", "the graph")
    side = _linked(tmp_path / "side", live)
    kw = dict(target=live, tiles=tmp_path / "tiles", bundle=tmp_path / "b.sqlite", log=lambda *_: None)
    PR.promote(side, **kw)
    assert (live / "graph.pkl").read_text() == "the graph" and not any(p.is_symlink() for p in live.iterdir())
    (live / "graph.pkl").write_text("changed in place")
    assert (tmp_path / "full.prev" / "graph.pkl").read_text() == "the graph"       # a copy: `.prev` is not written through
    # links into `.prev`, which the next promote deletes
    PR.promote(_linked(tmp_path / "side2", tmp_path / "full.prev"), **kw)
    assert (live / "graph.pkl").read_text() == "the graph"


def test_a_link_to_a_file_that_is_gone_refuses_before_anything_moves(tmp_path):
    from pipeline.atlas import promote as PR
    live, other = _own_atlas(tmp_path / "full", "live"), _own_atlas(tmp_path / "other", "x")
    side = _linked(tmp_path / "side", other)
    (other / "graph.pkl").unlink()
    with pytest.raises(SystemExit, match="graph.pkl"):
        PR.promote(side, target=live, tiles=tmp_path / "t", bundle=tmp_path / "b", log=lambda *_: None, no_marker="test")
    assert (live / "graph.pkl").read_text() == "live" and side.is_dir()
