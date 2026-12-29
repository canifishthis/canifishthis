"""HOW A RELEASE FILE IS GZIPPED: one function, `pack`, for every data file `build.ship` writes.

libdeflate's level 12 (the `deflate` package) searches harder for the smallest gzip stream than zlib's level 9 does. The
result is an ordinary gzip member (RFC 1952): every app that reads a release reads it unchanged, the raw bytes and their
sha256 are the same, and nothing about a file's format moves. Measured on staging's r-a3380d2263b8 (2026-12-28), `core`
1,635,613 -> 1,529,482 B and the whole set of files 23,194,642 -> 22,139,468 B, every file unpacked back to its sha256.

The same bytes in give the same bytes out for ONE version of the library, so `constraints.txt` pins it (and
`test_release_gz.py` pins a digest). A release id covers the raw content, not these bytes, and nothing checks that: do not
cut an uploaded release again under its own id with another version. There is no fallback to zlib: the build's preflight
and `deliver all` import this module first, so a machine without the package stops there, never with a larger release.
"""
from __future__ import annotations

import gzip

import deflate

#: libdeflate's highest level (1..12)
LEVEL = 12


def pack(raw: bytes, what: str) -> bytes:
    """`raw` as one gzip member with no timestamp and no name; refused unless Python's own zlib reads it back exactly.
    `what` names the file in the refusal."""
    out = bytes(deflate.gzip_compress(raw, LEVEL))
    if gzip.decompress(out) != raw:
        raise SystemExit(f"release: {what}: the gzipped file does not unpack to the bytes it was made from")
    return out
