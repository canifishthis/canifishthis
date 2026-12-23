"""Re-point entries at renamed AUTO boundaries after a registry rebuild.

An auto boundary (lake / outlet / headwaters) gets a READABLE id built from the item's name —
`f"{slug(item.name)}__{slug(label)}"` in `pipeline.atlas.registry.build`. So renaming an item renames every
auto boundary on it, and any rule that bound one now references an id that no longer exists. Fixing
the registry's item names did exactly that: `mcarthur_island_slough__kamloops_lake` became
`thompson_river__kamloops_lake` when the Thompson stopped being displayed under a side channel's name.

Curated splits are unaffected — their ids come from the curation source (`split:*`), not the item name.

The remap keys on the ITEM and the `ref`, NOT on the id string: `ref` ("lake:329..." / "split:...") is the
place, stable across builds, and two rivers that meet one lake each have a boundary with that same `ref`. By
`ref` alone the Tranquille River's cut at Kamloops Lake became the Thompson River's. An item is looked up by its
id, or by the item that absorbed it (`aliases`). A boundary id that still names its place is left alone, and one that is
gone with no single successor is reported rather than guessed. An id that names ANOTHER place now is moved like one
that is gone. Run it once per rebuild, with the registry from before it: two ids that traded places trade again.

    PYTHONPATH="$PWD" .venv/bin/python -m pipeline.regs.parsing.remap_boundaries \\
        --old-registry /path/to/registry.before.json --dry-run
"""

from __future__ import annotations

import argparse
from pathlib import Path

from pipeline.common.curated_write import sha_of
from pipeline.regs.parsing import io
from pipeline.regs.parsing.catalogue_parts.walk import iter_extents
from pipeline.regs.parsing.validate_catalogue import rename_cut_picks
from pipeline.atlas.registry import default_registry_path, load_registry

def build_remap(old_registry: dict, new_registry: dict) -> tuple[dict[str, str], dict[str, str]]:
    """({old boundary id: new boundary id}, {old boundary id: why it has no successor}). An id that still names the same
    `ref` on its water is in neither. The first holds an id whose water has exactly one boundary at that `ref` now, under
    another id; the second every other id that is gone, or that names another place now (a readable id is made from
    names, so a rebuild can hand it to another lake or river)."""
    from collections import defaultdict
    survivor = {a: i for i, it in new_registry.items() for a in it.aliases or ()}
    at: dict[tuple[str, str], list] = defaultdict(list)          # (item, ref) -> its boundaries there
    refs: dict[str, set[str]] = defaultdict(set)                 # every id a cut answers to -> the refs it names now
    for iid, it in new_registry.items():
        for b in it.boundaries:
            for i in b.answers_to():
                refs[i].add(b.ref)
            if b.ref:
                at[(iid, b.ref)].append(b)
    stands: set[str] = set()
    found: dict[str, set[str]] = defaultdict(set)
    for iid, it in old_registry.items():
        now = iid if iid in new_registry else survivor.get(iid, iid)
        for b in it.boundaries:
            here = at.get((now, b.ref), []) if b.ref else []
            if any(b.id in n.answers_to() for n in here) or (not here and b.ref in refs.get(b.id, ())):
                stands.add(b.id)                                 # there still, or it went with its section to another item
            else:
                found[b.id] |= {n.id for n in here}
    remap, lost = {}, {}
    for old, new in sorted(found.items()):
        if old in stands:
            continue
        if len(new) == 1:
            remap[old] = next(iter(new))
        elif new:
            lost[old] = f"{len(new)} boundaries could be it: {', '.join(sorted(new))}"
        else:
            lost[old] = "its water has no boundary at that place now" + (
                ", and the id names another place" if old in refs else "")
    return remap, lost


def apply_remap(entries_dir: Path, remap: dict[str, str], dry_run: bool = False,
                lost: dict[str, str] | None = None) -> dict:
    """Re-point every entry's splits by `remap`. `report["lost"]`: (region, entry id, split id, why) for each split of
    `lost` an entry still names; those are left as they are."""
    report: dict[str, list] = {"changed": [], "lost": []}
    for path in sorted(Path(entries_dir).glob("region-*.json")):
        region = path.stem.split("region-")[1]
        was = sha_of(path)
        by_id = io.read_entryfile(path)
        file_changed = False
        for eid, e in by_id.items():
            hits: list[tuple[str, str]] = []
            # EVERY extent (`walk.iter_extents`, T112): the entry scope, each rule's extents and
            # carve-outs, and each licensing record's. This skipped every licensing extent once, so
            # about 30 licensing split references went dead after a registry rebuild unreported.
            for _path, ex, _role in iter_extents(e):
                report["lost"] += [(region, eid, sid, lost[sid]) for sid in ex.get("splits") or [] if sid in (lost or {})]
                mine = [(sid, remap[sid]) for sid in ex.get("splits") or [] if sid in remap]
                if not mine:
                    continue            # an untouched extent is left exactly as it was
                hits += mine
                ex["splits"] = [remap.get(sid, sid) for sid in ex["splits"]]
                # A PICK FOLLOWS ITS SPLIT: `cut_pick` is keyed by split id and the model refuses
                # a key that is not among the extent's splits (T119 review).
                rename_cut_picks(ex, remap)
            if hits:
                file_changed = True
                report["changed"].append((region, eid, sorted(set(hits))))
        if file_changed and not dry_run:
            io.write_entryfile(path, region, by_id.values(), was=was)     # atomic; the file is validated
    return report


def main() -> None:
    ap = argparse.ArgumentParser(description="Re-point entries at renamed auto boundaries.")
    ap.add_argument("--old-registry", required=True, help="registry.json from BEFORE the rebuild")
    ap.add_argument("--registry", help=f"current registry.json (default: {default_registry_path()})")
    ap.add_argument("--entries-dir", help="entries dir (default: data/curated/regulations/synopsis).")
    ap.add_argument("--dry-run", action="store_true", help="report only; write nothing.")
    args = ap.parse_args()

    remap, lost = build_remap(load_registry(args.old_registry),
                              load_registry(str(args.registry or default_registry_path())))
    print(f"boundaries whose readable id moved: {len(remap)}")
    entries_dir = Path(args.entries_dir) if args.entries_dir else io.entries_dir()
    report = apply_remap(entries_dir, remap, dry_run=args.dry_run, lost=lost)

    verb = "[dry-run] would re-point" if args.dry_run else "re-pointed"
    print(f"{verb} {len(report['changed'])} entry(ies)")
    for region, eid, hits in report["changed"]:
        print(f"    [{region}] {eid}")
        for old, new in hits:
            print(f"        {old}  ->  {new}")
    if report["lost"]:
        raise SystemExit(f"{len(report['lost'])} split reference(s) name a boundary that is gone, and nothing says which one "
                         "it is now. Left as they are; bind each by hand:\n"
                         + "\n".join(f"    [{r}] {eid}: {sid} ({why})" for r, eid, sid, why in report["lost"]))


if __name__ == "__main__":
    main()
