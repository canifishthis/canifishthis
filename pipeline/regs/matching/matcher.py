"""Match a synopsis row to a registry item — the bridge the batch exporter needs to build a row's
constrained parse context, and the first half of Goal 2 (reg → features).

Overrides are the hand-curated truth (archive schema: a LIST of override objects, each with a
`criteria` {name_verbatim, region, mus} and typed FWA ids — gnis_ids / waterbody_keys /
fwa_watershed_codes / blue_line_keys — plus notes / skip / variant_of / admin targets). They are
NEVER deleted and NEVER silently fall back to name matching.

Strategy (conservative — a wrong match is worse than no match):
  1. Override wins. Match the row's water name to an override (region/MU-scoped). Then:
       - `skip`            -> the row is intentionally dropped (in-season correction, not-found, …).
       - typed ids         -> resolve each against the registry's `id_index` (ref_id -> item_id(s), built
                              from every item's `ref_ids`). Any that hit a NAMED item -> `override`
                              match. Ids that hit NOTHING (a nameless oxbow channel by wsc, an unnamed
                              lake by wbk, an admin/area target, a poly/fid needing an FWA lookup) are
                              carried as `unresolved_ids` for the RESOLVER (Goal 2), which has the full
                              graph — the matcher never guesses them by name.
       - variant_of        -> resolve the curator's CORRECTED name (a legit name lookup of the right
                              name, not a fallback to the wrong one).
  2. Else name matching: index the registry by normalized name + variants (already baked in from the
     graph's name_tuples) and look up the row's water name.
  3. One hit -> matched. Several -> disambiguate by MU (item.mus ∩ row.mus), else region number. Still
     several, or none -> UNMATCHED (reported, hand-curated), never guessed.

Name normalization is THE name key (`pipeline.common.names.key`: diacritics folded, apostrophes deleted,
punctuation to spaces) of the name with its parentheticals dropped, so the synopsis spelling and the FWA
gazetteer spelling compare equal. It KEEPS the Lake/Creek/River type word.
"""

from __future__ import annotations

import json
import logging
import re
import sys
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from pipeline.common.models import RegistryItem
from pipeline.common.names import drop_notes, key
from pipeline.common.registry_kinds import is_water
from pipeline.common.utils.wsc import trim_wsc

_log = logging.getLogger(__name__)

_MU_RE = re.compile(r"\b(\d+)\s*-\s*(\d+)\b")


@dataclass(frozen=True)
class MatchResult:
    index: int
    water: str
    item_id: str | None
    status: str                     # matched | override | ambiguous | unmatched | skip | feature_pin
    reason: str = ""
    candidates: tuple[str, ...] = ()
    also: tuple[str, ...] = ()      # extra NAMED item_ids for a combined-entry override
    via: str = ""                   # override | override_alias | override_skip | override_feature |
                                    # name | name_alias
    unresolved_ids: tuple[str, ...] = ()   # curated typed ids with NO named registry item -> the
                                           # resolver binds these to graph sections (nameless features)
    admin_targets: tuple[str, ...] = ()    # curated admin/area targets (parks/WMA/zones) -> resolver


def _norm(s: str) -> str:
    """THE name key (`pipeline.common.names.key`) of the name with every "(...)" span removed — a
    mid-name "(Nanaimo)"/"(Extension)" qualifier the registry's spelling does not carry; the
    LAKE/CREEK type word stays."""
    return key(drop_notes(s))


def _norm_keep(s: str) -> str:
    """`_norm`, except the "(...)" span STAYS: exactly `names.key`. Only the qualifier discriminator uses this.

    `_norm` drops parentheticals on purpose: most are a mid-name aside ("(Nanaimo)") that the
    registry's own spelling does not carry, and keeping them would miss every ordinary match. But
    a few parentheticals are not an aside — they are the ONLY thing telling two waters apart, and
    for those the stripped name is not a key at all. See `_pick_override`.
    """
    return key(s)


def parse_reg_mus(row: dict) -> set[str]:
    """The MUs a synopsis row applies to, from its `mu` field (a string or list, e.g. '1-5' / ['1-5','1-6'])."""
    mu = row.get("mu")
    parts = mu if isinstance(mu, list) else [mu]
    out: set[str] = set()
    for p in parts:
        for a, b in _MU_RE.findall(str(p or "")):
            out.add(f"{a}-{b}")
    return out


def region_num(row: dict) -> str:
    """The management region number from the row's region string ('REGION 1 - ...') or its MU ('1-2')."""
    m = re.search(r"\b(\d+)\b", str(row.get("region") or ""))
    if m:
        return m.group(1)
    for a, _ in _MU_RE.findall(str(row.get("mu") or "")):
        return a
    return ""


def build_name_index(registry: dict[str, RegistryItem]) -> dict[str, list[str]]:
    """normalized name/variant -> [item_id]. Areas are skipped (never a name-match target for a row)."""
    idx: dict[str, list[str]] = {}
    for it in registry.values():
        if not is_water(it):
            continue
        for n in {it.name, *it.variants}:
            key = _norm(n)
            if key:
                idx.setdefault(key, [])
                if it.id not in idx[key]:
                    idx[key].append(it.id)
    return idx


#: Item kinds drawn as a POLYGON keyed by waterbody key (`WATERBODY_KINDS`). A gnis such an item
#: carries is one of the polygon's own gazetted names, so it may fan out — see `build_id_index`.
_POLYGON_KINDS = frozenset({"lake", "wetland"})


def build_id_index(registry: dict[str, RegistryItem]) -> dict[str, tuple[str, ...]]:
    """ref_id (gnis:/wbk:/wsc:/blk:) -> the item_id(s) it resolves to, from every item's `ref_ids`.
    The bridge that lets a curated typed-id override resolve to whatever registry item(s) now carry
    that FWA id (incl. a lake's GNIS_ID_1/2/3). Every value is a non-empty tuple in registry order;
    the first is the `item_id` a match reports, the rest its `also`.

    1. SELF-IDENTITY WINS. A ref is NOT unique: every side channel that inherited the mainstem's name
       also carries the mainstem's gnis on its name tuples, so `gnis:39325` (the Fraser) appears in
       the ref_ids of all 15 Fraser-channel items. Plain first-writer-wins handed `gnis:39325` to
       whichever item happened to be built first — Annacis Channel, ONE section — so the Fraser
       overrides pinned the whole river onto a side channel. The item whose OWN id is that ref is
       always the right answer, so it is claimed up front and nothing else gets it (5 rivers were
       misdirected this way: Fraser, Stave, Columbia, Pitt, Nelson Slough).

    2. A REF NO ITEM OWNS, CARRIED ONLY BY LAKE/WETLAND ITEMS, RESOLVES TO EVERY ONE OF THEM. Lake
       items are keyed by wbk, so a lake's gnis is never an item id, and a lake FWA draws as several
       polygons gives each polygon the same gnis. First-writer-wins kept one: the MU 2-8 Twin Lakes
       closure pins `gnis:30212`, both polygons carry it, and it reached only one of them (owner
       2026-10-22; 15 multi-polygon catalogue entries the same way). The registry stores no
       per-gnis provenance, so "the polygon's own gnis" is told from registry facts:
         - kind: only a POLYGON item (lake/wetland). Side-channel inheritance — the case rule 1
           exists for — is a stream-node naming step and never puts a gnis on a lake.
         - not owned: a lake's gnis that IS an item id belongs to that item (a through-river's gnis
           hung on the lake as GNIS_NAME_2 answers to the river's gnis-keyed item), so rule 1
           already claimed it and it never fans out.
         - every carrier a polygon: if any stream (or area) also carries the ref, the gnis is a
           stream's name the lake borrowed, and today's single answer stands.
       What is left is a gnis on a polygon's own gazetted name tuples (GNIS_ID_1/2/3, the registry
       build's `own_gnis`). That includes a GROUP name gazetted on each member — Cameron Lakes on
       the two North Cameron Lake polygons, Nechako Reservoir on Ootsa/Tahtsa — and binding the
       group name to every member is what the gazetteer says it names.

    3. Otherwise first writer (a stream ref no item owns keeps today's one-item answer)."""
    idx: dict[str, tuple[str, ...]] = {iid: (iid,) for iid, it in registry.items() if is_water(it)}
    carriers: dict[str, list[str]] = {}
    for iid, it in registry.items():
        for r in it.ref_ids:
            carriers.setdefault(r, []).append(iid)
    for r, ids in carriers.items():
        if r in idx:
            continue                                              # 1. self-identity
        if all(registry[i].kind in _POLYGON_KINDS for i in ids):
            idx[r] = tuple(ids)                                   # 2. every polygon carrying it
        else:
            idx[r] = (ids[0],)                                    # 3. first writer
    return idx


def _item_region_nums(it: RegistryItem) -> set[str]:
    return {m.split("-")[0] for m in it.mus if m}


def _item_mus(it: RegistryItem) -> set[str]:
    return {m for m in it.mus if m}


def load_overrides(path: str | Path | None, *, source: str = "") -> list[dict]:
    """Load the archive-schema overrides (a LIST of override objects). Returns [] if no path/file.

    An entry may declare `"source": "dfo"` to say it answers a question only the DFO SALMON matcher
    asks. Those are EXCLUDED by default — every provincial caller (batch_exporter, reach.covered, the
    matcher CLI) gets the safe set without having to know the field exists — and included only when a
    caller passes `source="dfo"`.

    The alternative was scoping a DFO answer by region so it could not reach a provincial row, and
    that only works while the name happens to be unique in the region. It is not always: Region 5 has
    FIVE gazetted Long Lakes, so a region-scoped "LONG LAKE" entry would bind any future Region-5
    Long Lake row to the Smith Inlet one. The tag says who is asking instead of guessing from scope.
    """
    if not path:
        return []
    p = Path(path)
    if not p.exists():
        return []
    data = json.loads(p.read_text(encoding="utf-8"))
    rows = data if isinstance(data, list) else data.get("overrides", [])
    return [e for e in rows if (e.get("source") or "") in ("", source)]


def build_override_index(overrides: list[dict]) -> dict[str, list[dict]]:
    """normalized name_verbatim -> [override entry]. Several entries can share a name (per region/MU)."""
    idx: dict[str, list[dict]] = defaultdict(list)
    for e in overrides:
        nm = _norm((e.get("criteria") or {}).get("name_verbatim", ""))
        if nm:
            idx[nm].append(e)
    return idx


def _pick_override(entries: list[dict], rn: str, row_mus: set[str], water: str = "") -> dict | None:
    """The override entry best matching this row.
    qualifier > MU overlap in the row's own region > MU overlap > region match > catch-all.

    An override only applies when it POSITIVELY matches the row: a `qualifier` hit (5), MU overlap
    with the region agreeing too (4), MU overlap alone (3), region match (2), or an intentional
    catch-all with no region/MU scope (1). A scoped override whose region AND MUs both conflict with
    the row (0) is a DIFFERENT water — never apply it (that bound Region-1 'White River' to the
    Region-4 'White River (see also …)' override before this guard).

    MU OVERLAP ALONE IS STILL A MATCH, because the book prints some waters in two regional chapters
    under the same MU: MU 6-1 lakes appear in both Region 5 and Region 6, and one override (either
    region's) serves both rows — CHIPMUNK and TOMS LAKE work that way. But when BOTH chapters have an
    override for the name, the one scoped to the row's own region is the more specific answer. It
    used to tie at 3 and the first in the file won, so the Region-5 "duplicate — ignore this copy"
    placeholders for BASALT, GATCHO, NAGLICO and PETTRY LAKE also swallowed the Region-6 rows they
    said were the covered ones, and neither copy bound.

    `criteria.qualifier` IS THE TIEBREAKER OF LAST RESORT, and exists because region and MU are not
    always enough. Region 5 prints two lakes named BIG LAKE and two named BLUE LAKE, and in each pair
    BOTH sit in MU 5-2 — so the MU gate narrows correctly, to two, and every rung below it is blind.
    The book does separate them, in the only place it can: a parenthetical naming where the lake is.

        BIG LAKE (approx. 10 km west of 100 Mile House)
        BIG LAKE (approx. 30 km west of Likely)

    `_norm` strips that span, so it cannot reach the index — which is why the name key stays stripped
    (every ordinary match depends on it) and the qualifier is checked against the UNSTRIPPED name here
    instead. A qualifier is a substring test, so an override carries the distinguishing words and not
    the book's full wording, which drifts between editions.

    An override that DECLARES a qualifier and does not match scores 0. That is the whole point: without
    it, the 100 Mile House override would still win the Likely row on MU overlap, which is the failure
    this is here to stop.
    """
    hay = _norm_keep(water)
    best, best_score = None, 0
    for e in entries:
        c = e.get("criteria") or {}
        want = _norm_keep(str(c.get("qualifier", "")))
        if want and want not in hay:
            continue                                   # declared a qualifier and missed it: not this water
        emus = set(c.get("mus", []))
        ereg = re.search(r"\d+", str(c.get("region", "")))
        ereg = ereg.group(0) if ereg else ""
        if want:
            score = 5
        elif emus and emus & row_mus:
            score = 4 if (ereg and ereg == rn) else 3
        elif ereg and ereg == rn:
            score = 2
        elif not emus and not ereg:
            score = 1
        else:
            score = 0
        if score > best_score:
            best, best_score = e, score
    return best if best_score >= 1 else None


def override_typed_ids(e: dict) -> list[str]:
    """The prefixed FWA ids an override pins (gnis:/wbk:/wsc:/blk:), wsc trimmed to its stable head.
    Poly/fid/ungazetted ids need an FWA lookup and are left to the resolver (not returned here)."""
    ids: list[str] = []
    for g in e.get("gnis_ids", []):
        ids.append(f"gnis:{g}")
    for w in e.get("waterbody_keys", []):
        ids.append(f"wbk:{w}")
    for c in e.get("fwa_watershed_codes", []):
        ids.append(f"wsc:{trim_wsc(str(c))}")
    for b in e.get("blue_line_keys", []):
        ids.append(f"blk:{b}")
    return ids


def override_id_gaps(overrides: list[dict], registry: dict[str, RegistryItem], id_index=None) -> list[dict]:
    """T546 item 7: EVERY CURATED OVERRIDE ID THE REGISTRY DOES NOT HAVE — the one consumer of what `match_row`
    puts in `unresolved_ids` (the "resolver" that was to bind them was never built). One row per override with a
    typed id no registry item carries: `{name, mu, unresolved, resolved}`. `resolved > 0` is a PARTIAL override:
    the row binds the ids that resolved and the rest drop with nothing said (OKANAGAN RIVER OXBOWS, 26 wsc
    channels). `resolved == 0` is a feature pin: the row is unmatched, which the matcher already says."""
    idx = build_id_index(registry) if id_index is None else id_index
    out: list[dict] = []
    for e in overrides:
        if e.get("skip"):
            continue
        typed = override_typed_ids(e)
        gone = [t for t in typed if not idx.get(t)]
        if gone:
            c = e.get("criteria") or {}
            out.append({"name": c.get("name_verbatim") or "", "mu": list(c.get("mus") or ()),
                        "unresolved": gone, "resolved": len(typed) - len(gone)})
    return sorted(out, key=lambda x: (x["name"], x["mu"]))


def _name_resolve(index: int, water: str, lookup: str, via: str, registry, name_index, rn, row_mus) -> MatchResult:
    cands = list(name_index.get(lookup, []))
    if not cands:
        return MatchResult(index, water, None, "unmatched", "no name/variant match", via=via)

    # MU gate (strict): when the reg row names MU(s), a candidate is only a real match if its own MUs
    # share one of them. If EVERY same-named candidate has MUs and none intersect the reg's MU, it's a
    # DIFFERENT water — never guess by region; leave it unmatched so a curator override binds it (e.g.
    # a stream tagged 1-1/1-2/1-3 can't satisfy a reg that names 1-5). Untagged candidates (empty MU
    # column) can't be checked; they're only kept when no MU-conflicting sibling exists, so a lone
    # untagged water still matches. (Haida Gwaii waters printed in Region 1 match by real overlap here
    # because their MU column literally holds their 6-xx MUs.)
    how = ""
    if row_mus:
        overlap = [c for c in cands if _item_mus(registry[c]) & row_mus]
        if overlap:
            cands, how = overlap, f"MU overlap {sorted(row_mus)}"
        elif all(registry[c].mus for c in cands):
            return MatchResult(index, water, None, "unmatched",
                               f"no '{water}' shares MU {sorted(row_mus)} (needs override)", via=via)
        else:
            cands = [c for c in cands if not registry[c].mus]  # keep only the uncheckable ones
            _log.warning("MU gate: '%s' (reg MU %s) matched an item with NO MUs on record %s — "
                         "can't verify; registry MU data likely incomplete, consider an override",
                         water, sorted(row_mus), cands)

    if len(cands) == 1:
        return MatchResult(index, water, cands[0], "matched", reason=(f"disambiguated by {how}" if how else ""), via=via)

    # Still several same-name candidates (or none had MUs to gate on): fall back to region number.
    if rn:
        narrowed = [c for c in cands if rn in _item_region_nums(registry[c]) or not registry[c].mus]
        if len(narrowed) == 1:
            return MatchResult(index, water, narrowed[0], "matched", reason=f"disambiguated by region {rn}", via=via)
        if narrowed:
            cands = narrowed
    return MatchResult(index, water, None, "ambiguous", f"{len(cands)} candidates for '{water}'", tuple(cands), via=via)


def override_for(row: dict, override_index: dict[str, list[dict]]) -> dict | None:
    """THE override that decides this row's water, or None — the one lookup `match_row` makes and
    the review fingerprint reads (an override edit stales exactly the marks of the rows it
    decides)."""
    water = row.get("water", "")
    return _pick_override(override_index.get(_norm(water), []), region_num(row),
                          parse_reg_mus(row), water)


def match_row(index: int, row: dict, registry: dict[str, RegistryItem], name_index: dict[str, list[str]],
              id_index: dict[str, tuple[str, ...]], override_index: dict[str, list[dict]]) -> MatchResult:
    water = row.get("water", "")
    key = _norm(water)
    rn, row_mus = region_num(row), parse_reg_mus(row)

    e = override_for(row, override_index)
    if e is not None:
        note = e.get("note", "") or e.get("skip_reason", "")
        if e.get("not_found"):
            # A curator looked and there is no correct registry item for this name in
            # this MU — a PLACEHOLDER, not a guess. It must not fall through to name
            # matching, because the name usually does resolve, just to the wrong water
            # ("REDFERN LAKE" in MU 5-15 found the 7-42 one until T1832). When the right
            # geometry appears, the row gains ids and this branch stops firing.
            return MatchResult(index, water, None, "unmatched",
                               note or "not_found: no registry item for this name",
                               via="override_not_found")
        if e.get("skip"):
            reason = e.get("skip_reason") or note or "override skip"
            var = (e.get("variant_of") or {}).get("name_verbatim")
            if var:
                reason = f"{reason} (variant_of {var})"
            return MatchResult(index, water, None, "skip", reason, via="override_skip")
        # variant_of WITHOUT skip: the curator says this name is a misnomer for another real water.
        var = e.get("variant_of") or {}
        if var.get("name_verbatim") and not override_typed_ids(e):
            return _name_resolve(index, water, _norm(var["name_verbatim"]), "override_alias",
                                 registry, name_index, rn, row_mus)

        typed = override_typed_ids(e)
        admin = tuple(str(a) for a in e.get("admin_targets", []))
        resolved, unresolved = [], []
        for t in typed:
            hits = id_index.get(t, ())
            if not hits:
                unresolved.append(t)
            resolved.extend(h for h in hits if h not in resolved)
        if resolved:
            return MatchResult(index, water, resolved[0], "override",
                               reason=(note or "override"), also=tuple(resolved[1:]),
                               via="override", unresolved_ids=tuple(unresolved), admin_targets=admin)
        if typed or admin:
            # Nothing resolved to a NAMED item: nameless features (oxbow channels, unnamed lakes),
            # admin/area zones, or poly/fid pins. These are the RESOLVER's job (it has the full graph)
            # — we surface the curated ids, never fall back to a name guess.
            return MatchResult(index, water, None, "feature_pin",
                               reason=(note or "override pins non-named feature(s) -> resolver"),
                               via="override_feature", unresolved_ids=tuple(unresolved or typed),
                               admin_targets=admin)
        # override with only a note (no ids, no skip, no variant): fall through to name matching.

    return _name_resolve(index, water, key, "name", registry, name_index, rn, row_mus)


def match_rows(rows: list[dict], registry: dict[str, RegistryItem],
               overrides: list[dict] | None = None) -> list[MatchResult]:
    overrides = overrides or []
    name_index = build_name_index(registry)
    id_index = build_id_index(registry)
    ov_index = build_override_index(overrides)
    return [match_row(i, r, registry, name_index, id_index, ov_index) for i, r in enumerate(rows)]


def dead_override_ids(registry: dict[str, RegistryItem], path: str | Path | None = None) -> list[dict]:
    """T632 (owner 2026-11-11: "a check makes it impossible to build with one"): `override_id_gaps` over EVERY curated
    override — the provincial ones and the DFO-tagged ones (`source: "dfo"`) — of `book_name_links.json`. Empty =
    clean. There is no "expected to match nothing" note: an id that names no water is fixed in the file."""
    from pipeline.common.curated import CURATED
    p = Path(path) if path is not None else Path(CURATED.regulations.book_name_links)
    if not p.exists():
        raise SystemExit(f"{p} is missing — the curated book name links cannot be checked")
    return override_id_gaps(load_overrides(p, source="dfo"), registry)


def dead_override_lines(gaps: list[dict]) -> list[str]:
    """One line per override with a dead id, for a refusal."""
    return [f"{g['name']} {'/'.join(g['mu']) or '-'}: {len(g['unresolved'])} id(s) name no water "
            f"({g['resolved']} resolve): {', '.join(g['unresolved'][:4])}{' …' if len(g['unresolved']) > 4 else ''}"
            for g in gaps]


def main(argv: list[str] | None = None) -> int:
    """`python -m pipeline.regs.matching.matcher [--registry PATH]`: exit 1 when a curated override id names no
    water of the registry (`dead_override_ids`). `scripts/fast-fail.sh` runs it; the reach run refuses the same."""
    import argparse
    from pipeline.atlas.registry import load_registry
    from pipeline.common.curated import GENERATED
    ap = argparse.ArgumentParser(description=main.__doc__)
    ap.add_argument("--registry", help="registry.json (default: the live atlas build's)")
    args = ap.parse_args(argv)
    reg_path = Path(args.registry) if args.registry else GENERATED.registry()
    gaps = dead_override_ids(load_registry(str(reg_path)))
    if gaps:
        print(f"book_name_links.json: {len(gaps)} override(s) hold an id that names no water of {reg_path} — fix "
              "the override (T632: no build runs with one):\n  " + "\n  ".join(dead_override_lines(gaps)),
              file=sys.stderr)
        return 1
    print(f"book_name_links.json: every override id names a water of {reg_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
