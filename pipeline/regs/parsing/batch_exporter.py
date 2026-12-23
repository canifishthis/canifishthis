"""Export matched synopsis rows into self-contained batch prompts for a coding-agent (Opus) parse.

For each pending row: match it to a registry item, build the constrained parse context (bindable
boundaries + reachable areas + species menu), and write a batch prompt an agent can parse directly.
Unmatched/ambiguous rows are reported and EXCLUDED (hand-curated later) — never guessed.

    PYTHONPATH="$PWD" .venv/bin/python -m pipeline.regs.parsing.batch_exporter --batch-size 40

Writes under the working dir (default: data/generated/regs/parse/):
  batches/batch_NNN.json    — {batch, rows_digest, items:[{index, entry_id, item_id, name, region,
                               raw_regs, boundaries, symbols, pages, …}]} (see `_item_payload`)
  batches/batch_NNN.prompt.txt — the self-contained prompt (rules + examples + each item's menu + envelope)
  manifest.json             — batch layout + rows_digest + unmatched report
  repass.json               — with --flagged: the entries sent back, and the findings sent with them (kept until each
                              has an answer: a repass that ran out of credits goes on from here)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime
from pathlib import Path

from pipeline.regs.parsing import io
from pipeline.regs.matching.matcher import load_overrides, match_rows, parse_reg_mus, region_num
from pipeline.regs.parsing.parse_context import (
    build_no_registry_context, build_parse_context, render_batch_prompt,
)
from pipeline.atlas.registry import default_registry_path, load_registry
from pipeline.regs.parsing.rows import load_synopsis_rows
from pipeline.common.curated import CURATED


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", (text or "").lower()).strip("_") or "row"


def compute_rows_digest(rows: list[dict]) -> str:
    """Stable digest over (water, raw_regs) so ingest can detect data drift since export."""
    h = hashlib.sha256()
    for r in rows:
        h.update((r.get("water", "") + "\x1f" + r.get("raw_regs", "") + "\x1e").encode("utf-8"))
    return h.hexdigest()


# Shared helpers now live in io (the single home); kept as names here for existing importers.
default_work_dir = io.default_work_dir
load_existing_entry_ids = io.load_existing_entry_ids
load_existing_entry_regs = io.load_existing_entry_regs
load_existing_entry_marks = io.load_existing_entry_marks


def _row_entry_id(row: dict, m) -> str:
    """`r{region}:{name}@{mus}` — derived from the SYNOPSIS ROW ALONE.

    The id used to be the matched registry item (`gnis:4927`), or that item plus a reach
    slug when several rows shared it (`gnis:4927#…`), or `noreg_…` when nothing matched.
    All three encode *match state*, so an entry's id moved whenever matching moved — a
    new override, a registry rebuild, a second row starting to match the same item. That
    is what left 42 entries under ids the exporter no longer produced, holding real
    regulations (Trout Lake's tributaries among them) that a prune would have deleted.

    A synopsis row's region, name and MUs are what the BOOK says; they do not change when
    we rebind it. Verified unique across all 1,393 rows with no suffix needed.
    """
    from pipeline.regs.matching.matcher import parse_reg_mus, region_num

    from pipeline.common import entry_id as EID
    return EID.mint_water_row(region_num(row), _slug(m.water)[:60].strip('_'), parse_reg_mus(row))


def _row_pages(row: dict) -> tuple[int, ...]:
    """The synopsis page(s) a row is printed on, from the extraction.

    A tuple, not a number. Seven MU 6-1 lakes are printed twice in the book — Basalt on 49 and
    56, Naglico on 52 and 58, and five more — so a single page would be choosing between two
    true answers. The extraction gives one `page` per ROW; rows that repeat are separate rows
    here and the backfill unions them, so this reads what it is given and stays honest.
    """
    page = row.get("page")
    return (int(page),) if isinstance(page, int) else ()


def _same_print(a: str, b: str) -> bool:
    """Do two printings of one row say the same, bold marks and line breaks aside?"""
    return io.printed_words((a or "").replace("**", " ")) == io.printed_words((b or "").replace("**", " "))


def _item_payload(index: int, ctx) -> dict:
    """Batch payload for one synopsis row (one entry). Ingest copies every fact about the row from
    here onto the entry — `entry_id`, `raw_regs` (as `regs_verbatim`), `name`, `display_name`,
    `region`, `symbols`, `pages` (as `source_pages`) and `item_id`/`also_item_ids` (as `matched`)
    — and never trusts the model's copy of any of them (`ingest_catalogue._passthrough`)."""
    return {
        "index": index,
        "entry_id": ctx.entry_id,
        "item_id": ctx.item_id or None,
        "also_item_ids": list(ctx.also_item_ids),      # combined override -> extra registry items
        "name": ctx.name,
        "display_name": ctx.display_name,
        "region": ctx.region,
        "mus": list(ctx.mus),                             # the ITEM's MUs — parser orientation
        "row_mus": list(ctx.row_mus),                     # the ROW's MUs — the ones entry_id encodes
        "raw_regs": ctx.raw_regs,
        "bindable_ids": sorted(ctx.bindable_ids),
        "boundaries": [list(b) for b in ctx.boundaries],   # (id,label,kind,aliases) — also the review menu
        "bindable_by_item": {i: list(ids) for i, ids in ctx.boundaries_by_item},  # for item_id scoping
        "no_registry": ctx.no_registry,
        "registry_note": ctx.registry_note,
        "symbols": list(ctx.symbols),
        "pages": list(ctx.pages),
        "row_image": ctx.row_image,
    }


def export(rows, registry, out_dir: Path, batch_size: int, overrides, existing_ids, force: bool,
           skip_existing: bool = False, only_changed: bool = False,
           existing_regs: dict | None = None, only_ids: set[str] | None = None,
           review_hints: dict[str, list] | None = None, repass: str = "",
           existing_marks: dict | None = None) -> dict:
    """Export matchable rows into stable batches, ONE batch item per synopsis ROW (each row is its own
    entry). Every item's `entry_id` is `_row_entry_id` — `r{region}:{name}@{MUs}`, from the row alone — so
    rows that share a registry item (reach splits, a mainstem and its TRIBUTARIES row) never collide at
    ingest. Combining reach entries into one waterbody is a later aggregation step, so the entries stay
    faithful to the synopsis format.

    The batch layout is a PURE FUNCTION of (rows, registry): it must NOT depend on what has been ingested
    or a re-run would renumber batches and desync resume. `skip_existing` (opt-in) drops entries already
    in the catalogue region files. `only_changed` (for a targeted re-parse that KEEPS existing progress) drops entries
    whose printed WORDS are the already-parsed entry's (`io.printed_words`: a moved line break is no change, owner
    2026-11-05) AND whose printed marks are the entry's (`existing_marks`, T1658: a row that only gained or lost
    "Incl. Tribs" is a changed row), so only the collisions (new per-row ids) + genuinely-new/changed rows are exported.

    A ROW THE BOOK PRINTS TWICE under one entry id is exported ONCE, with both pages, and listed in the manifest
    (`printed_twice`); two printings with other words stop the export (which one is the rule is the owner's call).
    `repass`: the stamp of the repass this export is for (`io.repass_left`)."""
    batches_dir = out_dir / "batches"
    batches_dir.mkdir(parents=True, exist_ok=True)
    for stale in batches_dir.glob("batch_*"):
        stale.unlink()

    digest = compute_rows_digest(rows)
    matches = match_rows(rows, registry, overrides)
    existing_regs = existing_regs or {}
    existing_marks = existing_marks or {}

    # EVERY synopsis row becomes its own entry. Rows that share a registry item — reach splits
    # ("Elk River upstream/downstream of Elko Dam"), a mainstem plus its "X's TRIBUTARIES" row, the
    # same water printed in two regional books, a lake listed under both its names — are kept apart
    # by `_row_entry_id`, which keys on the ROW (region + verbatim name + MUs), never on the item.
    # Measured: 1,393 rows -> 1,393 distinct entry_ids, zero collisions.
    pending: list[tuple[int, object]] = []              # (row_index, ParseContext)
    unmatched: list[dict] = []
    excluded_empty: list[int] = []
    skipped_existing: list[int] = []
    no_registry_count = 0
    printings: dict[str, list] = {}                     # entry id -> its matched rows, in the book's order
    for m in matches:
        if rows[m.index].get("raw_regs", "").strip():
            printings.setdefault(_row_entry_id(rows[m.index], m), []).append(m)
    twice = {eid: ms for eid, ms in printings.items() if len(ms) > 1}
    for eid, ms in twice.items():
        first = rows[ms[0].index]
        for other in (rows[m.index] for m in ms[1:]):
            if not _same_print(first["raw_regs"], other["raw_regs"]) \
                    or set(first.get("symbols") or ()) != set(other.get("symbols") or ()):
                raise ValueError(f"{eid}: the book prints this row more than once (pages "
                                 f"{', '.join(str(rows[m.index].get('page')) for m in ms)}) with other words or marks: "
                                 f"{first['raw_regs'][:80]!r} and {other['raw_regs'][:80]!r}")
    # the printing that stands for the row: the one whose words are the stored entry's, else the first
    stands = {eid: next((m for m in ms if io.printed_words(rows[m.index]["raw_regs"])
                         == io.printed_words(existing_regs.get(eid))), ms[0]).index for eid, ms in twice.items()}

    for m in matches:
        row = rows[m.index]
        raw = row.get("raw_regs", "")
        if not raw.strip():
            excluded_empty.append(m.index)              # nothing to split — a pointer/blank row
            continue
        eid = _row_entry_id(row, m)
        if stands.get(eid, m.index) != m.index:
            continue                                    # the row's other printing (`printed_twice`)
        pages = tuple(dict.fromkeys(p for x in twice.get(eid, [m]) for p in _row_pages(rows[x.index])))
        if m.item_id is None:
            unmatched.append({"index": m.index, "water": m.water, "status": m.status, "reason": m.reason})
            note = f"{m.status}: {m.reason}" if m.reason else m.status
            ctx = build_no_registry_context(
                entry_id=eid, name=m.water, raw_regs=raw, registry_note=note,
                region=region_num(row), mus=tuple(sorted(parse_reg_mus(row))), row_index=m.index,
                symbols=tuple(row.get("symbols", [])),
                pages=pages, row_image=row.get("image") or "",
                review_hints=tuple((review_hints or {}).get(eid, ())))
            is_noreg = True
        else:
            # NO content dedupe here. Two rows resolving to one registry item with byte-identical
            # regs are still two rows, and the exporter is not the place to decide one does not
            # count: PECKHAMS LAKE and NORBURY LAKE are different waters that merely share
            # "No powered boats"; BLACKWATER RIVER's "See West Road River" pointer is printed in
            # BOTH region 5 and region 7. Dropping either lost a real row silently. A row that is
            # genuinely redundant is for the CURATOR to judge, who can see it.
            # EVERY entry keeps the synopsis's own wording. This used to fall back to the
            # registry item's name for single-row entries, which is wrong twice over: for a
            # combined row it labelled the whole regulation "Chilliwack River"; and where
            # several differently-named rows resolve to items sharing one collective name it
            # erased the distinction entirely — INDATA, TCHENTLO, TSAYTA and CHUCHI LAKE all
            # became "Nation Lakes", HAYNES/HYDRAULIC/MINNOW became "McCulloch Reservoir".
            # The registry's name is carried alongside as `display_name`.
            name = m.water
            ctx = build_parse_context(registry[m.item_id], raw_regs=raw, entry_id=eid,
                                      region=region_num(row), row_index=m.index, name=name,
                                      symbols=tuple(row.get("symbols", [])),
                                      pages=pages,
                                      row_image=row.get("image") or "",
                                      review_hints=tuple((review_hints or {}).get(eid, ())),
                                      also_items=tuple(registry[i] for i in m.also if i in registry),
                                      row_mus=tuple(sorted(parse_reg_mus(row))))
            is_noreg = False

        if only_ids is not None and eid not in only_ids:
            skipped_existing.append(m.index)            # a targeted subset (repass / review slice)
            continue
        if skip_existing and eid in existing_ids and not force:
            skipped_existing.append(m.index)
            continue
        if only_changed and not force and eid in existing_regs \
                and io.printed_words(existing_regs[eid]) == io.printed_words(raw) \
                and existing_marks.get(eid) == io.row_marks(row.get("symbols")):
            skipped_existing.append(m.index)            # already parsed, the same words and marks -> keep progress
            continue
        pending.append((m.index, ctx))
        if is_noreg:
            no_registry_count += 1

    manifest_batches: list[dict] = []
    for b in range(0, len(pending), batch_size):
        chunk = pending[b:b + batch_size]
        bid = b // batch_size
        items = [_item_payload(idx, ctx) for (idx, ctx) in chunk]
        (batches_dir / f"batch_{bid:03d}.json").write_text(
            json.dumps({"batch": bid, "rows_digest": digest, "items": items}, ensure_ascii=False, indent=2),
            encoding="utf-8")
        (batches_dir / f"batch_{bid:03d}.prompt.txt").write_text(
            render_batch_prompt([ctx for (_, ctx) in chunk]), encoding="utf-8")
        manifest_batches.append({"id": bid, "count": len(chunk), "indices": [i for (i, _) in chunk]})

    # Drop responses/reviews that no longer describe the batch they are named after. TWO ways that
    # happens, and only the first used to be handled:
    #
    #   ORPHANED  — a batch id beyond the new count (a previous, larger export).
    #   RESTALED  — the id still exists but now holds DIFFERENT ROWS. Every resume does this: rows
    #               already ingested are skipped, everything after them shifts down a batch, and
    #               `batch_022.json` is now a different 30 waters. Dispatch skips a batch that has
    #               a response, so those rows are never parsed and nothing says so. An export
    #               rewrites every batch file it produces, so a response older than its own batch
    #               file cannot describe it — which also catches a response left by an earlier
    #               FORMAT era, the 22 prose-parser files that were silently ingested as catalogue.
    n = len(manifest_batches)
    dropped_orphan = dropped_stale = 0
    for sub, pat in (("responses", "batch_*.json"), ("reviews", "batch_*")):
        d = out_dir / sub
        if not d.exists():
            continue
        for f in d.glob(pat):
            mm = re.search(r"batch_(\d+)", f.name)
            if not mm:
                continue
            if int(mm.group(1)) >= n:
                f.unlink(); dropped_orphan += 1
                continue
            bf = batches_dir / f"batch_{int(mm.group(1)):03d}.json"
            if bf.exists() and f.stat().st_mtime < bf.stat().st_mtime:
                f.unlink(); dropped_stale += 1
    if dropped_orphan or dropped_stale:
        print(f"  dropped {dropped_orphan} orphaned + {dropped_stale} restaled response/review file(s) "
              f"— those batches will be re-parsed")

    manifest = {
        "created_at": datetime.now().isoformat(),
        "total_rows": len(rows),
        "rows_digest": digest,
        "batch_size": batch_size,
        "pending_count": len(pending),
        "no_registry_count": no_registry_count,
        "unmatched": unmatched,
        "skipped_existing": skipped_existing,
        "excluded_empty": excluded_empty,
        "batches": manifest_batches,
        "printed_twice": {eid: [rows[m.index].get("page") for m in ms] for eid, ms in sorted(twice.items())},
        "repass": repass,
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest


def findings_or_stop(out_dir: Path) -> dict[str, list]:
    """The reviews' findings, or a stop that names the reply that cannot be read and what to do about it (T1711)."""
    try:
        return io.read_review_findings(out_dir)
    except ValueError as e:
        sys.exit(f"export: a review names a row its batch does not have: {e}. Nothing was exported. Delete that file in "
                 f"{out_dir / 'reviews'} (its findings are lost; `run_parse.sh review` makes it again), then export again.")


def main() -> None:
    ap = argparse.ArgumentParser(description="Export matched synopsis rows into agent-parse batches.")
    ap.add_argument("--batch-size", type=int, default=30,
                    help="rows per batch (default 30 — balances per-call prompt overhead against resume "
                    "granularity if a run dies mid-batch)")
    ap.add_argument("--registry", help="registry.json (default: build output).")
    ap.add_argument("--overrides", help="matcher overrides JSON.")
    ap.add_argument("--entries-dir", help="catalogue region files dir (resume skip).")
    ap.add_argument("--out-dir", help="working dir (default: data/generated/regs/parse).")
    ap.add_argument("--rows", type=Path,
                    help="synopsis_raw_data.json to export (default: the extraction's, "
                    "CURATED.regulations.synopsis_raw_data) — a new book's extraction in a scratch dir (T239)")
    ap.add_argument("--force", action="store_true", help="re-export rows already in the catalogue.")
    ap.add_argument("--skip-existing", action="store_true",
                    help="drop rows already in the catalogue (CHANGES the batch layout — breaks "
                    "resume of a run in flight; only for a deliberate fresh export after curation)")
    ap.add_argument("--only-changed", action="store_true",
                    help="export ONLY entries whose regs or printed marks differ from the already-parsed entry. "
                    "Pair with `dispatch --force` on a fresh --out-dir.")
    ap.add_argument("--flagged", action="store_true",
                    help="REPASS: export ONLY the entries the review pass flagged high/medium, read "
                    "from the work dir's reviews/, with the findings passed to the re-parse as "
                    "hints. Pair with `dispatch --force`.")
    args = ap.parse_args()

    rows = load_synopsis_rows(args.rows)
    registry = load_registry(Path(args.registry) if args.registry else default_registry_path())
    default_ov = CURATED.regulations.book_name_links
    overrides = load_overrides(args.overrides or (default_ov if default_ov.exists() else None))
    out_dir = Path(args.out_dir) if args.out_dir else default_work_dir()
    entries_dir = Path(args.entries_dir) if args.entries_dir else io.entries_dir()
    existing_regs = load_existing_entry_regs(entries_dir)
    existing_marks = load_existing_entry_marks(entries_dir)
    existing = set(existing_regs)

    only_ids = review_hints = None
    stamp = datetime.now().isoformat() if args.flagged else ""
    left, current = io.repass_left(out_dir)

    def keep_repass(findings: dict, at: str, is_open: bool) -> None:
        io.atomic_write(out_dir / io.REPASS, json.dumps(
            {"created_at": at, "open": is_open, "findings": findings}, ensure_ascii=False, indent=1) + "\n")
    if args.flagged and left and current:
        digest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8")).get("rows_digest")
        if digest == compute_rows_digest(rows):
            print(f"RESUMING the repass that stopped: {len(left)} flagged entr(y/ies) have no answer yet, and their batches "
                  f"are still in {out_dir / 'batches'}. Nothing was exported again.")
            return
    if not args.flagged:
        # this export deletes the reviews, and the batches of a repass that stopped half way: every finding no repass has
        # acted on yet is kept for the next one
        left = {**left, **findings_or_stop(out_dir)}
        if left:
            keep_repass(left, "", True)
            print(f"  the review findings on {len(left)} entr(y/ies) that no repass has reached are kept in "
                  f"{out_dir / io.REPASS} (run_parse.sh repass takes them)")
    if args.flagged:
        # READ BEFORE EXPORTING. `export()` replaces the batches and deletes every review older
        # than them — the findings this repass exists to act on. They are joined to entry ids
        # here, while the batches they were written against still exist, and kept in
        # repass.json, which the export does not touch.
        # What an earlier repass had not reached when it stopped comes along (`io.repass_left`).
        review_hints = {**left, **findings_or_stop(out_dir)}
        if not review_hints:
            sys.exit(f"repass: no high/medium review findings in {out_dir / 'reviews'} — nothing "
                     f"to re-parse (run `run_parse.sh review` first). Nothing was exported.")
        only_ids = set(review_hints)
        keep_repass(review_hints, stamp, True)          # open until its batches and manifest are written

    manifest = export(rows, registry, out_dir, args.batch_size, overrides, existing, args.force,
                      skip_existing=args.skip_existing, only_changed=args.only_changed,
                      existing_regs=existing_regs, only_ids=only_ids, review_hints=review_hints, repass=stamp,
                      existing_marks=existing_marks)
    if args.flagged:
        keep_repass(review_hints, stamp, False)
    print(f"Exported {manifest['pending_count']} rows into {len(manifest['batches'])} batch(es) -> {out_dir/'batches'}")
    print(f"  of those, no-registry (content-only, flagged): {manifest['no_registry_count']}")
    print(f"  held-back rows also parsed (no-registry): {len(manifest['unmatched'])}  "
          f"empty-regs skipped: {len(manifest['excluded_empty'])}")
    for eid, on in manifest["printed_twice"].items():
        print(f"  printed more than once, exported once: {eid} (pages {', '.join(map(str, on))})")
    if manifest["skipped_existing"]:
        why = ("review-flagged only" if args.flagged else
               "unchanged (already parsed)" if args.only_changed else "already in the catalogue")
        print(f"  dropped {len(manifest['skipped_existing'])} row(s) — {why}")
    if args.flagged:
        print(f"  repass: {len(only_ids)} flagged entr(y/ies) requested; {manifest['pending_count']} exported")
        if manifest["pending_count"] < len(only_ids):
            print("    ⚠ some flagged entries did not map to a current row (id drift / superseded) "
                  "— not re-parsed")
    print("  (already-parsed batches are skipped at the parse step, not here)")
    print(f"  manifest: {out_dir/'manifest.json'}")


if __name__ == "__main__":
    main()
