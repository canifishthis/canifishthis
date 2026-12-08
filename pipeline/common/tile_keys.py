"""(T1446) THE TILE KEY TABLE: the integer a section's TILE feature carries, append-only across tile builds.

WHY. A section handle (`section_handles.py`) is a line number in the sorted section list, so one section added renumbers
every later one, and every tile holding a renumbered feature changes: 72% / 54% of the atlas between the last builds
(206 / 170 MB to download for a few new sections). The tiles now carry a KEY instead, from a table that only ever
grows: the table of the tiles an update replaces is a prefix of the new table, line for line, so a section keeps its
key for as long as the table lives, and a tile changes only where its geometry or its properties do.

THE BUNDLE IS UNCHANGED. It keeps the dense, water-ordered handle (`ORDER BY sid` = water order, `lines/1`'s block order
and the sid-order pack files all hold). The app translates at ONE boundary, the map engine's (`app/packages/map/src/
tile-keys.ts`), through the release file this module writes:

    tile-keys/1  "BCTK" u8 1, 8 bytes section_handles (the release's), 8 bytes the key table's digest, then LEB128:
                 handles (how many sections the handle table has), keys (the table's length), runs, then per run:
                 its length and its first handle (0: a run of retired keys, whose sections are not in this atlas).
                 Key 1 is the first run's first key; each run's keys name consecutive handles. Every handle
                 1..handles is named by exactly one key (decode refuses anything else).

Key 0 is "no section", as handle 0 is. A RETIRED key (its section is gone from this atlas) is never given to another
section: the table's lines never change, so a key names one section id for good. A section that comes back gets its
old key back (the same id, the same meaning). Its digest (`keys16`, the sha256 of the file's bytes) is the tile
version's prefix, `"<keys16>.<tilebuild12>"` (`tiles/version.py`): the pairing check is exact, tiles <-> tile-keys <->
data (the file carries the release's section_handles).

THE GUARDS (a key naming the wrong section is a wrong regulation shown, silently):
  1. `extend` / `check_extends`: the new table starts with the parent's every line, unchanged; no id twice.
  2. The parent chain: the table records its parent's digest (`tile_keys.json`); the release refuses tiles whose
     table is neither the live release's nor extends it (`release_problems`).
  3. The exact pairing: `decode` refuses a malformed map; the release refuses a file whose digest is not the tile
     version's prefix, or whose handles are not the release's; the app does the same (`@app/data` `tilesPaired`).

A KEY IS A HANDLE WITH A LONGER LIFE, AND NO MORE (rule 5): it lives in the tiles and in `tile-keys` only, never in a
URL, a pin, a feed or an API. Its durability is a download-size property, not a contract (rule 6).
"""
from __future__ import annotations

import gzip
import hashlib
import json
from pathlib import Path
from typing import Iterable, List, Mapping, Optional, Sequence, Tuple

from pipeline.common.section_handles import assign
from pipeline.deliver.binary import put_varint, read_varint

#: the table, in a tile build's out dir: one section id per line, the key is the line number (1-based)
FILENAME = "tile_keys.txt"
#: its record beside it: {"table": digest, "parent": the parent table's digest | null, "keys": n, "live": n}
META = "tile_keys.json"
#: the release file (contract.FILES) and its bytes in a tile build's out dir / released tile folder
RELEASE_FILE = "tile-keys"
BIN = "tile-keys.bin"
#: the table as the released tile folder keeps it (the next tile build extends it; never read by the app)
TABLE_GZ = "tile_keys.txt.gz"
FORMAT = "tile-keys/1"
MAGIC = b"BCTK"
VERSION = 1


class TileKeysError(ValueError):
    """A table or a tile-keys file that would let a key name the wrong section."""


def table_bytes(ids: Sequence[str]) -> bytes:
    """The table as written: exactly `section_handles.write`'s layout, so a handle table IS a key table (the bootstrap:
    tiles built before T1446 carried handles, and their handle table is the first key table)."""
    return ("\n".join(ids) + "\n").encode("utf-8") if ids else b""


def table_digest(ids: Sequence[str]) -> str:
    """16 hex: the same digest `section_handles.digest` gives the same lines (a pre-T1446 tile version's prefix)."""
    return hashlib.sha256(table_bytes(ids)).hexdigest()[:16]


def _no_repeats(ids: Sequence[str], what: str) -> None:
    if len(set(ids)) != len(ids):
        seen, dup = set(), None
        for s in ids:
            if s in seen:
                dup = s
                break
            seen.add(s)
        raise TileKeysError(f"tile keys: {what} names {dup!r} twice — two keys for one section")


def check_extends(parent: Sequence[str], table: Sequence[str]) -> None:
    """GUARD 1: `table` keeps every line of `parent` where it was, and names no section twice. Else a key would name
    another section than the tiles built on `parent` meant."""
    if len(table) < len(parent):
        raise TileKeysError(f"tile keys: the table has {len(table):,} keys, its parent {len(parent):,}: keys were dropped")
    for k, (a, b) in enumerate(zip(parent, table), start=1):
        if a != b:
            raise TileKeysError(f"tile keys: key {k} was {a!r} and is now {b!r} — a key never changes its section")
    _no_repeats(table, "the table")


def extend(parent: Optional[Sequence[str]], section_ids: Iterable[str]) -> List[str]:
    """The parent table with this atlas's new sections appended, in the water's own order (`section_handles.assign`).
    A parent section missing from this atlas stays (retired: its key maps to no handle and is never reused); one that
    comes back keeps its key. No parent: the table is the handle order (key == handle)."""
    parent = list(parent or [])
    _no_repeats(parent, "the parent table")
    have = set(parent)
    table = parent + [s for s in assign(section_ids) if s not in have]
    check_extends(parent, table)
    return table


def handle_to_key(table: Sequence[str], handle_by_id: Mapping[str, int]) -> dict[int, int]:
    """{handle: key} for this atlas's sections. Refuses a section of the atlas the table does not key."""
    out: dict[int, int] = {}
    for k, s in enumerate(table, start=1):
        h = handle_by_id.get(s)
        if h is not None:
            out[h] = k
    if len(out) != len(handle_by_id):
        missing = next(s for s in handle_by_id if s not in set(table))
        raise TileKeysError(f"tile keys: section {missing!r} of the atlas has no key — extend the table first")
    return out


def _runs(table: Sequence[str], handle_by_id: Mapping[str, int]) -> List[Tuple[int, int]]:
    """[(length, first handle)], 0 for a run of retired keys."""
    runs: List[List[int]] = []
    for s in table:
        h = handle_by_id.get(s, 0)
        if runs:
            n, h0 = runs[-1]
            if (h0 == 0 and h == 0) or (h0 and h == h0 + n):
                runs[-1][0] += 1
                continue
        runs.append([1, h])
    return [(n, h) for n, h in runs]


def encode(table: Sequence[str], handle_by_id: Mapping[str, int], handles16: str) -> bytes:
    """The `tile-keys/1` file (module docstring)."""
    handle_to_key(table, handle_by_id)                      # every section of the atlas has a key
    out = bytearray(MAGIC)
    out.append(VERSION)
    out += bytes.fromhex(handles16) + bytes.fromhex(table_digest(table))
    runs = _runs(table, handle_by_id)
    for v in (len(handle_by_id), len(table), len(runs)):
        put_varint(out, v, "tile-keys")
    for n, h in runs:
        put_varint(out, n, "tile-keys")
        put_varint(out, h, "tile-keys")
    return bytes(out)


def file_digest(raw: bytes) -> str:
    """`keys16`: the tile version's prefix, and the first 16 hex of the release file's sha256."""
    return hashlib.sha256(raw).hexdigest()[:16]


def decode(raw: bytes) -> dict:
    """{"section_handles", "table", "handles", "keys": [handle by key, index 0 = key 0 = 0]}; refuses a file whose
    keys do not name every handle exactly once (GUARD 3)."""
    if raw[:4] != MAGIC or len(raw) < 21 or raw[4] != VERSION:
        raise TileKeysError("tile-keys: not a tile-keys/1 file")
    handles16, table16 = raw[5:13].hex(), raw[13:21].hex()
    i = 21
    n_handles, i = read_varint(raw, i)
    n_keys, i = read_varint(raw, i)
    n_runs, i = read_varint(raw, i)
    keys = [0]
    for _ in range(n_runs):
        n, i = read_varint(raw, i)
        h, i = read_varint(raw, i)
        if n < 1:
            raise TileKeysError("tile-keys: an empty run")
        keys.extend([0] * n if h == 0 else range(h, h + n))
    if i != len(raw):
        raise TileKeysError(f"tile-keys: {len(raw) - i} trailing byte(s)")
    if len(keys) - 1 != n_keys:
        raise TileKeysError(f"tile-keys: the runs give {len(keys) - 1} keys, the header {n_keys}")
    live = sorted(h for h in keys if h)
    if live != list(range(1, n_handles + 1)):
        raise TileKeysError("tile-keys: the keys do not name every handle exactly once")
    return {"section_handles": handles16, "table": table16, "handles": n_handles, "keys": keys}


# ------------------------------------------------------------------------------------------------------------ files

def read_table(p: Path) -> List[str]:
    raw = gzip.decompress(p.read_bytes()) if p.suffix == ".gz" else p.read_bytes()
    ids = raw.decode("utf-8").split("\n")
    if ids and ids[-1] == "":
        ids.pop()
    return ids


def read_meta(d: Path) -> Optional[dict]:
    p = Path(d) / META
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def prepare(build_dir: Path, out_dir: Path, parent: Optional[Tuple[List[str], str]]) -> dict[int, int]:
    """Write the key table, its record and the release file into `out_dir`; return {handle: key} for the tile step.
    `parent`: (the parent table, its digest), or None for a first table (key == handle)."""
    from pipeline.common.section_handles import digest_for, read as read_handles
    ids, handle_by_id = read_handles(build_dir)
    table = extend(parent[0] if parent else None, ids)
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / FILENAME).write_bytes(table_bytes(table))
    raw = encode(table, handle_by_id, digest_for(build_dir))
    (out_dir / BIN).write_bytes(raw)
    meta = {"table": table_digest(table), "parent": parent[1] if parent else None, "keys": len(table),
            "live": len(handle_by_id), "tile_keys": file_digest(raw), "section_handles": digest_for(build_dir)}
    (out_dir / META).write_text(json.dumps(meta, indent=1) + "\n", encoding="utf-8")
    new = len(table) - (len(parent[0]) if parent else 0)
    print(f"  tile keys      {len(table):>9,}  ({new:,} new, {len(table) - len(handle_by_id):,} retired; "
          f"table {meta['table']}, parent {meta['parent']}, tile-keys {meta['tile_keys']})")
    return handle_to_key(table, handle_by_id)


def parent_of_tiles(tiles_dir: Path, release_root: Path, atlas_builds: Iterable[Path]) -> Optional[Tuple[List[str], str]]:
    """THE PARENT: the key table of the tiles promoted in `tiles_dir` (their `atlas.meta.json`), which the app holds.
    Keyed tiles: the table kept in their release folder. Tiles from before T1446 carried handles: their handle table
    (the atlas build whose `section_handles` digest is the version's prefix) is the first key table. None when no
    tiles are promoted there. Refuses (never guesses) when the promoted tiles' table cannot be found."""
    sidecar = Path(tiles_dir) / "atlas.meta.json"
    if not sidecar.exists():
        return None
    meta = json.loads(sidecar.read_text(encoding="utf-8"))
    version = meta.get("tile_version")
    if not version:
        return None
    folder = Path(release_root) / "tiles" / version
    if meta.get("tile_keys"):
        beside = Path(tiles_dir) / FILENAME            # the build's own copy (a scratch or --no-release build)
        if beside.exists() and table_digest(read_table(beside)) == meta["tile_keys_table"]:
            return read_table(beside), meta["tile_keys_table"]
        p = folder / TABLE_GZ
        if not p.exists():
            raise SystemExit(f"tile keys: the promoted tiles {version} are keyed but {p} is missing — the table they "
                             "were built on is lost; fetch it from R2 (tiles/<version>/) before building tiles")
        table = read_table(p)
        if table_digest(table) != meta["tile_keys_table"]:
            raise SystemExit(f"tile keys: {p} is not the table the promoted tiles were built on")
        return table, meta["tile_keys_table"]
    prefix = version.split(".")[0]
    from pipeline.common.section_handles import FILENAME as HANDLES
    for b in atlas_builds:
        p = Path(b) / HANDLES
        if p.exists() and hashlib.sha256(p.read_bytes()).hexdigest()[:16] == prefix:
            return read_table(p), prefix
    raise SystemExit(f"tile keys: the promoted tiles {version} carry handles, and no atlas build here has their "
                     f"handle table ({prefix}); give --keys-parent <a section_handles.txt or tile_keys.txt>")


def check_release_file(p: Path, handles16: str, version: str) -> str:
    """GUARD 3 at the release: the tile folder's `tile-keys` decodes, maps THIS release's handles, and is the file the
    tiles were cut with (its digest is the version's prefix). Returns that digest (the tiles' sid space)."""
    raw = Path(p).read_bytes()
    try:
        got = decode(raw)
    except TileKeysError as e:
        raise SystemExit(f"release: {p}: {e}")
    if got["section_handles"] != handles16:
        raise SystemExit(f"release: {p} maps the handles of {got['section_handles']}, the bundle is {handles16} — "
                         "the tiles were cut from another atlas; rebuild the tiles")
    k = file_digest(raw)
    if not version.startswith(k + "."):
        raise SystemExit(f"release: {p} is {k}, the tiles are {version}: not the key map these tiles were cut with")
    return k


def live_meta(previous_release: Optional[Path], tiles_release_root: Path) -> Optional[dict]:
    """The key record of the tiles the live release (`previous_release`, the release LATEST names) pairs with: their
    folder's `tile_keys.json`, else (tiles from before T1446, whose ids were handles) their version alone; None when
    there is no live release or it names no tiles."""
    if previous_release is None or not (Path(previous_release) / "manifest.json").exists():
        return None
    cur = (json.loads((Path(previous_release) / "manifest.json").read_text())["tiles"].get("current") or {})
    if not cur.get("id"):
        return None
    m = read_meta(Path(tiles_release_root) / "tiles" / cur["id"])
    return {"tile_keys_table": m["table"]} if m else {"tile_version": cur["id"]}


def release_problems(tiles_meta: Mapping, live_meta: Optional[Mapping]) -> List[str]:
    """GUARD 2, at the release: the tiles' key table (`tiles_meta`, the new tiles' sidecar) must be the live tiles'
    table or extend it (`live_meta`, the sidecar of the tiles the live release names; None: nothing is live)."""
    if not tiles_meta.get("tile_keys"):
        return []
    if live_meta is None:
        return []
    # live tiles from before T1446 (ids = handles): no phone holds a key yet, and the new tiles pair only with their own
    # `tile-keys` file (guard 3; `app_gate.MUST_KNOW` keeps older apps off), so the FIRST table may start anywhere. Their
    # handle table is often gone (the 0.11 releases never kept it); starting on it only makes the first patch smaller.
    if not live_meta.get("tile_keys_table"):
        return []
    live_table = live_meta["tile_keys_table"]
    mine, parent = tiles_meta.get("tile_keys_table"), tiles_meta.get("tile_keys_parent")
    if mine == live_table or parent == live_table:
        return []
    return [f"tile keys: the tiles' key table {mine} (parent {parent}) does not extend the live tiles' table "
            f"{live_table}: a key could name another section on a phone that updates — build the tiles on the live "
            "tiles' table (python -m pipeline.deliver.tiles, its --keys-parent)"]
