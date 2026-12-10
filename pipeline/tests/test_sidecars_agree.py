"""T679 #15 (owner kept, 2026-11-20): `atlas.sidecars` is a SUPPORTED LABEL-ONLY PATH, and its files must be the atlas
build's own: on an atlas built by this code from today's curated files, a sidecar run writes every file of `SIDECARS` byte
for byte as the build did (`disagreements`). The no-data tests pin the comparison; the slow one runs it on the atlas under
test (`ATLAS_BUILD` names a side build)."""
from __future__ import annotations

from pathlib import Path

import pytest

from pipeline.atlas import sidecars as SC
from pipeline.tests import under_test


def test_the_comparison_names_a_differing_and_a_missing_file(tmp_path):
    a, b = tmp_path / "build", tmp_path / "side"
    a.mkdir()
    b.mkdir()
    for d in (a, b):
        (d / "registry.json").write_text("{}")
    assert SC.disagreements(a, b) == []
    (b / "registry.json").write_text('{"items": []}')
    (a / "region_home.json").write_text("{}")
    assert SC.disagreements(a, b) == [f"region_home.json: missing in {b}", "registry.json"]


def test_every_file_a_sidecar_run_writes_is_a_sidecar_never_a_link_written_through():
    """`widening_fold_report.json` was written through its link into the source atlas (T679 #15)."""
    import inspect
    import re
    src = inspect.getsource(SC.write_sidecars)
    written = set(re.findall(r'dest / "([a-z_]+\.json)"', src)) | {"registry.json", "region_home.json"}
    assert written <= set(SC.SIDECARS), sorted(written - set(SC.SIDECARS))


def test_a_tidal_cut_the_build_cut_at_is_named_curated_by_the_sidecar_too():
    """T1493 lane K: the build cuts at splits.json AND at every `cut` row of waters/tidal_limits.json
    (`tidal.curated_cuts`); the sidecar once read splits.json alone and refused Sheldens Creek's tidal cut as "not in
    cuts.json". Both now take the one list."""
    from pipeline.atlas.splits import tidal as T
    limits = T.parse({"format": T.FORMAT, "waters": [
        {"blk": "-2400000001", "name": "Sheldens Creek", "limit": "cut",
         "at": {"coord": [-131.76003, 53.14746], "measure": 62.0, "label": "Spur 19 Bridge site"}}]})
    cuts, _, id_of = T.curated_cuts([], limits)
    sid = id_of["-2400000001"]
    assert [d.id for d in cuts] == [sid] and sid.startswith("sheldens_creek__")
    row = {"split_id": sid, "blk": "-2400000001", "route_measure": 62.0, "label": "x", "anchor_type": "point"}
    assert SC.enrich_resolved([row], cuts)[0]["source"] == "curated"
    with pytest.raises(SystemExit, match="tidal"):
        SC.enrich_resolved([row], [])


@pytest.mark.slow
@pytest.mark.needs_atlas
def test_the_two_writers_agree_on_the_atlas_under_test(request, tmp_path):
    """The atlas under test must be built by this code from today's curated files (a side build, or the served atlas
    right after its build): a sidecar run beside it writes every sidecar byte for byte as the build did."""
    build = under_test.atlas(request)
    SC.write_sidecars(build, tmp_path / "side", log=lambda *_: None)
    assert SC.disagreements(build, tmp_path / "side") == []


def test_a_fold_input_changed_since_the_build_is_named_and_the_folds_are_never_run_again(monkeypatch):
    """T1493 lane K: a sidecar run reads the FINISHED registry, so it copies the build's fold reports and runs no fold;
    a fold input (slough calls, pond calls, areas) changed since the build is named, for a refusal."""
    from pipeline.atlas import inputs as I
    now = {k: I.digest(k, I.default_path(k)) for k in SC.FOLD_INPUTS}
    monkeypatch.setattr(I, "recorded", lambda _b: dict(now))
    assert SC.fold_inputs_behind(Path("x")) == []
    monkeypatch.setattr(I, "recorded", lambda _b: {**now, "curated:waters.pond_calls": "sha256:old"})
    assert SC.fold_inputs_behind(Path("x")) == [f"{I.default_path('curated:waters.pond_calls').name} "
                                                "(curated:waters.pond_calls)"]
    import inspect
    src = inspect.getsource(SC.write_sidecars)
    assert not any(f in src for f in ("merge_flowing_polygons", "fold_confirmed_sloughs", "fold_widening_ponds",
                                      "move_lake_loops"))


def test_a_braid_copy_of_a_cut_keeps_its_authored_offset_and_confidence():
    """T1493 lane K: the 13 braid rows of r-5fdc1a49235d's `splits.resolved.json` lost them, so the build and the
    sidecar disagreed."""
    from pipeline.atlas.splits.braid_sweep import _authored
    from pipeline.common.models import SplitPoint
    from pipeline.common.models.splits import AnchorType
    sp = SplitPoint(split_id="a", blk="1", route_measure=5.0, fid="", label="x", anchor_type=AnchorType.point,
                    anchor_offset_m=200.0, anchor_offset_dir="downstream", confidence="low")
    assert _authored(sp) == {"anchor_offset_m": 200.0, "anchor_offset_dir": "downstream", "confidence": "low"}
