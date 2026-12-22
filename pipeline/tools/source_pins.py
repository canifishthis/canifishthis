"""T416: THE BUILD'S PINNED INPUTS — the big `data/source/` files that are not in git, mirrored to the build-assets
bucket by content, so a fresh clone builds from the same bytes this Mac did.

(T1383) Only frozen copies of UPSTREAM bytes are pinned: a file we make ourselves is either small and in git (the
synopsis extraction and its row boxes, `CURATED.regulations`) or a build output the build makes again (the shipped
`basemap.pmtiles`, from `protomaps/basemap.pmtiles`). A pin whose `url` is null has no bucket copy: `fetch` refuses it naming how its
source is re-fetched (its `upstream`).

    python -m pipeline.tools.source_pins fetch            # download every pin that is missing or differs, then verify
    python -m pipeline.tools.source_pins check            # verify only (exit 1 naming each file that is off)
    python -m pipeline.tools.source_pins pin PATH [...]   # hash + upload a data/source file and record it (rclone)
    python -m pipeline.tools.source_pins pin --dry-run PATH   # print what each file would take up; uploads nothing
    python -m pipeline.tools.source_pins unpinned [--ref origin/release/X ...]
                                                          # list the bucket's files no pin names (deletes nothing)

The manifest is `data/source/pins.json` (in git): per file its size, sha256, the URL it is fetched from, and where its
bytes first came from; a GeoPackage the fetch dated (`<stem>.source.json`, `pipeline.common.source_dates`) also carries
`layer_dates`, the day each layer's source is from. A pinned key is `source/<sha256[:16]>/<name>` — a new version is a new key, so a pin never
changes under a release that was built from it.

(T1089) `pin` stores a file COMPRESSED (zstd, `<key>.zst`) when that saves at least 5 % (a zip, a PDF or a pmtiles is
packed already and goes up as it is). The pin then carries `stored`, `{"codec": "zstd", "bytes": <size in the bucket>}`;
a pin without it is stored as it is, as every pin was before. `bytes` and `sha256` are ALWAYS the unpacked file's, so
`check` reads both kinds alike and `fetch` hashes what it unpacked: the bytes a build reads are the ones pinned, however
they were stored. (Pinned again at another `--level`, the compressed copy is replaced by one that unpacks to the same
bytes; the older pin still fetches.) Runbook: `docs/runbooks/refresh-sources.md`. `data/fetch_data.py` stays the way to REFRESH from upstream (its live
layers drift); pin the result again when a build should move to it.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

import zstandard

from pipeline.common import source_dates
from pipeline.common.curated import ROOT, SOURCE

MANIFEST = SOURCE / "pins.json"
BUCKET = "r2:bc-fishing-build-assets"
BASE_URL = "https://build.canifishthis.ca"

ZSTD = "zstd"
#: a file is packed once per upstream version and unpacks equally fast at any level, so `pin` spends the time
LEVEL = 19
#: a packed copy at or over this share of the file is not worth an unpack on every fetch: the file goes up as it is
WORTH_PACKING = 0.95
#: bucket files no pin names that are still read, with who reads them: `unpinned` never offers one for deletion
READ_WITHOUT_A_PIN = {"DFO_TIDAL_BOUNDARY.gpkg": "data/fetch_data.py --layers tidal_boundary downloads it"}


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        while chunk := fh.read(1 << 24):
            h.update(chunk)
    return h.hexdigest()


def load() -> dict:
    return json.loads(MANIFEST.read_text(encoding="utf-8"))


def local(rel: str) -> Path:
    """Where a pin's key lives on disk."""
    return SOURCE / rel


def key_of(p: Path) -> str:
    """A file's pin key: its path under data/source (else refused: T1383, nothing we make is pinned). The path as named,
    never its link's target (T1333: a worktree links each source file to the main checkout's; the key is where the file
    sits in the tree, `data/source/fwa/fwa.gpkg` -> `fwa/fwa.gpkg`)."""
    p = Path(os.path.abspath(p))
    root = Path(os.path.abspath(SOURCE))
    if p.is_relative_to(root):
        return p.relative_to(root).as_posix()
    raise SystemExit(f"pins: {p} is not under {SOURCE}: only upstream source files are pinned (T1383); a file we make "
                     f"is in git or rebuilt")


def off(rel: str, pin: dict) -> str | None:
    """Why the local copy is not the pin (None when it is). Size first: a full hash of 10 GB takes a minute."""
    p = local(rel)
    if not p.exists():
        return "missing"
    if p.stat().st_size != pin["bytes"]:
        return f"size {p.stat().st_size} != {pin['bytes']}"
    got = sha256(p)
    return None if got == pin["sha256"] else f"sha256 {got[:16]} != {pin['sha256'][:16]}"


def packed_size(rel: str, pin: dict) -> int | None:
    """The size of a pin's compressed copy in the bucket; None when it is stored as it is."""
    stored = pin.get("stored")
    if stored is None:
        return None
    if stored["codec"] != ZSTD:
        raise SystemExit(f"pins: {rel} is stored as {stored['codec']!r}, which this checkout cannot unpack (it reads "
                         f"{ZSTD!r}): update the checkout")
    return stored["bytes"]


def pack(src: Path, dest: Path, level: int) -> None:
    with src.open("rb") as fh, dest.open("wb") as out:
        zstandard.ZstdCompressor(level=level, threads=-1).copy_stream(fh, out, size=src.stat().st_size)


def unpack(packed: Path, dest: Path | None, size: int) -> str:
    """The sha256 of what `packed` holds, written to `dest` (None: hashed only). A file cut short unpacks to fewer
    bytes without an error, so the CALLER compares the sha; one that holds more than `size` bytes stops here."""
    h, n = hashlib.sha256(), 0
    with packed.open("rb") as fh, open(dest or os.devnull, "wb") as out, \
            zstandard.ZstdDecompressor().stream_reader(fh) as reader:
        while chunk := reader.read(1 << 24):
            n += len(chunk)
            if n > size:
                raise zstandard.ZstdError(f"it unpacks to more than the pinned {size} bytes")
            h.update(chunk)
            out.write(chunk)
    return h.hexdigest()


def check() -> int:
    bad = {rel: why for rel, pin in load()["files"].items() if (why := off(rel, pin))}
    for rel, why in bad.items():
        print(f"  ✗ {rel}: {why}")
    print(f"pins: {len(load()['files']) - len(bad)} ok, {len(bad)} off")
    return 1 if bad else 0


def _download(url: str, part: Path) -> str | None:
    """Download into `part`, resuming what is there; why it failed, or None."""
    rc = subprocess.call(["curl", "-fL", "--retry", "5", "-C", "-", "-o", str(part), url])
    return f"curl exit {rc} (rerun to resume)" if rc != 0 else None


def _fetch_raw(pin: dict, dest: Path) -> str | None:
    part = dest.with_name(dest.name + ".part")
    if why := _download(pin["url"], part):
        return why
    got = sha256(part)
    if got != pin["sha256"]:
        part.unlink()
        return f"downloaded sha256 {got[:16]} != pinned {pin['sha256'][:16]}"
    part.rename(dest)
    return None


def _fetch_packed(pin: dict, dest: Path, size: int) -> str | None:
    """The compressed copy is downloaded whole, unpacked beside it and hashed; only the pinned bytes become `dest`. Its
    part file has its own name: a half download of the uncompressed copy is never resumed with compressed bytes."""
    packed = dest.with_name(dest.name + ".zst.part")
    part = dest.with_name(dest.name + ".unpacked.part")
    # a run stopped while unpacking left the whole download: curl has nothing to resume
    if not (packed.exists() and packed.stat().st_size == size):
        if why := _download(pin["url"], packed):
            return why
    try:
        try:
            got = unpack(packed, part, pin["bytes"])
        except zstandard.ZstdError as e:
            packed.unlink()
            return f"the downloaded copy does not unpack ({e}); deleted, rerun to download it again"
        if got != pin["sha256"]:
            packed.unlink()
            return (f"downloaded and unpacked sha256 {got[:16]} != pinned {pin['sha256'][:16]}; deleted, rerun to "
                    f"download it again")
        part.rename(dest)
    finally:
        part.unlink(missing_ok=True)
    packed.unlink()
    return None


def fetch() -> int:
    """Each pin that is off is downloaded (curl, resumable into a `.part` beside it), unpacked when it is stored
    compressed, then hashed; a mismatch fails the run."""
    failed = []
    for rel, pin in load()["files"].items():
        why = off(rel, pin)
        if not why:
            print(f"  ✓ {rel}")
            continue
        if pin["url"] is None:
            # (T1383) no bucket copy of these bytes: never a silent skip, the run fails naming the upstream fetch
            failed.append(f"{rel}: {why}, and it has no bucket copy — {pin['upstream']}")
            continue
        size = packed_size(rel, pin)
        dest = local(rel)
        dest.parent.mkdir(parents=True, exist_ok=True)
        packed = "" if size is None else f", {size / 1e9:.2f} GB compressed"
        print(f"  ↓ {rel} ({pin['bytes'] / 1e9:.2f} GB{packed}) <- {pin['url']}")
        try:
            why = _fetch_raw(pin, dest) if size is None else _fetch_packed(pin, dest, size)
        except OSError as e:                            # a full disk: this file fails by name, the others are still tried
            why = str(e)
        if why:
            failed.append(f"{rel}: {why}")
    for f in failed:
        print(f"  ✗ {f}")
    return 1 if failed else 0


def bucket_objects() -> dict[str, int]:
    """Every file in the bucket and its size (read only)."""
    out = subprocess.run(["rclone", "lsjson", "-R", "--files-only", "--fast-list", "--no-modtime", "--no-mimetype",
                          BUCKET], check=True, capture_output=True, text=True).stdout
    return {o["Path"]: o["Size"] for o in json.loads(out)}


def _keys(files: dict) -> dict[str, str]:
    """{the bucket key a pin names: the pin} of a manifest's `files`."""
    return {pin["url"].removeprefix(BASE_URL + "/"): rel for rel, pin in files.items() if pin["url"]}


def _pins_at(ref: str) -> dict:
    """`pins.json`'s files as the git ref (`origin/release/1.1.0`) has them; a ref git does not know fails."""
    rel = MANIFEST.relative_to(ROOT).as_posix()
    return json.loads(subprocess.run(["git", "show", f"{ref}:{rel}"], cwd=ROOT, check=True, capture_output=True,
                                     text=True).stdout)["files"]


def unpinned(refs: list[str] = ()) -> int:
    """Print the bucket's files no pin of THIS checkout names, and fail on a pin whose file is not there or is not the
    size its pin says. A file that a pin of one of the git `refs` names is marked `keep`. It deletes nothing."""
    have = bucket_objects()
    pins = load()["files"]
    named = _keys(pins)
    keep = dict(READ_WITHOUT_A_PIN)
    for ref in refs:
        for k, rel in _keys(_pins_at(ref)).items():
            keep.setdefault(k, f"{ref} pins it as {rel}")
    extra = {k: n for k, n in sorted(have.items()) if k not in named}
    print(f"bucket: {len(have)} files, {sum(have.values()) / 1e9:.2f} GB; {len(extra)} of them "
          f"({sum(extra.values()) / 1e9:.2f} GB) named by no pin")
    for k, n in extra.items():
        why = keep.get(k)
        print(f"  {'keep' if why else '?   '} {k} ({n / 1e6:.1f} MB)" + (f": {why}" if why else ""))
    if set(extra) - set(keep):
        print(f"nothing was deleted. Read for this list: this checkout's pins{''.join(f', {r}' for r in refs)}; another "
              "branch may need a '?' file. Deleting one is the owner's decision: docs/runbooks/refresh-sources.md")
    bad = 0
    for k, rel in sorted(named.items()):
        want = (pins[rel].get("stored") or pins[rel])["bytes"]
        if k not in have:
            print(f"  ✗ {rel}: its pin names {k}, which is not in the bucket")
        elif have[k] != want:
            print(f"  ✗ {rel}: {k} is {have[k]} bytes in the bucket, its pin says {want}")
        else:
            continue
        bad += 1
    return 1 if bad else 0


def _upload(p: Path, digest: str, level: int, dry_run: bool) -> dict:
    """Store `p` in the bucket, compressed when that is worth it; the pin's `url` and, if compressed, its `stored`."""
    size, key = p.stat().st_size, f"source/{digest[:16]}/{p.name}"
    packed = p.with_name(p.name + ".packed.part")
    try:
        pack(p, packed, level)
        small = packed.stat().st_size
        worth = small < size * WORTH_PACKING
        print(f"    {size / 1e6:.1f} MB, {small / 1e6:.1f} MB compressed (zstd {level}): stored "
              f"{'compressed' if worth else 'as it is'}")
        if worth:
            # proved before it replaces anything: the copy gives back the very bytes that were hashed
            if (got := unpack(packed, None, size)) != digest:
                raise SystemExit(f"pins: {p} compressed and unpacked again is sha256 {got[:16]}, not {digest[:16]} (did "
                                 f"the file change meanwhile?): nothing uploaded")
            key += ".zst"
        if not dry_run:
            print(f"  ↑ {p.name} -> {BUCKET}/{key}")
            # `--copy-links`: a linked source file (a worktree's) is uploaded as its bytes; without it rclone skips a link
            subprocess.run(["rclone", "copyto", "--copy-links", "--s3-no-check-bucket", str(packed if worth else p),
                            f"{BUCKET}/{key}"], check=True)
    finally:
        packed.unlink(missing_ok=True)
    return {"url": f"{BASE_URL}/{key}", **({"stored": {"codec": ZSTD, "bytes": small}} if worth else {})}


def pin(paths: list[str], upstream: str | None, accept_drop: bool = False, level: int = LEVEL,
        dry_run: bool = False) -> int:
    man = load() if MANIFEST.exists() else {"files": {}}
    for raw in paths:
        p = Path(os.path.abspath(raw))
        rel = key_of(p)
        layers = source_dates.read(p)
        old_layers = man["files"].get(rel, {}).get("layer_dates")
        for name, rec in sorted((layers or {}).items()):
            was = ((old_layers or {}).get(name) or {}).get("rows")
            print(f"    {name:<28} {rec.get('rows', '?')!s:>10} rows  (previous pin: {'?' if was is None else was})")
        drops = source_dates.row_drops(old_layers, layers)
        if drops and not accept_drop:
            raise SystemExit(f"pins: {rel} lost rows against the previous pin (T561):\n  " + "\n  ".join(drops)
                             + "\nlook at the fetch; pass --accept-drop only when the source really shrank")
        digest = sha256(p)
        print(f"  {rel}")
        where = _upload(p, digest, level, dry_run)
        old = man["files"].get(rel, {})
        man["files"][rel] = {"bytes": p.stat().st_size, "sha256": digest, **where,
                             "upstream": upstream or old.get("upstream", "")}
        if layers is not None:
            # T561: the day each layer's SOURCE is from, as the fetch recorded it beside the file
            man["files"][rel]["layer_dates"] = layers
        if not dry_run:
            # after each file: a later one that fails never loses the record of one already uploaded
            man["files"] = dict(sorted(man["files"].items()))
            MANIFEST.write_text(json.dumps(man, indent=2) + "\n", encoding="utf-8")
    if dry_run:
        print("dry run: nothing uploaded, pins.json not changed")
        return 0
    return unpinned()


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("fetch")
    sub.add_parser("check")
    u = sub.add_parser("unpinned", help="list the bucket's files no pin names (read only)")
    u.add_argument("--ref", action="append", default=[], metavar="GIT_REF",
                   help="also keep what this branch's or tag's pins name (repeatable)")
    p = sub.add_parser("pin")
    p.add_argument("paths", nargs="+")
    p.add_argument("--upstream", help="where these bytes first came from (kept from the old pin when omitted)")
    p.add_argument("--accept-drop", action="store_true",
                   help="pin although a layer lost more than 10%% of its rows against the previous pin (T561)")
    p.add_argument("--level", type=int, choices=range(1, 20), default=LEVEL, metavar="1-19",
                   help=f"zstd level (default {LEVEL}, the smallest and slowest)")
    p.add_argument("--dry-run", action="store_true",
                   help="compress and print each size; upload nothing, leave pins.json alone")
    a = ap.parse_args(argv)
    if a.cmd == "pin":
        return pin(a.paths, a.upstream, a.accept_drop, a.level, a.dry_run)
    if a.cmd == "unpinned":
        return unpinned(a.ref)
    return fetch() if a.cmd == "fetch" else check()


if __name__ == "__main__":
    sys.exit(main())
