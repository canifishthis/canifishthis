"""(T1493 step 6, G11) THE DATA ROLLBACK REFUSES what the live apps cannot read: `rollback_gate.problems` over the live
manifest's minAppVersion and the target's formats; and both rollback paths ask it before the pointer moves."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

from pipeline.deliver.release import rollback_gate as G

ROOT = Path(__file__).resolve().parents[2]
#: 0.3.0 reads paint/5 and paint/4; 0.5.0 dropped paint/4 (it reads paint/5 only)
APPS = {"0.2.0": {"paint": ["paint/4"]}, "0.3.0": {"paint": ["paint/5", "paint/4"]}, "0.5.0": {"paint": ["paint/5"]}}


def _m(rid: str, fmt: str, stamp: str | None) -> dict:
    return {"data_release": rid, **({"minAppVersion": stamp} if stamp else {}),
            "files": {"paint": {"url": f"{rid}/paint.bin.gz", "format": fmt}}}


def test_a_target_every_live_app_reads_may_go_back():
    assert G.problems(_m("r-new", "paint/5", "0.3.0"), _m("r-old", "paint/5", "0.3.0"), APPS) == []


def test_a_target_in_a_format_the_newest_live_app_no_longer_reads_is_refused():
    """The live app's minimum data format (paint/5 from 0.5.0) is above the target's (paint/4): refused, named."""
    bad = G.problems(_m("r-new", "paint/5", "0.3.0"), _m("r-old", "paint/4", "0.2.0"), APPS)
    assert len(bad) == 1 and bad[0].startswith("r-old: paint/4 is read by no current app")


def test_a_target_the_live_floor_cannot_read_is_refused():
    """The apps at the live floor (0.2.0) read paint/4 only: a paint/5 target would leave them with data they cannot read."""
    apps = {"0.2.0": {"paint": ["paint/4"]}, "0.3.0": {"paint": ["paint/5", "paint/4"]}}
    bad = G.problems(_m("r-new", "paint/4", "0.2.0"), _m("r-old", "paint/5", "0.3.0"), apps)
    assert bad and "paint/5 needs app >= 0.3.0 but the oldest app allowed is 0.2.0" in bad[0]


def test_the_live_release_itself_and_an_unstamped_live_are_refused():
    assert "is the live release already" in G.problems(_m("r-a", "paint/5", "0.3.0"), _m("r-a", "paint/5", "0.3.0"), APPS)[0]
    assert any("no minAppVersion stamp" in p for p in G.problems(_m("r-a", "paint/5", None), _m("r-b", "paint/5", None), APPS))


def test_the_cli_refuses_an_unreadable_manifest_and_never_passes_it(tmp_path):
    (tmp_path / "live.json").write_text("{not json")
    (tmp_path / "t.json").write_text("{}")
    got = subprocess.run([sys.executable, "-m", "pipeline.deliver.release.rollback_gate", str(tmp_path / "live.json"),
                          str(tmp_path / "t.json")], cwd=ROOT, capture_output=True, text=True)
    assert got.returncode == 2 and "could not be read" in got.stderr


def test_both_rollback_paths_ask_the_gate_before_the_pointer_moves():
    """deploy/prod/rollback.sh (prod, and staging as its rehearsal) asks the gate before its copyto; the staging upload
    keeps the previous pointer before it writes the new one and spares the previous release's keys in its clear."""
    rb = (ROOT / "deploy/prod/rollback.sh").read_text(encoding="utf-8")
    assert rb.index("pipeline.deliver.release.rollback_gate") < rb.index('rclone copyto "$D/release/manifest.previous.json"')
    up = (ROOT / "deploy/staging/upload.sh").read_text(encoding="utf-8")
    keep = up.index('"$D/release/manifest.previous.json" --s3-no-check-bucket')
    assert keep < up.index('cp_ "$M" release/manifest.json')
    assert re.search(r'rclone delete "\$D".*\n.*\n.*PREV_KEEP', up)
    mk = (ROOT / "Makefile").read_text(encoding="utf-8")
    assert "deploy/prod/rollback.sh --bucket bc-fishing-regulations-staging $(if $(GO),,--dry-run)" in mk
