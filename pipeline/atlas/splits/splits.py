"""Load splits.json, resolve anchors, and write back splits.resolved.json (04).

Authored splits live in a curated splits.json (schema: the SplitDef fields consumed by `_from_dict`).
Resolution (anchor -> route measure per targeted BLK) happens in the `sections` step, after
the topology graph exists; `resolve_splits` uses anchors.py and is a stub until then.
`load_split_defs` is implemented so the schema is validated at authoring time.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from pipeline.common.models import AnchorType, BlkChain, SplitDef, SplitPoint

#: Words a split label may not START with: they open a phrase ("within 100 m downstream of the falls
#: ...", "in Moricetown Canyon or within ...", "signs about 2 km ..."), not a place.
_LEAD_FRAGMENT = frozenset({"within", "in", "or", "and", "of", "to", "from", "at", "about",
                            "approximately", "approx", "near", "its", "situated", "located"})
#: ... nor END with (a phrase cut off mid-way: "in Moricetown Canyon or within").
_TAIL_FRAGMENT = _LEAD_FRAGMENT | {"the", "a"}
#: Words that name no place on their own: with nothing else outside the parentheses the label is a
#: bare distance or a bare sign ("within (100 m downstream)", "boundary sign (5000 m downstream)",
#: "th (750 m upstream)", "point").
_NO_PLACE = _TAIL_FRAGMENT | {"upstream", "downstream", "above", "below", "m", "km", "sign", "signs",
                              "boundary", "fishing", "point", "th", "u/s", "d/s"}


def label_problem(label: str) -> str:
    """Why a split's `label` is not a place name, or "" when it is.

    THE LABEL IS WHAT THE PARSER MATCHES. A rule's `extents.splits` is chosen from a menu that shows
    each cut-point by its label (`parse_context.render_boundary_menu`), so a label cut out of the
    regulation's phrase — "within (100 m downstream)" for "within 100 m downstream of the falls
    situated approximately 4.5 km upstream of Wakeman River" — names nothing the parser can match the
    text against. Wahpeeto Creek's closure was held undrawn for exactly that (owner 2026-10-26); 22
    curated labels had the defect. A label must name the place: "100 m below the falls (4.5 km above
    Wakeman River)"."""
    text = re.sub(r"\([^)]*\)", " ", label or "").strip(" ,;:-")
    words = re.findall(r"[A-Za-z][A-Za-z'&./]*|\d+(?:\.\d+)?", text)
    if not words:
        return "names no place (nothing outside its parentheses)"
    if words[0].lower() in _LEAD_FRAGMENT:
        return f"is a phrase fragment (starts with {words[0]!r})"
    if words[-1].lower() in _TAIL_FRAGMENT:
        return f"is a phrase fragment (ends with {words[-1]!r})"
    if re.search(r"\b(Lake|River|Creek|Falls|Bridge|Dam)\s+to\b", text):
        return "is a reach ('X to Y'), not a place"
    if not any(w.lower() not in _NO_PLACE and not w[0].isdigit() and len(w) > 2 for w in words):
        return "names no place (only distances, directions or sign words)"
    return ""


def _norm_target(applies: dict | None) -> dict:
    """An ``applies_to`` block -> a flat {gnis_id|blk|wsc} target for SplitDef.from_dict.

    A waterbody the synopsis regulates as one water may span several named rivers
    (``gnis_ids: [8634, 3062, 29662]`` = Chilliwack + Vedder + Vedder Canal). An inherited target
    resolves to the FIRST, which is the primary water and the one nearly every split sits on. A split
    that belongs to a different member must say so in its OWN ``applies_to`` — being explicit is what
    makes it resolvable, because a cut on the wrong member can silently land on that blk's mouth
    (a natural end, i.e. no cut at all). See the Vedder Crossing Bridge split, which names the Vedder
    and anchors on the confluence where the Chilliwack meets it."""
    applies = applies or {}
    tgt = {}
    for k in ("gnis_id", "blk", "wsc"):
        if applies.get(k):
            tgt[k] = applies[k]
    if not tgt and applies.get("gnis_ids"):
        tgt["gnis_id"] = applies["gnis_ids"][0]        # primary water; others name themselves
    return tgt


def applies_keys(at: dict | None) -> set[str]:
    """The registry ref_ids a splits.json `applies_to` names (gnis_id / gnis_ids / wsc / blk; a wsc
    TRIMMED, as registry ref_ids store it)."""
    from pipeline.common.utils.wsc import trim_wsc
    at = at or {}
    keys: set[str] = set()
    if at.get("gnis_id") is not None:
        keys.add(f"gnis:{at['gnis_id']}")
    for g in (at.get("gnis_ids") or []):
        keys.add(f"gnis:{g}")
    if at.get("wsc"):
        keys.add(f"wsc:{trim_wsc(str(at['wsc']))}")
    if at.get("blk"):
        keys.add(f"blk:{at['blk']}")
    return keys


def splits_on(data: dict, refs: set[str]) -> list[dict]:
    """THE ONE ANSWER TO "which authored splits are on this water": every splits.json split whose
    target — its waterbody's `applies_to` together with its own — names one of `refs` (an item's
    ref_ids). Read by the review app's split picker and by the review fingerprint, so the two can
    never disagree about which cuts a water carries.

    A split's own `applies_to` counts beside its waterbody's: four waterbodies (Atnarko/Bella
    Coola, Skeena/Kispiox, Lynn Creek, Whiteswan) carry `applies_to: null` and put it on each
    split."""
    out: list[dict] = []
    for wb in data.get("waterbodies", []):
        wb_keys = applies_keys(wb.get("applies_to"))
        for sp in wb.get("splits", []):
            if isinstance(sp, dict) and (wb_keys | applies_keys(sp.get("applies_to"))) & refs:
                out.append(sp)
    return out


#: A split's fields that do not move it: display and notes — and, as in its anchor, every
#: `_`-prefixed key (`_note`, `_coord`, `_offset_m`: annotations no builder reads). Everything else
#: (anchor, kind, the authored offsets, proximity, its own target) is the cut.
SPLIT_NOT_ANCHOR = frozenset({"id", "label", "note", "confidence"})
#: THE ATLAS'S RECORD OF THE CUTS IT WAS BUILT FROM (T133): {split id: `anchor_digest`} for every
#: split of the splits.json the build read, written beside `splits.resolved.json`. The review tool
#: compares it with splits.json now: a split added or moved since reads "awaiting build".
ANCHORS_FILE = "split_anchors.json"


def split_index(data: dict | None) -> dict[str, dict]:
    """split id -> the split, carrying its waterbody's `applies_to` (`_waterbody_applies_to`)
    beside its own — what `split_anchor` reads."""
    idx = {}
    for wb in (data or {}).get("waterbodies", []):
        for sp in wb.get("splits", []):
            if isinstance(sp, dict) and sp.get("id"):
                idx[sp["id"]] = dict(sp, _waterbody_applies_to=wb.get("applies_to"))
    return idx


def split_anchor(split: dict) -> dict:
    """A split's CANONICAL ANCHOR: every field that decides where the cut is (anchor, kind,
    authored offset, proximity, its target — its own `applies_to` or its waterbody's), and none
    that only names or annotates it. `split` as `split_index` gives it."""
    out = {k: v for k, v in split.items() if k not in SPLIT_NOT_ANCHOR
           and not str(k).startswith("_")}
    out["anchor"] = {k: v for k, v in (split.get("anchor") or {}).items()
                     if not str(k).startswith("_")}
    out["applies_to"] = sorted(applies_keys(split.get("applies_to"))
                               or applies_keys(split.get("_waterbody_applies_to")))
    return out


def anchor_digest(split: dict) -> str:
    """THE ONE DIGEST OF WHERE A CUT IS: SHA-256 (16 hex) of `split_anchor` as sorted-key compact
    JSON. The review fingerprint holds it (`binding`), the atlas records it (`ANCHORS_FILE`)."""
    import hashlib
    blob = json.dumps(split_anchor(split), sort_keys=True, ensure_ascii=False,
                      separators=(",", ":"), default=str)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:16]


def anchor_digests(data: dict | None) -> dict[str, str]:
    """split id -> `anchor_digest`, for every split of a splits.json document."""
    return {sid: anchor_digest(sp) for sid, sp in sorted(split_index(data).items())}


def write_anchor_record(data: dict | None, out_dir) -> Path:
    """Write `ANCHORS_FILE` into a build directory: the anchors of the splits.json document this
    build read (`data`, read when the build loaded its splits — not re-read at the end, where an
    edit made during the build would be recorded as built). None (`--no-splits`) records none."""
    p = Path(out_dir) / ANCHORS_FILE
    p.write_text(json.dumps(anchor_digests(data), indent=1, sort_keys=True) + "\n", encoding="utf-8")
    return p


def read_anchor_record(build_dir) -> dict[str, str] | None:
    """The anchors a built atlas recorded (`ANCHORS_FILE`), or None for an atlas built before the
    record existed — which can still say which split IDS it holds (`splits.resolved.json`), not
    whether one moved. The caller says which of the two it could check."""
    p = Path(build_dir) / ANCHORS_FILE
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def _flatten_waterbodies(data: dict) -> tuple[list[dict], list[tuple[str, str]]]:
    """By-waterbody shape -> flat split dicts. Each split's target is its own ``applies_to`` if it
    has one, else the waterbody's ``applies_to``. Both use the same shape (gnis_id/blk/wsc/gnis_ids).
    Returns (flat_dicts, untargeted[(waterbody, split_id)]) — splits that resolve to NO target
    (waterbody applies_to is null and the split has none of its own)."""
    flat: list[dict] = []
    untargeted: list[tuple[str, str]] = []
    for wb in data.get("waterbodies", []):
        wb_tgt = _norm_target(wb.get("applies_to"))
        for s in wb.get("splits", []):
            if not isinstance(s, dict) or not s.get("id"):
                raise ValueError(f"splits.json validation: a split of {wb.get('name', '?')!r} has no `id`: {str(s)[:120]}")
            d = dict(s)
            tgt = _norm_target(s.get("applies_to")) or wb_tgt   # per-split override wins
            if not tgt:
                untargeted.append((wb.get("name", "?"), s["id"]))
            d.pop("applies_to", None)
            d.update(tgt)                                        # flat target for SplitDef.from_dict
            d["entry"] = str(wb.get("name") or "")
            flat.append(d)
    return flat, untargeted


def load_split_defs(path: str) -> list[SplitDef]:
    """Parse + validate a splits.json in the by-waterbody shape ({"waterbodies": [...]}).

    ONE SHAPE. The old flat shape ({"splits": [...]} / a bare list, each split carrying its own
    blk/wsc/gnis_id) is REFUSED, not read: the curated file has not used it since the move to
    waterbodies, and a second accepted shape is a second place a target can hide. Fails loud on
    a split with no resolvable target."""
    data = json.loads(Path(path).read_text())
    if not isinstance(data, dict) or "waterbodies" not in data:
        got = "a list" if isinstance(data, list) else f"keys {sorted(data)[:6]}" \
            if isinstance(data, dict) else type(data).__name__
        raise ValueError(
            f"{path}: splits must be the by-waterbody shape {{\"waterbodies\": [...]}}, got {got} — "
            "the flat {\"splits\": [...]} shape is retired; put each split under a waterbody and "
            "its target in `applies_to`")
    entries, untargeted = _flatten_waterbodies(data)
    tidal = [e["id"] for e in entries if "tidal" in e]
    if tidal:                                # T326: which cut is tidal lives in waters/tidal.json only
        raise ValueError(f"splits.json validation: `tidal` on {', '.join(tidal[:12])} — a tidal limit is a row of "
                         "waters/tidal.json (limit `split`), never a flag on the cut (T326)")
    bad_labels = [(e["id"], e.get("label", ""), why) for e in entries
                  if e.get("label") and (why := label_problem(e["label"]))]
    if bad_labels:                           # the parser cannot match a cut whose label names no place
        raise ValueError(
            "splits.json validation: split label(s) that name no place (`label_problem`) — name the "
            "place, e.g. \"100 m below the falls (4.5 km above Wakeman River)\": "
            + "; ".join(f"{sid} {lbl!r} {why}" for sid, lbl, why in bad_labels[:12]))
    if untargeted:                          # a null-applies_to waterbody whose split has no own target
        raise ValueError(
            "splits.json validation: split(s) with no resolvable target (waterbody applies_to is "
            "null and the split has no applies_to of its own): "
            + ", ".join(f"{wb}:{sid}" for wb, sid in untargeted[:12]))
    defs: list[SplitDef] = []
    skipped: list[tuple[str, str]] = []
    for e in entries:
        try:
            defs.append(SplitDef.from_dict(e))
        except ValueError as exc:
            skipped.append((e["id"], str(exc)))
    if skipped:
        # Say WHY, per split, and STOP. A skipped cut was only warned about, and it never reached the "could not
        # place" list the promote gate reads, so a typo in one cut built an atlas without it. Six curated cuts once
        # vanished from a full build this way.
        raise ValueError(f"splits.json validation: {len(skipped)} split(s) cannot be read, fix each and rebuild:\n"
                         + "\n".join(f"    - {i}: {why}" for i, why in skipped))
    ids = [d.id for d in defs]
    dupes = {i for i in ids if ids.count(i) > 1}
    if dupes:
        raise ValueError(f"duplicate split ids: {sorted(dupes)}")
    return defs


def resolve_splits(defs: list[SplitDef], chains: list[BlkChain],
                   mu_polys: dict | None = None) -> list[SplitPoint]:
    """Resolve each SplitDef to SplitPoint(s) via anchors.py (geometry only, before the graph)."""
    from pipeline.atlas.splits.anchors import resolve_split_defs
    return resolve_split_defs(defs, chains, mu_polys=mu_polys)


#: The keys of a `splits.resolved.json` row, in the order the file carries them. One order for
#: the build (`write_resolved`) and for the sidecars migration (`pipeline.atlas.sidecars`), so a
#: migrated file is byte-equal to the one a fresh build writes.
RESOLVED_KEYS = ("split_id", "blk", "route_measure", "label", "anchor_type", "offset_m",
                 "source", "anchor_offset_m", "anchor_offset_dir", "picked_up", "concern", "confidence")


def order_resolved(row: dict) -> dict:
    """`row` with its keys in `RESOLVED_KEYS` order (a key the file does not know is refused)."""
    unknown = sorted(set(row) - set(RESOLVED_KEYS))
    if unknown:
        raise ValueError(f"splits.resolved.json row {row.get('split_id')!r} carries {unknown}")
    return {k: row[k] for k in RESOLVED_KEYS if k in row}


def dump_resolved(rows: list[dict]) -> str:
    """The file's text for `rows` — the one serialisation (`write_resolved` and the sidecars)."""
    return json.dumps([order_resolved(r) for r in rows], indent=2)


def write_resolved(points: list[SplitPoint], path: str) -> None:
    """Write resolved SplitPoints to a reviewable JSON sidecar (splits.resolved.json).
    Surfaces ``concern``/``picked_up`` so ambiguous or deduped splits are never silent."""
    rows = []
    for p in points:
        row = {"split_id": p.split_id, "blk": p.blk, "route_measure": round(p.route_measure, 2),
               "label": p.label, "anchor_type": p.anchor_type.value}
        if getattr(p, "offset_m", 0.0):
            row["offset_m"] = round(p.offset_m, 1)
        if getattr(p, "source", ""):
            row["source"] = p.source
        if getattr(p, "anchor_offset_m", 0.0):
            row["anchor_offset_m"] = round(p.anchor_offset_m, 1)
            row["anchor_offset_dir"] = p.anchor_offset_dir
        if getattr(p, "picked_up", False):
            row["picked_up"] = True
        if getattr(p, "concern", ""):
            row["concern"] = p.concern
        if getattr(p, "confidence", "high") != "high":       # T207: absent == high
            row["confidence"] = p.confidence
        rows.append(row)
    Path(path).write_text(dump_resolved(rows))


#: THE CUTS THE BUILD COULD NOT PLACE (T743, the Seton cut, 2026-11-15): every split def that resolved to no point,
#: {split_id, anchor_type, source (curated | gauge), reason}, and every one with a failed point (`not_made`), written by the atlas build beside `splits.resolved.json`
#: (`[]` when none). A cut that drops is never silent: the build prints each one and `pipeline.atlas.promote` refuses a
#: candidate holding an authored one no accepted call covers (`--accept-unplaced-cuts` after reading the list).
UNPLACED_FILE = "split_unplaced.json"


#: Why a resolved point made no boundary, as the build measures it on its own graph (`why_missed`).
LINE_NOT_IN_ATLAS = "line_not_in_atlas"     # the graph holds no piece of that blue line
NO_PIECE_THERE = "no_piece_there"           # it holds the line, but no piece there: a lake, or a part left out
ON_A_PIECE = "on_a_piece"                   # a piece runs through the point: the cut should have been made
WHY = (LINE_NOT_IN_ATLAS, NO_PIECE_THERE, ON_A_PIECE)


def why_missed(graph, p: SplitPoint) -> str:
    """Which `WHY` holds at a point the graph has no boundary for."""
    from pipeline.atlas.splits import graph_index
    pieces = [graph.nodes[n] for n in graph_index.stream_nids_by_blk(graph).get(p.blk, ())]
    if not pieces:
        return LINE_NOT_IN_ATLAS
    return ON_A_PIECE if any(n.down_m < p.route_measure < n.up_m for n in pieces) else NO_PIECE_THERE


def not_made(missed: list[SplitPoint], applied: list[SplitPoint], graph) -> list[dict]:
    """`UNPLACED_FILE` rows for the split defs with a point that resolved and has no boundary on the graph (`missed`,
    `sectionizer.split_graph_at`): EVERY such def, with each failed point and why (`points`). `placed` says whether the
    def stands on another of its lines; `atlas.promote` refuses it either way unless each point is an accepted one
    (`missed_point_calls`)."""
    stands = {p.split_id for p in applied}
    at: dict[str, list[SplitPoint]] = {}
    for p in missed:
        at.setdefault(p.split_id, []).append(p)
    return [{"split_id": sid, "anchor_type": ps[0].anchor_type.value, "source": "gauge" if ps[0].anchor_type is AnchorType.gauge else "curated",
             "placed": sid in stands,
             "points": [{"blk": p.blk, "at_m": round(p.route_measure, 1), "why": why_missed(graph, p)} for p in ps],
             "reason": ("placed on another line, but no boundary could be cut at every point: " if sid in stands else
                        "resolved, but no boundary could be cut there (inside a lake, past the line's end, or on an id "
                        "already taken): ") + ", ".join(f"blk {p.blk} at {p.route_measure:.0f} m" for p in ps)}
            for sid, ps in sorted(at.items())]


def write_unplaced(rows: list[dict], out_dir, log=print) -> None:
    """Print and write the unplaced split defs (`UNPLACED_FILE`)."""
    import json as _json
    from pathlib import Path as _Path
    rows = sorted(rows, key=lambda r: (r["source"], r["split_id"]))
    cur = [r for r in rows if r["source"] != "gauge"]
    if rows:
        log(f"  ** {len(cur)} curated cut(s) and {len(rows) - len(cur)} gauge cut(s) could NOT be placed at every point "
            f"-> {UNPLACED_FILE}:")
        for r in rows[:40]:
            log(f"      [{r['source']}/{r['anchor_type']}] {r['split_id']}: {r['reason']}")
    else:
        log(f"  every split def placed (no row in {UNPLACED_FILE})")
    d = _Path(out_dir)
    d.mkdir(parents=True, exist_ok=True)
    (d / UNPLACED_FILE).write_text(_json.dumps(rows, indent=1) + "\n", encoding="utf-8")


def read_unplaced(build_dir) -> list[dict]:
    """The unplaced split defs an atlas build recorded. Raises when the build has no record (built before T743's
    report, or not by the atlas build): "none recorded" is not "none"."""
    import json as _json
    from pathlib import Path as _Path
    p = _Path(build_dir) / UNPLACED_FILE
    if not p.exists():
        raise FileNotFoundError(f"{p}: no record of the cuts this atlas could not place (built before T743's report) — "
                                "rebuild it (python -m pipeline build --atlas)")
    return _json.loads(p.read_text(encoding="utf-8"))
