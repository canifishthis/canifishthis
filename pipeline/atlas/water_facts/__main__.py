"""(T1332) THE FACTS STAGE: link every fetched source to the atlas's waters, once, into the sidecar.

    python -m pipeline.atlas.water_facts --build DIR --out DIR            # every builder -> DIR/water_facts.sqlite
    python -m pipeline.atlas.water_facts --build DIR --out DIR --only species [--source KEY=PATH ...]

`python -m pipeline build` runs it as the `facts` stage (keyed by the atlas's handles + registry, every source file's
stamp and its code). Each builder module (`schema.Table.builder`: species, barriers, lakes, access, streams) exposes

    build(ix: index.AtlasIndex, src: Sources) -> Built(tables={table: rows}, report={...})

returning EXACTLY the tables the contract gives it, rows `(item_id, *columns)` sorted by (item_id, *order), values
already quantised (`schema.Column.unit`). The runner holds every row to `schema.check_rows` and REFUSES the whole run on
one problem (nothing half-written: the file is written beside and renamed). Deterministic (AGENTS 19): no clocks.

`--only`: a builder's own run while it is being written (a PARTIAL sidecar, `meta.partial`, which deliver refuses).
`--source KEY=PATH`: read one source from another file (a lane's copy while the fetch lands); printed, and stamped in
`meta.source_overrides`, which deliver refuses too. No source is ever found by a default path: a missing one raises.
"""
from __future__ import annotations

import argparse
import importlib
import json
import os
import sqlite3
import sys
from pathlib import Path
from typing import Dict, List

from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts.base import Built, Sources
from pipeline.atlas.water_facts.index import AtlasIndex

#: the builder modules, in run order (`schema.Table.builder`)
BUILDERS = tuple(sorted({t.builder for t in S.TABLES}))


def run_builder(name: str, ix: AtlasIndex, src: Sources) -> Built:
    mod = importlib.import_module(f"pipeline.atlas.water_facts.{name}")
    built = mod.build(ix, src)
    want = {t.name for t in S.TABLES if t.builder == name}
    if set(built.tables) != want:
        raise SystemExit(f"water facts: builder {name} returned {sorted(built.tables)}, the contract gives it "
                         f"{sorted(want)}")
    problems = [p for t in sorted(want) for p in S.check_rows(S.TABLE[t], built.tables[t], ix.kind)]
    if problems:
        raise SystemExit(f"water facts: builder {name}: {len(problems)} problem(s), nothing written:\n  "
                         + "\n  ".join(problems[:40]))
    return built


def write(out_dir: Path, ix: AtlasIndex, built: Dict[str, Built], meta_extra: Dict[str, str]) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    final = out_dir / S.SIDECAR_NAME
    tmp = final.with_name(final.name + ".tmp")
    if tmp.exists():
        tmp.unlink()
    con = sqlite3.connect(tmp)
    con.execute("CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID")
    meta = {"format": S.SIDECAR_FORMAT, "section_handles": ix.section_handles, "registry": ix.registry, **meta_extra}
    con.executemany("INSERT INTO meta VALUES (?, ?)", sorted(meta.items()))
    for b in built.values():
        for name, rows in sorted(b.tables.items()):
            t = S.TABLE[name]
            con.execute(S.sidecar_ddl(t))
            con.executemany(f"INSERT INTO {name} VALUES ({','.join('?' * (len(t.columns) + 1))})", rows)
    con.commit()
    con.close()
    os.replace(tmp, final)
    report = {"meta": meta, "tables": {}, "builders": {k: b.report for k, b in sorted(built.items())}}
    for b in built.values():
        for name, rows in sorted(b.tables.items()):
            report["tables"][name] = {"rows": len(rows), "waters": len({r[0] for r in rows})}
    rep = out_dir / S.REPORT_NAME
    rep.write_text(json.dumps(report, indent=1, sort_keys=True, ensure_ascii=False) + "\n", encoding="utf-8")
    return final


def main(argv: List[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.atlas.water_facts", description=__doc__.split("\n")[0])
    ap.add_argument("--build", type=Path, required=True, help="the atlas build directory (registry.json, handles)")
    ap.add_argument("--out", type=Path, required=True, help="the directory the sidecar and report.json go to")
    ap.add_argument("--only", action="append", choices=BUILDERS, help="run only these builders (a partial sidecar)")
    ap.add_argument("--source", action="append", default=[], metavar="KEY=PATH",
                    help="read a source from PATH (development only; deliver refuses the result)")
    a = ap.parse_args(argv)
    overrides = {}
    for kv in a.source:
        k, _, v = kv.partition("=")
        overrides[k] = Path(v)
        print(f"water facts: source {k} read from {v} (an override: deliver refuses this sidecar)", flush=True)
    ix = AtlasIndex(a.build)
    src = Sources(overrides)
    names = tuple(sorted(a.only)) if a.only else BUILDERS
    built = {}
    for n in names:
        print(f"water facts: {n} ...", flush=True)
        built[n] = run_builder(n, ix, src)
        print(f"water facts: {n}: " + ", ".join(f"{t} {len(r)}" for t, r in sorted(built[n].tables.items())),
              flush=True)
    extra = {}
    if a.only:
        extra["partial"] = ",".join(names)
    if overrides:
        extra["source_overrides"] = json.dumps({k: str(v) for k, v in sorted(overrides.items())})
    extra["sources_read"] = ",".join(sorted(src.read))
    out = write(a.out, ix, built, extra)
    print(f"water facts: -> {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
