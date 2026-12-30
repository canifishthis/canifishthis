"""PAINT (P08, MINIMAL-PACKAGING §2): the one file a web reader needs before the first coloured map. Format `paint/6`:

    "BCPT"  u8 version (6)
    u32le   n, then the status index (BCSI v2, `pipeline.deliver.status_index`), exactly the bytes of status_index.bin
    the FLOW half, every column a run of LEB128 varints unless said otherwise:
      stations   u32le byte length, then the station ids sorted, UTF-8, joined by "\\n" (the index every column uses)
      runs       count; then per run: gap (sid - previous run's end), count, panel_id
                 (section_panel's sid → panel_id, cut into runs of consecutive sids with one panel)
      members    count; then per row in (panel_id, ord) order: panel_id delta, ord, station index, role (0 up / 1 down),
                 round(area_km2 × 1000), discharge_years, level_years (the record per quantity, T110), regulated
                 (0/1), same_river (0/1), lead (0 none, else its rank: the
                 section's own gauge, which leads the answer — owner 2026-10-22; panel.py "a water's own gauge"),
                 lake (0/1: its route to the section crosses a lake — T296, `panels.through_lake_panels`)
      basins     count; then per row in (basin_id, station) order: basin_id (u16 length + UTF-8), station index,
                 area_km2 present (0 no; else 1 | regulated << 1 | round(inside_km2 × 10) << 2, T1857: an app before it
                 asks only "is it 0?", so the format stays paint/6) + its float64 (8 bytes: the column holds float32 values rounded to 16 digits, which only a
                 double reproduces), discharge_years, level_years
    the ACCESS half (T54) — the bundle's `section_access` for tier `no_access` only (`PAINT_TIERS`), the one fact the
    map colours by (the fourth colour) and the Regulations tab's banner names:
      areas      count; then per area, in the bundle's `access_area` order: tier code (index in
                 `pipeline.deliver.bundle.access.TIERS`), name byte length, then the name's UTF-8 ("" for a nameless one)
      rows       count; then THREE COLUMNS of `count` varints, rows in (sid, area) order: sid gap (sid - the previous
                 row's sid, 0 for a second area of one section), area index, permille (1..1000)
    (T679 #16) THE ONE ACCESS FLAG, after the access half:
      mostly     count; then per section in sid order, sid gap (sid - the previous one's, the first from 0): the sections
                 MOSTLY inside no-access land by the bundle's UNION share (`section_no_access.permille` >
                 `bundle.access.MOSTLY_INSIDE_PERMILLE`) — the app's fourth colour and banner read it, never summing rows

THE GENTLER TIERS (permit / reserve / private, `FILE_TIERS`) ARE NOT HERE: only a Regulations page reads them, and they
are 144,596 rows (224 KB gzip) against paint's 1 MB gate. They are the file `access` (`access/1`: "BCAX", u8 version 1,
8 bytes section_handles, then an access half as above), fetched with a page.

THE TARGET AREAS (`section_panel.area_km2`, one per section) are NOT here: only a Conditions view reads them. They are
the file `flow-area` (`flow-area/1`: "BCFA", u8 version 1, then one varint per section_panel row in paint's sid order,
round(area_km2 × 1000), exact), fetched with `conditions`. As a SQLite table keyed by sid they cost 0.9 MB gzip; as a
column beside paint's runs, 0.19 MB.

`decode` is the reference decoder, and `test_release.py` proves it reproduces `section_panel`, `panel_member` and
`basin_member` row for row, and the status half byte for byte.

paint/1 had no `lead`, paint/2 no access half, paint/3 one `years` per member and basin row (the longest record, or
the last one read) where paint/4 carries the record per quantity, paint/4 no member `lake` (T296), paint/5 no `mostly`
column (paint/6 = paint/5 + that column, T679 #16, shipped with the packed formats in the 0.8.5 data release). A reader
refuses another version by its version byte; (T975) only paint/6 is written, and the app reads 6 (and 4, for its frozen
fixture releases). An older app refuses 6, so a release carrying it is published with `minAppVersion` — the app says
"update the app" and keeps its data.
"""
from __future__ import annotations

import math
import sqlite3
import struct
from typing import Dict, List, Sequence, Tuple

from pipeline.deliver.binary import put_varint, read_varint
from pipeline.deliver.bundle.access import TIERS as ACCESS_TIERS

MAGIC = b"BCPT"
#: (T679 #16) paint/6: paint/5 + the sections mostly inside no-access land (module doc); (T975) the only one written
VERSION = 6
FORMAT = "paint/6"

#: Which access tiers ride in paint (the colour and the banner), and which in the `access` file (the gentle note).
PAINT_TIERS: Tuple[str, ...] = ("no_access",)
FILE_TIERS: Tuple[str, ...] = ("permit", "reserve", "private")
ACCESS_MAGIC, ACCESS_FORMAT, ACCESS_VERSION = b"BCAX", "access/1", 1


def _uv(out: bytearray, v: int) -> None:
    put_varint(out, v, "paint")


class _Reader:
    def __init__(self, b: bytes, at: int = 0):
        self.b, self.i = b, at

    def uv(self) -> int:
        v, self.i = read_varint(self.b, self.i)
        return v

    def raw(self, n: int) -> bytes:
        out = self.b[self.i:self.i + n]
        self.i += n
        return out


def _milli(x) -> int:
    return int(round(float(x) * 1000))


def encode(status_index: bytes, bundle: sqlite3.Connection) -> bytes:
    """paint/6 (module doc): the flow half, the no-access half and (T679 #16) the one access flag."""
    stations = [s for (s,) in bundle.execute("SELECT station FROM gauge ORDER BY station")]
    six = {s: i for i, s in enumerate(stations)}
    out = bytearray(MAGIC)
    out.append(VERSION)
    out += struct.pack("<I", len(status_index)) + status_index
    names = "\n".join(stations).encode("utf-8")
    out += struct.pack("<I", len(names)) + names
    sp = bundle.execute("SELECT sid, panel_id FROM section_panel ORDER BY sid").fetchall()
    runs: List[Tuple[int, int, int]] = []
    for sid, pid in sp:
        if runs and runs[-1][0] + runs[-1][1] == sid and runs[-1][2] == pid:
            runs[-1] = (runs[-1][0], runs[-1][1] + 1, pid)
        else:
            runs.append((sid, 1, pid))
    _uv(out, len(runs))
    end = 0
    for start, n, pid in runs:
        _uv(out, start - end)
        _uv(out, n)
        _uv(out, pid)
        end = start + n
    if not bundle.execute("SELECT 1 FROM pragma_table_info('panel_member') WHERE name = 'lake'").fetchone():
        raise ValueError("paint: the bundle's panel_member has no `lake` — it predates T296; rebuild it: "
                         "python -m pipeline.deliver bundle")
    pm = bundle.execute("SELECT panel_id, ord, station, role, area_km2, discharge_years, level_years, regulated, "
                        "same_river, lead, lake FROM panel_member ORDER BY panel_id, ord").fetchall()
    _uv(out, len(pm))
    prev = 0
    for pid, o, st, role, area, dy, ly, reg, same, lead, lake in pm:
        _uv(out, pid - prev)
        prev = pid
        for v in (o, six[st], {"up": 0, "down": 1}[role], _milli(area), dy, ly, int(reg), int(same or 0),
                  int(lead or 0), int(lake or 0)):
            _uv(out, v)
    if not bundle.execute("SELECT 1 FROM pragma_table_info('basin_member') WHERE name = 'inside_km2'").fetchone():
        raise ValueError("paint: the bundle's basin_member has no `inside_km2` — it predates T1857; rebuild it: "
                         "python -m pipeline.deliver bundle")
    bm = bundle.execute("SELECT basin_id, station, area_km2, discharge_years, level_years, regulated, inside_km2 FROM basin_member "
                        "ORDER BY basin_id, station").fetchall()
    _uv(out, len(bm))
    for bid, st, area, dy, ly, reg, inside in bm:
        b = bid.encode("utf-8")
        out += struct.pack("<H", len(b)) + b
        _uv(out, six[st])
        _uv(out, 0 if area is None else 1 | int(reg) << 1 | round(inside * 10) << 2)
        if area is not None:
            out += struct.pack("<d", area)
        _uv(out, dy)
        _uv(out, ly)
    out += access_half(bundle, PAINT_TIERS)
    out += mostly_column(bundle)
    return bytes(out)


def mostly_column(bundle: sqlite3.Connection) -> bytes:
    """(T679 #16) paint's last column: the sections whose UNION no-access share is over half (`section_no_access`, the
    bundle's one decision; `access.MOSTLY_INSIDE_PERMILLE`). A bundle without the table is refused."""
    from pipeline.deliver.bundle.access import MOSTLY_INSIDE_PERMILLE
    if not bundle.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'section_no_access'").fetchone():
        raise ValueError("paint/6: the bundle has no section_no_access table; rebuild it: python -m pipeline.deliver bundle")
    sids = [s for (s,) in bundle.execute("SELECT sid FROM section_no_access WHERE permille > ? ORDER BY sid",
                                         (MOSTLY_INSIDE_PERMILLE,))]
    out = bytearray()
    _uv(out, len(sids))
    prev = 0
    for s in sids:
        _uv(out, s - prev)
        prev = s
    return bytes(out)


def access_half(bundle: sqlite3.Connection, tiers: Sequence[str]) -> bytes:
    """The access rows of `tiers` (module docstring, "the ACCESS half"): only the areas they name, renumbered in the
    bundle's order. A bundle without `section_access` predates T54 and is refused."""
    if not bundle.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'section_access'").fetchone():
        raise ValueError("paint: the bundle has no section_access table — it predates T54; rebuild it: "
                         "python -m pipeline.deliver bundle")
    q = ",".join("?" * len(tiers))
    areas = bundle.execute(f"SELECT ix, tier, name FROM access_area WHERE tier IN ({q}) ORDER BY ix",
                           tuple(tiers)).fetchall()
    ren = {ix: k for k, (ix, _t, _n) in enumerate(areas)}
    rows = bundle.execute(f"SELECT sid, area, permille FROM section_access WHERE area IN "
                          f"(SELECT ix FROM access_area WHERE tier IN ({q})) ORDER BY sid, area",
                          tuple(tiers)).fetchall()
    out = bytearray()
    _uv(out, len(areas))
    for _ix, tier, name in areas:
        b = name.encode("utf-8")
        _uv(out, ACCESS_TIERS.index(tier))
        _uv(out, len(b))
        out += b
    _uv(out, len(rows))
    prev = 0
    for sid, _a, _p in rows:
        _uv(out, sid - prev)
        prev = sid
    for _s, a, _p in rows:
        _uv(out, ren[a])
    for _s, _a, pm in rows:
        _uv(out, pm)
    return bytes(out)


def _read_access(r: "_Reader") -> Dict[str, list]:
    areas = []
    for _ in range(r.uv()):
        t = ACCESS_TIERS[r.uv()]
        areas.append((t, r.raw(r.uv()).decode("utf-8")))
    n = r.uv()
    sids, prev = [], 0
    for _ in range(n):
        prev += r.uv()
        sids.append(prev)
    ix = [r.uv() for _ in range(n)]
    pm = [r.uv() for _ in range(n)]
    return {"areas": areas, "rows": list(zip(sids, ix, pm))}


def encode_access(bundle: sqlite3.Connection, *, handles: str) -> bytes:
    """The `access` file (`access/1`): the gentler tiers, held to the bundle's section handles."""
    return ACCESS_MAGIC + bytes([ACCESS_VERSION]) + bytes.fromhex(handles) + access_half(bundle, FILE_TIERS)


def decode_access(b: bytes) -> Dict[str, object]:
    """{handles, areas: [(tier, name)], rows: [(sid, area, permille)]}"""
    if b[:4] != ACCESS_MAGIC or b[4] != ACCESS_VERSION:
        raise ValueError(f"access: not an {ACCESS_FORMAT} file")
    r = _Reader(b, 13)
    d = _read_access(r)
    if r.i != len(b):
        raise ValueError(f"access: {len(b) - r.i} trailing bytes")
    return {"handles": b[5:13].hex(), **d}


AREA_MAGIC, AREA_FORMAT = b"BCFA", "flow-area/1"
#: flow-area keeps its own version: paint/2 changed the members and paint/3 added access, not the areas.
AREA_VERSION = 1


def encode_area(bundle: sqlite3.Connection) -> bytes:
    out = bytearray(AREA_MAGIC)
    out.append(AREA_VERSION)
    for (a,) in bundle.execute("SELECT area_km2 FROM section_panel ORDER BY sid"):
        _uv(out, _milli(a))
    return bytes(out)


def decode_area(b: bytes, n: int) -> List[float]:
    if b[:4] != AREA_MAGIC or b[4] != AREA_VERSION:
        raise ValueError("flow-area: not a flow-area/1 file")
    r = _Reader(b, 5)
    out = [r.uv() / 1000 for _ in range(n)]
    if r.i != len(b):
        raise ValueError(f"flow-area: {len(b) - r.i} trailing bytes (or the paint it pairs with has other sections)")
    return out


SMALL_MAGIC, SMALL_FORMAT = b"BCFS", "flow-small/1"
SMALL_VERSION = 1


def encode_small(bundle: sqlite3.Connection, ratio: float) -> bytes:
    """(T823) `flow-small/1`: "BCFS", u8 1, then one LEB128 varint per section_panel row in paint's sid order (as
    flow-area) = the bitmask over its panel's members by `ord`: bit i set where member i drains at least `ratio` times
    the section's target area (`pipeline.gauges.consume.small_water`)."""
    from pipeline.gauges.consume.small_water import masks
    members: Dict[int, List[float]] = {}
    for pid, o, a in bundle.execute("SELECT panel_id, ord, area_km2 FROM panel_member ORDER BY panel_id, ord"):
        ms = members.setdefault(pid, [])
        if o != len(ms):
            raise ValueError(f"flow-small: panel {pid} member ords are not 0..n-1 (got {o} after {len(ms)})")
        ms.append(a)
    out = bytearray(SMALL_MAGIC)
    out.append(SMALL_VERSION)
    for m in masks(bundle.execute("SELECT sid, panel_id, area_km2 FROM section_panel ORDER BY sid"), members, ratio):
        _uv(out, m)
    return bytes(out)


def decode_small(b: bytes, n: int) -> List[int]:
    if b[:4] != SMALL_MAGIC or b[4] != SMALL_VERSION:
        raise ValueError(f"flow-small: not a {SMALL_FORMAT} file")
    r = _Reader(b, 5)
    out = [r.uv() for _ in range(n)]
    if r.i != len(b):
        raise ValueError(f"flow-small: {len(b) - r.i} trailing bytes (or the paint it pairs with has other sections)")
    return out


OWN_MAGIC, OWN_FORMAT, OWN_VERSION = b"BCFO", "flow-own/1", 1


def encode_own(bundle: sqlite3.Connection) -> bytes:
    """(T679 #8) `flow-own/1`: "BCFO", u8 1, then one LEB128 varint per section_panel row in paint's sid order (as
    flow-area) = the bitmask over its panel's members by `ord`: bit i set where member i stands on the section's own
    water by the ranking's rule (the bundle's `section_own`, `panels.own_distances`). A bundle without it is refused."""
    if not bundle.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'section_own'").fetchone():
        raise ValueError("flow-own: the bundle has no section_own table (T679 #8); rebuild it: python -m pipeline.deliver bundle")
    bits = dict(bundle.execute("SELECT sid, bits FROM section_own"))
    out = bytearray(OWN_MAGIC)
    out.append(OWN_VERSION)
    for (sid,) in bundle.execute("SELECT sid FROM section_panel ORDER BY sid"):
        _uv(out, bits.pop(sid, 0))
    if bits:
        raise ValueError(f"flow-own: {len(bits)} section_own row(s) on sections with no panel, e.g. {sorted(bits)[:5]}")
    return bytes(out)


def decode_own(b: bytes, n: int) -> List[int]:
    if b[:4] != OWN_MAGIC or b[4] != OWN_VERSION:
        raise ValueError(f"flow-own: not a {OWN_FORMAT} file")
    r = _Reader(b, 5)
    out = [r.uv() for _ in range(n)]
    if r.i != len(b):
        raise ValueError(f"flow-own: {len(b) - r.i} trailing bytes (or the paint it pairs with has other sections)")
    return out


NEAR_MAGIC, NEAR_FORMAT, NEAR_VERSION = b"BCFN", "flow-near/1", 1
#: an area is kept as a step of 5 %, from 0.01 km²: it is shown as "45 times different in size", never as a figure
NEAR_AREA_STEP, NEAR_AREA_FROM = 1.05, 0.01


def _near_area(km2: float) -> int:
    return max(0, round(math.log(km2 / NEAR_AREA_FROM) / math.log(NEAR_AREA_STEP)))


def encode_near(bundle: sqlite3.Connection, ratio: float, *, handles: str) -> bytes:
    """(T2143) `flow-near/1`, the gauges nearby (the bundle's `near_*` tables, pipeline/gauges/consume/nearby.py): "BCFN", u8 1, 8 bytes
    section_handles; then LEB128: `ratio` x 1000 (a gauge of so many times a section's km² is much bigger than it, as in flow-small); the gauges
    (count, each: name length + name, km² x 1000, years of flow x 2 + 1 where HYDAT calls it regulated); the lists from 1 up, in the order the
    sections first name them, one that none names left out (count; every list's length; every member's gauge as the gap from the one before it in its list, x 2 + 1 on the
    same river; every member's share); and the sections in sid order: count, then four columns. The gap from the sid before. The list, as its
    place among the lists by last use (1 the latest; before the first section that is list 0), 0 for the next new one. The area step, as the
    zigzag difference from the last section of its list (from 0 for the first). 1 where no gauge stands on the water. List 0 is empty: no gauge
    may speak here. Measured on rc 4's trial: 60,489 sections and 5,971 lists in 170,000 B gz."""
    if not bundle.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'near_panel'").fetchone():
        raise ValueError("flow-near: the bundle has no near_panel table (T2143); rebuild it: python -m pipeline.deliver bundle")
    gauges = bundle.execute("SELECT station, area_km2, years, regulated FROM near_gauge ORDER BY station").fetchall()
    at = {st: i for i, (st, *_r) in enumerate(gauges)}
    lists: Dict[int, List[Tuple[int, int, int]]] = {}
    for pid, st, same, share in bundle.execute("SELECT panel_id, station, same_river, share FROM near_member ORDER BY panel_id, station"):
        lists.setdefault(pid, []).append((at[st], same, share))
    rows = bundle.execute("SELECT sid, panel_id, area_km2, alone FROM near_panel ORDER BY sid").fetchall()
    used = dict.fromkeys(p for _s, p, _a, _n in rows if p)
    for p in used:
        if p not in lists:
            raise ValueError(f"flow-near: a section names list {p}, which has no gauges")
    out = bytearray(NEAR_MAGIC)
    out.append(NEAR_VERSION)
    out += bytes.fromhex(handles)
    _uv(out, _milli(ratio))
    _uv(out, len(gauges))
    for st, a, y, reg in gauges:
        _uv(out, len(st))
        out += st.encode("ascii")
        _uv(out, _milli(a))
        _uv(out, y * 2 + reg)
    _uv(out, len(used))
    for p in used:
        _uv(out, len(lists[p]))
    for p in used:
        prev = 0
        for i, same, _s in lists[p]:
            _uv(out, (i - prev) * 2 + same)
            prev = i
    for p in used:
        out += bytes(s for _i, _same, s in lists[p])
    _uv(out, len(rows))
    prev = 0
    for sid, *_r in rows:
        _uv(out, sid - prev)
        prev = sid
    recent = [0]
    for _sid, p, *_r in rows:
        k = recent.index(p) if p in recent else -1
        _uv(out, k + 1)
        if k >= 0:
            del recent[k]
        recent.insert(0, p)
    last: Dict[int, int] = {}
    for _sid, p, a, _n in rows:
        step = _near_area(a)
        d = step - last.get(p, 0)
        _uv(out, d * 2 if d >= 0 else -d * 2 - 1)
        last[p] = step
    out += bytes(alone for *_r, alone in rows)
    return bytes(out)


def decode_near(b: bytes) -> Dict[str, object]:
    """{handles, ratio, gauges: [(station, km², years, regulated)], lists: {n: [(station, same_river, share)]}, sections: [(sid, list, km², alone, small bits)]}"""
    from pipeline.gauges.consume.small_water import member_mask
    if b[:4] != NEAR_MAGIC or b[4] != NEAR_VERSION:
        raise ValueError(f"flow-near: not a {NEAR_FORMAT} file")
    r = _Reader(b, 13)
    ratio = r.uv() / 1000
    gauges = [(r.raw(r.uv()).decode("ascii"), r.uv() / 1000, *divmod(r.uv(), 2)) for _ in range(r.uv())]
    sizes = [r.uv() for _ in range(r.uv())]
    named: List[List[Tuple[int, int]]] = []
    for n in sizes:
        i, ms = 0, []
        for _ in range(n):
            v = r.uv()
            i += v >> 1
            ms.append((i, v & 1))
        named.append(ms)
    lists = {0: [], **{k + 1: [(gauges[i][0], same, r.uv()) for i, same in ms] for k, ms in enumerate(named)}}
    areas = {0: [], **{k + 1: [gauges[i][1] for i, _same in ms] for k, ms in enumerate(named)}}
    n = r.uv()
    sids, prev = [], 0
    for _ in range(n):
        prev += r.uv()
        sids.append(prev)
    recent, pids, new = [0], [], 0
    for _ in range(n):
        k = r.uv()
        if k:
            p = recent.pop(k - 1)
        else:
            new += 1
            p = new
        recent.insert(0, p)
        pids.append(p)
    last: Dict[int, int] = {}
    km2 = []
    for p in pids:
        v = r.uv()
        last[p] = last.get(p, 0) + (-(v + 1) // 2 if v & 1 else v >> 1)
        km2.append(NEAR_AREA_FROM * NEAR_AREA_STEP ** last[p])
    alone = list(r.raw(n))
    if any(a > 1 for a in alone):
        raise ValueError("flow-near: a no-gauge mark that is neither 0 nor 1")
    if r.i != len(b):
        raise ValueError(f"flow-near: {len(b) - r.i} trailing bytes")
    return {"handles": b[5:13].hex(), "ratio": ratio, "gauges": gauges, "lists": lists,
            "sections": [(s, p, a, o, member_mask(a, areas[p], ratio)) for s, p, a, o in zip(sids, pids, km2, alone)]}


def decode(b: bytes) -> Dict[str, object]:
    """{status: bytes, stations, section_panel: [(sid, panel_id)], panel_member: [...], basin_member: [...],
    access: {areas: [(tier, name)], rows: [(sid, area, permille)]}}"""
    if b[:4] != MAGIC or b[4] != VERSION:
        raise ValueError(f"paint: not a {FORMAT} file")
    (n,) = struct.unpack_from("<I", b, 5)
    status = b[9:9 + n]
    r = _Reader(b, 9 + n)
    (ln,) = struct.unpack("<I", r.raw(4))
    stations = r.raw(ln).decode("utf-8").split("\n") if ln else []
    sids: List[Tuple[int, int]] = []
    end = 0
    for _ in range(r.uv()):
        start = end + r.uv()
        cnt, pid = r.uv(), r.uv()
        sids += [(start + k, pid) for k in range(cnt)]
        end = start + cnt
    section_panel = sids                                    # (sid, panel_id); the areas are in `conditions`
    panel_member, pid = [], 0
    for _ in range(r.uv()):
        pid += r.uv()
        o, si, role, area, dy, ly, reg, same, lead, lake = (r.uv() for _ in range(10))
        panel_member.append((pid, o, stations[si], ("up", "down")[role], area / 1000, dy, ly, reg, same, lead, lake))
    basin_member = []
    for _ in range(r.uv()):
        (lb,) = struct.unpack("<H", r.raw(2))
        bid = r.raw(lb).decode("utf-8")
        si, has = r.uv(), r.uv()
        area = struct.unpack("<d", r.raw(8))[0] if has else None
        dy = r.uv()
        basin_member.append((bid, stations[si], area, dy, r.uv(), has >> 1 & 1, (has >> 2) / 10))
    access = _read_access(r)
    mostly, prev = [], 0
    for _ in range(r.uv()):
        prev += r.uv()
        mostly.append(prev)
    if r.i != len(b):
        raise ValueError(f"paint: {len(b) - r.i} trailing bytes")
    return {"status": status, "stations": stations, "section_panel": section_panel,
            "panel_member": panel_member, "basin_member": basin_member, "access": access, "mostly": mostly}
