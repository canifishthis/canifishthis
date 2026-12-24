"""The HYDAT refresh script the owner is told to run (owner 2026-10-22 late: "the feed should check for hydat releases then
have a way for a notification to be sent that the hydat needs to be updated"). The feeds worker decides when a notice is
due and writes it into `index.json` (`maintenanceNotices`: gauges.saved, gauges.golden and gauges.hydat-check tests); the
notice's action is this script, by path.
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
#: the command the worker's notice prints (`HYDAT_ACTION`), read from its source so a renamed script fails here
HYDAT_ACTION = re.search(r'^export const HYDAT_ACTION = "([^"]+)";$',
                         (ROOT / "app/workers/feeds/src/gauges/publish.ts").read_text(encoding="utf-8"), re.M)[1]


def test_the_hydat_action_is_a_script_that_exists():
    assert HYDAT_ACTION == "scripts/update-hydat.sh"
    script = ROOT / HYDAT_ACTION
    assert script.exists()
    text = script.read_text()
    assert text.startswith("#!/usr/bin/env bash")
    assert "set -euo pipefail" in text
    # the order is the point: fetch, envelope, then the bundle through heavy.sh; (T557) no second gauge publisher —
    # the feeds worker re-ranks once clim.json is on R2
    steps = ["fetch_data.py --layers hydat", "pipeline.gauges.feed.climatology", "scripts/heavy.sh"]
    body = text[text.index("set -euo pipefail"):]             # the commands, not the header's description of them
    at = [body.index(s) for s in steps]
    assert at == sorted(at)
    assert "pipeline.gauges.feed.publish" not in body
    assert '--out "$FEED/clim.json"' in body
    assert "scripts/heavy.sh build 40 -- $PY -m pipeline build" in body


def test_update_hydat_ends_with_the_release_command_and_uploads_nothing():
    # T68 made the new release reach R2 from this script (`--upload` -> `release.publish --yes`, to whatever R2_BUCKET
    # named, past every deploy gate). (T994 #1) The script now uploads nothing: after the build (the release waits in
    # CANDIDATE) it prints the one release path, `pipeline release --staging`; production stays the owner's `--prod`.
    text = (ROOT / HYDAT_ACTION).read_text()
    body = text[text.index("set -euo pipefail"):]
    build = body.index("scripts/heavy.sh build 40 -- $PY -m pipeline build --hold-latest")
    hand = body.index("$PY -m pipeline release --staging")
    assert build < hand
    assert "pipeline.deliver.release.publish" not in body and "boto3" not in body and "R2_BUCKET" not in body


def test_update_hydat_parses():
    import subprocess
    script = ROOT / HYDAT_ACTION
    assert subprocess.run(["bash", "-n", str(script)], capture_output=True).returncode == 0
