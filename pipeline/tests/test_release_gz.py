"""How a release file is gzipped (`release/gz.py`): the same content in fewer bytes, read by the readers that exist."""
from __future__ import annotations

import gzip
import json
import random
import sqlite3
import zlib
from pathlib import Path

import pytest

from pipeline.deliver.release import build as B
from pipeline.deliver.release import gz as GZ


def _db(p: Path) -> bytes:
    """A small file of the shape a release ships: two sorted integer columns and names, as `core` holds."""
    r = random.Random(7)
    con = sqlite3.connect(p)
    con.execute("CREATE TABLE item_section (sid INTEGER NOT NULL, ord INTEGER NOT NULL, PRIMARY KEY (sid, ord)) WITHOUT ROWID")
    con.executemany("INSERT INTO item_section VALUES (?, ?)", [(s, r.randrange(19_000)) for s in sorted(r.sample(range(1_900_000), 20_000))])
    con.commit()
    con.close()
    return p.read_bytes()


def test_the_bytes_come_back_and_are_fewer_than_zlibs(tmp_path):
    raw = _db(tmp_path / "x.sqlite")
    got = GZ.pack(raw, "core")
    assert gzip.decompress(got) == raw
    assert len(got) < len(gzip.compress(raw, 9, mtime=0))
    assert GZ.pack(raw, "core") == got                                   # one input, one output (AGENTS 19)


@pytest.mark.parametrize("raw", [b"", b"a", bytes(300_000)])
def test_the_smallest_and_the_emptiest_files_come_back(raw):
    assert gzip.decompress(GZ.pack(raw, "x")) == raw


def test_it_is_one_plain_gzip_member_with_no_name_and_no_time():
    got = GZ.pack(b"trout" * 1000, "x")
    assert got[:3] == b"\x1f\x8b\x08" and got[3] == 0 and got[4:8] == bytes(4)      # no flags, no timestamp
    d = zlib.decompressobj(31)
    assert d.decompress(got) == b"trout" * 1000 and d.eof and d.unused_data == b""   # one member, nothing after it


def test_a_file_that_does_not_come_back_stops_the_release(monkeypatch):
    monkeypatch.setattr(GZ.deflate, "gzip_compress", lambda raw, level: gzip.compress(raw + b"!"))
    with pytest.raises(SystemExit, match="core: the gzipped file does not unpack"):
        GZ.pack(b"abc", "core")


def test_ship_writes_every_file_this_way_and_says_its_real_size(tmp_path):
    work = tmp_path / "work"
    work.mkdir()
    raw = _db(work / "core.sqlite")
    final = B.ship(work, {"core": work / "core.sqlite"}, "0123456789abcdef", tmp_path / "out")
    e = json.loads((final / "manifest.json").read_text())["files"]["core"]
    sent = (final.parent / e["url"]).read_bytes()
    assert sent == GZ.pack(raw, "core") and gzip.decompress(sent) == raw
    assert (e["gz"], e["bytes"]) == (len(sent), len(raw))
