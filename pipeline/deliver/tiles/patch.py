"""(T1447) AN ATLAS UPDATE AS A PATCH: the new archive, byte for byte, as copies from the archive a phone holds plus the
bytes it does not hold. With stable tile keys (T1446) a rebuild changes few tiles (12-04am -> pm: 223 of 225,911), so
a phone downloads ~1-20 MB instead of the whole ~150-200 MB atlas.

    "BCTP" u8 1, 32 bytes sha256 of the OLD archive, 32 bytes sha256 of the NEW archive, then LEB128: the new archive's
    bytes, the number of ops, then each op: 0 = COPY (old offset, length), 1 = INSERT (length, then that many bytes).
    The ops write the new archive in order, from its first byte to its last.

WHY BY TILE, NOT BY CHUNK (T1324 updates plan §2, measured): one changed tile length shifts every later byte, so fixed
chunks changed the whole archive at every size; content-defined chunks still cost 18-135 MB because changed tiles are
scattered over every zoom. A patch names the tile contents the old archive already holds (by their bytes' sha256) and
copies them; everything else (header, directories, metadata, new tiles) is inserted.

THE PHONE (`app/packages/data/src/release/patch.ts`) applies it into `<new>.part` beside the old archive, checks the
result's sha256 against the manifest's `tiles.current.sha256`, then renames: a wrong patch can cost a download, never
ship a wrong map. Any failure falls back to the full download.

The release names the patches in `tiles.patches` (`patches_block`): one per tile version a recent release shipped
(`froms`), each built once into `<release>/tiles/patches/atlas-<from>-<to>.patch` (immutable by name).
"""
from __future__ import annotations

import hashlib
from pathlib import Path
from typing import BinaryIO, Dict, Iterable, List, Optional, Tuple

from pipeline.deliver.binary import put_varint, read_varint
from pipeline.deliver.tiles import pmtiles_dir as P

MAGIC = b"BCTP"
VERSION = 1
COPY, INSERT = 0, 1


class PatchError(ValueError):
    """A patch that does not rebuild the archive it names."""


def _contents(path: Path) -> List[Tuple[int, int]]:
    """Every distinct tile content of an archive as (absolute offset, length), in offset order."""
    _, es = P.entries(path)
    return sorted({(e.offset, e.length) for e in es})


def _sha(path: Path) -> bytes:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.digest()


def ops(old: Path, new: Path) -> List[Tuple[int, int, int]]:
    """[(COPY, old offset, length) | (INSERT, new offset, length)] writing `new` from its first byte to its last."""
    held: Dict[bytes, Tuple[int, int]] = {}
    with open(old, "rb") as fh:
        for off, n in _contents(old):
            fh.seek(off)
            held.setdefault(hashlib.sha256(fh.read(n)).digest(), (off, n))
    out: List[Tuple[int, int, int]] = []

    def add(kind: int, a: int, n: int) -> None:
        if n <= 0:
            return
        if out and out[-1][0] == kind and out[-1][1] + out[-1][2] == a:
            k, a0, n0 = out[-1]
            out[-1] = (k, a0, n0 + n)               # one run: contiguous in the source as well as in the new archive
        else:
            out.append((kind, a, n))

    size = Path(new).stat().st_size
    at = 0
    with open(new, "rb") as fh:
        for off, n in _contents(new):
            if off < at:
                raise PatchError(f"{new}: tile contents overlap at {off}")
            add(INSERT, at, off - at)               # header, directories, metadata (and any gap)
            fh.seek(off)
            got = held.get(hashlib.sha256(fh.read(n)).digest())
            if got is not None and got[1] == n:
                add(COPY, got[0], n)
            else:
                add(INSERT, off, n)
            at = off + n
    add(INSERT, at, size - at)                      # leaf directories written after the tiles, if any
    return out


def build(old: Path, new: Path) -> bytes:
    """The patch that rebuilds `new` from `old` (module docstring)."""
    out = bytearray(MAGIC)
    out.append(VERSION)
    out += _sha(old) + _sha(new)
    the_ops = ops(old, new)
    put_varint(out, Path(new).stat().st_size, "patch")
    put_varint(out, len(the_ops), "patch")
    with open(new, "rb") as fh:
        for kind, a, n in the_ops:
            put_varint(out, kind, "patch")
            if kind == COPY:
                put_varint(out, a, "patch")
                put_varint(out, n, "patch")
            else:
                put_varint(out, n, "patch")
                fh.seek(a)
                out += fh.read(n)
    return bytes(out)


def apply(old: BinaryIO, patch: bytes, out: BinaryIO) -> None:
    """The reference applier (the app's is held to the same bytes): write the new archive into `out` and check it."""
    try:
        _apply(old, patch, out)
    except IndexError:
        raise PatchError("the patch is cut short")


def _apply(old: BinaryIO, patch: bytes, out: BinaryIO) -> None:
    if patch[:4] != MAGIC or patch[4] != VERSION:
        raise PatchError("not a BCTP/1 patch")
    want_old, want_new = patch[5:37], patch[37:69]
    i = 69
    size, i = read_varint(patch, i)
    n_ops, i = read_varint(patch, i)
    h, wrote = hashlib.sha256(), 0
    for _ in range(n_ops):
        kind, i = read_varint(patch, i)
        if kind == COPY:
            a, i = read_varint(patch, i)
            n, i = read_varint(patch, i)
            old.seek(a)
            b = old.read(n)
            if len(b) != n:
                raise PatchError(f"copy past the old archive's end ({a}+{n})")
        elif kind == INSERT:
            n, i = read_varint(patch, i)
            b = patch[i:i + n]
            i += n
            if len(b) != n:
                raise PatchError("the patch ends inside an insert")
        else:
            raise PatchError(f"op {kind}")
        out.write(b)
        h.update(b)
        wrote += len(b)
    if i != len(patch) or wrote != size or h.digest() != want_new:
        raise PatchError("the patch did not rebuild the archive it names")
    del want_old


def path_for(release_root: Path, frm: str, to: str) -> Path:
    return Path(release_root) / "tiles" / "patches" / f"atlas-{frm}-{to}.patch"


def ensure(release_root: Path, frm: str, to: str) -> Optional[Path]:
    """The patch from tile version `frm` to `to` under `release_root` (built once; immutable by name), or None when
    either archive is not there."""
    old = Path(release_root) / "tiles" / frm / f"atlas-{frm}.pmtiles"
    new = Path(release_root) / "tiles" / to / f"atlas-{to}.pmtiles"
    if frm == to or not old.exists() or not new.exists():
        return None
    p = path_for(release_root, frm, to)
    if not p.exists():
        raw = build(old, new)
        with open(old, "rb") as fo:                   # proved before it is written: it rebuilds `new` exactly
            import io
            apply(fo, raw, io.BytesIO())
        p.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.with_name(p.name + ".part")
        tmp.write_bytes(raw)
        tmp.rename(p)
        print(f"tiles: patch {frm} -> {to}: {len(raw) / 1e6:,.2f} MB (the atlas is {new.stat().st_size / 1e6:,.1f} MB)")
    return p


#: a patch bigger than this share of the new archive is not named: it saves little and costs the phone a rebuild (the
#: first keyed tiles over handle-keyed ones rewrite nearly every tile's ids)
MAX_SHARE = 0.5


def patches_block(release_root: Path, to: str, froms: Iterable[str], max_share: float = MAX_SHARE) -> List[dict]:
    """`tiles.patches`: [{from, url, bytes, sha256}] for each earlier tile version in `froms` (a recent release's) that
    has its archive here and whose patch is at most `max_share` of the new archive; the url is release-relative like
    every tile url."""
    out = []
    new_bytes = (Path(release_root) / "tiles" / to / f"atlas-{to}.pmtiles").stat().st_size if froms else 0
    for frm in dict.fromkeys(froms):
        p = ensure(release_root, frm, to)
        if p is None:
            continue
        raw = p.read_bytes()
        if len(raw) > max_share * new_bytes:
            print(f"tiles: no patch from {frm}: {len(raw):,} bytes is over {max_share:.0%} of the new archive's "
                  f"{new_bytes:,} (the whole archive downloads)")
            continue
        out.append({"from": frm, "url": f"tiles/patches/{p.name}", "bytes": len(raw),
                    "sha256": hashlib.sha256(raw).hexdigest()})
    return out


def recent_froms(previous_release: Optional[Path], keep: int = 3) -> List[str]:
    """The tile versions a phone may hold when it meets the next release: the live release's tiles and the ones its own
    patches came from (the last `keep` tile versions)."""
    if previous_release is None or not (Path(previous_release) / "manifest.json").exists():
        return []
    import json
    t = json.loads((Path(previous_release) / "manifest.json").read_text())["tiles"]
    cur = [t["current"]["id"]] if t.get("current") else []
    return (cur + [p["from"] for p in t.get("patches") or []])[:keep]
