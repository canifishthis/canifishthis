"""Emit THE WATER FACTS CONTRACT (T1332, `pipeline/atlas/water_facts/schema.py`) for the app, and its ONE SHARED FIXTURE.

    python -m pipeline.tools.emit.water_facts          # write both
    python -m pipeline.tools.emit.water_facts --check  # fail if either is stale or hand-edited (CI, pnpm check)

  app/packages/core/src/waterFacts.generated.ts   the release files and formats, the layout's magic / version / codings,
                                                  ENUMS, every table's columns (kind, unit, enum, required) and HOW A
                                                  STORED INTEGER BECOMES ITS VALUE (`apply`), plus a row type per table:
                                                  `core/src/waterFacts.ts` decodes with these and types nothing twice
  app/fixtures/water-facts/                       `input.json` (committed by hand: a small invented sidecar, its waters
                                                  by ord, the chart depths lake-facts would give) -> the release file
                                                  the encoder writes (`*.bin`, `pipeline/deliver/water_facts.py`)
                                                  and `expected.json`: every water's facts as the app must decode them,
                                                  units applied, plus one vector per value coding

AGENTS 40: the encoder (Python) and the decoder (TypeScript) are pinned by the same bytes: `test_water_facts.py` holds
the encoder to the .bin files and decodes them back, `waterFacts.test.ts` decodes the same files to `expected.json`.

A UNIT THE APP CANNOT APPLY IS REFUSED HERE (`APPLY`): a new unit string in the contract fails the emit until it is
taught how its value is read, never shipped as a raw integer the app would show.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Dict, Optional

from pipeline.atlas.water_facts import schema as S
from pipeline.common.curated import REPO_ROOT

OUT = REPO_ROOT / "app" / "packages" / "core" / "src" / "waterFacts.generated.ts"
FIXTURE = REPO_ROOT / "app" / "fixtures" / "water-facts"
INPUT = FIXTURE / "input.json"
EXPECTED = FIXTURE / "expected.json"
_BY = "python -m pipeline.tools.emit.water_facts"

#: {unit string of the contract: how the stored integer becomes the value}: {"div": n} (value = stored / n), {"add": n}
#: (stored + n), {"sig2": true} (the drainage code: m = code % 90 + 10, e = code // 90 - 2, m * 10^e / 10), {} as is
APPLY: Dict[str, dict] = {
    "": {}, "count": {}, "1 m": {}, "1 %": {}, "FWA stream order at the mouth": {},
    "ACAT reportId (the app holds the URL prefix)": {},
    "0.1 m": {"div": 10}, "0.1 km": {"div": 10}, S.KM: {"div": 10}, "0.1 degC": {"div": 10},
    "year - 1900": {"add": 1900},
    S.DEG5: {"div": 100_000},
    "2 significant figures: code = 90 * (e + 2) + (m - 10), area ~= m * 10**e / 10 km2": {"sig2": True},
}


def apply_of(c: S.Column) -> dict:
    if c.kind in ("bool", "enum", "str", "item"):
        if c.unit:
            raise SystemExit(f"{_BY}: column {c.name} ({c.kind}) has a unit {c.unit!r}: teach the emitter what it means")
        return {}
    if c.unit not in APPLY:
        raise SystemExit(f"{_BY}: column {c.name}: unit {c.unit!r} is not in APPLY — teach "
                         "pipeline/tools/emit/water_facts.py how the app reads it")
    return APPLY[c.unit]


def value(c: S.Column, stored):
    """The value the app shows for one stored value (`int` already unzigzagged, `str` as its text, `item` its ord):
    the decoder's `apply`, in Python, so the fixture's expected JSON is the contract's, not a second hand copy."""
    if stored is None:
        return None
    if c.kind == "bool":
        return bool(stored)
    if c.kind == "enum":
        return S.ENUMS[c.enum][stored]
    if c.kind in ("str", "item"):
        return stored
    a = apply_of(c)
    if "div" in a:
        return stored / a["div"]
    if "add" in a:
        return stored + a["add"]
    if a.get("sig2"):
        m, e = stored % 90 + 10, stored // 90 - 2
        return m * 10 ** (e - 1) if e >= 1 else m / 10 ** (1 - e)
    return stored


def _ts_type(c: S.Column) -> str:
    t = {"bool": "boolean", "str": "string", "item": "number"}.get(c.kind, "number")
    if c.kind == "enum":
        t = " | ".join(json.dumps(v) for v in S.ENUMS[c.enum])
    return t if c.required else f"{t} | null"


def _pascal(name: str) -> str:
    return "".join(p[:1].upper() + p[1:] for p in name.split("_"))


def _tables_ts(tables: list) -> str:
    """The tables, one column per line (readable in a diff)."""
    out = []
    for t in tables:
        head = json.dumps({k: v for k, v in t.items() if k != "columns"})[:-1]
        cols = ",\n".join(f"    {json.dumps(c)}" for c in t["columns"])
        out.append(f"  {head}, \"columns\": [\n{cols}\n  ]}}")
    return "[\n" + ",\n".join(out) + "\n]"


def render() -> str:
    tables = [{"name": t.name, "file": t.file, "many": t.many, "order": list(t.order),
               "columns": [{"name": c.name, "kind": c.kind, "unit": c.unit, "enum": c.enum, "required": c.required,
                            "apply": apply_of(c)} for c in t.columns]} for t in S.TABLES]
    rows = []
    for t in S.TABLES:
        cols = "\n".join(f"  readonly {c.name}: {_ts_type(c)};" for c in t.columns)
        rows.append(f"/** `{t.name}` ({t.file}): {t.doc.split('. ')[0].rstrip('.')}. */\n"
                    f"export interface {_pascal(t.name)}Row {{\n{cols}\n}}")
    per = "\n".join(f"  readonly {t.name}: {_pascal(t.name)}Row{'[]' if t.many else ''};" for t in S.TABLES)
    return f'''// GENERATED by `{_BY}` from pipeline/atlas/water_facts/schema.py. Do not edit.
//
// THE WATER FACTS CONTRACT (T1332): the release file, its byte layout's constants, the enumerations, and
// every table's columns with how a stored integer becomes its value (`apply`: div, add, or sig2 the drainage code).

/** {{release file: its format}} (schema.RELEASE_FILES; one file since the owner's 2026-11-30 call, and T1939's `water-parks`). */
export const WATER_FACTS_FILES = {json.dumps({f: v[0] for f, v in S.RELEASE_FILES.items()}, indent=2)} as const;
export type WaterFactsFile = keyof typeof WATER_FACTS_FILES;

/** The layout's magic ("{S.MAGIC.decode()}") and version. */
export const WATER_FACTS_MAGIC = {json.dumps(list(S.MAGIC))} as const;
export const WATER_FACTS_LAYOUT_VERSION = {S.LAYOUT_VERSION};
/** A value column's coding, by id (schema.CODINGS); the ord column's (schema.ORD_CODINGS). */
export const WATER_FACTS_CODINGS = {json.dumps(list(S.CODINGS))} as const;
export const WATER_FACTS_ORD_CODINGS = {json.dumps(list(S.ORD_CODINGS))} as const;

/** The enumerations: an enum column stores the member's index. */
export const WATER_FACTS_ENUMS = {json.dumps({k: list(v) for k, v in S.ENUMS.items()}, indent=2)} as const;

export type WaterFactsKind = {" | ".join(json.dumps(k) for k in S.KINDS)};
export interface WaterFactsColumn {{
  readonly name: string;
  readonly kind: WaterFactsKind;
  /** what one stored unit is, as the contract says it */
  readonly unit: string;
  readonly enum: keyof typeof WATER_FACTS_ENUMS | null;
  readonly required: boolean;
  /** how the stored integer becomes the value: stored / div, stored + add, or the drainage code (sig2); {{}}: as is */
  readonly apply: {{ readonly div?: number; readonly add?: number; readonly sig2?: boolean }};
}}
export interface WaterFactsTable {{
  readonly name: keyof WaterFactsTables;
  readonly file: WaterFactsFile;
  /** many rows per water (sorted by `order`), else at most one */
  readonly many: boolean;
  readonly order: readonly string[];
  readonly columns: readonly WaterFactsColumn[];
}}

/** Every table, in contract order (a table's id in its file is its index among that file's tables). */
export const WATER_FACTS_TABLES: readonly WaterFactsTable[] = {_tables_ts(tables)};

{chr(10).join(rows)}

/** One water's facts, every table: a one-row table's row or null, a many-row table's rows. */
export interface WaterFactsTables {{
{per}
}}
'''


# ---- the shared fixture ----------------------------------------------------------------------------------------------

def _stored_rows(doc: dict) -> Dict[str, list]:
    """The input's rows in sidecar form: an enum given by its member's name becomes its index."""
    out = {}
    for t in S.TABLES:
        rows = []
        for r in doc["tables"].get(t.name, []):
            v = list(r)
            for i, c in enumerate(t.columns, 1):
                if c.kind == "enum" and isinstance(v[i], str):
                    v[i] = S.ENUMS[c.enum].index(v[i])
            rows.append(tuple(v))
        out[t.name] = rows
    return out


def fixture(doc: Optional[dict] = None) -> Dict[str, bytes]:
    """{file name: bytes} of the shared fixture: the release file(s) and expected.json, from `input.json`."""
    from pipeline.deliver import water_facts as WF
    doc = doc if doc is not None else json.loads(INPUT.read_text(encoding="utf-8"))
    items = [i for i, _ in doc["items"]]
    ord_of = {i: o for o, i in enumerate(items)}
    kind = {i: k for i, k in doc["items"]}
    tables = {t.name: WF.sort_rows(t, rows) for t, rows in
              ((S.TABLE[n], r) for n, r in _stored_rows(doc).items())}
    problems = [p for t in S.TABLES for p in S.check_rows(t, tables[t.name], kind)]
    if problems:
        raise SystemExit(f"{_BY}: {INPUT} is not the contract's: " + "; ".join(problems[:10]))
    rows, refused = WF.to_ords(tables, ord_of)
    if refused:
        raise SystemExit(f"{_BY}: {INPUT}: rows on unknown items {refused}")
    charts = {ord_of[k]: (v[0], v[1]) for k, v in doc["charts"].items()}
    rows["lake"], _ = WF.fill_depth_source(rows["lake"], charts)
    digest = WF.items_digest(items)
    out: Dict[str, bytes] = {}
    waters: Dict[str, dict] = {}
    for f in WF.FILES:
        raw = WF.encode_file(f, rows, handles=doc["handles"], items=digest, n_items=len(items))
        out[WF.bin_name(f)] = raw
        back = WF.decode_file(f, raw)["tables"]
        for t in S.file_tables(f):
            for r in back.get(t.name, []):
                obj = {c.name: value(c, v) for c, v in zip(t.columns, r[1:])}
                w = waters.setdefault(str(r[0]), {})
                if t.many:
                    w.setdefault(t.name, []).append(obj)
                else:
                    w[t.name] = obj
    vectors = []
    for vals in doc["coding_vectors"]:
        for k, enc in enumerate(WF._ENCODERS):
            if k == WF._BITSET and not all(v in (0, 1) for v in vals):
                continue
            b = enc(vals)
            assert WF.decode_values(k, b, len(vals), "fixture") == vals
            vectors.append({"coding": S.CODINGS[k], "n": len(vals), "hex": b.hex(), "values": vals})
    exp = {"about": f"GENERATED by `{_BY}` from input.json: what the app's decoder must return (units applied)",
           "handles": doc["handles"], "items": digest, "n_items": len(items),
           "waters": dict(sorted(waters.items(), key=lambda kv: int(kv[0]))), "coding_vectors": vectors}
    out[EXPECTED.name] = (json.dumps(exp, indent=1, ensure_ascii=False, sort_keys=False) + "\n").encode("utf-8")
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="fail if a committed file is stale")
    a = ap.parse_args(argv)
    want = {OUT: render().encode("utf-8"), **{FIXTURE / n: b for n, b in fixture().items()}}
    stale = [p for p, b in want.items() if not p.exists() or p.read_bytes() != b]
    if a.check:
        for p in stale:
            print(f"STALE: {p.relative_to(REPO_ROOT)} — run: {_BY}", file=sys.stderr)
        if not stale:
            print("water facts contract + fixture up to date")
        return 1 if stale else 0
    for p in stale:
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(want[p])
        print(f"wrote {p.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
