"""(T1462, owner 2026-12-07 pick A "Published releases") THE TILE BUILDS PUBLISHED RELEASES NAMED, AND WHAT EACH HIDES.

    python -m pipeline.deliver.release.published_tiles                       # the record, one line per build
    python -m pipeline.deliver.release.published_tiles --add data/release/<r-id>   # the release flow's step (below)

A data release may pair with an older tile build of its sid space only when that build hides nothing the release did not
prove (T1276, `release.manifest.tiles_compatible`). WHICH builds, and WHAT each hides, come from THIS committed record
(`RECORD`), never from the release root's folders: the same inputs give the same release id on any machine, an extra or
unpublished local cut is not judged, and a build phones may still hold is never dropped by a local clean-up (deleting its
folder changes nothing here). Owner 2026-12-07: "The same id on any machine, and a build phones may still hold is never
dropped by a local clean-up".

The record: {"$about", "builds": {"<tile id>": [piece handle, ...] sorted, or null}}. null: a build released before
T1276 kept no calm record (`tiles/calm.py` `RECORD`), so it proves nothing: a release in its sid space narrows
`tiles.compatible` (unproven, as T1276 says). A build is never removed or changed once written (`add` refuses a change).

WHO WRITES IT: the release flow only, on the release branch (`python -m pipeline release --staging`, stage 5 `follows`,
row `published-tiles` of `pipeline/release_follows.py`): the candidate's own tile build is added with the hidden set its
version folder records (null where none), committed alone with the release id, and pushed with the release's commits by
the push gate before the upload; the branch reaches main by its merge-back PR (W47). A step that cannot read, write or
commit the record STOPS the release (W46), never skips. The build reads the record as it stands when the release is cut:
every build a release before it published.

Seeded once 2026-12-11 (T1462) from the releases tagged `data/<r-id>` on GitHub (the staging uploads since T995) whose
manifests this machine held: r-5fdc1a49235d (tiles deb54c0d7e11b146.16c39578ec8b, its calm record: 730 pieces) and
r-cb33c6f1a341 (tiles d1d41f99e934f3a1.2fec32703b09, released before T1276: null). r-0aec88ed3edb and r-cdf4f2afe5fe
(tagged, manifests no longer on disk) are older atlases' sid spaces, which no release of today's atlas judges.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Dict, FrozenSet, Optional

#: the committed record, beside the module (like `app_reads.json`)
RECORD = Path(__file__).resolve().parent / "published_tiles.json"

ABOUT = ("T1462: every tile build a published release named, with the side-channel pieces it hides zoomed out (null: "
         "released before T1276, proves nothing). Written only by the release flow (pipeline release --staging, follows "
         "row published-tiles), on the release branch; read by release/manifest.py tiles_compatible. Never edit by hand.")

Builds = Dict[str, Optional[FrozenSet[int]]]


#: the repo path of the record (what `git show <tag>:<path>` reads at a data tag)
REPO_PATH = "pipeline/deliver/release/published_tiles.json"

#: (T1462 review 2) the data/<r-id> tags pushed BEFORE the record existed: their builds are the seed above (r-5fdc1a49235d,
#: r-cb33c6f1a341) or older atlases' sid spaces (r-0aec88ed3edb, r-cdf4f2afe5fe). Every other data/* tag carries the
#: record as its release committed it, and HEAD's record must hold every build that one names (`not_held`): a build
#: missing here would leave `tiles.compatible` wide, the direction T1276 exists to stop. Never add a tag to this list.
PRE_RECORD_TAGS = frozenset({
    "data/r-0aec88ed3edb",  # path-label: a git tag name (data/<r-id>), not a path
    "data/r-5fdc1a49235d",  # path-label: a git tag name (data/<r-id>), not a path
    "data/r-cb33c6f1a341",  # path-label: a git tag name (data/<r-id>), not a path
    "data/r-cdf4f2afe5fe",  # path-label: a git tag name (data/<r-id>), not a path
})


def parse(text: str, where: str) -> Builds:
    """The builds of a record's text. RAISES on a malformed record."""
    blob = json.loads(text)
    builds = blob.get("builds") if isinstance(blob, dict) else None
    if not isinstance(builds, dict):
        raise SystemExit(f"published tiles: {where} has no `builds` map")
    return {k: (None if v is None else frozenset(int(x) for x in v)) for k, v in builds.items()}


def load(path: Optional[Path] = None) -> Builds:
    """Every published tile build and what it hides (None: no record). RAISES on a missing or malformed record: an
    absent record is a bug, never "no published builds" (AGENTS 37)."""
    p = Path(path or RECORD)
    if not p.is_file():
        raise SystemExit(f"published tiles: {p} is missing; it is committed (T1462) — restore it from git")
    return parse(p.read_text(encoding="utf-8"), str(p))


def not_held(head: Builds, tagged: Dict[str, Optional[Builds]]) -> list:
    """(T1462 review 2) what stops a release: each data/<r-id> tag (`tagged`: tag -> the record at that tag, None where
    the tag holds none) whose builds HEAD's record (`head`) does not hold as the tag says. A tag in `PRE_RECORD_TAGS` is
    exempt; any other tag with no record is a problem (its build is unknown, so the list could widen). Sorted."""
    out = []
    for tag in sorted(tagged):
        if tag in PRE_RECORD_TAGS:
            continue
        rec = tagged[tag]
        if rec is None:
            out.append(f"{tag} holds no {REPO_PATH}: a release tagged after T1462 commits it, so the build it published "
                       "is unknown here and tiles.compatible could widen")
            continue
        for b in sorted(rec):
            if b not in head:
                out.append(f"{tag} published tile build {b}, which this checkout's record does not hold")
            elif head[b] != rec[b]:
                out.append(f"{tag} recorded tile build {b} with another hidden set than this checkout's record")
    return out


def dump(builds: Builds, path: Optional[Path] = None) -> None:
    """Write the record whole, sorted (AGENTS 19: the same builds give the same bytes)."""
    out = {"$about": ABOUT,
           "builds": {k: (None if v is None else sorted(v)) for k, v in sorted(builds.items())}}
    text = "{\n" + f' "$about": {json.dumps(out["$about"], ensure_ascii=False)},\n "builds": {{\n' + ",\n".join(
        f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in out["builds"].items()) + "\n }\n}\n"
    path = Path(path or RECORD)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def add(builds: Builds, tile_id: str, hidden: Optional[FrozenSet[int]]) -> Builds:
    """`builds` with `tile_id` recorded as hiding `hidden`. A build recorded already must say the same: a published build
    never changes (a different set means another build under the same id, refused)."""
    if tile_id in builds:
        if builds[tile_id] != hidden:
            raise SystemExit(f"published tiles: {tile_id} is recorded already with another hidden set; a published "
                             "build never changes — read why before going on")
        return builds
    return {**builds, tile_id: hidden}


def add_release(release_dir: Path, path: Optional[Path] = None) -> bool:
    """The release flow's step: record the tile build `release_dir`'s manifest names as current, with the hidden set its
    version folder records (`tiles.calm.read_record`; None where none). True when the record changed. RAISES when the
    manifest names no tiles or the build's folder is missing (the release cannot say what it publishes)."""
    from pipeline.deliver.tiles.calm import read_record
    release_dir = Path(release_dir)
    m = json.loads((release_dir / "manifest.json").read_text(encoding="utf-8"))
    cur = ((m.get("tiles") or {}).get("current") or {}).get("id")
    if not cur:
        raise SystemExit(f"published tiles: {release_dir}/manifest.json names no current tile build")
    vdir = release_dir.parent / "tiles" / cur
    if not vdir.is_dir():
        raise SystemExit(f"published tiles: {vdir} is missing: the release names tiles it does not hold")
    before = load(path)
    after = add(before, cur, read_record(vdir))
    if after == before:
        return False
    dump(after, path)
    return True


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--add", type=Path, metavar="RELEASE_DIR", help="record that release's current tile build")
    a = ap.parse_args(argv)
    if a.add:
        changed = add_release(a.add)
        print(f"published tiles: {'recorded' if changed else 'already recorded'} the tile build of {a.add.name}")
        return 0
    for k, v in sorted(load().items()):
        print(f"{k}  {'no record (proves nothing)' if v is None else f'{len(v)} hidden'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
