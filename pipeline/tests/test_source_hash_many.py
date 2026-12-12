"""(T1493 step 13) `source_hash.sha256_many`: the batch form the deliver bundle keys its ~6,000 declared files with.

It must answer exactly what `sha256` answers file by file, under the same hit rule (size, mtime, ctime, inode), and
read and write the cache once.
"""
import hashlib
import os

from pipeline.common import source_hash as S


def test_many_answers_what_one_answers_and_keeps_the_hit_rule(tmp_path, monkeypatch):
    files = []
    for i in range(5):
        f = tmp_path / "src" / f"f{i}.bin"
        f.parent.mkdir(exist_ok=True)
        f.write_bytes(bytes([i]) * (i + 1))
        files.append(f)
    cache = tmp_path / "hashes.json"
    want = [hashlib.sha256(f.read_bytes()).hexdigest() for f in files]
    writes = []
    real_write = S._write
    monkeypatch.setattr(S, "_write", lambda c, k: (writes.append(c), real_write(c, k)))
    assert S.sha256_many(files, cache=cache, root=tmp_path, persist=True) == want
    assert len(writes) == 1 and set(S.read(cache)) == {f"src/f{i}.bin" for i in range(5)}
    # a hit writes nothing
    assert S.sha256_many(files, cache=cache, root=tmp_path, persist=True) == want and len(writes) == 1
    # the one-file form reads the same entries
    assert [S.sha256(f, cache=cache, root=tmp_path, persist=False) for f in files] == want
    # an in-place edit at the same size with its mtime put back still rehashes (ctime moved)
    st = files[2].stat()
    files[2].write_bytes(b"\xff" * 3)
    os.utime(files[2], ns=(st.st_atime_ns, st.st_mtime_ns))
    S._MEMO.clear()
    assert S.sha256_many(files, cache=cache, root=tmp_path, persist=True)[2] == hashlib.sha256(b"\xff" * 3).hexdigest()
    # memory only: nothing read or written
    assert S.sha256_many(files[:1], cache=None, root=tmp_path, persist=False) == want[:1]
