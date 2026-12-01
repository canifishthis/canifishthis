"""(T1357) THE ACCESS TAGS FILE, `access-tags/1`: every page's access tags and tap sentence, written whole by Python
(`pipeline/deliver/answers/access/`); the app draws them as they are (T1358).

    "BCAT"  u8 version (1)
    8 bytes section_handles (the release's), 8 bytes items_digest (core's `meta.items_digest`: the ords it numbers)
    then, every number a LEB128 varint:
      frames    count; then per frame its byte length and its UTF-8 JSON (`tags.frame_json`):
                {"tags": [{"tier", "tag", "warn", "areas": [names]}], "text": "<the tap sentence>"}. Frame 0 is the
                empty frame ({"tags": [], "text": ""}); the rest sorted by their JSON
      parts     count; then per row, in (ord, pieces) order: ord gap (ord - the previous row's), the number of pieces k,
                the first piece (part_ix), k - 1 gaps to the next piece (each >= 1), the frame index.
                EVERY part of every water has a row (pieces = its one part_ix; frame 0 where it touches no land), and
                every span of two or more pieces the map can join (`tags.chains`): a page looks up (item ord, its
                pieces ascending) and a miss is a defect, never "no tags"
      sections  count; then TWO COLUMNS of `count` varints: sid gap (sid - the previous one's, the first from 0), then
                the frame index (never 0): the UNNAMED sections touching land. An unnamed section with no row touches
                none

WHY A FILE OF ITS OWN, NOT `access/1` (rule 40, T1357 item 2). `access/1` is read by 0.10 apps, whose decoder refuses
another version byte and any trailing byte; adding the tags to it would break every installed phone. So `access/1` stays
byte for byte as it was (paint's no-access rows and the map colour too), and the tags are this OPTIONAL file, read by
its presence in the manifest (the `water-facts` / `cw-through` pattern): an app whose contract does not know it reads
nothing new.

`decode` is the reference decoder: the release check (`answers/access/check.py`) and the tests read the file through
it, and the app's decoder (T1358) is held to the same bytes by `app/fixtures/access/`.
"""
from __future__ import annotations

import json
import sqlite3
from typing import Dict, List, Tuple

from pipeline.deliver.binary import put_varint, read_varint

MAGIC = b"BCAT"
VERSION = 1
FORMAT = "access-tags/1"
#: the release file's name (contract.FILES)
FILE = "access-tags"


class AccessTagsFileError(ValueError):
    """A file that is not an access-tags/1 file (named)."""


def _uv(out: bytearray, v: int) -> None:
    put_varint(out, v, "access-tags")


def encode_tags(parts: Dict[Tuple[int, Tuple[int, ...]], dict], sections: Dict[int, dict], *, handles: str,
                items_digest: str) -> bytes:
    """The file (module docstring) from composed frames: `parts` {(ord, pieces): frame}, `sections` {sid: frame}."""
    from pipeline.deliver.answers.access.tags import EMPTY, frame_json

    empty = frame_json(EMPTY)
    texts = {frame_json(f) for f in (*parts.values(), *sections.values())} - {empty}
    order = [empty, *sorted(texts)]
    fx = {t: i for i, t in enumerate(order)}
    out = bytearray(MAGIC)
    out.append(VERSION)
    out += bytes.fromhex(handles) + bytes.fromhex(items_digest)
    _uv(out, len(order))
    for t in order:
        b = t.encode("utf-8")
        _uv(out, len(b))
        out += b
    _uv(out, len(parts))
    prev = 0
    for (o, pieces) in sorted(parts):
        if list(pieces) != sorted(set(pieces)) or not pieces:
            raise AccessTagsFileError(f"access-tags: item ord {o} pieces {pieces} are not strictly ascending")
        _uv(out, o - prev)
        prev = o
        _uv(out, len(pieces))
        _uv(out, pieces[0])
        for a, b in zip(pieces, pieces[1:]):
            _uv(out, b - a)
        _uv(out, fx[frame_json(parts[(o, pieces)])])
    sids = sorted(sections)
    _uv(out, len(sids))
    prev = 0
    for s in sids:
        _uv(out, s - prev)
        prev = s
    for s in sids:
        i = fx[frame_json(sections[s])]
        if i == 0:
            raise AccessTagsFileError(f"access-tags: unnamed section {s} has the empty frame (only a section touching "
                                      "land has a row)")
        _uv(out, i)
    return bytes(out)


def encode(bundle: sqlite3.Connection, *, handles: str, items_digest: str) -> bytes:
    """The release's `access-tags` file from an open bundle (the composer, `answers.access.tags.build`)."""
    from pipeline.deliver.answers.access.tags import build
    t = build(bundle)
    return encode_tags(t.parts, t.sections, handles=handles, items_digest=items_digest)


def decode(b: bytes) -> Dict[str, object]:
    """{handles, items_digest, frames: [dict], parts: {(ord, pieces): frame index}, sections: {sid: frame index}}"""
    if b[:4] != MAGIC or len(b) < 21 or b[4] != VERSION:
        raise AccessTagsFileError(f"access-tags: not an {FORMAT} file")
    i = 21

    def uv() -> int:
        nonlocal i
        v, i = read_varint(b, i)
        return v

    frames: List[dict] = []
    for _ in range(uv()):
        n = uv()
        frames.append(json.loads(b[i:i + n].decode("utf-8")))
        i += n
    parts: Dict[Tuple[int, Tuple[int, ...]], int] = {}
    o = 0
    for _ in range(uv()):
        o += uv()
        k = uv()
        pieces = [uv()]
        for _ in range(k - 1):
            pieces.append(pieces[-1] + uv())
        parts[(o, tuple(pieces))] = uv()
    n = uv()
    sids, s = [], 0
    for _ in range(n):
        s += uv()
        sids.append(s)
    sections = {sid: uv() for sid in sids}
    if i != len(b):
        raise AccessTagsFileError(f"access-tags: {len(b) - i} trailing bytes")
    bad = [f for f in (*parts.values(), *sections.values()) if f >= len(frames)]
    if bad:
        raise AccessTagsFileError(f"access-tags: frame index {bad[0]} of {len(frames)}")
    return {"handles": b[5:13].hex(), "items_digest": b[13:21].hex(), "frames": frames, "parts": parts,
            "sections": sections}
