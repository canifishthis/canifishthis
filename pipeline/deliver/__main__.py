"""ONE DELIVERY: bundle -> verdicts -> status index -> UI export, each cut from the one before.

    python -m pipeline.deliver                       # every step, canonical paths
    python -m pipeline.deliver bundle [--build DIR] [--reaches DIR] [--out FILE]
    python -m pipeline.deliver verdicts [--bundle FILE] [--out FILE] [--workers N]
    python -m pipeline.deliver answers [--bundle FILE] [--export-dir DIR] [--out FILE]
    python -m pipeline.deliver status_index [--bundle FILE] [--out FILE]
    python -m pipeline.deliver card_check [--bundle FILE] [--export-dir DIR]
    python -m pipeline.deliver store [--bundle FILE] [--export-dir DIR] [--out FILE] [--blobs CODEC]
    python -m pipeline.deliver export [--bundle FILE] [--out FILE]
    python -m pipeline.deliver lake_facts [--bundle FILE] [--tiles DIR] [--build DIR] [--out FILE]
    python -m pipeline.deliver water_facts --lake-facts FILE [--bundle FILE] [--tiles DIR] [--facts DIR] --out-dir DIR
    python -m pipeline.deliver all --out-dir DIR [--build DIR] [--reaches DIR] [--entries DIR] [--tiles DIR] [--debug-json]
                                            [--facts DIR]     (T1332: the water facts sidecar's directory)
                                            [--hold-latest]   (T408: the new release waits in CANDIDATE)
                                            [--no-step-cache] (T522: run every step; default reuses unchanged ones)

STEP REUSE (T522): `all` keeps each step's outputs and what it read (`pipeline.common.stepcache`) in
`deliver-cache/` beside the staging directory; a step whose arguments, staging inputs, declared inputs (the source
tree, the atlas, and for the bundle the curated tree) and every file it read — its imported code included — are
unchanged is reused, not run. An answers-only edit reruns answers, the card gate, the store and the release, not the
bundle. The release and run-timing steps always run.

The artifacts a client reads — the bundle, the status index, and the export pair
(`ui-rules-export.json` + `ui-rules-guide.json`, one run) — are three commands
(`pipeline.deliver.bundle`, `pipeline.deliver.status_index`, `pipeline.deliver.export`),
and each still runs alone — iterating on the export rebuilds only the export. The REGS STORE
(`pipeline.deliver.store`) is the release's input: the answers and the export words as SQLite, built from the files
beside it and proved to decode back to them byte for byte. NO `regs.sqlite` IS KEPT (P20): `all` builds it in its
staging directory, the release ships its tables (water, regs-<region>, regs-sid), and every reader reads those
(`pipeline.deliver.store.release.province_store`); `--debug-json` keeps a copy at `store.DEBUG_OUT`. What this adds is
the CHAIN: `all` writes them all into one directory from one bundle, and every step reads its input from the previous step's
output and nothing else, so the index and the export are cut from the bundle bytes beside them.
The vintage line (`pipeline.common.vintage`) and the two digests every artifact carries
(`section_handles`, `reach_digest`; the status index header holds both since version 2) are how
a reader proves it.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from pipeline.common.curated import GENERATED, ROOTS


def _bundle(a) -> Path:
    from pipeline.deliver.bundle.build import build
    build_dir = a.build or GENERATED.require_build()
    out = a.out or (GENERATED.bundle / "bundle.sqlite")
    print(f"bundling {build_dir} -> {out}")
    build(build_dir, out, reaches=a.reaches, entries=a.entries, tiles=a.tiles,
          data_dir=a.source, clim=a.clim, dfo_typed=a.dfo_typed, dfo_cache=a.dfo_cache)
    return out


def _verdicts(bundle: Path, out: Path, workers: int) -> Path:
    from pipeline.deliver.verdicts.build import build
    build(str(bundle), out, workers=workers)
    return out


def _status_index(bundle: Path, out: Path) -> Path:
    from pipeline.deliver import status_index as si
    si.main(["--bundle", str(bundle), "--out", str(out)])
    return out


def _export(bundle: Path, out: Path, claims: Path | None = None) -> Path:
    from pipeline.deliver.export import __main__ as export_main
    # a REFUSED export (problems, a lossy or dangling encoding) leaves the old pair on disk and
    # must fail the command, never exit 0
    if export_main.main(["--bundle", str(bundle), "--out", str(out),
                         *(["--claims", str(claims)] if claims is not None else [])]):
        raise SystemExit(f"pipeline.deliver: the export was refused — {out} was not written")
    return out


#: (T522) the steps `all` may reuse: each writes files into the staging directory and nothing else. `release` and
#: `runtiming` write release folders and take seconds: they always run.
CACHED_STEPS = ("bundle", "verdicts", "status_index", "export", "answers", "card_check", "store")
#: how a step is run: `<STEP_CMD> <step> <args…>` (a test points it at a stand-in step)
STEP_CMD = [sys.executable, "-m", "pipeline.deliver"]


class _Steps:
    """(T522) THE STEP CACHE of one `all` run (`pipeline.common.stepcache`): a step whose arguments, staging files,
    declared inputs (`declared`) and every file it read last time — its code as imported included — are unchanged is
    REUSED (its recorded outputs placed in staging), else it runs under the recorder and is kept. `cache` None: every
    step runs and nothing is kept (`--no-step-cache`). When the enclosing build stage is itself recorded
    (PIPELINE_TRACE set by `pipeline build`), each step's modules — run or reused — are added to that trace, so the
    stage's code key names every step's code."""

    def __init__(self, d: Path, cache, declared: dict | None, bundle_declared: dict | None):
        import os
        self.d, self.cache = d, cache
        self.declared, self.bundle_declared = declared or {}, bundle_declared or {}
        self.stage_trace = os.environ.get("PIPELINE_TRACE")


def _step(args: list, steps: "_Steps | None" = None) -> None:
    """One step of the chain, as `python -m pipeline.deliver <step> …` in a fresh process."""
    import os
    import shutil
    import subprocess
    import tempfile
    import time
    print(f"pipeline.deliver: {' '.join(args)}", flush=True)
    t0 = time.time()
    name = args[0]
    cache = steps.cache if steps is not None and name in CACHED_STEPS else None
    if cache is None:
        # (run under the stage's recorder when there is one: it inherits PIPELINE_TRACE)
        subprocess.run([*STEP_CMD, *args], check=True)
        print(f"pipeline.deliver: {name} done in {time.time() - t0:.0f}s", flush=True)   # T295: per-step timings
        return
    from pipeline.common import stepcache
    d = steps.d
    argv = [str(x).replace(str(d), "<staging>") for x in args]
    declared = steps.bundle_declared if name == "bundle" else steps.declared
    rec, why = cache.reuse(name, argv, d, declared)      # lookup + restore under the step's lock, re-verified
    if rec is not None:
        if steps.stage_trace:
            # (T1171) and the code files, packages and config values it read: a reused bundle still names them
            stepcache.write_modules_trace(Path(steps.stage_trace), rec["fingerprint"]["modules"], name,
                                          reads=rec["paths"]["reads"], packages=rec["paths"]["packages"],
                                          config=rec["paths"]["config"],
                                          package_files=rec["paths"].get("package_files"))
        print(f"pipeline.deliver: {name} REUSED in {time.time() - t0:.0f}s ({why}; "
              f"{len(rec['outputs'])} output(s) from {cache.root / name})", flush=True)
        return
    print(f"pipeline.deliver: {name} runs: {why}", flush=True)
    before = stepcache.snapshot(d, cache.memo)
    tdir = Path(tempfile.mkdtemp(prefix=f".trace-{name}-", dir=d.parent))
    try:
        subprocess.run([*STEP_CMD, *args], check=True,
                       env={**os.environ, "PIPELINE_TRACE": str(tdir)})
        trace = stepcache.Trace(tdir)
        print(f"pipeline.deliver: {name} {cache.record(name, argv, d, declared, before, trace)}", flush=True)
        if steps.stage_trace:
            Path(steps.stage_trace).mkdir(parents=True, exist_ok=True)
            for f in tdir.glob("*.trace"):
                shutil.copyfile(f, Path(steps.stage_trace) / f"{name}-{f.name}")
    finally:
        shutil.rmtree(tdir, ignore_errors=True)
    print(f"pipeline.deliver: {name} done in {time.time() - t0:.0f}s", flush=True)   # T295: per-step timings


def step_declared(build_dir: Path | None, reaches: Path | None = None,
                  hashes: Path | None = None) -> tuple[dict, dict]:
    """(T522) What the recorder cannot key by content, for (every cached step but the bundle, the bundle).

    THE BUNDLE alone reads the source tree and the atlas, some of it in C (GDAL, SQLite `ATTACH`), so it declares every
    file under both BY CONTENT: `sha256:<hex>` through `pipeline.common.source_hash` (hashed once per size, mtime, ctime
    and inode, kept in `hashes`). A rebuilt atlas whose bytes did not move, or a touched source file, reuses the bundle
    (T1493 step 13; it was size + mtime, so every atlas rebuild reran all of deliver). It also declares every curated
    file but the review state (`build.NOT_BUILD_INPUTS`: the marks change with every review click and no stage reads
    them), by content too; and, when no `--reaches` names its run, every reach run's report.json BY STAMP — the bundle
    PICKS the newest by mtime (`bundle.build._reach_run`), a choice made on file times that content keys cannot see.

    THE OTHER STEPS declare nothing (T1493 step 13): they read the bundle and the files before them in staging (keyed
    by content, `stepcache.snapshot`) and what their own process opens (traced: the synopsis PDF, the in-season
    ranges); none opens the atlas or the source tree (their records hold no such read or probe). Declaring both
    whole made a byte-identical atlas rerun verdicts, answers, the card gate and the store (~7 min).

    `hashes`: the hash cache file; None = in memory only (a test). `build_dir` None = the default build, resolved HERE
    (it must exist), not at the call site: the chain's fakes stub this function, and resolving the live build before
    the stub ran made them read the local atlas (red on CI)."""
    from pipeline.build import not_build_inputs
    from pipeline.common import source_hash
    from pipeline.common.curated import CURATED, GENERATED, REPO_ROOT, SOURCE
    from pipeline.common.stepcache import declared_stamps

    def by_content(roots) -> dict:
        keys = list(declared_stamps(roots))           # every file under the roots, as `declared_stamps` walks them
        shas = source_hash.sha256_many([Path(k) if Path(k).is_absolute() else REPO_ROOT / k for k in keys],
                                       cache=hashes, root=REPO_ROOT, persist=hashes is not None)
        return {k: "sha256:" + h for k, h in zip(keys, shas)}

    every = by_content([Path(SOURCE), Path(build_dir or GENERATED.require_build())])
    skip = [Path(p).resolve() for p in not_build_inputs()]
    cur = {k: v for k, v in by_content([Path(CURATED.base)]).items()
           if not any(s == (REPO_ROOT / k).resolve() or s in (REPO_ROOT / k).resolve().parents for s in skip)}
    pick = {} if reaches is not None else declared_stamps(sorted(Path(GENERATED.reaches).glob("*/report.json")))
    return {}, {**every, **cur, **{f"reach-pick:{k}": v for k, v in pick.items()}}


def canonical_homes(debug: bool = False) -> dict:
    """Where each file `deliver all` writes lives when no --out-dir is given: {file name: its live path}. The regs store
    has no home (P20): it is kept only with `debug` (`--debug-json`), at `store.DEBUG_OUT`."""
    from pipeline.deliver.answers.card_check import STAMP_NAME
    from pipeline.deliver.store import DEBUG_OUT
    from pipeline.deliver import water_facts as WF
    from pipeline.deliver.export.contract import OUT as _EXPORT_OUT
    b, r = GENERATED.bundle, _EXPORT_OUT.parent
    return {"bundle.sqlite": b / "bundle.sqlite", "verdicts.sqlite": b / "verdicts.sqlite",
            "status_index.bin": b / "status_index.bin",
            # (T1269) the release's `lake-facts` (the Depth colouring's survey values), beside the bundle it was cut against
            "lake-facts.bin": b / "lake-facts.bin",
            # (T1332) the release's water facts file, beside the bundle whose ords it is keyed by
            **{WF.bin_name(f): b / WF.bin_name(f) for f in WF.FILES},
            # (owner 2026-10-29) the continuation links the gate held, beside the bundle that listed them
            "continuations_held.json": b / "continuations_held.json",
            "ui-rules-export.json": _EXPORT_OUT, "ui-rules-guide.json": r / "ui-rules-guide.json",
            "ui-rules-answers.json": r / "ui-rules-answers.json", STAMP_NAME: r / STAMP_NAME,
            **({"regs.sqlite": DEBUG_OUT} if debug else {})}


def out_dir_release_problems(rel_root: Path, tiles_dir: Path, check_tiles: bool) -> list[str]:
    """FAST-FAIL (T483, AGENTS 20a) for `--out-dir`: the release step and the vintage check read the released tiles
    (with --tiles) and the released basemap under `<out-dir>/release/`. A scratch out-dir without them failed only
    after the bundle, answers and store were built (both the T481 and T482 lanes, 2026-11-07); this is checked first."""
    import json
    out, live = [], Path(ROOTS.release)
    bm_meta = Path(tiles_dir) / "basemap.meta.json"
    if bm_meta.is_file():
        vid = json.loads(bm_meta.read_text(encoding="utf-8")).get("basemap_version")
        if vid and not (rel_root / "basemap" / vid / f"{vid}.pmtiles").exists():
            out.append(f"{rel_root / 'basemap' / vid / (vid + '.pmtiles')} is missing — "
                       f"ln -s {live.resolve() / 'basemap'} {rel_root / 'basemap'}")
    tv_meta = Path(tiles_dir) / "atlas.meta.json"
    if check_tiles and tv_meta.is_file():
        tv = json.loads(tv_meta.read_text(encoding="utf-8")).get("tile_version")
        if tv and not (rel_root / "tiles" / tv / f"atlas-{tv}.pmtiles").exists():
            out.append(f"{rel_root / 'tiles' / tv / ('atlas-' + tv + '.pmtiles')} is missing — "
                       f"ln -s {live.resolve() / 'tiles'} {rel_root / 'tiles'} (or release the tiles there)")
    return out


def _all(a) -> int:
    """THE CHAIN, ATOMIC (P07). Every step writes into a staging directory beside the destination (on the same disk, so
    `os.replace` is a rename). Only when the last step AND `vintage.report_all(strict)` pass is each file moved into
    place: into --out-dir, or to its canonical home (`canonical_homes`). A failed step or a vintage mismatch moves
    nothing, and the staging directory is removed either way, so the live files are never a mix of two runs.

    `--tiles DIR` (T136): the tile set the chain is cut against — the bundle's access measure, the vintage check and
    the release's tile block — instead of the live `GENERATED.tiles`; its released folder is looked up in the
    release root this run writes to (`<out-dir>/release`, or the live one). A scratch rebuild (a review rehearsed on
    copies) then reads and writes no live file."""
    import os
    import shutil
    import tempfile
    from pipeline.common import vintage
    from pipeline.deliver.release import gz  # noqa: F401  (AGENTS 20a: the last step's `deflate` is missing now, not then)
    dest = a.out_dir
    if dest:
        probs = out_dir_release_problems(dest / "release", a.tiles or Path(GENERATED.tiles), check_tiles=bool(a.tiles))
        if probs:
            print("pipeline.deliver: --out-dir is missing what the release step reads (nothing was built):\n  "
                  + "\n  ".join(probs), file=sys.stderr)
            return 1
    base = dest.parent if dest else GENERATED.bundle.parent
    base.mkdir(parents=True, exist_ok=True)
    d = Path(tempfile.mkdtemp(prefix=".deliver-staging-", dir=base))
    steps = None
    if not getattr(a, "no_step_cache", False):
        from pipeline.common.stepcache import StepCache
        declared, bundle_declared = step_declared(a.build, a.reaches,
                                                  hashes=base / "deliver-cache" / "declared-hashes.json")
        steps = _Steps(d, StepCache(base / "deliver-cache"), declared, bundle_declared)
    try:
        bundle = d / "bundle.sqlite"
        # EACH STEP IN ITS OWN PROCESS (DATAFLOW P1b, M10.1): CPython rarely hands a fragmented
        # heap back, so a step run in-process inherited the bundle build's peak. A step that
        # fails stops the chain (`check=True`); each still runs alone.
        b = ["bundle", "--out", str(bundle)]
        for flag, v in (("--build", a.build), ("--reaches", a.reaches), ("--entries", a.entries),
                        ("--tiles", a.tiles)):
            if v is not None:
                b += [flag, str(v)]
        _step(b, steps)
        _step(["verdicts", "--bundle", str(bundle), "--out", str(d / "verdicts.sqlite")], steps)
        _step(["status_index", "--bundle", str(bundle), "--out", str(d / "status_index.bin")], steps)
        _step(["export", "--bundle", str(bundle), "--out", str(d / "ui-rules-export.json")], steps)
        _step(["answers", "--bundle", str(bundle), "--export-dir", str(d)], steps)
        # THE CARD GATE (P05): the daily numbers on every card of the answers just written (the
        # trout tables, the grouped rows and, since T1716, the rows that stand alone), proved against the bundle's
        # rules; not each fish's own `decided` number. A problem stops the chain here, before anything is packaged
        _step(["card_check", "--bundle", str(bundle), "--export-dir", str(d)], steps)
        _step(["store", "--bundle", str(bundle), "--export-dir", str(d), "--out", str(d / "regs.sqlite")], steps)
        # (T1269) THE LAKE FACTS (`lake_facts.make`, the one writer): the Depth colouring's survey values, read off the
        # placed depth lines THESE tiles drew (their placed set, `tiles.__main__.placed_home`), cut against this bundle
        _step(["lake_facts", "--bundle", str(bundle), "--tiles", str(a.tiles or GENERATED.tiles),
               *(["--build", str(a.build)] if a.build else []), "--out", str(d / "lake-facts.bin")])
        # (T1332) THE WATER FACTS: the facts stage's sidecar packed against THIS bundle's ords, the lakes with no
        # surveyed depth taking the chart's deepest line from the lake facts just written. NOT a reused step (as
        # lake_facts): it reads the sidecar through SQLite, which the recorder cannot key, and it takes seconds; the
        # build's deliver stage is keyed by the sidecar's content (`build.facts_digest`). No --facts: the sidecar of the
        # atlas the bundle names (`water_facts_dir`), resolved by the step from the bundle it packs against.
        _step(["water_facts", "--bundle", str(bundle), "--lake-facts", str(d / "lake-facts.bin"), "--tiles", str(a.tiles or GENERATED.tiles),
               *(["--facts", str(a.facts)] if getattr(a, "facts", None) else []), "--out-dir", str(d)])
        # THE SHIPPED SET (P08): data/release/<data_release>/, from the files just made
        rel_root = (dest / "release") if dest else ROOTS.release
        tiles = ["--tiles", str(a.tiles), "--tiles-release-root", str(rel_root)] if a.tiles else []
        # (T936) the release's build reports (the salmon-open, gear-hidden list) beside the release command's checks
        reports = (dest / "release-checks") if dest else GENERATED.bundle.parent / "release" / "checks"
        prev = previous_args(rel_root)
        _step(["release", "--bundle", str(bundle), "--store", str(d / "regs.sqlite"), "--status-index",
               str(d / "status_index.bin"), "--export-dir", str(d), "--out-root", str(d / "release"),
               "--reports", str(reports), "--lake-facts", str(d / "lake-facts.bin"), "--water-facts", str(d),
               *tiles, *prev])
        # (T202) THE BASEMAP THE RELEASE NAMES LIVES BESIDE THE RELEASES (data/release/basemap/<id>/, T75), not in this
        # staging folder, which holds only the new r-* folder. The vintage check resolves the manifest's basemap url
        # under the staging release, so it is shown the released basemaps there; only r-* folders are promoted below.
        # (T373/T412) THE RUN-TIMING BASE OF THIS RELEASE'S MAP (`runtiming.feed.release.stage_base`), checked by the
        # vintage below and promoted with it; the feed itself is the workflow's (the staging upload starts it)
        _step(["runtiming", "--release-root", str(d / "release"), "--out", str(d / "runtiming"),
               *(["--tiles", str(a.tiles)] if a.tiles else []), *(["--build", str(a.build)] if a.build else [])])
        bm_root, bm_here = rel_root / "basemap", d / "release" / "basemap"
        if bm_root.is_dir() and bm_here.parent.is_dir() and not bm_here.exists():
            bm_here.symlink_to(bm_root.resolve(), target_is_directory=True)
        ok, msg = vintage.report_all(a.tiles or GENERATED.tiles, vintage.Artifacts.in_dir(d), strict=True)
        print(msg)
        if not ok:
            print("pipeline.deliver: vintage refused — nothing was promoted", file=sys.stderr)
            return 1
        debug = a.debug_json
        if not debug:                        # P20: the store was the release's input; the release holds its tables
            (d / "regs.sqlite").unlink(missing_ok=True)
        homes = canonical_homes(debug)
        # the release folder(s) go to data/release/ (or <out-dir>/release/), whole
        # only the r-* folders: the release step's LATEST pointer is re-written below, once the folder is in place (T72)
        releases = sorted(p for p in (d / "release").glob("r-*") if p.is_dir()) if (d / "release").exists() else []
        names = sorted(p.name for p in d.iterdir() if p.name not in ("release", "runtiming"))
        unknown = [n for n in names if dest is None and n not in homes]
        if unknown:
            raise SystemExit(f"pipeline.deliver: no home for {unknown} — nothing was promoted")
        if dest:
            dest.mkdir(parents=True, exist_ok=True)
        for n in names:
            target = dest / n if dest else homes[n]
            target.parent.mkdir(parents=True, exist_ok=True)
            os.replace(d / n, target)
        for r in releases:
            rel_root.mkdir(parents=True, exist_ok=True)
            # the same content id: identical data files and list; the manifest may differ only in the count it states
            # (T1030: `changed_waters`, kept from the folder it replaces when that IS this release) — replaced whole
            if (rel_root / r.name).exists():
                shutil.rmtree(rel_root / r.name)
            os.replace(r, rel_root / r.name)
        if releases:
            from pipeline.deliver.release.manifest import write_candidate, write_latest
            if getattr(a, "hold_latest", False):
                # (T297/T408) `pipeline release`: the new release waits as CANDIDATE; LATEST moves only after its checks
                write_candidate(rel_root, releases[-1].name)
            else:
                write_latest(rel_root, releases[-1].name)
                (rel_root / "CANDIDATE").unlink(missing_ok=True)     # a direct build supersedes a held one
        # (T412) the run-timing base of this release, where the staging upload reads it
        rt_home = (dest / "runtiming") if dest else GENERATED.runtiming / "feed" / "release"
        if (d / "runtiming").exists():
            if rt_home.exists():
                shutil.rmtree(rt_home)
            rt_home.parent.mkdir(parents=True, exist_ok=True)
            os.replace(d / "runtiming", rt_home)
        print(f"pipeline.deliver: promoted {len(names)} files to {dest or 'their canonical homes'}"
              + (f" and release {', '.join(r.name for r in releases)} to {rel_root}" if releases else ""))
        return 0
    finally:
        shutil.rmtree(d, ignore_errors=True)


def water_facts_dir(bundle: Path) -> Path:
    """(T1332) The facts stage's home for the atlas `bundle` was cut from (`GENERATED.water_facts / <its build name>`,
    the bundle's `meta.build`): where `water_facts` reads the sidecar when no --facts names one. Not checked here: the
    step refuses a missing or another atlas's sidecar, naming the command that makes it."""
    import sqlite3
    from pipeline.common import section_handles as SHD
    con = sqlite3.connect(f"file:{bundle}?mode=ro", uri=True)
    try:
        meta = dict(con.execute("SELECT k, v FROM meta"))
    finally:
        con.close()
    return Path(GENERATED.water_facts) / SHD.build_of_bundle(meta).name


def previous_args(rel_root: Path) -> list:
    """(T1030) `--previous <the release LATEST names>` for the release step: the release this one replaces (what
    `pipeline release` diffs against too), whose per-water list the manifest's changed_waters counts against. No
    pointer: none, and the release step says the count is unknown. A pointer naming a pruned folder is passed as it is:
    the release step says that release is not on disk."""
    from pipeline.deliver.release.manifest import LATEST
    ptr = Path(rel_root) / LATEST
    return ["--previous", str(Path(rel_root) / ptr.read_text(encoding="utf-8").strip())] if ptr.is_file() else []


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv[:1] == ["release"]:                 # its flags are its own module's (argparse cannot pass them through)
        from pipeline.deliver.release.__main__ import main as release_main
        if release_main(argv[1:]):
            raise SystemExit("pipeline.deliver: the release was refused (a size gate) — nothing was packaged")
        return 0
    ap = argparse.ArgumentParser(prog="pipeline.deliver", description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="step")
    b = sub.add_parser("bundle", help="the SQLite bundle from an atlas and its reach run")
    b.add_argument("--build", type=Path, default=None)
    b.add_argument("--reaches", type=Path, default=None)
    b.add_argument("--entries", type=Path, default=None)
    b.add_argument("--out", type=Path, default=None)
    b.add_argument("--tiles", type=Path, default=None,
                   help="the tile set the access measure reads (default: the live tiles)")
    # (T667 slice 8) the fetched and fed inputs, each named or the live one — the mini release names all four
    b.add_argument("--source", type=Path, default=None,
                   help="the fetched source tree (stations, places, boundary, synopsis, HYDAT, FWA gpkg; default: "
                        "roots.source)")
    b.add_argument("--clim", type=Path, default=None,
                   help="the gauge envelope clim.json (default: the live feed's, gauges.consume.bundle_tables.clim_file)")
    b.add_argument("--dfo-typed", type=Path, default=None,
                   help="the typed DFO salmon feed directory (default: the live one under regs/dfo_salmon/typed)")
    b.add_argument("--dfo-cache", type=Path, default=None,
                   help="the DFO page cache the current headers are read from (default: the fetch's cache)")
    v = sub.add_parser("verdicts", help="the reader's every answer, once: verdicts.sqlite")
    v.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    v.add_argument("--out", type=Path, default=None,
                   help="default: verdicts.sqlite beside the bundle")
    v.add_argument("--workers", type=int, default=4)
    s = sub.add_parser("status_index", help="the status index from a bundle")
    s.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    s.add_argument("--out", type=Path, default=GENERATED.bundle / "status_index.bin")
    e = sub.add_parser("export", help="the UI rules export from a bundle")
    e.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    e.add_argument("--out", type=Path, default=None,
                   help="the data file; ui-rules-guide.json is written beside it")
    e.add_argument("--claims", type=Path, default=None,
                   help="(T667 slice 8) what the corpus claims (pipeline.deliver.export.claims; default: the book's)")
    an = sub.add_parser("answers", help="the answers file (answers/2) beside the export pair")
    an.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    an.add_argument("--export-dir", type=Path, default=None,
                    help="the export pair's directory (default: the canonical export's)")
    an.add_argument("--out", type=Path, default=None,
                    help="default: ui-rules-answers.json in the export's directory")
    an.add_argument("--workers", type=int, default=4)
    an.add_argument("--claims", type=Path, default=None,
                    help="(T667 slice 8) the export claims the highlights are read from (default: the book's)")
    cc = sub.add_parser("card_check", help="the card gate on the shipped answers; writes card-check.json")
    cc.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    cc.add_argument("--export-dir", type=Path, default=None,
                    help="the answers' directory (default: the canonical export's)")
    lf = sub.add_parser("lake_facts", help="(T1269) the release's lake-facts file (lakes/2): the Depth colouring's "
                                           "survey values from the tiles' placed depth lines")
    lf.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    lf.add_argument("--tiles", type=Path, default=GENERATED.tiles,
                    help="the tile set whose placed depth lines say which lakes draw them (default: the live tiles)")
    lf.add_argument("--build", type=Path, default=None,
                    help="the atlas whose handle table the bundle carries (default: the bundle's own, meta.build)")
    lf.add_argument("--out", type=Path, default=GENERATED.bundle / "lake-facts.bin")
    wf = sub.add_parser("water_facts", help="(T1332) the release's water-facts file from the facts sidecar, "
                                            "keyed by the bundle's ords (pipeline/deliver/water_facts.py)")
    wf.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    wf.add_argument("--lake-facts", type=Path, required=True,
                    help="the same release's lake-facts (lakes/2): a lake with no surveyed depth takes its chart's")
    wf.add_argument("--tiles", type=Path, default=GENERATED.tiles,
                    help="(T1930) the tile set whose placed depth lines say how much of a lake is shallow (default: the live tiles)")
    wf.add_argument("--facts", type=Path, default=None,
                    help="the facts sidecar's directory (default: GENERATED.water_facts/<the bundle's atlas name>)")
    wf.add_argument("--out-dir", type=Path, required=True, help="where water-facts.bin is written")
    sub.add_parser("release", help="the shipped set: data/release/<data_release>/ (P08); its own flags: "
                                   "python -m pipeline.deliver.release --help")
    st = sub.add_parser("store", help="the regs store (regs.sqlite) from the answers + export pair — a debug copy: "
                                      "`all` makes it in staging for the release and keeps none (P20)")
    st.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite")
    st.add_argument("--export-dir", type=Path, default=None,
                    help="the export pair's and the answers' directory (default: the canonical export's)")
    st.add_argument("--out", type=Path, default=None,
                    help="default: pipeline.deliver.store.DEBUG_OUT (data/generated/debug/regs.sqlite)")
    st.add_argument("--blobs", default="zdict", choices=("json", "deflate", "zdict"))
    rt = sub.add_parser("runtiming", help="(T412) the run-timing base for the one release in --release-root")
    rt.add_argument("--release-root", type=Path, required=True)
    rt.add_argument("--out", type=Path, required=True)
    rt.add_argument("--tiles", type=Path, default=None)
    rt.add_argument("--build", type=Path, default=None)
    al = sub.add_parser("all", help="bundle, then the index and the export from THAT bundle")
    al.add_argument("--build", type=Path, default=None)
    al.add_argument("--reaches", type=Path, default=None)
    al.add_argument("--entries", type=Path, default=None)
    al.add_argument("--tiles", type=Path, default=None,
                    help="the tile set to cut against (default: the live tiles); its released folder is looked up "
                         "in this run's release root")
    al.add_argument("--out-dir", type=Path, default=None,
                    help="write bundle.sqlite, status_index.bin, ui-rules-export.json, "
                         "ui-rules-guide.json, ui-rules-answers.json (and, with --debug-json, regs.sqlite) here "
                         "(default: the canonical paths)")
    al.add_argument("--debug-json", action="store_true",
                    help="also keep the regs store the release was cut from (regs.sqlite: in --out-dir, else "
                         "pipeline.deliver.store.DEBUG_OUT); by default none is kept (P20)")
    al.add_argument("--facts", type=Path, default=None,
                    help="(T1332) the water facts sidecar's directory (default: GENERATED.water_facts/<atlas name>)")
    al.add_argument("--no-step-cache", action="store_true",
                    help="(T522) run every step and keep none (default: a step whose inputs are unchanged is reused "
                         "from <out-dir parent or data/generated>/deliver-cache)")
    al.add_argument("--hold-latest", action="store_true",
                    help="(T408) name the new release in CANDIDATE, not LATEST: `pipeline release` moves LATEST "
                         "only after its checks pass")
    a = ap.parse_args(argv)
    if a.step in (None, "all"):
        if a.step is None:
            a.build = a.reaches = a.entries = a.tiles = a.facts = None
            a.out_dir = None
            a.debug_json = False
            a.hold_latest = False
            a.no_step_cache = False
        return _all(a)
    if a.step == "runtiming":
        from pipeline.runtiming.feed.release import stage_base
        rels = sorted(p for p in a.release_root.glob("r-*") if p.is_dir())
        if len(rels) != 1:
            raise SystemExit(f"pipeline.deliver runtiming: expected one release in {a.release_root}, found {len(rels)}")
        stage_base(rels[0], a.tiles or GENERATED.tiles, a.out, a.build)
        return 0
    if a.step == "bundle":
        _bundle(a)
    elif a.step == "verdicts":
        _verdicts(a.bundle, a.out or a.bundle.with_name("verdicts.sqlite"), a.workers)
    elif a.step == "status_index":
        _status_index(a.bundle, a.out)
    elif a.step == "answers":
        from pipeline.deliver.answers.cli import main as answers_main
        from pipeline.deliver.export.contract import OUT as _EXPORT_OUT
        exp = a.export_dir or _EXPORT_OUT.parent
        out = a.out or exp / "ui-rules-answers.json"
        rc = answers_main(["build", "--bundle", str(a.bundle), "--export-dir", str(exp),
                           "--out", str(out), "--workers", str(a.workers),
                           *(["--claims", str(a.claims)] if a.claims is not None else [])])
        if rc:
            raise SystemExit(f"pipeline.deliver: the answers were refused — {out} was not written")
    elif a.step == "card_check":
        from pipeline.deliver.answers.card_check import main as card_main
        from pipeline.deliver.export.contract import OUT as _EXPORT_OUT
        exp = a.export_dir or _EXPORT_OUT.parent
        if card_main(["--all", "--bundle", str(a.bundle), "--export-dir", str(exp)]):
            raise SystemExit(f"pipeline.deliver: the card gate found problems in {exp / 'ui-rules-answers.json'} "
                             "— nothing was packaged")
    elif a.step == "store":
        from pipeline.deliver.store import DEBUG_OUT
        from pipeline.deliver.store.__main__ import main as store_main
        from pipeline.deliver.export.contract import OUT as _EXPORT_OUT
        exp = a.export_dir or _EXPORT_OUT.parent
        out = a.out or DEBUG_OUT
        if store_main(["build", "--bundle", str(a.bundle), "--export-dir", str(exp),
                       "--out", str(out), "--blobs", a.blobs]):
            raise SystemExit(f"pipeline.deliver: the store was refused — {out} was not written")
    elif a.step == "export":
        from pipeline.deliver.export.contract import OUT as _EXPORT_OUT
        _export(a.bundle, a.out or _EXPORT_OUT, a.claims)
    elif a.step == "lake_facts":
        import json
        from pipeline.deliver import lake_facts as LF
        from pipeline.deliver.tiles.__main__ import placed_home
        raw, rep = LF.make(bundle=a.bundle, placed=placed_home(a.tiles), build=a.build)
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_bytes(raw)
        print(f"pipeline.deliver lake_facts: {json.dumps(rep, sort_keys=True)} -> {a.out}")
    elif a.step == "water_facts":
        import json
        from pipeline.atlas.water_facts.schema import SIDECAR_NAME
        from pipeline.deliver import lake_facts as LF, water_facts as WF
        from pipeline.deliver.tiles.__main__ import placed_home
        facts = a.facts if a.facts is not None else water_facts_dir(a.bundle)
        try:
            out, rep = WF.make(bundle=a.bundle, sidecar=Path(facts) / SIDECAR_NAME, lake_facts=a.lake_facts,
                               shoal=LF.shoal_shares(placed_home(a.tiles)))
        except WF.WaterFactsError as e:
            raise SystemExit(f"pipeline.deliver water_facts: {e}")
        a.out_dir.mkdir(parents=True, exist_ok=True)
        for f, raw in out.items():
            (a.out_dir / WF.bin_name(f)).write_bytes(raw)
        print(f"pipeline.deliver water_facts: {json.dumps(rep, sort_keys=True)} -> {a.out_dir}")
    return 0


def entry() -> int:
    """(T1226) `main`, with stdout flushed before a refusal leaves: a step's stdout is block-buffered into the build's log
    while stderr is not, so the refusal's words landed at the top of the log, above the output that came before them."""
    try:
        return main()
    except SystemExit:
        sys.stdout.flush()
        raise


if __name__ == "__main__":
    sys.exit(entry())
