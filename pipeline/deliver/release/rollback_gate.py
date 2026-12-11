"""(T1493 step 6, G11) THE DATA ROLLBACK'S REFUSAL: data goes back to an earlier release only when every app that
applies data today can read it.

    python -m pipeline.deliver.release.rollback_gate <live manifest.json> <target manifest.json>

The apps that apply data today are those at least the LIVE manifest's `minAppVersion` (the oldest app it lets apply it,
stamped by the upload). The target's every format must be read by each of them, through the newest recorded app: the
same rule as the upload's app gate (`app_gate.problems`), asked with the live minimum. So a rollback refuses when the
live app's minimum data format is above the target's (an app that no longer reads the old format, or a format the
live apps' floor cannot read), and names each format. Exit 0 = the rollback may go; 1 = refused, each reason on
stderr; 2 = a manifest could not be read (never a pass). Used by deploy/staging/rollback.sh and deploy/prod/rollback.sh.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from pipeline.deliver.release import app_gate


def problems(live: dict, target: dict, apps: dict | None = None) -> list[str]:
    """Every reason the data may not go back from `live` to `target`; [] when it may."""
    now, to = live.get("data_release"), target.get("data_release")
    if not to:
        return ["the target manifest names no data_release"]
    if now == to:
        return [f"{to} is the live release already: nothing to roll back"]
    floor = live.get("minAppVersion")
    out = [f"{to}: {p}" for p in app_gate.problems(target, floor, apps)]
    if not floor:
        out.append(f"the live release {now} carries no minAppVersion stamp: which apps apply data today is not known, "
                   "so the rollback is refused (never guessed)")
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("live", type=Path, help="the live manifest.json (read from the bucket)")
    ap.add_argument("target", type=Path, help="the manifest.json of the release to go back to")
    a = ap.parse_args(argv)
    try:
        live, target = (json.loads(p.read_text(encoding="utf-8")) for p in (a.live, a.target))
    except (OSError, ValueError) as e:
        print(f"rollback: refused — a manifest could not be read: {type(e).__name__}: {e}", file=sys.stderr)
        return 2
    bad = problems(live, target)
    for p in bad:
        print(f"rollback: refused (G11) — {p}", file=sys.stderr)
    if not bad:
        print(f"rollback: {live.get('data_release')} -> {target.get('data_release')}: every app at least "
              f"{live.get('minAppVersion')} reads every format of {target.get('data_release')}")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
