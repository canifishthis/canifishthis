"""THE TILE VERSION (P18, MINIMAL-PACKAGING §6.2): tiles are geometry only and versioned on their own.

    version = "<handles16>.<tilebuild12>"       (tiles whose feature ids are handles, before T1446)
    version = "<keys16>.<tilebuild12>"          (T1446: tiles whose feature ids are keys, `common/tile_keys.py`)

`handles16` is the atlas's `section_handles` digest: the sid space, which is the ONLY thing a data file must agree on with
the tiles. (T1446) A keyed build's prefix is `keys16`, the digest of its `tile-keys` file (key -> handle, which itself
carries `handles16`): tiles <-> tile-keys <-> data is one exact chain, and the release ships `tile-keys` beside the data.
`tilebuild12` is the sha256 of the archive's bytes as tippecanoe wrote them, BEFORE this module stamps the
version into the metadata (a version cannot contain the hash of the bytes that contain it). Two tile builds of one atlas
are two versions with one `handles16`, and a data release declares `tiles.compatible: ["<handles16>.*"]`.

`stamp` writes `tile_version`, `section_handles` and `labels_registry` (informational: which registry the labels came
from) into the pmtiles metadata, so an archive swapped under a manifest cannot pass (audit F6). `to_release` copies the
stamped archive, the outside-BC mask and the self-hosted map assets (`assets.py`) into `data/release/tiles/<version>/`; the mask is a separate file, never a tile
layer (owner, MINIMAL-PACKAGING §1).
"""
from __future__ import annotations

import gzip
import hashlib
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path


def sha256_file(p: Path, n: int | None = None) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()[:n] if n else h.hexdigest()


def version_id(handles16: str, tilebuild12: str) -> str:
    if len(handles16) != 16 or len(tilebuild12) != 12:
        raise ValueError(f"tile version: want 16 + 12 hex digits, got {handles16!r}.{tilebuild12!r}")
    return f"{handles16}.{tilebuild12}"


def stamped_metadata(meta: dict, version: str, handles16: str, labels_registry: str | None,
                     keys: dict | None = None) -> dict:
    """The archive's metadata with the version keys set (and nothing else changed). (T1446) `keys`: the key table's
    record (`tile_keys.json`), stamped as `tile_keys` (the version prefix), `tile_keys_table` and `tile_keys_parent`."""
    out = {**meta, "tile_version": version, "section_handles": handles16, "labels_registry": labels_registry}
    if keys is not None:
        out |= {"tile_keys": keys["tile_keys"], "tile_keys_table": keys["table"], "tile_keys_parent": keys["parent"]}
    return out


def _pmtiles(*args: str) -> str:
    r = subprocess.run(["pmtiles", *args], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"pmtiles {args[0]} failed ({r.returncode}): {r.stderr[-2000:]}")
    return r.stdout


def read_metadata(archive: Path) -> dict:
    return json.loads(_pmtiles("show", "--metadata", str(archive)) or "{}")


#: tippecanoe writes its own command line into the metadata (`generator_options`), and that names the build's
#: RANDOM temp dir (`tempfile.TemporaryDirectory(prefix="tiles-lowband-")`, tippe.py): every tile build of the
#: same tiles hashed to a new version (T305). The temp dir is replaced by this token before the hash.
_TMP_DIR = re.compile(r"\S*?/tiles-(?:lowband|ids)-[^/\s']+")
TMP_TOKEN = "<tmp>"


OUT_TOKEN = "<out>"


def normalised_metadata(meta: dict, archive: Path | None = None) -> dict:
    """The metadata with no build-specific path in it (T305): the temp dir, and the archive's own path (a side run
    and a live run write the same tiles to different places) — nothing else changed."""
    opts = meta.get("generator_options")
    if not isinstance(opts, str):
        return meta
    opts = _TMP_DIR.sub(TMP_TOKEN, opts)
    if archive is not None:
        opts = opts.replace(str(Path(archive).resolve()), OUT_TOKEN).replace(str(archive), OUT_TOKEN)
    return {**meta, "generator_options": opts}


def _edit_metadata(archive: Path, meta: dict) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as fh:
        json.dump(meta, fh)
    try:
        _pmtiles("edit", str(archive), "--metadata", fh.name)
    finally:
        Path(fh.name).unlink(missing_ok=True)


def normalise(archive: Path) -> None:
    """(T305, T1445) Rewrite `archive`'s metadata with no build-specific path in it, against ITS OWN path (in place). The
    zstd copy is cut from the archive AFTER this, so tippecanoe's `-o <the real out path>` is `<out>` in every archive a
    release carries and in the version's hash, whatever checkout or directory built it."""
    raw = read_metadata(archive)
    norm = normalised_metadata(raw, archive)
    if norm != raw:
        _edit_metadata(archive, norm)


def stamp(archive: Path, build_dir: Path, keys: dict | None = None, version: str | None = None) -> str:
    """Stamp the version into `archive` (in place) and return it. The temp path tippecanoe recorded is normalised
    first (T305), so the same tiles always hash to the same version. (T1445) `version`: stamp THIS id instead of
    deriving one from the archive's bytes: the tile build hashes the ZSTD archive it releases (the encoding is part of
    the version: gzip and zstd bytes of the same tiles are two immutable versions) and gives that id to the gzip build
    archive beside it, so the sidecar, the dev server's archive and the released one all say the same version. (T1446) `keys`: the key table's record the archive's
    ids were written with (`tile_keys.json`); its `tile_keys` is the version's prefix. Its handles must be this atlas's."""
    from pipeline.common.section_handles import digest_for, registry_digest_for
    handles16 = digest_for(build_dir)
    if keys is not None and keys.get("section_handles") != handles16:
        raise SystemExit(f"tiles: the key table maps handles {keys.get('section_handles')}, the atlas is {handles16}")
    raw = read_metadata(archive)
    if normalised_metadata(raw, archive) != raw:
        _edit_metadata(archive, normalised_metadata(raw, archive))
    if version is None:
        version = version_id(keys["tile_keys"] if keys is not None else handles16, sha256_file(archive, 12))
    meta = stamped_metadata(read_metadata(archive), version, handles16, registry_digest_for(build_dir), keys)
    _edit_metadata(archive, meta)
    got = read_metadata(archive)
    if got.get("tile_version") != version:
        raise RuntimeError(f"tiles: the version stamp did not stick in {archive} ({got.get('tile_version')!r})")
    return version


def to_release(archive: Path, version: str, release_root: Path, boundary: Path, calm: Path | None = None,
               keys_dir: Path | None = None) -> Path:
    """`data/release/tiles/<version>/`: `atlas-<version>.pmtiles` + `bc_outside.geojson`. A version folder is immutable
    (its URL is published), so it is never overwritten. The version IS the tiles' content hash (`version_id`), so an
    existing folder whose archive carries the same stamp already holds these tiles: it is reused (T349: a rebuild that
    drew the same tiles failed here). One carrying another stamp is refused.

    (T1276) `calm` is the build's `layers/calm.json`: the folder keeps the record of what this build hides zoomed out
    (`calm.RECORD`), which a later data release reads to decide whether it may pair with these tiles. A reused folder
    is left as it is (immutable): with no record, no later release pairs with it but by its exact id.

    (T1446) `keys_dir`: the tile build's out dir holding its key table: the folder keeps `tile-keys.bin` (the release
    file a data release ships beside these tiles), `tile_keys.json` (its record) and `tile_keys.txt.gz` (the table the
    next tile build extends; never read by the app)."""
    from pipeline.deliver.tiles import boundary as B
    final = release_root / "tiles" / version
    if final.exists():
        have = final / f"atlas-{version}.pmtiles"
        if have.exists() and read_metadata(have).get("tile_version") == version == read_metadata(archive).get("tile_version"):
            print(f"tiles: {final} already released with these tiles (same content hash) — reused, not rewritten")
            return final
        raise SystemExit(f"tiles: {final} already exists — a released tile version is immutable")
    stage = final.with_name(f".{version}.staging")
    shutil.rmtree(stage, ignore_errors=True)
    stage.mkdir(parents=True)
    try:
        shutil.copy2(archive, stage / f"atlas-{version}.pmtiles")
        B.build(boundary, stage / "bc_outside.geojson")
        from pipeline.deliver.tiles import assets
        assets.write(stage)                                  # map-assets-<n>/: self-hosted glyphs + sprites
        if calm is not None:
            from pipeline.deliver.tiles import calm as CALM
            CALM.write_record(stage, calm)                   # (T1276) what this build hides zoomed out
        if keys_dir is not None:
            from pipeline.common import tile_keys as TK
            shutil.copy2(Path(keys_dir) / TK.BIN, stage / TK.BIN)
            shutil.copy2(Path(keys_dir) / TK.META, stage / TK.META)
            (stage / TK.TABLE_GZ).write_bytes(gzip.compress((Path(keys_dir) / TK.FILENAME).read_bytes(), 9, mtime=0))
        stage.rename(final)
    finally:
        shutil.rmtree(stage, ignore_errors=True)
    return final
