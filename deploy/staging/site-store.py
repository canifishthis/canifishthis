#!/usr/bin/env python3
"""STAGING ONLY (T1643). A finished website build, kept and used again when everything that decides it is the same: the
commit, the data release, the B.C. day the pages are for, the build's settings, and the earlier builds it is compared with.
Anything different, missing or damaged is a full build, and the log says which and why. A stored page is never changed: no
renaming, no part of a build is reused. The store is a GitHub artifact of the staging deploy's own runs.

  site-store.py find   says what decides this build; writes name=, day= and run= (the run that stored it, empty: none) to
                       $GITHUB_OUTPUT. The build must then be made for that day (SITE_DAY).
  site-store.py pack   app/dist/web-staging + app/dist/seo -> app/dist/site-store (site.tar, store.json: every file's sha256)
  site-store.py open   app/dist/site-store -> those two folders, once every file is checked. Exit 3: not used, the reason said
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / "app/dist"
STORE = DIST / "site-store"
TREES = ("web-staging", "seo")
WORKFLOW = ".github/workflows/staging-deploy.yml"
#: what the export and the page build read from the environment (app/apps/mobile, tools/seo/build.ts `readIosTeamId`), and the runner's image
SETTINGS = re.compile(r"^(EXPO_|CIFT_|NODE_ENV$|NODE_OPTIONS$|EAS_|Image(OS|Version)$)")


class NotUsed(Exception):
    """why a stored build is not used"""


def run(*cmd: str) -> str:
    return subprocess.run(cmd, cwd=ROOT, check=True, stdout=subprocess.PIPE, text=True).stdout.strip()


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def file_sha(p: Path) -> str:
    with open(p, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def decides(day: str) -> dict[str, str]:
    """everything that decides a build, by name"""
    if run("git", "status", "--porcelain", "--", "app", "deploy"):
        raise SystemExit("site-store: app/ or deploy/ has uncommitted changes: no commit names this build")
    release = (ROOT / "data/release/LATEST").read_text().strip()
    ios = Path.home() / ".canifishthis/ios-team-id"
    settings = {k: v for k, v in sorted(os.environ.items()) if SETTINGS.match(k)}
    settings |= {"node": run("node", "--version"), "ios-team-id file": ios.read_text() if ios.exists() else ""}
    # as build.ts `previousSnapshot`: the kept snapshots of other releases (this build writes its own)
    before = {p.name: file_sha(p) for p in sorted((DIST / "seo-snapshots").glob("*.json")) if p.stem != release}
    # the export writes the tags at its commit and the UTC day into the app (app/apps/mobile/version-stamp.js)
    stamp = [sorted(run("git", "tag", "--points-at", "HEAD").split()), datetime.now(UTC).date().isoformat()]
    return {"commit": run("git", "rev-parse", "HEAD"), "release": release, "tags or UTC day": sha(json.dumps(stamp).encode()),
            "manifest": file_sha(ROOT / "data/release" / release / "manifest.json"), "day": day,
            "settings": sha(json.dumps(settings, sort_keys=True).encode()), "earlier builds": sha(json.dumps(before).encode()) if before else "none"}


def name_of(d: dict[str, str]) -> str:
    return f"site_{d['commit'][:12]}_{d['release']}_{d['day']}_{sha(json.dumps(d, sort_keys=True).encode())[:16]}"


def api(path: str) -> dict:
    return json.loads(run("gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/actions/{path}"))


def ours(artifact: dict) -> bool:
    """stored by the staging deploy itself, on main or an rc tag: a pull request's run (a fork's too) can store any name"""
    w = artifact["workflow_run"]
    if w["repository_id"] != w["head_repository_id"]:
        return False
    r = api(f"runs/{w['id']}")
    return (r["path"].split("@")[0] == WORKFLOW and r["event"] in ("push", "workflow_dispatch")
            and re.fullmatch(r"main|v\d+\.\d+\.\d+-rc\.\d+", r["head_branch"] or "") is not None)


def why_none(name: str) -> str:
    """how the newest stored build differs"""
    stored = [a["name"] for a in api("artifacts?per_page=100")["artifacts"] if a["name"].startswith("site_") and not a["expired"]]
    if not stored:
        return "no finished build of exactly this is stored"
    mine, theirs = name.split("_"), stored[0].split("_")
    differs = [w for w, a, b in zip(("commit", "data release", "day"), mine[1:4], theirs[1:4], strict=True) if a != b]
    return f"none is stored for exactly this; the newest ({stored[0]}) has another {', '.join(differs) or 'setting, tag, manifest or earlier build'}"


def find() -> None:
    day = run("node", "app/tools/build-seo.mjs", "--print-day").splitlines()[-1]
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", day):
        raise SystemExit(f"site-store: the build's day is not a day: {day!r}")
    d = decides(day)
    name, found = name_of(d), ""
    print("site-store: this build is decided by " + ", ".join(f"{k} {v[:12]}" for k, v in d.items()))
    try:
        good = [a for a in api(f"artifacts?name={name}&per_page=100")["artifacts"] if not a["expired"] and ours(a)]
        found = str(max(good, key=lambda a: a["created_at"])["workflow_run"]["id"]) if good else ""
        print(f"site-store: run {found} stored it as {name}" if found else f"site-store: a full build: {why_none(name)}")
    except (subprocess.CalledProcessError, KeyError, TypeError, ValueError) as e:
        found = ""
        print(f"::warning::site-store: a full build: GitHub could not be asked for a stored one ({e!r})")
    with open(os.environ["GITHUB_OUTPUT"], "a") as f:
        f.write(f"name={name}\nday={day}\nrun={found}\n")


def listing(root: Path) -> dict[str, str]:
    """every file under the two folders and its sha256; anything that is not a plain file or folder is refused"""
    out = {}
    for t in TREES:
        if not (root / t).is_dir():
            raise NotUsed(f"it holds no {t}")
        for p in sorted((root / t).rglob("*")):
            if p.is_symlink() or not (p.is_file() or p.is_dir()):
                raise NotUsed(f"{p.relative_to(root)} is not a plain file")
            if p.is_file():
                out[p.relative_to(root).as_posix()] = file_sha(p)
    return out


def pack(day: str) -> None:
    files = listing(DIST)
    shutil.rmtree(STORE, ignore_errors=True)
    STORE.mkdir(parents=True)
    with tarfile.open(STORE / "site.tar", "w") as t:
        for tree in TREES:
            t.add(DIST / tree, tree)
    (STORE / "store.json").write_text(json.dumps({"decides": decides(day), "files": files}))
    print(f"site-store: packed {len(files)} files, {(STORE / 'site.tar').stat().st_size / 1e6:.0f} MB")


def open_(day: str) -> None:
    out = STORE / "open"
    try:
        if not (STORE / "store.json").is_file() or not (STORE / "site.tar").is_file():
            raise NotUsed("it could not be fetched")
        kept, now = json.loads((STORE / "store.json").read_text()), decides(day)
        if kept["decides"] != now:
            raise NotUsed("another " + ", ".join(k for k in {**now, **kept["decides"]} if kept["decides"].get(k) != now.get(k)))
        shutil.rmtree(out, ignore_errors=True)
        with tarfile.open(STORE / "site.tar") as t:
            t.extractall(out, filter="data")
        got = listing(out)
        if got != kept["files"]:
            bad = sorted(k for k in got.keys() | kept["files"].keys() if got.get(k) != kept["files"].get(k))
            raise NotUsed(f"{len(bad)} file(s) are missing, extra or damaged: {', '.join(bad[:3])}")
        for t_ in TREES:
            shutil.rmtree(DIST / t_, ignore_errors=True)
            (out / t_).rename(DIST / t_)
        (STORE / "used").touch()   # the workflow does not store it again
        print(f"site-store: the stored build is used: {len(got)} files, every sha256 checked")
    except (NotUsed, OSError, EOFError, tarfile.TarError, ValueError, KeyError, TypeError, AttributeError) as e:
        print(f"::warning::site-store: a full build: the stored one is not used: {e or repr(e)}")
        raise SystemExit(3) from e
    finally:
        shutil.rmtree(out, ignore_errors=True)


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) == 2 else ""
    if what == "find":
        find()
    elif what in ("pack", "open"):
        (pack if what == "pack" else open_)(os.environ["SITE_DAY"])
    else:
        sys.exit("usage: site-store.py find | pack | open (SITE_DAY=<the day `find` said>)")
