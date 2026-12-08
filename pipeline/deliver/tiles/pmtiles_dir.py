"""(T1446, T1447) A PMTiles v3 archive's header and every tile entry, read with no library (the `pmtiles` CLI cannot
list where each tile's bytes are). Two readers: the churn measure (which tiles two builds differ in) and the atlas
patch (`delta.py`: which byte ranges of the new archive are tiles the old archive already holds).

Spec: https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md (header 127 bytes; directories as varint
columns: tile id deltas, run lengths, lengths, offsets where 0 means "right after the previous entry").
"""
from __future__ import annotations

import gzip
import hashlib
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO, Dict, Iterator, List, Tuple

HEADER_BYTES = 127


@dataclass(frozen=True)
class Header:
    root_offset: int
    root_length: int
    metadata_offset: int
    metadata_length: int
    leaf_offset: int
    leaf_length: int
    data_offset: int
    data_length: int
    internal_compression: int


@dataclass(frozen=True)
class Entry:
    tile_id: int
    offset: int          # absolute, in the archive
    length: int
    run_length: int


def _varint(b: bytes, i: int) -> Tuple[int, int]:
    v = shift = 0
    while True:
        c = b[i]
        i += 1
        v |= (c & 0x7F) << shift
        if c < 0x80:
            return v, i
        shift += 7


def header(raw: bytes) -> Header:
    if raw[:7] != b"PMTiles" or raw[7] != 3:
        raise ValueError("not a PMTiles v3 archive")
    q = struct.unpack_from("<8Q", raw, 8)
    return Header(*q, internal_compression=raw[97])


def _directory(blob: bytes, compression: int) -> List[Tuple[int, int, int, int]]:
    if compression == 2:
        blob = gzip.decompress(blob)
    elif compression != 1:
        raise ValueError(f"pmtiles: internal compression {compression} is not read here")
    n, i = _varint(blob, 0)
    ids, runs, lens, offs = [], [], [], []
    last = 0
    for _ in range(n):
        d, i = _varint(blob, i)
        last += d
        ids.append(last)
    for col in (runs, lens):
        for _ in range(n):
            v, i = _varint(blob, i)
            col.append(v)
    for k in range(n):
        v, i = _varint(blob, i)
        offs.append(offs[k - 1] + lens[k - 1] if v == 0 and k > 0 else v - 1)
    return list(zip(ids, runs, lens, offs))


def _read(fh: BinaryIO, off: int, n: int) -> bytes:
    fh.seek(off)
    return fh.read(n)


def entries(path: Path) -> Tuple[Header, List[Entry]]:
    """The header and every TILE entry (leaf directories followed), offsets absolute."""
    with open(path, "rb") as fh:
        h = header(_read(fh, 0, HEADER_BYTES))
        out: List[Entry] = []

        def walk(blob: bytes) -> None:
            for tid, run, ln, off in _directory(blob, h.internal_compression):
                if run == 0:
                    walk(_read(fh, h.leaf_offset + off, ln))
                else:
                    out.append(Entry(tid, h.data_offset + off, ln, run))

        walk(_read(fh, h.root_offset, h.root_length))
    return h, out


def tile_hashes(path: Path) -> Dict[int, str]:
    """{tile id: sha256 of its bytes} for every addressed tile (a run names each of its tile ids)."""
    _, es = entries(path)
    out: Dict[int, str] = {}
    by_span: Dict[Tuple[int, int], str] = {}
    with open(path, "rb") as fh:
        for e in es:
            key = (e.offset, e.length)
            if key not in by_span:
                by_span[key] = hashlib.sha256(_read(fh, e.offset, e.length)).hexdigest()
            for t in range(e.tile_id, e.tile_id + e.run_length):
                out[t] = by_span[key]
    return out


def changed_tiles(old: Path, new: Path) -> Iterator[int]:
    """The tile ids whose bytes differ between two archives (added, removed or changed)."""
    a, b = tile_hashes(old), tile_hashes(new)
    for t in sorted(set(a) | set(b)):
        if a.get(t) != b.get(t):
            yield t


def zxy(tile_id: int) -> Tuple[int, int, int]:
    """A PMTiles tile id as (z, x, y): the Hilbert curve per zoom (spec §'Tile IDs')."""
    acc, z = 0, 0
    while True:
        n = 1 << (2 * z)
        if tile_id < acc + n:
            break
        acc += n
        z += 1
    pos, n = tile_id - acc, 1 << z
    x = y = 0
    s, t = 1, pos
    while s < n:
        rx = 1 & (t // 2)
        ry = 1 & (t ^ rx)
        if ry == 0:
            if rx == 1:
                x, y = s - 1 - x, s - 1 - y
            x, y = y, x
        x += s * rx
        y += s * ry
        t //= 4
        s *= 2
    return z, x, y
