"""(T251) STAMP A RELEASE'S MANIFEST AT PUBLISH TIME — never inside the deterministic build, which must not read the clock.

    python -m pipeline.deliver.release.stamp data/release/<r>/manifest.json [--min-app-version 0.2.0] [--today 2026-10-28]

Two fields, both outside every hash the release is named by (`data_release` is the sha of its FILES; the manifest is not
one of them), so stamping never changes a file, the tiles block or the data release id — a release without geometry
changes keeps pointing at the same tiles vintage, and nothing is rebuilt or re-uploaded because of a stamp:

    published       the ISO day the release was first published; the regs page says "Regulations as of <date>". Kept
                    once set: publishing the same release again (staging, then production) keeps its first day.
                    `--restamp` sets it to today again.
    minAppVersion   the oldest app (semver) that may apply it; an older app keeps its data and says "Update the app to
                    get new regulations". Set only when asked (`--min-app-version`); `--min-app-version ""` removes it.

The file is rewritten in place (so the local copy is what R2 serves) in the build's own format.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
from pathlib import Path

# (T551) B.C. is on permanent daylight time, UTC-7 all year from 2026-03-08 (the app's clock.ts says the same)
BC_UTC_OFFSET = dt.timezone(dt.timedelta(hours=-7))


def bc_today(now: dt.datetime | None = None) -> dt.date:
    """The B.C. day of an instant (default: now): the day the app's "Regulations as of" and every other day is on."""
    return (now or dt.datetime.now(dt.timezone.utc)).astimezone(BC_UTC_OFFSET).date()


SEMVER = re.compile(r"^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$")
_UNSET = object()


def stamp(m: dict, *, today: dt.date, min_app_version=_UNSET, restamp: bool = False) -> dict:
    """A copy of `m` with `published` (kept if already set, unless `restamp`) and, when given, `minAppVersion`."""
    out = dict(m)
    if restamp or not out.get("published"):
        out["published"] = today.isoformat()
    if min_app_version is not _UNSET:
        if min_app_version in (None, ""):
            out.pop("minAppVersion", None)
        elif not SEMVER.match(str(min_app_version)):
            raise SystemExit(f"stamp: --min-app-version {min_app_version!r} is not a semver (e.g. 0.2.0)")
        else:
            out["minAppVersion"] = str(min_app_version)
    return out


def stamp_file(path: Path, *, today: dt.date, min_app_version=_UNSET, restamp: bool = False) -> dict:
    text = path.read_text()
    m = json.loads(text)
    out = stamp(m, today=today, min_app_version=min_app_version, restamp=restamp)
    if out != m:
        path.write_text(json.dumps(out, indent=1, sort_keys=True) + "\n")     # the build's own format (build.py)
    return out


def carry_stamps(replaced: Path, manifest: Path) -> None:
    """(T1714, release-files-3) a build that ends in a release id already on disk replaces that folder: what `stamp` wrote
    there goes onto the new `manifest`. The id is the content's, so it is the same release, and `published` keeps its first
    day. Nothing to carry (never published, or another id): the manifest is left as it is."""
    if not (replaced / "manifest.json").exists():
        return
    was, now = (json.loads(p.read_text(encoding="utf-8")) for p in (replaced / "manifest.json", manifest))
    kept = {k: was[k] for k in ("published", "minAppVersion") if was.get(k) and not now.get(k)}
    if kept and was.get("data_release") == now.get("data_release"):
        manifest.write_text(json.dumps({**now, **kept}, indent=1, sort_keys=True) + "\n", encoding="utf-8")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("manifest", type=Path)
    ap.add_argument("--min-app-version", default=None)
    ap.add_argument("--today", default=None, help="ISO day (default: today, B.C. clock)")
    ap.add_argument("--restamp", action="store_true", help="set published to today even when already set")
    a = ap.parse_args(argv)
    today = dt.date.fromisoformat(a.today) if a.today else bc_today()
    kw = {} if a.min_app_version is None else {"min_app_version": a.min_app_version}
    out = stamp_file(a.manifest, today=today, restamp=a.restamp, **kw)
    print(f"stamped {a.manifest}: published {out['published']}"
          + (f", minAppVersion {out['minAppVersion']}" if out.get("minAppVersion") else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
