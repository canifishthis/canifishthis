"""(T1493 step 6) THE STAGING UPLOAD'S INPUTS ARE ASKED IN PREFLIGHT: `release.inputs_problems` names each missing one
with the command that makes it, and the list cannot fall behind deploy/staging/upload.sh."""
from __future__ import annotations

import json
import re
from pathlib import Path

from pipeline import release as R

ROOT = Path(__file__).resolve().parents[2]
UPLOAD = ROOT / "deploy" / "staging" / "upload.sh"


def test_every_local_input_the_upload_names_is_asked_in_preflight():
    """A path under data/generated/ or app/node_modules/ that upload.sh reads is in `STAGE7_INPUTS` (asked at stage 1)
    or in `BUILT_FOR_STAGE7` (the build writes it; stage 7 checks it against the candidate). A new input added to the
    upload without its preflight row fails here."""
    text = re.sub(r"(?m)^\s*#.*$", "", UPLOAD.read_text(encoding="utf-8"))      # code only, not the comments
    named = sorted(set(re.findall(r"(?:data/generated|app/node_modules)/[\w./-]*\w", text)))
    asked = [str(p.relative_to(ROOT)) if p.is_relative_to(ROOT) else str(p) for _, p, _, _ in R.STAGE7_INPUTS]
    # the inputs' paths are read through GENERATED: in this checkout they sit under ROOT/data/generated
    asked = [re.sub(r"^.*?(data/generated/)", r"\1", a) for a in asked]
    built = [re.sub(r"^.*?(data/generated/)", r"\1", str(b)) for b in R.BUILT_FOR_STAGE7]
    covered = [n for n in named if any(n == a or n.startswith(a + "/") for a in asked + built)]
    assert named, "upload.sh names no local input: the pattern above no longer reads it"
    assert covered == named, f"upload.sh reads {sorted(set(named) - set(covered))}: add each to release.STAGE7_INPUTS"


def _inputs(tmp_path: Path, monkeypatch, sidecar_bytes: int | None = 5) -> dict:
    paths = {"dir": tmp_path / "hydat", "file": tmp_path / "clim.json"}
    monkeypatch.setattr(R, "STAGE7_INPUTS", (("HYDAT daily means", paths["dir"], "dir", "scripts/update-hydat.sh"),
                                             ("clim", paths["file"], "file", "make clim")))
    tiles = tmp_path / "tiles"
    tiles.mkdir()
    monkeypatch.setattr(R, "GENERATED", type("G", (), {"tiles": tiles})())
    sidecar = tiles / "basemap.meta.json"
    if sidecar_bytes is not None:
        sidecar.write_text(json.dumps({"basemap_version": "b", "sha256": "s", "bytes": sidecar_bytes}))
    monkeypatch.setattr(R, "basemap_sidecar", lambda: sidecar)
    monkeypatch.setattr(R, "tools_problems", lambda: [])
    paths["basemap"] = tiles / "basemap.pmtiles"
    return paths


def test_each_missing_or_empty_input_is_named_with_what_makes_it(tmp_path, monkeypatch):
    p = _inputs(tmp_path, monkeypatch)
    bad = R.inputs_problems()
    assert len(bad) == 3
    assert "HYDAT daily means" in bad[0] and "is missing — scripts/update-hydat.sh" in bad[0]
    assert "clim" in bad[1] and "make clim" in bad[1]
    assert "the basemap" in bad[2] and "sidecar says 5 B" in bad[2]
    p["dir"].mkdir()
    p["file"].write_text("")
    bad = R.inputs_problems()
    assert "is empty — scripts/update-hydat.sh" in bad[0] and "is empty — make clim" in bad[1]
    (p["dir"] / "07EA004.json").write_text("{}")
    p["file"].write_text("{}")
    p["basemap"].write_bytes(b"1234")                          # not the sidecar's bytes
    assert R.inputs_problems() == [f"the basemap {R.rel(p['basemap'])} is 4 B, its sidecar says 5 B — "
                                   "`python -m pipeline.deliver.tiles.basemap --release-only`"]
    p["basemap"].write_bytes(b"12345")
    assert R.inputs_problems() == []


def test_an_unreadable_sidecar_is_left_to_the_basemap_check(tmp_path, monkeypatch):
    """`check_basemap` refuses an unreadable sidecar with its cause; the inputs check does not say it twice."""
    p = _inputs(tmp_path, monkeypatch, sidecar_bytes=None)
    p["dir"].mkdir()
    (p["dir"] / "x.json").write_text("{}")
    p["file"].write_text("{}")
    assert R.inputs_problems() == []


def test_the_tools_are_asked_in_preflight_and_again_at_stage_7(monkeypatch, tmp_path):
    # (T1640) an empty release root: `check_inputs` reads the CANDIDATE pointer, which a machine that built has
    monkeypatch.setattr(R, "release_root", lambda: tmp_path)
    said = {("gh", "auth", "status"): (1, "You are not logged in"), ("rclone", "listremotes"): (0, "other:\n")}
    monkeypatch.setattr(R, "tool_says", lambda cmd: said[tuple(cmd)])
    got = R.tools_problems()
    assert got[0].startswith("`gh auth status` failed (rc=1)") and "You are not logged in" in got[0]
    assert got[1].startswith("the rclone remote `r2:` is not configured")
    monkeypatch.setattr(R, "inputs_problems", lambda: got)
    f = R.check_inputs(R.Ctx())
    assert not f.ok and "2 input(s) the staging upload reads are not ready" in f.said and "gh auth status" in f.said
