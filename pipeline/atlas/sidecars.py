"""The atlas's DERIVED SIDECARS — the per-build facts `pipeline.atlas.build` writes beside
`registry.json` that nothing downstream may compute again — and a writer for an atlas that
predates them.

    python -m pipeline.atlas.sidecars --build data/generated/atlas/full --out /tmp/full_p1

Writes, from the atlas's own artifacts and the curated files the build read:
  registry.json             the build's registry, its FOLDS as the build made them (merge, sloughs, widening
                            ponds, lake loops: never run again here, their reports copied, refused when a
                            fold's curated input changed, T1493 lane K); then
                            `registry.add_lake_parts` — `part_of` on every curated lake part
                            (`added_lakes.geojson`; the parts and their lakes must be items here),
                            and a lake with parts owns no section
  item_points.json          one pin per item of the registry written (an absorbed item's pin goes;
                            a new polygon-only water takes its lowest member's)
  region_home.json          `registry.regions.write_homes` — the region each straddling section
                            lies in (region polygons × outlines × lines of THIS atlas)
  splits.resolved.json      `source` and the authored `anchor_offset_m` / `anchor_offset_dir`
                            on every cut resolved from a curated split (`splits.json`)

With `--out`, a new build directory is made that holds every other artifact of `--build` as a
symlink and these written fresh — the section handle table (and so the digest every derivative is
keyed by) is untouched: the registry pass changes item MEMBERSHIP and KIND, never a section. Without
it, the files are written into `--build` in place, which is refused for a promoted atlas unless
`--force` (`vintage.promoted_atlas`).

A SUPPORTED LABEL-ONLY PATH, NOT A SECOND BUILD (T679 #15, owner kept 2026-11-20). It began as a MIGRATION for an atlas
built before the fields existed, and it is now also how a curated label, name or offset edit reaches an atlas without a
rebuild (`--splits-only`; a review proposal points at it; T926's `finish_names`). The atlas build writes every one of
these files itself, by the same functions, from the same inputs, and THE TWO WRITERS MUST AGREE: on an atlas built by
this code from today's curated files, a sidecar run writes every file of `SIDECARS` byte for byte as the build did
(`disagreements`; `--check OUT`, exit 1 naming the files; `test_sidecars_agree.py` on the served atlas, `-m slow`). A
curated file edited since the atlas was built is refused where the atlas and the file disagree (a part that is not an
item, a curated split the atlas did not resolve). Running it on an atlas that already has them changes nothing (the
registry pass is idempotent). It never changes a section: anything that moves a cut is an atlas build.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from pipeline.common.curated import CURATED, GENERATED
from pipeline.atlas.splits.splits import dump_resolved, order_resolved

#: every file a sidecar run writes. (T679 #15) `widening_fold_report.json` was missing: with `--out` it was LINKED to
#: the build's own and then written through the link, into the source atlas.
SIDECARS = ("region_home.json", "registry.json", "item_points.json", "merge_report.json", "slough_fold_report.json",
            "one_water_report.json", "splits.resolved.json", "lake_loop_report.json", "wbk_variant_report.json",
            "shown_name_report.json", "widening_fold_report.json", "river_call_report.json")


def disagreements(build: Path, out: Path) -> list[str]:
    """T679 #15: the files of `SIDECARS` a sidecar run into `out` wrote otherwise than the atlas build did into `build`
    (`<name>: missing in <dir>` when one side has it and the other not), sorted. Empty: the two writers agree."""
    bad = []
    for name in SIDECARS:
        a, b = Path(build) / name, Path(out) / name
        if a.exists() != b.exists():
            bad.append(f"{name}: missing in {out if a.exists() else build}")
        elif a.exists() and a.read_bytes() != b.read_bytes():
            bad.append(name)
    return sorted(bad)


def curated_cuts() -> list:
    """The curated cut defs the atlas build cut at (`splits.tidal.curated_cuts`: splits.json + the tidal `cut` rows), so
    a resolved tidal cut is named `curated` here as the build named it."""
    from pipeline.atlas.splits import tidal as _tidal
    from pipeline.atlas.splits.splits import load_split_defs
    return _tidal.curated_cuts(load_split_defs(str(CURATED.waters.cuts)))[0]


def enrich_resolved(rows: list[dict], curated_defs, *, strict: bool = True) -> list[dict]:
    """`source` and the authored offsets on every resolved row, from the curated split defs
    (`splits.load_split_defs`): a row whose id is a curated split is `curated` (or `gauge` by its
    anchor type), every other row by its id's family. A curated split the atlas did not resolve is
    reported, not an error (8 of 405 on the promoted build); a resolved curated id the file no longer
    has is refused under `strict` (the file changed since the build)."""
    defs = {d.id: d for d in curated_defs}
    out = []
    for r in rows:
        r = dict(r)
        r.pop("tidal", None)             # T326: which cut is tidal is the tidal sidecar's (`tidal.resolved.json`)
        sid, kind = r["split_id"], r.get("anchor_type")
        d = defs.get(sid)
        if kind == "gauge":
            r["source"] = "gauge"
        elif d is not None:
            r["source"] = "curated"
            # the curated LABEL, as the build's sectionizer wrote it from the same def (all 531
            # agreed on the promoted build): a label-only edit of `splits.json` reaches the bundle's
            # cut names through this sidecar, no rebuild (answers 2.6: "CNR Mile 66 Trestle")
            r["label"] = d.label
            if d.anchor.offset_m and d.anchor.offset_dir:
                r["anchor_offset_m"] = round(float(d.anchor.offset_m), 1)
                r["anchor_offset_dir"] = d.anchor.offset_dir
            # T207: like the label, a confidence edit reaches the bundle through this sidecar
            r.pop("confidence", None)
            if getattr(d, "confidence", "high") != "high":
                r["confidence"] = d.confidence
        elif sid.startswith("area:"):
            r["source"] = "area"
        elif sid.startswith("length:"):
            r["source"] = "length"
        elif sid.startswith("shore:"):          # T660
            r["source"] = "shore"
        elif sid.startswith("border:"):
            r["source"] = "border"
        elif strict:
            raise SystemExit(f"sidecars: resolved split {sid!r} ({kind}) is not in "
                             f"{CURATED.waters.cuts}, no tidal `cut` row of {CURATED.waters.tidal_limits} and no "
                             f"atlas-made cut — a curated file "
                             f"changed since this atlas was built; rebuild the atlas")
        # the keys in the build writer's order, so the migrated file reads as a fresh one
        out.append(order_resolved(r))
    return out


#: (T1493 lane K) the reports of the registry FOLDS (merge, confirmed sloughs, widening ponds, ponds called the river, lake loops): written by
#: the atlas build only; a sidecar run copies them (`write_sidecars`), it never folds
FOLD_REPORTS = ("merge_report.json", "slough_fold_report.json", "widening_fold_report.json", "river_call_report.json",
                "lake_loop_report.json")
#: the curated inputs of those folds (`atlas.inputs` keys): changed since the build, a sidecar run is refused
FOLD_INPUTS = ("curated:waters.slough_calls", "curated:waters.pond_calls", "curated:waters.areas")


def fold_inputs_behind(build: Path) -> list[str]:
    """(T1493 lane K) each fold input (`FOLD_INPUTS`) whose digest now differs from the one `build` records, named."""
    return _inputs_behind(build, FOLD_INPUTS)


#: (T1493 lane K) the curated input of the one-water and name passes (`merge_one_waters`, `finish_names`): unchanged
#: since the build, their reports are the build's; changed, a sidecar run writes them fresh
NAME_INPUTS = ("curated:waters.name_variants",)


def _inputs_behind(build: Path, keys) -> list[str]:
    """Each of `keys` whose digest now differs from the one `build` records, named. A key the build recorded as
    `not read (…)` (a pass switched off, e.g. FOLD_CONFIRMED) is no input of it and is skipped."""
    from pipeline.atlas import inputs as I
    rec = I.recorded(build)
    return [f"{I.default_path(k).name} ({k})" for k in keys
            if not str(rec.get(k, "")).startswith("not read")
            and rec.get(k) != I.digest(k, I.default_path(k))]


def _keep_build_report(build: Path, dest: Path, name: str) -> None:
    """The build's report `name`, as the sidecar's: COPIED (never a link: a later write would go through it into the
    source atlas, T679 #15). Nothing to do when writing in place."""
    if Path(dest) == Path(build):
        return
    src = Path(build) / name
    if not src.is_file():
        raise SystemExit(f"sidecars: {src} is missing — an atlas built before this report: rebuild the atlas")
    target = Path(dest) / name
    if target.is_symlink():
        target.unlink()
    target.write_bytes(src.read_bytes())


def name_passes(registry: dict, nv: list, build: Path, dest: Path, log=print) -> dict:
    """(T1493 lane K) the one-water merge and the last name step (`finish_names`) on the build's registry, their
    reports into `dest`. The passes change the registry IN PLACE, so "did it change" is no test (review of #782): the
    build's reports stand exactly when the names they read are the ones the atlas was built from (`NAME_INPUTS`); after
    a name_variants edit they are written fresh, so a newly skipped name shows."""
    import tempfile

    from pipeline.atlas.registry.build import SHOWN_NAME_REPORT, WBK_VARIANT_REPORT, finish_names
    from pipeline.atlas.registry.one_water import merge_one_waters, one_water_names, one_water_takes
    names_as_built = not _inputs_behind(build, NAME_INPUTS)
    owrep: dict = {}
    registry = merge_one_waters(registry, one_water_names(nv), owrep, one_water_takes(nv))
    if names_as_built:
        _keep_build_report(build, dest, "one_water_report.json")
    else:
        (Path(dest) / "one_water_report.json").write_text(json.dumps(owrep, indent=1) + "\n", encoding="utf-8")
    with tempfile.TemporaryDirectory() as tmp:
        registry = finish_names(registry, nv, tmp, log)
        for name in (SHOWN_NAME_REPORT, WBK_VARIANT_REPORT):
            if names_as_built:
                _keep_build_report(build, dest, name)
            else:
                (Path(dest) / name).write_bytes((Path(tmp) / name).read_bytes())
    return registry


def write_sidecars(build: Path, out: Path | None = None, *, log=print) -> Path:
    """Write the three sidecars for `build` into `out` (a symlink farm over `build`) or in place."""
    from pipeline.atlas.registry import add_lake_parts, load_registry, regions, write_registry
    from pipeline.atlas.waters.added_lakes.ingest import lake_parts, load as load_added_lakes

    build = Path(build).resolve()
    dest = Path(out).resolve() if out else build
    if dest != build:
        dest.mkdir(parents=True, exist_ok=True)
        for p in sorted(build.iterdir()):
            if p.name in SIDECARS:
                continue
            link = dest / p.name
            if link.is_symlink() or link.exists():
                continue
            os.symlink(p, link)
        log(f"  {dest}: every other artifact of {build.name} linked")
    registry = load_registry(str(build / "registry.json"))
    # THE FOLDS ARE THE BUILD'S (T1493 lane K): the registry read here is the build's FINISHED one, every fold already in
    # it, and a fold run again over it is no fold — the widening pass folded 32 more ponds into 18 streams the build had
    # left apart, and every report came out empty. So no fold runs here: their inputs must be the ones the atlas was
    # built from (`fold_inputs_behind`, else rebuild the atlas), and their reports are the build's own, copied.
    behind = fold_inputs_behind(build)
    if behind:
        raise SystemExit("sidecars: a fold's input changed since this atlas was built — a fold is an atlas build, "
                         "never a sidecar run: " + "; ".join(behind))
    for name in FOLD_REPORTS:
        _keep_build_report(build, dest, name)
    log(f"  folds: the build's own ({', '.join(FOLD_REPORTS)} copied)")
    registry = add_lake_parts(registry, lake_parts(load_added_lakes()))
    n_parts = sum(1 for it in registry.values() if it.part_of)
    # A water outside an area its polygon touches (`areas.json` `outside_items`): the same pass
    # the atlas build runs, on the same file (`registry.outside_area_items`).
    from pipeline.atlas.registry import outside_area_items
    from pipeline.atlas.splits.area_splits import load_area_split_defs
    registry = outside_area_items(registry, load_area_split_defs())
    # T664: one water across codes — the same pass the atlas build runs (after its MUs, which this registry has)
    from pipeline.atlas.graph.names import load_name_variants
    registry = name_passes(registry, load_name_variants(CURATED.waters.name_variants), build, dest, log)
    write_registry(registry, dest / "registry.json")
    log(f"  registry.json: {n_parts} lake part(s) carry part_of; their lakes own no section")
    pins_path = build / "item_points.json"
    if pins_path.exists():
        pins = json.loads(pins_path.read_text(encoding="utf-8"))
        for iid, it in registry.items():
            if iid not in pins:
                got = [pins[a] for a in sorted(it.aliases) if a in pins]
                if got:
                    pins[iid] = got[0]
        pins = {k: v for k, v in pins.items() if k in registry}
        (dest / "item_points.json").write_text(json.dumps(pins, separators=(",", ":")),
                                               encoding="utf-8")
        log(f"  item_points.json: {len(pins):,} pins")
    # geometry from the atlas, the file into `dest`: a promoted atlas is never written into
    homes = regions.write_homes(build, registry, out_dir=dest)
    log(f"  {regions.HOME_FILE}: {len(homes):,} straddling section(s)")
    rows = json.loads((build / "splits.resolved.json").read_text(encoding="utf-8"))
    rows = enrich_resolved(rows, curated_cuts())
    # the build's own writer (`splits.write_resolved`), so a migrated file is byte-equal to a fresh one
    (dest / "splits.resolved.json").write_text(dump_resolved(rows), encoding="utf-8")
    n_cur = sum(1 for r in rows if r.get("source") == "curated")
    n_off = sum(1 for r in rows if r.get("anchor_offset_m"))
    log(f"  splits.resolved.json: {len(rows):,} cuts, {n_cur} curated ({n_off} at an authored "
        f"offset)")
    return dest


def write_splits_sidecar(build: Path, out: Path, *, log=print) -> Path:
    """`--splits-only`: a new build dir at `out` holding every artifact of `build` as a symlink
    (registry, handles, graph — the section handle table and the registry digest untouched) and
    `splits.resolved.json` written fresh (`enrich_resolved`: source, authored offsets and the
    curated LABELS). The cheap path for a curated split's label or offset edit: nothing a cut's
    PLACE depends on changes, so no reach run or tile set needs redoing. The registry's own
    boundary labels (read only to name a rule with no `extent_text`) stay as the atlas built them
    until the next atlas build."""
    build, dest = Path(build).resolve(), Path(out).resolve()
    if dest == build:
        raise SystemExit("sidecars: --splits-only writes a new build dir (--out), never in place")
    dest.mkdir(parents=True, exist_ok=True)
    for p in sorted(build.iterdir()):
        if p.name == "splits.resolved.json":
            continue
        link = dest / p.name
        if not (link.is_symlink() or link.exists()):
            os.symlink(p, link)
    rows = json.loads((build / "splits.resolved.json").read_text(encoding="utf-8"))
    before = [r.get("label") for r in rows]
    rows = enrich_resolved(rows, curated_cuts())
    (dest / "splits.resolved.json").write_text(dump_resolved(rows), encoding="utf-8")
    moved = sorted({r["split_id"] for r, b in zip(rows, before) if r.get("label") != b})
    log(f"  splits.resolved.json: {len(rows):,} cuts; labels changed: {moved or 'none'}")
    return dest


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="pipeline.atlas.sidecars",
                                 description=__doc__.split("\n\n")[0])
    ap.add_argument("--build", type=Path, default=None, help="the atlas (default: the promoted one)")
    ap.add_argument("--out", type=Path, default=None,
                    help="write a new build dir here (symlinks + the three sidecars) instead of in "
                         "place")
    ap.add_argument("--force", action="store_true", help="write in place into a promoted atlas")
    ap.add_argument("--check", type=Path, default=None, metavar="OUT",
                    help="T679 #15: write the sidecars into OUT (a new dir) and compare them with the build's own; "
                         "exit 1 naming every file the two writers disagree on")
    ap.add_argument("--splits-only", action="store_true",
                    help="with --out: link everything, write only splits.resolved.json (a curated "
                         "split label or offset edit)")
    a = ap.parse_args(argv)
    build = a.build or GENERATED.require_build()
    if a.check is not None:
        if Path(a.check).exists() and any(Path(a.check).iterdir()):
            raise SystemExit(f"sidecars: --check {a.check} is not empty — name a new directory")
        write_sidecars(build, a.check)
        bad = disagreements(build, a.check)
        print(f"sidecars --check: {'the two writers agree' if not bad else 'DISAGREE on ' + ', '.join(bad)} "
              f"({len(SIDECARS)} file(s) compared)")
        return 1 if bad else 0
    if a.splits_only:
        if a.out is None:
            raise SystemExit("sidecars: --splits-only needs --out")
        write_splits_sidecar(build, a.out)
        return 0
    if a.out is None and not a.force:
        from pipeline.common.vintage import promoted_atlas
        carrier = promoted_atlas(build, GENERATED.tiles, GENERATED.bundle / "bundle.sqlite")
        if carrier:
            raise SystemExit(f"sidecars: {build} is promoted ({carrier} carries its digest) — "
                             f"write beside it with --out, or --force to write in place (adds "
                             f"files, never touches the handle table)")
    write_sidecars(build, a.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
