"""(T1332) THE WATER FACTS, PACKED: the facts stage's sidecar (`water_facts.sqlite`, keyed by item_id) into the release's
`water-facts` file (owner 2026-11-30: ONE file, every table, one string table; the credits are per source on the
Credits page and NOTICE), keyed by core's `item.ord` of THIS bundle.

    python -m pipeline.deliver water_facts --bundle FILE --lake-facts FILE [--tiles DIR] [--facts DIR] --out-dir DIR

THE CONTRACT is `pipeline/atlas/water_facts/schema.py` (TABLES, ENUMS, RELEASE_FILES and the byte layout in its last
comment block): this module implements that layout and nothing else, and never re-derives a fact (AGENTS 56).

WHAT IT REFUSES (each a raise naming the cause and the command that fixes it; nothing is written):
  * a sidecar of another format, or linked on another atlas: its `meta.section_handles` / `meta.registry` are not the
    bundle's `section_handles` / `registry_digest` (ords are per bundle, item ids per registry);
  * a PARTIAL sidecar (`meta.partial`, a builder's own `--only` run) or one read from overridden sources
    (`meta.source_overrides`, a lane's copy): neither is the build's;
  * a sidecar missing a contract table, or a row the contract refuses (`schema.check_rows` on the bundle's kinds);
  * an item the bundle does not number (counted, the first ones named): a sidecar row never vanishes quietly.

WHAT IT ADDS: `lake.max_depth_source`. A lake whose sidecar row holds a max depth (a Lake Inventory Survey) is
"survey"; one with none takes the deepest charted LINE from the same release's `lake-facts` (lakes/2, per lake SECTION:
the bundle's `item_section` maps a section to its items) as "chart", with the chart's survey year. A chart on a section
no LAKE item owns (a river polygon, a wetland) is counted and not used: the table holds lakes only. And (T1930) the shallow
share measured from the depth lines the map draws (`fill_shoal`).

DETERMINISTIC (AGENTS 19): every column's coding is the one of least gzip -9 size (ties: least raw size, then lowest
id); two runs on one sidecar write the same bytes. Every file is decoded back and compared with the rows it was made
from before it is written (as lake_facts decodes before shipping).
"""
from __future__ import annotations

import gzip
import hashlib
import sqlite3
from pathlib import Path
from typing import Dict, List, Mapping, Optional, Sequence, Tuple

from pipeline.atlas.water_facts import schema as S
from pipeline.deliver.binary import read_varint, varint
from pipeline.deliver.lake_facts import Shoal

#: {release file name: its format} (the contract's, `schema.RELEASE_FILES`)
FORMATS: Dict[str, str] = {f: v[0] for f, v in S.RELEASE_FILES.items()}
#: the release file names, in contract order
FILES: Tuple[str, ...] = tuple(S.RELEASE_FILES)
#: the step's output in its directory: `<release file>.bin`
BIN_SUFFIX = ".bin"
#: what reruns the facts stage (the sidecar's one writer)
FACTS_COMMAND = "python -m pipeline build (its `facts` stage: python -m pipeline.atlas.water_facts --build B --out DIR)"

Row = tuple


class WaterFactsError(RuntimeError):
    """An input the step cannot pack honestly: named, with the command that fixes it."""


def bin_name(file: str) -> str:
    return f"{file}{BIN_SUFFIX}"


# ---- the bundle --------------------------------------------------------------------------------------------------

def items_digest(item_ids: Sequence[str]) -> str:
    """core's `meta.items_digest`: sha256 (16 hex) of the item_ids joined by "\\n" in ord order. A facts file carries it,
    so a decoder refuses facts cut against another core (ords are per release)."""
    return hashlib.sha256("\n".join(item_ids).encode("utf-8")).hexdigest()[:16]


def bundle_items(con: sqlite3.Connection) -> List[Tuple[str, str]]:
    """[(item_id, kind)] by ord, from a bundle's (or core's) `item`; refused unless the ords are 0..n-1."""
    rows = con.execute("SELECT ord, item_id, kind FROM item ORDER BY ord").fetchall()
    if [r[0] for r in rows] != list(range(len(rows))):
        raise WaterFactsError("water facts: the bundle's item ords are not 0..n-1 — rebuild it: "
                              "python -m pipeline.deliver bundle")
    return [(r[1], r[2]) for r in rows]


# ---- the sidecar ---------------------------------------------------------------------------------------------------

def read_sidecar(path: Path) -> Tuple[Dict[str, str], Dict[str, List[Row]]]:
    """(meta, {table: rows `(item_id, *columns)` in contract column order, sorted by (item_id, *order)})."""
    p = Path(path)
    if not p.is_file():
        raise WaterFactsError(f"water facts: no sidecar at {p} — make it: {FACTS_COMMAND}")
    con = sqlite3.connect(f"file:{p}?mode=ro", uri=True)
    try:
        meta = dict(con.execute("SELECT k, v FROM meta"))
        have = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        missing = [t.name for t in S.TABLES if t.name not in have]
        if missing:
            raise WaterFactsError(f"water facts: {p} has no table(s) {missing} — remake it: {FACTS_COMMAND}")
        tables = {}
        for t in S.TABLES:
            cols = ", ".join(["item_id", *(f'"{c.name}"' for c in t.columns)])
            # sorted here, absent last (`schema.check_rows`' order): SQLite's ORDER BY puts NULL first
            tables[t.name] = sort_rows(t, [tuple(r) for r in con.execute(f"SELECT {cols} FROM {t.name}")])
        return meta, tables
    finally:
        con.close()


def sidecar_problems(meta: Mapping[str, str], bmeta: Mapping[str, str]) -> List[str]:
    """Why a sidecar is not this bundle's whole, build-made facts ([] = it is)."""
    out = []
    if meta.get("format") != S.SIDECAR_FORMAT:
        out.append(f"format {meta.get('format')!r} is not {S.SIDECAR_FORMAT!r}")
    if meta.get("section_handles") != bmeta.get("section_handles"):
        out.append(f"linked on section handles {meta.get('section_handles')}, the bundle's are "
                   f"{bmeta.get('section_handles')}")
    if meta.get("registry") != bmeta.get("registry_digest"):
        out.append(f"linked on registry {meta.get('registry')}, the bundle's is {bmeta.get('registry_digest')}")
    if meta.get("partial"):
        out.append(f"PARTIAL (only {meta['partial']}: a builder's own --only run)")
    if meta.get("source_overrides"):
        out.append(f"read from overridden sources ({meta['source_overrides']}: a development run)")
    return out


# ---- item_id -> ord, the chart depths ----------------------------------------------------------------------------

def to_ords(tables: Mapping[str, List[Row]], ord_of: Mapping[str, int]) -> Tuple[Dict[str, List[Row]], Dict[str, int]]:
    """({table: rows `(ord, *columns)`, an `item` column as the other water's ord}, {table: rows refused}). A row whose
    water (or `item` value) the bundle does not number is counted, never dropped quietly: the caller refuses."""
    out, unknown = {}, {}
    for t in S.TABLES:
        items = [i for i, c in enumerate(t.columns, 1) if c.kind == "item"]
        rows, bad = [], 0
        for r in tables[t.name]:
            if r[0] not in ord_of or any(r[i] is not None and r[i] not in ord_of for i in items):
                bad += 1
                continue
            v = list(r)
            v[0] = ord_of[r[0]]
            for i in items:
                if v[i] is not None:
                    v[i] = ord_of[v[i]]
            rows.append(tuple(v))
        out[t.name] = sort_rows(t, rows)
        if bad:
            unknown[t.name] = bad
    return out, unknown


def _key(t: S.Table, r: Row) -> tuple:
    ix = {c.name: i for i, c in enumerate(t.columns, 1)}
    return (r[0], *((r[ix[o]] is None, r[ix[o]]) for o in t.order))


def sort_rows(t: S.Table, rows: List[Row]) -> List[Row]:
    """Rows by (ord, *order), absent last (the release order; the string table is sorted, so a name sorts as its index)."""
    return sorted(rows, key=lambda r: _key(t, r))


def chart_depths(lake_facts: bytes, handles: str, sid_ords: Mapping[int, Sequence[int]],
                 kind_of: Sequence[str]) -> Tuple[Dict[int, Tuple[int, Optional[int]]], Dict[str, int]]:
    """({ord of a LAKE: (deepest charted line in 0.1 m, the chart's year or None)}, counts) from the release's
    lake-facts (lakes/2): per section, through the bundle's `item_section`; the deepest of a lake's sections speaks."""
    from pipeline.deliver import lake_facts as LF
    got = LF.decode(lake_facts)
    if got["handles"] != handles:
        raise WaterFactsError(f"water facts: the lake facts are from another atlas ({got['handles']}, the bundle's is "
                              f"{handles}) — rerun: python -m pipeline.deliver lake_facts")
    out: Dict[int, Tuple[int, Optional[int]]] = {}
    counts = {"chart_sections": 0, "chart_not_on_a_lake": 0}
    for sid, c in sorted(got["charts"].items()):
        if not c.deepest_cm:
            continue
        counts["chart_sections"] += 1
        lakes = [o for o in sid_ords.get(sid, ()) if kind_of[o] == "lake"]
        if not lakes:
            counts["chart_not_on_a_lake"] += 1
            continue
        dm = (c.deepest_cm + 5) // 10
        for o in lakes:
            if o not in out or dm > out[o][0]:
                out[o] = (dm, c.year or None)
    return out, counts


def fill_depth_source(rows: List[Row], charts: Mapping[int, Tuple[int, Optional[int]]]) -> Tuple[List[Row], Dict[str, int]]:
    """The `lake` rows with `max_depth_source` set: "survey" where the sidecar holds a max depth, the chart's deepest
    line ("chart", with its year) where it holds none; a charted lake with no row gets one. Refused: a sidecar that set
    the source itself to anything but "survey", or a year with no depth."""
    t = S.TABLE["lake"]
    ix = {c.name: i for i, c in enumerate(t.columns, 1)}
    survey, chart = S.DEPTH_SOURCE.index("survey"), S.DEPTH_SOURCE.index("chart")
    out, seen = [], set()
    n = {"survey_depth": 0, "chart_depth": 0, "chart_new_row": 0}
    for r in rows:
        v = list(r)
        seen.add(r[0])
        if v[ix["max_depth_source"]] not in (None, survey):
            raise WaterFactsError(f"water facts: lake ord {r[0]}: the sidecar sets max_depth_source "
                                  f"{v[ix['max_depth_source']]}; only this step sets \"chart\" — {FACTS_COMMAND}")
        if v[ix["max_depth"]] is not None:
            v[ix["max_depth_source"]] = survey
            n["survey_depth"] += 1
        elif r[0] in charts:
            if v[ix["max_depth_year"]] is not None:
                raise WaterFactsError(f"water facts: lake ord {r[0]} has a max_depth_year with no max_depth")
            v[ix["max_depth"]], v[ix["max_depth_year"]] = charts[r[0]][0], _year(charts[r[0]][1])
            v[ix["max_depth_source"]] = chart
            n["chart_depth"] += 1
        out.append(tuple(v))
    for o, (dm, yr) in sorted(charts.items()):
        if o in seen:
            continue
        v = [o] + [None] * len(t.columns)
        v[ix["max_depth"]], v[ix["max_depth_year"]], v[ix["max_depth_source"]] = dm, _year(yr), chart
        out.append(tuple(v))
        n["chart_depth"] += 1
        n["chart_new_row"] += 1
    return sort_rows(t, out), n


#: (T1930) a chart is drawn in its survey's year or up to this many years later: 370 of 405 charts are within two. Asked only of a
#: chart that is not in the list of charts, which holds the survey years as printed (T1910): none today
CHART_AFTER_SURVEY_YEARS = 3


def fill_shoal(rows: List[Row], shares: Mapping[int, Shoal]) -> Tuple[List[Row], Dict[str, int]]:
    """(T1930, owner 2026-12-24: "Yes, in 1.1.0") The `lake` rows with the shallow share measured from the depth lines the map draws, where the
    lake's chart says one: it stands in place of the survey table's, which holds the deep share, or another lake's, on some lakes. Its year is the
    SURVEY's (the app prints "1981 survey"), as the chart prints it (`lake_facts.chart_year`), none where it prints none; for a chart known only by
    when it was drawn, the first survey year the lake's row holds (share, mean depth, surveyed max depth) that fits the drawing
    (`CHART_AFTER_SURVEY_YEARS`), else none."""
    t = S.TABLE["lake"]
    ix = {c.name: i for i, c in enumerate(t.columns, 1)}
    survey = S.DEPTH_SOURCE.index("survey")
    by = {r[0]: list(r) for r in rows}
    n = {"shoal_measured": len(shares), "shoal_new": 0, "shoal_over_10_from_the_survey": 0, "shoal_no_year": 0}
    for o, sh in sorted(shares.items()):
        v = by.setdefault(o, [o] + [None] * len(t.columns))
        had = v[ix["shoal_pct"]]
        n["shoal_new"] += had is None
        n["shoal_over_10_from_the_survey"] += had is not None and abs(had - sh.pct) > 10
        drawn = _year(sh.year)
        if sh.surveyed:
            year = drawn
        else:
            known = [v[ix["shoal_year"]], v[ix["mean_depth_year"]], v[ix["max_depth_year"]] if v[ix["max_depth_source"]] == survey else None]
            year = next((y for y in known if y is not None and drawn is not None and 0 <= drawn - y <= CHART_AFTER_SURVEY_YEARS), None)
        n["shoal_no_year"] += year is None
        v[ix["shoal_pct"]], v[ix["shoal_year"]] = sh.pct, year
    return sort_rows(t, [tuple(v) for v in by.values()]), n


def _year(y: Optional[int]) -> Optional[int]:
    return None if not y else y - 1900


# ---- the codings ---------------------------------------------------------------------------------------------------

def _gz(b: bytes) -> int:
    return len(gzip.compress(b, 9, mtime=0))


def _bits(flags: Sequence[bool]) -> bytes:
    out = bytearray((len(flags) + 7) // 8)
    for i, f in enumerate(flags):
        if f:
            out[i >> 3] |= 1 << (i & 7)
    return bytes(out)


def zigzag(v: int) -> int:
    return (v << 1) ^ (v >> 63)


def unzigzag(z: int) -> int:
    return (z >> 1) ^ -(z & 1)


#: (T1332 review) the widest byte plane the app's decoder reads (`waterFacts.ts`: a JS number holds 6 bytes exactly);
#: the contract's values fit in 5 (uint <= 2**32 - 1, zigzagged int <= 2**33)
MAX_PLANE_WIDTH = 6


def _width(m: int) -> int:
    w = max(1, (m.bit_length() + 7) // 8)
    if w > MAX_PLANE_WIDTH:
        raise ValueError(f"water facts: a value {m} needs {w} byte planes, the app reads at most {MAX_PLANE_WIDTH}")
    return w


def _planes(xs: Sequence[int], w: int) -> bytes:
    return bytes((x >> (8 * p)) & 0xFF for p in range(w) for x in xs)


def _c_varint(vals):
    return b"".join(varint(0 if v is None else v + 1) for v in vals)


def _c_presence(vals):
    return _bits([v is not None for v in vals]) + b"".join(varint(v) for v in vals if v is not None)


def _c_planes(vals):
    xs = [0 if v is None else v + 1 for v in vals]
    w = _width(max(xs, default=0))
    return bytes([w]) + _planes(xs, w)


def _c_pres_planes(vals):
    xs = [v for v in vals if v is not None]
    w = _width(max(xs, default=0))
    return _bits([v is not None for v in vals]) + bytes([w]) + _planes(xs, w)


def _c_bitset(vals):
    return _bits([bool(v) for v in vals])


def _c_delta(vals):
    out, prev = bytearray(), 0
    for v in vals:
        if v is None:
            out.append(0)
            continue
        out += varint(zigzag(v - prev) + 1)
        prev = v
    return bytes(out)


_ENCODERS = (_c_varint, _c_presence, _c_planes, _c_pres_planes, _c_bitset, _c_delta)
assert len(_ENCODERS) == len(S.CODINGS)
_BITSET = S.CODINGS.index("bitset")


def _pick(cands: Dict[int, bytes]) -> Tuple[int, bytes]:
    k = min(cands, key=lambda k: (_gz(cands[k]), len(cands[k]), k))
    return k, cands[k]


def encode_values(vals: Sequence[Optional[int]]) -> Tuple[int, bytes]:
    """(the coding id, its bytes) of one value column (non-negative ints, None = absent): the least gzip -9 size."""
    cands = {}
    for k, f in enumerate(_ENCODERS):
        if k == _BITSET and not all(v in (0, 1) for v in vals):
            continue
        cands[k] = f(vals)
    return _pick(cands)


def encode_ords(ords: Sequence[int], n_items: int) -> Tuple[int, bytes]:
    out, prev = bytearray(), -1
    for o in ords:
        out += varint(o - prev - 1)
        prev = o
    s = set(ords)
    return _pick({0: bytes(out), 1: _bits([i in s for i in range(n_items)])})


class _Reader:
    def __init__(self, b: bytes, i: int = 0, end: Optional[int] = None, what: str = "water facts"):
        self.b, self.i, self.end, self.what = b, i, len(b) if end is None else end, what

    def uv(self) -> int:
        if self.i >= self.end:
            raise ValueError(f"{self.what}: truncated")
        n, self.i = read_varint(self.b, self.i)
        if self.i > self.end:
            raise ValueError(f"{self.what}: truncated")
        return n

    def u8(self) -> int:
        if self.i >= self.end:
            raise ValueError(f"{self.what}: truncated")
        self.i += 1
        return self.b[self.i - 1]

    def take(self, n: int) -> bytes:
        if self.i + n > self.end:
            raise ValueError(f"{self.what}: truncated")
        self.i += n
        return self.b[self.i - n:self.i]


def _read_bits(r: _Reader, n: int) -> List[bool]:
    b = r.take((n + 7) // 8)
    return [bool(b[i >> 3] >> (i & 7) & 1) for i in range(n)]


def _read_planes(r: _Reader, n: int) -> List[int]:
    w = r.u8()
    if not 1 <= w <= MAX_PLANE_WIDTH:
        raise ValueError(f"{r.what}: plane width {w}")
    b = r.take(w * n)
    return [sum(b[p * n + i] << (8 * p) for p in range(w)) for i in range(n)]


def decode_values(coding: int, data: bytes, n: int, what: str) -> List[Optional[int]]:
    r = _Reader(data, what=what)
    if coding == 0:
        out = [None if x == 0 else x - 1 for x in (r.uv() for _ in range(n))]
    elif coding == 1:
        pres = _read_bits(r, n)
        out = [r.uv() if p else None for p in pres]
    elif coding == 2:
        out = [None if x == 0 else x - 1 for x in _read_planes(r, n)]
    elif coding == 3:
        pres = _read_bits(r, n)
        xs = iter(_read_planes(r, sum(pres)))
        out = [next(xs) if p else None for p in pres]
    elif coding == 4:
        out = [int(x) for x in _read_bits(r, n)]
    elif coding == 5:
        out, prev = [], 0
        for _ in range(n):
            x = r.uv()
            if x == 0:
                out.append(None)
            else:
                prev += unzigzag(x - 1)
                out.append(prev)
    else:
        raise ValueError(f"{what}: unknown coding {coding}")
    if r.i != len(data):
        raise ValueError(f"{what}: {len(data) - r.i} trailing bytes in a {S.CODINGS[coding]} column")
    return out


def decode_ords(coding: int, data: bytes, n: int, n_items: int, what: str) -> List[int]:
    r = _Reader(data, what=what)
    if coding == 0:
        out, prev = [], -1
        for _ in range(n):
            prev += r.uv() + 1
            out.append(prev)
    elif coding == 1:
        out = [i for i, f in enumerate(_read_bits(r, n_items)) if f]
        if len(out) != n:
            raise ValueError(f"{what}: the ord bitmap holds {len(out)} waters, the body says {n}")
    else:
        raise ValueError(f"{what}: unknown ord coding {coding}")
    if r.i != len(data):
        raise ValueError(f"{what}: {len(data) - r.i} trailing bytes in the ord column")
    if out and out[-1] >= n_items:
        raise ValueError(f"{what}: ord {out[-1]} >= n_items {n_items}")
    return out


# ---- a file --------------------------------------------------------------------------------------------------------

def _stored(c: S.Column, v, strings: Mapping[str, int]) -> Optional[int]:
    if v is None:
        return None
    if c.kind == "str":
        return strings[v]
    if c.kind == "int":
        return zigzag(v)
    return int(v)


def _block(coding: int, data: bytes) -> bytes:
    return bytes([coding]) + varint(len(data)) + data


def encode_file(file: str, tables: Mapping[str, List[Row]], *, handles: str, items: str, n_items: int,
                choices: Optional[dict] = None) -> bytes:
    """One release file (the schema's layout) from `tables` ({table: rows `(ord, *columns)` in release order}; every
    table of the file, an absent one or one with no rows is not written). `choices` (optional) receives
    {table: {column: coding name}}."""
    ts = S.file_tables(file)
    strings = sorted({v for t in ts for r in tables.get(t.name, ()) for c, v in zip(t.columns, r[1:])
                      if c.kind == "str" and v is not None})
    six = {s: i for i, s in enumerate(strings)}
    out = bytearray(S.MAGIC + bytes([S.LAYOUT_VERSION]) + bytes.fromhex(handles) + bytes.fromhex(items))
    out += varint(n_items)
    out += varint(len(strings))
    enc = [s.encode("utf-8") for s in strings]
    for e in enc:
        out += varint(len(e))
    for e in enc:
        out += e
    bodies = []
    for tid, t in enumerate(ts):
        rows = tables.get(t.name) or []
        if not rows:
            continue
        if any(r[0] >= n_items or r[0] < 0 for r in rows):
            raise WaterFactsError(f"water facts: {t.name}: an ord outside 0..{n_items - 1}")
        ords = sorted({r[0] for r in rows})
        if not t.many and len(ords) != len(rows):
            raise WaterFactsError(f"water facts: {t.name}: a one-row table with several rows for a water")
        if [r[0] for r in rows] != sorted(r[0] for r in rows):
            raise WaterFactsError(f"water facts: {t.name}: rows not in ord order")
        body = bytearray(varint(len(ords)) + varint(len(rows)))
        pick = {}
        k, b = encode_ords(ords, n_items)
        body += _block(k, b)
        pick["ord"] = S.ORD_CODINGS[k]
        if t.many:
            counts: Dict[int, int] = {}
            for r in rows:
                counts[r[0]] = counts.get(r[0], 0) + 1
            k, b = encode_values([counts[o] - 1 for o in ords])
            body += _block(k, b)
            pick["rows"] = S.CODINGS[k]
        for i, c in enumerate(t.columns, 1):
            k, b = encode_values([_stored(c, r[i], six) for r in rows])
            body += _block(k, b)
            pick[c.name] = S.CODINGS[k]
        bodies.append(varint(tid) + varint(len(body)) + bytes(body))
        if choices is not None:
            choices[t.name] = pick
    out += varint(len(bodies))
    for b in bodies:
        out += b
    return bytes(out)


def header(b: bytes) -> Dict[str, object]:
    """{"handles", "items", "n_items"} of a facts file; a wrong magic or version is refused."""
    if b[:4] != S.MAGIC or len(b) < 22 or b[4] != S.LAYOUT_VERSION:
        raise ValueError("water facts: not a water-facts file (magic / version)")
    n, _ = read_varint(b, 21)
    return {"handles": b[5:13].hex(), "items": b[13:21].hex(), "n_items": n}


def decode_file(file: str, b: bytes) -> Dict[str, object]:
    """{"handles", "items", "n_items", "tables": {table: rows `(ord, *columns)`}} — the reference decoder (a `str` value
    as its text, an `int` unzigzagged, an `item` as the other water's ord). Refuses a wrong magic / version, an unknown
    table id or coding, a body that does not end where it says, and trailing bytes."""
    h = header(b)
    ts = S.file_tables(file)
    r = _Reader(b, 21, what=f"water facts {file}")
    n_items = r.uv()
    ns = r.uv()
    lens = [r.uv() for _ in range(ns)]
    strings = [r.take(n).decode("utf-8") for n in lens]
    nt = r.uv()
    tables: Dict[str, List[Row]] = {}
    last = -1
    for _ in range(nt):
        tid = r.uv()
        if tid >= len(ts):
            raise ValueError(f"water facts {file}: unknown table id {tid}")
        if tid <= last:
            raise ValueError(f"water facts {file}: table ids out of order ({tid} after {last})")
        last = tid
        t = ts[tid]
        size = r.uv()
        end = r.i + size
        if end > len(b):
            raise ValueError(f"water facts {file}: {t.name} truncated")
        br = _Reader(b, r.i, end, what=f"water facts {file} {t.name}")
        n_w, n_r = br.uv(), br.uv()

        def block():
            k = br.u8()
            return k, br.take(br.uv())
        k, d = block()
        ords = decode_ords(k, d, n_w, n_items, br.what)
        if t.many:
            k, d = block()
            cnt = decode_values(k, d, n_w, f"{br.what} rows")
            if any(c is None for c in cnt) or sum(cnt) + n_w != n_r:
                raise ValueError(f"{br.what}: the row counts do not sum to {n_r}")
            row_ord = [o for o, c in zip(ords, cnt) for _ in range(c + 1)]
        else:
            if n_w != n_r:
                raise ValueError(f"{br.what}: a one-row table with {n_r} rows over {n_w} waters")
            row_ord = ords
        cols = []
        for c in t.columns:
            k, d = block()
            vals = decode_values(k, d, n_r, f"{br.what}.{c.name}")
            if c.kind == "int":
                vals = [None if v is None else unzigzag(v) for v in vals]
            elif c.kind == "str":
                if any(v is not None and v >= len(strings) for v in vals):
                    raise ValueError(f"{br.what}.{c.name}: a string index past the table")
                vals = [None if v is None else strings[v] for v in vals]
            cols.append(vals)
        if br.i != end:
            raise ValueError(f"{br.what}: {end - br.i} trailing bytes in the body")
        r.i = end
        tables[t.name] = [tuple([row_ord[j], *(col[j] for col in cols)]) for j in range(n_r)]
    if r.i != len(b):
        raise ValueError(f"water facts {file}: {len(b) - r.i} trailing bytes")
    return {**h, "n_items": n_items, "tables": tables}


# ---- the one writer --------------------------------------------------------------------------------------------------

def make(*, bundle: Path, sidecar: Path, lake_facts: Path, shoal: Mapping[str, Shoal]) -> Tuple[Dict[str, bytes], dict]:
    """({release file: its bytes}, a report) for a release cut from `bundle`, from the facts stage's `sidecar` and the
    same release's `lake_facts` (lakes/2). `shoal`: {item_id: `lake_facts.Shoal`} from the tiles' placed depth lines
    (`lake_facts.shoal_shares`, T1930); one on a water the bundle does not hold as a lake is counted and not used. Every refusal of the module's head raises `WaterFactsError`."""
    b = sqlite3.connect(f"file:{bundle}?mode=ro", uri=True)
    try:
        bmeta = dict(b.execute("SELECT k, v FROM meta"))
        items = bundle_items(b)
        sid_ords: Dict[int, List[int]] = {}
        for sid, o in b.execute("SELECT sid, ord FROM item_section ORDER BY sid, ord"):
            sid_ords.setdefault(int(sid), []).append(int(o))
    finally:
        b.close()
    meta, tables = read_sidecar(sidecar)
    bad = sidecar_problems(meta, bmeta)
    if bad:
        raise WaterFactsError(f"water facts: {sidecar} is refused: " + "; ".join(bad) + f" — remake it: {FACTS_COMMAND}")
    kind = {i: k for i, k in items}
    unknown_items = sorted({r[0] for rows in tables.values() for r in rows if r[0] not in kind})
    problems = [p for t in S.TABLES for p in S.check_rows(t, tables[t.name], kind)]
    ord_of = {i: o for o, (i, _) in enumerate(items)}
    rows, refused = to_ords(tables, ord_of)
    if refused or unknown_items:
        raise WaterFactsError(f"water facts: {sum(refused.values())} row(s) name a water the bundle does not number "
                              f"({', '.join(f'{k} {v}' for k, v in sorted(refused.items()))}; first: "
                              f"{unknown_items[:10]}) — the sidecar and the bundle are not one atlas: {FACTS_COMMAND}")
    if problems:
        raise WaterFactsError(f"water facts: {len(problems)} row problem(s) in {sidecar}:\n  " + "\n  ".join(problems[:40]))
    charts, chart_counts = chart_depths(Path(lake_facts).read_bytes(), bmeta["section_handles"], sid_ords,
                                        [k for _, k in items])
    rows["lake"], depth_counts = fill_depth_source(rows["lake"], charts)
    on_lake = {ord_of[i]: v for i, v in shoal.items() if kind.get(i) == "lake"}
    rows["lake"], shoal_counts = fill_shoal(rows["lake"], on_lake)
    shoal_counts["shoal_not_on_a_lake"] = len(shoal) - len(on_lake)
    digest = items_digest([i for i, _ in items])
    out: Dict[str, bytes] = {}
    report: dict = {"items_digest": digest, "n_items": len(items), **chart_counts, **depth_counts, **shoal_counts, "files": {}}
    for f in FILES:
        choices: dict = {}
        raw = encode_file(f, rows, handles=bmeta["section_handles"], items=digest, n_items=len(items), choices=choices)
        back = decode_file(f, raw)
        for t in S.file_tables(f):
            want = rows[t.name]
            if back["tables"].get(t.name, []) != want:
                raise WaterFactsError(f"water facts: {f} does not decode back to its {t.name} rows (an encoder bug)")
        out[f] = raw
        report["files"][f] = {"bytes": len(raw), "gz": _gz(raw), "codings": choices,
                              "tables": {t.name: {"rows": len(rows[t.name]), "waters": len({r[0] for r in rows[t.name]})}
                                         for t in S.file_tables(f)}}
    return out, report
