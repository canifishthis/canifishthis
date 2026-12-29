"""The pass: entries + one build's (registry, graph) → bindings, diagnostics, a report.

Orchestration only — every policy decision is in `classify.py`, and all resolution is
`pipeline.atlas.reach.extent`. This module's job is to be *total* (every rule accounted
for) and *deterministic* (sorted throughout), because everything downstream inherits
both.

Measured: the full corpus resolves in ~42 s, 5 s of which is loading the graph. There is
no performance problem here — do not add parallelism.
"""

from __future__ import annotations

import time
from collections.abc import Mapping
from dataclasses import dataclass, field

from pipeline.atlas.reach import channels as _channels
from pipeline.atlas.reach.covered import covered_ids as _covered_ids
from pipeline.atlas.graph import tributaries as _tribs
from pipeline.common.names import key as name_key
from pipeline.atlas.reach import classify as _policy
from pipeline.atlas.reach.classify import classify, wants_tributaries
from pipeline.atlas.reach.models import (
    BuildReport, Diagnostic, Outcome, Reason, RuleBinding, iter_entries,
)
from pipeline.atlas.reach import extent as _resolve
from pipeline.common.models.graph import MAINSTEM_EDGE_KINDS
from pipeline.atlas.registry import regions as _regions
from pipeline.atlas.registry.flowing import absorbed_refs
from pipeline.atlas.reach.steelhead import Presence as _SteelheadPresence
from pipeline.atlas.reach import steelhead as _steelhead
from pipeline.common.fishing_water import not_fishing_sections
from pipeline.atlas.reach.outside import (
    outside_bc, region_limit, rowed_waters, shared_waters, tidal_water, is_cut_owner, is_crossing_owner,
)
from pipeline.regs.parsing.catalogue import Designation
from pipeline.atlas.reach.licensing import (
    PLACED_KINDS, LicensingPlacement, as_rule, carve_out_orphans, carve_outs_to_owner,
    ByLaw, CarriedUnit, by_law_sections, carried_units, first_classified_downstream, national_park_sections, on_designations,
    place_record, without_national_parks,
)


@dataclass
class ReachResult:
    bindings: list[RuleBinding]
    diagnostics: list[Diagnostic]
    report: BuildReport
    #: Every placed licensing record (`pipeline.atlas.reach.licensing`), resolved through the
    #: same `build_reach` as the rules. Kept apart from `bindings` so the rules' digest — the
    #: thing that must not move between identical builds — is exactly what it was.
    licensing: list[LicensingPlacement] = field(default_factory=list)
    licensing_diagnostics: list[Diagnostic] = field(default_factory=list)
    #: `steelhead: known | possible` per section (`pipeline.atlas.reach.steelhead`) — a fact about
    #: the water, not a rule, so outside the rules' digest like the licensing.
    steelhead: list[dict] = field(default_factory=list)
    #: THE WATER THE BOOK CALLS TIDAL, with the row that says so (`outside.tidal_sections`:
    #: {section: entry_id}) and THE WATER OUTSIDE B.C. (`outside.outside_bc`) — the two sets the
    #: builder took out of every binding. Facts of the run, written with it (`io.write_run`:
    #: `tidal.jsonl`, `outside_bc.jsonl`) so the bundle reads them instead of computing them again.
    tidal: dict[str, str] = field(default_factory=dict)
    outside: frozenset[str] = frozenset()
    #: (T973) THE UNITS CARRIED THROUGH A ROWED NO-UNIT WATER (`licensing.CarriedUnit`), one per section, beside the
    #: placements: never in `licensing`, never in `licensing_digest` (`io.write_run`: `licensing_carried.jsonl`).
    licensing_carried: list = field(default_factory=list)
    #: (T1876) the sections classified by the law's words, not their own row's (`licensing.ByLaw`), one row each:
    #: `licensing_by_law.jsonl`, beside the placements like the carried units
    licensing_by_law: list = field(default_factory=list)
    #: (T1177) every lake tributaries row's printed exception (`lake_row_stops`), handed to the DFO places' walks too
    #: (`dfo_salmon.resolve_all`): one tributary logic for the book and DFO
    stops: tuple = ()


def build_reaches(entries, registry, graph, *, build: str = "", handles: str = "",
                  covered_fn=None, steelhead_list=(), tidal_record=None, steelhead_barriers) -> ReachResult:
    """Resolve every rule in `entries` against one build.

    `entries` is an iterable of ``(region, entry_dict)`` — the shape
    `pipeline.regs.parsing.io.read_entries_dir` and the review app both produce.

    Covered items come from `pipeline.atlas.reach.covered` — `entry.matched`, and nothing else;
    the review app reads the same function, so the bundle and the app never disagree about
    which water a rule is about. Pass `covered_fn(entry, registry)` to override.

    `steelhead_list` is the user's known-steelhead list (`steelhead.load_list`; the CLI passes the
    curated file): each water is resolved to one item or the run stops, and its own sections are
    marked KNOWN — a presence indicator, and on its flowing sections a rainbow over 50 cm is a
    steelhead (`anadromous`, user ruling 2026-10-03); it binds no rule (`reach.steelhead`).

    `steelhead_barriers` is the curated barrier list (`steelhead.load_barriers`; the CLI passes the curated file):
    its rows' streams stay "possible" under RULINGS S14 (`Presence.add_barriers`). REQUIRED, no default: a run
    that forgot the list would make the Columbia and the Skagit known silently; a test passes `()` on purpose.

    `tidal_record` is THE ATLAS'S TIDAL WATER, `{section: owner}` (`atlas.splits.coast.read_tidal`, T678: the piece
    below each tidal boundary, the whole tidal waters, the lines tidal for their length, the pieces below a coast cut),
    read off the atlas and never resolved here: taken out of every binding AFTER the tributary walk, like a row the
    book marks tidal. A rule left with nothing is unresolved `tidal` and LISTED (`report.tidal_emptied`), never
    silently gone. None: no atlas tidal water (a unit-test registry).
    """
    t0 = time.time()
    bindings: list[RuleBinding] = []
    diagnostics: list[Diagnostic] = []
    licensing: list[LicensingPlacement] = []
    lic_diags: list[Diagnostic] = []
    #: item -> entries covering it with `includes_tributaries: true`, and each carving
    #: designation's removed sections — for `carve_out_orphans`.
    claims: dict[str, list[str]] = {}
    carved: dict[tuple, tuple[set[str], set[str]]] = {}
    designations: dict = {}
    on_tribs: set = set()                   # (T973) the designations whose row reaches its tributaries
    report = BuildReport(build=build, handles=handles)
    ents = sorted(iter_entries(entries), key=lambda x: x["entry_id"])
    # A LAKE CUT INTO PARTS IS NOT A PLACE A RECORD MAY NAME. Refused here as well as at ingest
    # (`validate_catalogue.split_parent_refs`): an entry edited in the review app or a registry
    # rebuilt under the corpus must not bind the ghost of a lake whose water now belongs to its
    # parts.
    bad = split_parent_refs(ents, registry, graph)
    if bad:
        raise SystemExit("reach: records bind a lake that is cut into parts — name the part(s):\n  "
                         + "\n  ".join(bad))
    # AN ABSORBED ID IS REFUSED HERE, never mapped: the corpus' read point (`parsing.io.
    # read_entryfile`, given the registry) is where a polygon's old id becomes its river's.
    bad = absorbed_refs(ents, registry)
    if bad:
        raise SystemExit("reach: records name an item this registry folded into another "
                         "(`registry.flowing`) — read the corpus with the registry, or fix the "
                         "file:\n  " + "\n  ".join(bad))
    # A NAMED ITEM THIS REGISTRY DOES NOT HAVE STOPS THE RUN (T546 items 1 + 6), as the DFO places'
    # `stale_bindings` and the steelhead list already do. `covered_ids` filters such an id out (a gone
    # id must not widen the scope), which left a multi-item row narrowed with no word said.
    bad = gone_refs(ents, registry)
    if bad:
        raise SystemExit(f"reach: {len(bad)} record id(s) name an item this registry does not have (a "
                         "re-keyed or pruned water) — re-stamp `matched` (`regs.parsing.backfill_matched`) "
                         "or fix the extent:\n  " + "\n  ".join(bad))
    outside = outside_bc(registry, graph)
    # The waters more than one region prints a row for: those rows stay in their own region; every
    # other row applies along its water's whole length (`outside.region_limit`).
    shared = shared_waters(ents)
    # The waters the tables print a row of their own for: a confluence cut's joining water with
    # one stays out; one with none is only the end of a fishing rule and goes with a class boundary (`confluence_excludes`).
    owned = rowed_waters(ents)
    # Every lake tributaries row's printed exception, which holds for every walk through that lake (T1177,
    # `A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT`).
    stops = lake_row_stops(ents, registry, graph, covered_fn)
    # Water the book calls tidal (Nitinat Lake): out of every row but its own (`tidal_owner`), and
    # the atlas's tidal water (T678, `tidal_record`) out of every row — both after the walk. Written
    # with the run as `tidal.jsonl`; `tidal` maps each section to its owner.
    tidal_of = tidal_water(ents, registry, graph, report=report.tidal_cuts, record=tidal_record)
    tidal = tidal_of
    parks = national_park_sections(registry)
    presence = _SteelheadPresence(registry, graph)
    # THE CURATED KNOWN-STEELHEAD LIST: a presence indicator (each water's own sections), no rule.
    presence.add_list(_steelhead.resolve_list(list(steelhead_list or ()), registry), outside)
    # THE CURATED BARRIER LIST (T1250, `steelhead.load_barriers`): water held out of the Pacific-stream presence.
    presence.add_barriers(list(steelhead_barriers))
    #: rules / licensing records bound to the known steelhead waters (`Op.STEELHEAD_WATERS`): a
    #: fact of the whole corpus, resolved after every row has bound (`_bind_steelhead_waters`)
    steelhead_rules: list[tuple[dict, dict]] = []
    steelhead_records: list[tuple[dict, dict]] = []

    for e in ents:
        report.n_entries += 1
        entry_id = e["entry_id"]
        covered = (covered_fn(e, registry) if covered_fn
                   else _covered_ids(e, registry))

        # the row's scope extents resolved ONCE (T125 reach 11): the clip and the pieces it cannot place
        # both read them — they were each resolving every scope extent again
        scoped = scope_resolutions(e, covered, registry, graph)
        clip, scope_failed = entry_scope(e, covered, registry, graph, resolved=scoped)
        if scope_failed:
            report.scope_unresolved.append(entry_id)
        # PIECES THE ROW'S OWN SCOPE COULD NOT PLACE. `entry_scope` keeps only what its extents
        # place, so a braid straddling the row's cut left EVERY rule of the row with no word said
        # — the Peace's side channels across the Site C reach were covered by none of its three
        # rows. Reported per entry (rule_id ""), never placed: the curator decides (AGENTS 12).
        lost_why: dict[str, str] = {}
        lost = scope_unclassified(e, covered, registry, graph, clip, resolved=scoped, why=lost_why)
        if lost:
            # `reasons` (T546 item 3): the reach's typed words per piece, as a rule's `unclassified` carries
            # them — without them the straddle gate could never see a piece lost at the entry's scope
            diagnostics.append(Diagnostic(entry_id, "", "scope_unclassified", {
                "pieces": lost, "reasons": {p: lost_why.get(p, "unknown") for p in lost},
                "why": "the entry's scope straddles or cannot place these; "
                       "no rule of the entry binds them"}))

        for rule in e.get("rules") or []:
            report.n_rules += 1
            if _steelhead.steelhead_waters_extent(rule) is not None:
                steelhead_rules.append((e, rule))
                continue
            binding, diags = build_reach(e, rule, registry, graph,
                                         covered=covered, clip=clip, outside=outside,
                                         shared=shared, tidal=tidal, owned=owned, stops=stops)
            bindings.append(binding)
            diagnostics.extend(diags)

        if e.get("includes_tributaries") is True:
            for i in covered:
                claims.setdefault(i, []).append(entry_id)

        # THE STEELHEAD ROWS: the row's own water and every section a rule of one binds are
        # book-known (`reach.steelhead`) — held as the row's rules are, and no tributary walk.
        presence.add_row(e, lambda e=e, covered=covered, clip=clip: build_reach(
            e, dict(_steelhead.OWN_WATER_RULE), registry, graph, covered=covered, clip=clip,
            outside=outside, shared=shared, tidal=tidal, owned=owned))

        # LICENSING, in the entry's own context: same covered items, same clip, same resolver.
        for rec in e.get("licensing") or []:
            if rec.get("kind") not in PLACED_KINDS:
                continue
            if _steelhead.steelhead_waters_extent(rec) is not None:
                steelhead_records.append((e, rec))
                continue
            # `regional=False`: a designation is the water's, not the region's (`build_reach`).
            reach = (lambda r, e=e, covered=covered, clip=clip: build_reach(
                e, r, registry, graph, covered=covered, clip=clip, outside=outside,
                regional=False, tidal=tidal, owned=owned, head_lakes=LICENSING_CLIMBS_HEAD_LAKES, stops=stops))
            placed, diags = place_record(e, rec, reach)
            placed, parked = without_national_parks(placed, parks)
            diags = list(diags) + parked
            licensing.append(placed)
            if rec.get("kind") == "designation":
                designations[(entry_id, rec["id"])] = Designation.model_validate(rec)
                # (T973) a designation whose row reaches its tributaries (its own flag, else its entry's; a
                # tributaries-only row) — only these claim a walked section above them
                it = rec.get("includes_tributaries")
                if rec.get("tributaries_only") or (it if it is not None else e.get("includes_tributaries")) is True:
                    on_tribs.add((entry_id, rec["id"]))
            lic_diags.extend(diags)
            # What a designation's carve-out removes, for the check below.
            if (rec.get("kind") == "designation" and rec.get("tributary_excludes")
                    and placed.placement == "sections"):
                bare, _ = reach(as_rule({**rec, "tributary_excludes": []},
                                        rec.get("extents") if rec.get("extents") is not None
                                        else list(e.get("extents") or [])))
                removed = set(bare.sections) - set(placed.sections) - parks
                # PER CARVE-OUT: each excluded water's own designation takes only what ITS carve-out
                # removed. Pooled, the Atnarko's three EXCEPTs handed Hunlen's and Young's upper
                # creeks (435 sections) to Burnt Bridge Creek — the only one of the three with a
                # designation.
                detail, _ = resolve_carve_outs(e, rec, registry, graph, covered)
                for i, (x, row) in enumerate(zip(rec["tributary_excludes"], detail)):
                    # THE CARVE-OUT'S OWN WALK, as `resolve_carve_outs` blocked it (T141 review):
                    # one function, so the two can never seed differently again
                    mine = carve_out_walk(graph, row)
                    items = set(([x.get("item_id")] if x.get("item_id") else [])
                                + list(x.get("item_ids") or []))
                    carved[(entry_id, rec["id"], i)] = (removed & mine, items)

    # THE BOOK-KNOWN STEELHEAD WATERS, now that every row has bound: the twins of the provincial
    # steelhead set and of each zone's wild release (user rulings 2026-10-02). Never the list.
    known = presence.close(bindings)
    got_rules, got_records, sh_diags = _bind_steelhead_waters(
        steelhead_rules, steelhead_records, known, bindings, licensing, registry, graph,
        outside=outside, tidal=tidal)
    bindings.extend(got_rules)
    diagnostics.extend(d for d in sh_diags if not d.payload.get("record"))
    licensing.extend(got_records)
    lic_diags.extend(d for d in sh_diags if d.payload.get("record"))
    twins = frozenset((b.entry_id, b.rule_id) for b in got_rules)

    # ONE UNIT PER SECTION, ONE PASS (T679 #10): a walked section takes the designation of the first classified
    # water it flows into, a water's own designation included; a rowed tributary printing no designation counts
    # like the river below it (T1876, `licensing.first_classified_downstream`).
    carried: list[CarriedUnit] = []         # (T973) the units LI-2's drops keep as a "may need", beside the placements
    silent: list[ByLaw] = []                # (T1876) the sections a row silent on class leaves to the law
    licensing, homed = first_classified_downstream(
        licensing, designations, graph, registry, owned,
        lambda s: _resolve._kind_of(graph, s, registry),
        matched_of={e["entry_id"]: list(e.get("matched") or ()) for e in ents}, carried=carried, claims=on_tribs,
        by_law=silent)
    lic_diags.extend(homed)
    for d in homed:
        k = f"designation:{d.kind}"
        # the walker's own water (`trib_yields_to_own` / `trib_kept_beside_own`) counts its records, as it did
        report.licensing[k] = report.licensing.get(k, 0) + (1 if d.kind.startswith("trib_") else d.payload.get(
            "rehomed", d.payload.get("removed", d.payload.get("added", 0))))
    # Water a carve-out removed goes to the excluded water's own designation, and must end there.
    licensing, handed = carve_outs_to_owner(licensing, carved, claims)
    lic_diags.extend(handed)
    if handed:
        report.licensing["designation:carve_out_handed_to_owner"] = sum(
            len(d.payload["sections"]) for d in handed)
    orphans = carve_out_orphans(licensing, carved, claims)
    lic_diags.extend(orphans)
    if orphans:
        report.licensing["designation:carve_out_orphans"] = sum(
            len(d.payload["orphans"]) for d in orphans)
    # A REQUIREMENT WITH A PLACE AND AN `on` holds where both do: its sections, where a
    # designation that can satisfy `on` is placed. Last, because it reads the final designations.
    rec_of = {(e["entry_id"], x.get("id")): x for e in ents
              for x in (e.get("licensing") or []) if isinstance(x, dict)}
    licensing, narrowed = on_designations(licensing, rec_of, designations)
    lic_diags.extend(narrowed)
    # (T973) one carried unit per section, none where a final designation holds the section
    carried, report.licensing_carried = carried_units(
        carried, licensing, lambda k: (designations[k].unit, designations[k].classified) if k in designations else k)
    report.licensing_carried["sections"] = len(carried)
    law = by_law_sections(silent, licensing, designations)
    report.licensing_by_law = {"sections": len(law), "past_a_silent_row": sum(1 for b in law if b.through)}
    for d in narrowed:
        k = f"requirement:{d.kind}"
        report.licensing[k] = report.licensing.get(k, 0) + 1

    for p in licensing:
        key = f"{p.kind}:{p.placement}"
        report.licensing[key] = report.licensing.get(key, 0) + 1
        if p.tributaries_pending:
            report.licensing["tributaries_pending"] = \
                report.licensing.get("tributaries_pending", 0) + 1

    # A RULE THE TIDAL BOUNDARIES LEFT WITH NO WATER (T166): unresolved `tidal`, and LISTED with the
    # cut(s) that took it — kitimat_river.r1 lies wholly below the proposed Kitimat cut. A reader of
    # the run (the binding diff, the review) sees each one; none vanishes.
    lost_to = {(d.entry_id, d.rule_id): d.payload for d in diagnostics
               if d.kind == "tidal" and (d.payload.get("splits") or d.payload.get("crossings"))}
    report.tidal_emptied = [
        {"entry_id": b.entry_id, "rule_id": b.rule_id, "splits": p.get("splits") or [],
         **({"crossings": p["crossings"]} if p.get("crossings") else {})}         # T660
        for b in sorted(bindings, key=lambda b: (b.entry_id, b.rule_id))
        if b.reason == Reason.tidal and (p := lost_to.get((b.entry_id, b.rule_id))) is not None]
    report.tributaries_pending = sum(1 for b in bindings if b.tributaries_pending)
    for b in bindings:
        report.outcomes[b.outcome.value] = report.outcomes.get(b.outcome.value, 0) + 1
        if b.reason is not None:
            report.reasons[b.reason.value] = report.reasons.get(b.reason.value, 0) + 1
    for d in diagnostics:
        report.diagnostics[d.kind] = report.diagnostics.get(d.kind, 0) + 1
    report.unplaced = unplaced_pieces(diagnostics)
    report.seconds = round(time.time() - t0, 1)

    # Totality (doc 10 ⑪ + ㊳): every rule appears exactly once. RuleBinding's own
    # __post_init__ guarantees no bound-but-empty and no unresolved-but-unexplained.
    if report.total() != report.n_rules:
        raise AssertionError(f"{report.n_rules} rules but {report.total()} outcomes")

    bindings.sort(key=lambda b: (b.entry_id, b.rule_id))
    diagnostics.sort(key=lambda d: (d.entry_id, d.rule_id, d.kind))
    licensing.sort(key=lambda p: (p.entry_id, p.record_id))
    lic_diags.sort(key=lambda d: (d.entry_id, d.rule_id, d.kind))
    steelhead, report.steelhead = presence.finish(bindings, twins)
    return ReachResult(bindings, diagnostics, report, licensing, lic_diags, steelhead,
                       tidal=tidal_of, outside=outside, licensing_carried=carried, licensing_by_law=law,
                       stops=stops)


def tidal_limit(entry: dict, tidal):
    """THE TIDAL WATER A ROW'S BINDING LOSES: the corpus's tidal sections, or nothing for a row that is itself marked
    `tidal` (Nitinat Lake's own row keeps its water). One reading (T125 item 5, adversarial review): `build_reach` and
    the steelhead twins (`_bind_steelhead_waters`) both ask it before `classify.apply_limits`; the twins took tidal water
    out of every row, marked or not."""
    if not tidal:
        return None
    if not entry.get("tidal"):
        return tidal
    # T166: a row marked tidal keeps its OWN water only — the piece below a tidal boundary (or another
    # tidal row's water) still leaves it, when the caller passed the owners
    if isinstance(tidal, Mapping):
        other = {s: o for s, o in tidal.items() if o != entry.get("entry_id")}
        return other or None
    return None


def _bind_steelhead_waters(rules, records, known, bindings, licensing, registry, graph=None, *,
                           outside=None, tidal=None):
    """THE BOOK-KNOWN STEELHEAD WATERS (`Extent` op `steelhead_waters`, `reach.steelhead`) — inside
    the extent's own area when it names one (`area_id`, less `outside_area`: a zone's twin binds its
    region's) and of its `feature_types` when it names them (a zone's twin binds lakes: a stream
    piece answers to the zone it is homed in), minus what each named sibling binds, less any `outside_area_kind` (the stamp stops at
    national parks, as its base does). Returns (rule bindings, licensing placements, diagnostics);
    a diagnostic about a record carries `record: true`. A sibling that did not bind leaves the twin
    unresolved `complement_unknown` — never the whole known set. The feature kinds, the border and
    tidal water are the GLOBAL LIMITS every binding takes (`classify.apply_limits`), never a copy."""
    rb = {(b.entry_id, b.rule_id): b for b in bindings}
    lp = {(p.entry_id, p.record_id): p for p in licensing}
    out_rules, out_recs, diags = [], [], []
    for (e, x), is_rec in [((e, r), False) for e, r in rules] + [((e, r), True) for e, r in records]:
        eid = e["entry_id"]
        rid = x["id"] if is_rec else x["rule_id"]
        ex = _steelhead.steelhead_waters_extent(x)
        taken: set[str] = set()
        counts: dict[str, int] = {}
        missing = None
        for sib in ex.get("siblings") or []:
            got = (lp if is_rec else rb).get((eid, sib))
            secs = tuple(getattr(got, "sections", ()) or ())
            if got is None or not secs:
                missing = sib
                break
            taken |= set(secs)
            counts[sib] = len(secs)
        pool = set(known)
        for key, keep in (("area_id", True), ("outside_area", False)):
            if ex.get(key):
                if ex[key] not in registry:
                    raise SystemExit(f"{eid}::{rid}: steelhead_waters {key} {ex[key]} is not in "
                                     f"the registry")
                # the ONE region membership (T115; T183: a straddler is in both regions)
                secs = _resolve.area_sections(registry, graph, ex[key])
                pool = pool & secs if keep else pool - secs
        pool, _ = _policy.apply_limits(
            pool, kinds={str(t).lower() for t in ex.get("feature_types") or ()},
            kind_of=lambda s: _resolve._kind_of(graph, s, registry), outside=outside,
            tidal=tidal_limit(e, tidal), not_fishing=not_fishing_sections(graph))
        cut = ((_regions.area_family_sections(registry, ex["outside_area_kind"], graph)
                or frozenset()) if ex.get("outside_area_kind") else frozenset())
        kept = tuple(sorted(pool - taken - cut)) if missing is None else ()
        diags.append(Diagnostic(eid, rid, "steelhead_waters", {
            "known": len(known), "in_area": len(pool), "siblings": counts,
            "outside_area_kind": len(set(known) & cut), "kept": len(kept),
            **({"record": True} if is_rec else {}),
            "why": "the book-known steelhead waters (reach.steelhead) the base rule does not bind"}))
        if missing is not None:
            reason, detail = (Reason.complement_unknown,
                              f"steelhead_waters sibling {missing} does not bind — the known "
                              f"waters it leaves are unknown until it does")
        elif not kept:
            reason, detail = (Reason.no_sections,
                              "the siblings bind every book-known steelhead water"
                              + (" in its area" if ex.get("area_id") else "")
                              + " — none remains")
        else:
            reason, detail = None, ""
        if is_rec:
            out_recs.append(LicensingPlacement(
                eid, rid, x["kind"], "sections", sections=kept) if reason is None else
                LicensingPlacement(eid, rid, x["kind"], "unresolved", reason=reason.value,
                                   detail=detail))
        else:
            out_rules.append(RuleBinding(eid, rid, Outcome.bound, kept) if reason is None else
                             RuleBinding(eid, rid, Outcome.unresolved, (), reason, detail))
    return out_rules, out_recs, diags


def build_reach(entry: dict, rule: dict, registry, graph, *, covered=None,
                clip=None, outside=None, shared=None,
                regional: bool = True, tidal=None,
                owned=None, head_lakes: bool = True, stops=None) -> tuple[RuleBinding, list[Diagnostic]]:
    """THE public answer to "what does this rule cover" — resolve, clip, classify, expand.

    One call, so no caller has to remember the order, or that tributaries need expanding.
    The review app got exactly that wrong once: it resolved and classified but never
    expanded, so a curator confirming "including tributaries" was shown the mainstem alone
    and would have signed off on a fraction of the real reach.

    The layers underneath stay separately testable — `extent.resolve_extent`,
    `tributaries.expand`, `classify.classify`. This only removes the chance to skip one.

    Two limits apply to every binding, computed here when the caller does not pass them, so the
    review app gets them by the same call (`pipeline.atlas.reach.outside`): water outside B.C.
    is subtracted (`outside`), and a regional row's reach is held to its region(s) after the walk
    — a PER-REGION row's to the regions its id names, any other row's to the regions its own
    water lies in (`shared`, the corpus's `outside.shared_waters`; the review app passes the same).

    `regional=False` skips the region limit — for LICENSING (`build_reaches` places every licensing
    record with it). A regional row's RULES are exceptions to that region's regulations and stop at
    its line; a CLASSIFIED WATER is one water, designated whole ("Class II water, including
    tributaries"), whichever region's table prints it. Held to the row's region, the Sustut's
    Class I tributaries in Region 7A, the Horsefly's in Region 3 and the West Road's in 6 and 7A
    lost their designation with no other row to give it back — and for licensing the unsafe
    direction is requiring too little (decision 2: licensing never opens or closes water, so
    reaching past a region line cannot change a water's status). The border still applies.

    `tidal` is the corpus's tidal water (`outside.tidal_sections`): taken out of the binding of
    every row that is not itself marked `tidal`, and reported. `None` (a caller that did not
    compute it) takes nothing out.

    `owned` is the corpus's `outside.rowed_waters` — which waters the tables print a row of their
    own for, which decides whether a confluence cut's joining water stays out of a licensing record's walk
    or goes with its cut (`confluence_excludes`; a fishing rule leaves both out, T1752). `None` (a caller that did not
    compute it) knows of no row — the review app passes the same map.

    `head_lakes=False` keeps a whole-water walk below its water's head lake (`climbs_head_lakes`): LICENSING passes
    `LICENSING_CLIMBS_HEAD_LAKES` (`build_reaches`).
    """
    if clip is not None and not clip:
        # T546 item 2: the row's scope did not resolve (`entry_scope`) — no rule of it binds
        return RuleBinding(entry["entry_id"], rule.get("rule_id") or rule.get("id") or "",
                           Outcome.unresolved, (), Reason.scope_unresolved,
                           "the entry's scope extents do not resolve, or place no section — the row "
                           "binds nothing until they do (never the whole water)"), []
    # owner 2026-11-15: a DFO place's extent naming a water holds on that water's OWN CHANNELS too (`reach.channels`)
    wide = _channels.expand_rule(entry, rule, registry, graph)
    if wide is not None:
        rule = wide
    lim = tidal_limit(entry, tidal)
    if lim:
        binding, diags = build_reach(entry, rule, registry, graph, covered=covered, clip=clip,
                                     outside=outside, shared=shared, regional=regional,
                                     owned=owned, head_lakes=head_lakes, stops=stops)
        # the LIMIT, not every tidal section: a row marked tidal (Nitinat Lake) keeps its own water even
        # when a tidal split elsewhere makes the limit non-empty (it lost it, 2026-10-28..29 releases)
        return _without_tidal(entry, rule, binding, diags, lim)
    if covered is None:
        covered = _covered_ids(entry, registry)
    if outside is None:
        outside = outside_bc(registry, graph)
    if _steelhead.steelhead_waters_extent(rule) is not None:
        # THE KNOWN STEELHEAD WATERS are a fact of the whole corpus — only `build_reaches`, after
        # every row has bound, can say them (`_bind_steelhead_waters`).
        return RuleBinding(entry["entry_id"], rule.get("rule_id") or rule.get("id") or "",
                           Outcome.unresolved, (), Reason.needs_corpus,
                           "the known steelhead waters are resolved by the full reach run "
                           "(build_reaches), not one entry alone"), []
    rest = _rest_of(rule)
    if rest is not None:
        return _build_rest(entry, rule, rest, registry, graph, covered=covered, clip=clip,
                           outside=outside, shared=shared, regional=regional, owned=owned, head_lakes=head_lakes,
                           stops=stops)
    others = _others_of(rule)
    if others is not None:
        return _build_others(entry, rule, others, registry, graph, covered=covered, clip=clip,
                             outside=outside, shared=shared, regional=regional, owned=owned, head_lakes=head_lakes,
                             stops=stops)
    region = region_limit(entry, registry, shared, graph=graph) if regional else None

    per: list[dict | None] = []
    why: list[list[tuple[str, str]]] = []          # what the resolver said of each extent (`_why`)
    clipped = False
    out_of_region = 0
    for ex in rule.get("extents") or []:
        why.append([])
        got = _resolve.resolve_extent(registry, graph, covered, ex, reasons=why[-1])
        if got is not None:
            if region is not None and _row_water(ex, entry.get("matched") or ()):
                before = len(got.get("sections") or ())
                got = _clip(got, region)
                out_of_region += before - len(got["sections"])
                clipped = clipped or len(got["sections"]) < before
            if clip is not None:
                before = len(got.get("sections") or ())
                got = _clip(got, clip, area_scope=_area_scope(entry))
                clipped = clipped or len(got["sections"]) < before
        per.append(got)

    expander = _expander(
        graph, registry, covered, rule, entry, cuts=seeding_cuts(graph, per), owned=owned,
        resolved=per, heads=head_lakes and climbs_head_lakes(rule), stops=stops,
        region=region if any(_row_water(ex, entry.get("matched") or ())
                             for ex in rule.get("extents") or []) else None)
    binding, diags = classify(
        entry["entry_id"], rule, per,
        registry=registry, covered_ids=covered,
        scope_clipped=clipped, entry_has_registry=bool(covered),
        tributaries=wants_tributaries(rule, entry),
        tributaries_only=bool(rule.get("tributaries_only")),
        expand_tributaries=expander,
        kind_of=lambda s: _resolve._kind_of(graph, s, registry),
        outside=outside,
        reasons=why,
        not_fishing=not_fishing_sections(graph),
    )
    widened = sorted({p for got in per if got for p in (got.get("widened") or ())})
    if widened:
        # REPORTED, never silent (T153, `extent.river_widenings`): the unnamed polygons the river's
        # main flow runs through that this rule's extents took as the river. What the rule finally
        # binds may be fewer (a `feature_types: [stream]` filter, the tidal or region limits).
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], "river_widening",
                                {"polygons": widened}))
    for row in getattr(expander, "confluence", None) or ():
        # REPORTED, never silent: which joining water each confluence cut kept out of the walk,
        # and which the rule's words took in.
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], "confluence_cut", {
            "split": row["split"], "water": row["water"], "included": row["included"],
            "in_reach": bool(row.get("in_reach")), "kept_out": len(row["sections"]),
            "own_row": list(row.get("own_row") or ()), "with_cut": bool(row.get("with_cut")),
            # T1752 (P5): the creek only marks the rule's end, and is kept out with everything above it
            "only_the_end": bool(row.get("only_the_end")) and not row.get("in_reach"),
            "joined": row.get("joined", 0),
            # T804: how the joining water was found when it was not at the cut itself
            **({"found": row["found"]} if row.get("found") not in (None, "at the cut") else {}),
            **({"bounded_at_lake": True, "stem": len(row.get("stem") or ())}
               if row.get("bounded_at_lake") else {})}))
    seen_through: set[tuple[str, str]] = set()
    for row in getattr(expander, "through", None) or ():
        # REPORTED, never silent (T468): each lake row's through-river above the lake, and whether
        # it went with the lake or stayed out (a row of its own, or the rule's words).
        if (row["lake"], row["inlet"]) in seen_through:
            continue
        seen_through.add((row["lake"], row["inlet"]))
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], "through_river", dict(row)))
    for row in getattr(expander, "own_climbed", None) or ():
        # REPORTED, never silent (T1177, Whiteswan): the row's own stream flowing into the rule's lake, walked past
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], OWN_STREAM_CLIMBED, dict(row)))
    for row in getattr(expander, "carve_starts", None) or ():
        # REPORTED, never silent (T2113): the creek at a carve-out's start, and how much of it the walk took
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], CARVE_OUT_START,
                                {"split": row["split"], "water": row["water"], "joined": row["joined"]}))
    if getattr(expander, "stopped", None):
        # REPORTED, never silent (T1177): the lake rows' printed exceptions that stopped this walk in their lake
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], LAKE_STOP,
                                {"rows": [list(x) for x in expander.stopped]}))
    if getattr(expander, "heads", None):
        # REPORTED, never silent (T1053, W46): each head lake of the whole water, climbed or not, and why not
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], HEAD_LAKE, {"lakes": expander.heads}))
    walked_out = getattr(expander, "out_of_region", 0)
    if out_of_region or walked_out:
        # REPORTED, never silent: what the row's own region(s) took away, before the walk and
        # from what the walk found.
        diags.append(Diagnostic(entry["entry_id"], rule["rule_id"], "region_clip", {
            "removed": out_of_region, "removed_from_walk": walked_out}))
    return binding, diags


def _without_tidal(entry: dict, rule: dict, binding: RuleBinding, diags: list[Diagnostic],
                   tidal) -> tuple[RuleBinding, list[Diagnostic]]:
    """`binding` minus the tidal sections, reported. A rule left with nothing is unresolved
    `tidal` — never bound to no water."""
    # its keys as they are (a dict or set): a frozenset copy per rule cost a pass over all tidal water (T1493 s13)
    left, _ = _policy.apply_limits(binding.sections, tidal=tidal if isinstance(tidal, (set, frozenset, dict))
                                   else frozenset(tidal))
    if len(left) == len(binding.sections):
        return binding, diags
    gone = set(binding.sections) - left
    kept = tuple(filter(left.__contains__, binding.sections))     # (T1530) the same tuple, filtered in C
    # T166: which tidal boundaries took water from it (the atlas's record), when the caller
    # passed the owners — a row marked tidal is no cut and is not named here
    owners = [str(tidal.get(s, "")) if isinstance(tidal, Mapping) else "" for s in sorted(gone)]
    cuts = sorted({(o[len("split:"):] if o.startswith("split:") else o) for o in owners
                   if is_cut_owner(o) and not is_crossing_owner(o)})
    # T660: the pieces below a coast cut are counted, never listed as cuts (one per creek)
    crossings = sum(1 for o in owners if is_crossing_owner(o))
    diags = diags + [Diagnostic(entry["entry_id"], rule["rule_id"], "tidal", {
        "removed": len(gone), "kept": len(kept),
        **({"splits": cuts} if cuts else {}),
        **({"crossings": crossings} if crossings else {}),
        "why": "tidal water: the federal tidal regulations apply, no provincial rule does"})]
    if not kept:
        return RuleBinding(entry["entry_id"], rule["rule_id"], Outcome.unresolved, (),
                           Reason.tidal, f"every section it selects ({len(gone)}) is tidal water",
                           tributaries_pending=binding.tributaries_pending), diags
    return RuleBinding(entry["entry_id"], rule["rule_id"], Outcome.bound, kept,
                       via_tributary=tuple(s for s in binding.via_tributary if s not in gone),
                       tributaries_pending=binding.tributaries_pending), diags


def _others_of(rule: dict) -> dict | None:
    """The rule's `other_places` extent (T607), or None."""
    for x in rule.get("extents") or []:
        if isinstance(x, dict) and x.get("op") == "other_places":
            return x
    return None


def _build_others(entry: dict, rule: dict, others: dict, registry, graph, *, covered, clip,
                  outside, shared, regional, owned=None,
                  head_lakes: bool = True, stops=None) -> tuple[RuleBinding, list[Diagnostic]]:
    """"ALL THE OTHER PLACES ON THIS WATER" (T607, owner 2026-11-10: a DFO "all open portions of …" wording "has to
    apply to all already matched items instead"): the UNION of what the named siblings bind — each resolved by this
    same function with its OWN extents, tributary walk and carve-outs (a `rest` among them resolves against its own
    siblings). It has no water of its own: a sibling that does not bind adds NOTHING (and is counted in the
    diagnostic); with no sibling bound the rule is unresolved — never the whole water. It adds no section a sibling
    does not already hold, so it can open nothing that no other place speaks for."""
    eid, rid = entry["entry_id"], rule["rule_id"]
    rules = {r.get("rule_id"): r for r in entry.get("rules") or [] if isinstance(r, dict)}
    sections: set[str] = set()
    via: set[str] = set()
    counts: dict[str, int] = {}
    unbound: dict[str, str] = {}
    for sid in others.get("siblings") or []:
        sib = rules.get(sid)
        if sib is None or sid == rid or _others_of(sib) is not None:
            return RuleBinding(eid, rid, Outcome.unresolved, (), Reason.complement_unknown,
                               f"other_places sibling {sid!r} is not another placed rule of this entry"), []
        b, _d = build_reach(entry, sib, registry, graph, covered=covered, clip=clip,
                            outside=outside, shared=shared, regional=regional, owned=owned, head_lakes=head_lakes,
                            stops=stops)
        if b.outcome is not Outcome.bound:
            unbound[sid] = b.reason.value if b.reason is not None else b.outcome.value
            continue
        sections |= set(b.sections)
        via |= set(b.via_tributary)
        counts[sid] = len(b.sections)
    diags = [Diagnostic(eid, rid, "union", {
        "siblings": counts, "unbound": unbound, "kept": len(sections),
        "why": "all the other places on this water: the union of the sections its siblings bind; a sibling that "
               "does not bind adds nothing"})]
    if not sections:
        return RuleBinding(eid, rid, Outcome.unresolved, (), Reason.no_sections,
                           "no other place on this water binds a section — there is nothing for it to apply to"), diags
    return RuleBinding(eid, rid, Outcome.bound, tuple(sorted(sections)),
                       via_tributary=tuple(sorted(via & sections))), diags


def _rest_of(rule: dict) -> dict | None:
    """The rule's `rest` extent ("other parts"), or None. `CatalogueEntry` holds it to be the
    rule's only extent."""
    for x in rule.get("extents") or []:
        if isinstance(x, dict) and x.get("op") == "rest":
            return x
    return None


def _build_rest(entry: dict, rule: dict, rest: dict, registry, graph, *, covered, clip,
                outside, shared, regional, owned=None,
                head_lakes: bool = True, stops=None) -> tuple[RuleBinding, list[Diagnostic]]:
    """"OTHER PARTS": the rule's water MINUS every section its named siblings bind.

    The water is what `whole` (with the rest extent's own item scope) selects for THIS rule —
    its own tributary walk, carve-outs, region and entry clip, exactly as a `whole` rule of the
    row would bind. Each sibling is resolved by this same function, walk included, so "Galbraith
    Creek to Van Creek [Includes Tributaries]" takes its tributaries out of Bull River's other
    parts, while Findlay Creek's mainstem-only release leaves the tributaries along it in the rest.

    A sibling that does not draw its place, or does not bind, leaves the rest UNKNOWN
    (`classify.COMPLEMENT_UNKNOWN_IF_A_SIBLING_DOES_NOT_BIND`); pieces a sibling reports as
    straddling its end are withheld and reported (`classify.COMPLEMENT_WITHHOLDS_STRADDLERS`).
    The review app calls `build_reach` too, so it shows the same rest."""
    eid, rid = entry["entry_id"], rule["rule_id"]
    tribs = wants_tributaries(rule, entry)
    rules = {r.get("rule_id"): r for r in entry.get("rules") or [] if isinstance(r, dict)}
    # T761: a DFO PLACE'S rest (`entries.to_reach_input` marks it): its own bounds, and a listed place that does not
    # bind is skipped and named, never the whole rest unknown. A rule-book rest (no mark) is as it always was.
    dfo = rest.get(DFO_REST_KEY)
    dfo_rest = dfo is not None and DFO_REST_SKIPS_A_LISTED_PLACE_THAT_DOES_NOT_BIND

    def unknown(detail: str) -> tuple[RuleBinding, list[Diagnostic]]:
        return RuleBinding(eid, rid, Outcome.unresolved, (), Reason.complement_unknown, detail,
                           tributaries_pending=tribs), []

    taken: set[str] = set()
    withheld: set[str] = set()
    counts: dict[str, int] = {}
    each: dict[str, set[str]] = {}
    skipped: dict[str, str] = dict((dfo or {}).get("undrawn") or {})
    for sid in rest.get("siblings") or []:
        sib = rules.get(sid)
        if sib is None or sid == rid:
            return unknown(f"rest sibling {sid!r} is not another rule of this entry")
        if (not sib.get("extents") or _rest_of(sib) is not None
                or str(sib.get("undrawn_part") or "").strip() or sib.get("unresolved_locators")
                or sib.get("standing")):
            if dfo_rest:
                skipped[sid] = "it does not draw its place"
                continue
            return unknown(f"rest sibling {sid} does not draw its place, so the rest of the "
                           f"water around it is unknown")
        b, d = build_reach(entry, sib, registry, graph, covered=covered, clip=clip,
                           outside=outside, shared=shared, regional=regional, owned=owned, head_lakes=head_lakes,
                           stops=stops)
        if _policy.COMPLEMENT_UNKNOWN_IF_A_SIBLING_DOES_NOT_BIND and (
                b.outcome is not Outcome.bound or b.tributaries_pending):
            why = (f"{b.reason.value}: {b.detail}" if b.reason is not None
                   else "its tributary walk is pending")
            if dfo_rest:
                skipped[sid] = f"it does not bind ({why})"
                continue
            return unknown(f"rest sibling {sid} does not bind ({why}) — the rest of the water "
                           f"is unknown until it does")
        taken |= set(b.sections)
        each[sid] = set(b.sections)
        counts[sid] = len(b.sections)
        if _policy.COMPLEMENT_WITHHOLDS_STRADDLERS:
            withheld |= {p for x in d if x.kind == "unclassified"
                         for p in (x.payload.get("pieces") or ())}

    whole = {k: v for k, v in rest.items() if k not in ("siblings", "bounds", DFO_REST_KEY)} | {"op": "whole"}
    bounds = rest.get("bounds") if dfo is not None and DFO_REST_HAS_ITS_OWN_BOUNDS else None
    if bounds:
        # the stretch it is the rest OF, on the rest's own item scope and walk (`Extent.bounds`)
        whole = {**whole, "op": bounds["op"], "splits": list(bounds.get("splits") or []),
                 "cut_pick": dict(bounds.get("cut_pick") or {})}
    base, diags = build_reach(entry, {**rule, "extents": [whole]}, registry, graph,
                              covered=covered, clip=clip, outside=outside, shared=shared,
                              regional=regional, owned=owned, head_lakes=head_lakes, stops=stops)
    if base.outcome is not Outcome.bound:
        return base, diags
    held = set(base.sections) & withheld
    sections = set(base.sections) - taken - withheld
    diags.append(Diagnostic(eid, rid, "complement", {
        "siblings": counts, "water": len(base.sections),
        "removed": len(set(base.sections) & taken), "withheld": sorted(held),
        "kept": len(sections),
        **({"bounds": {"op": bounds["op"], "splits": list(bounds.get("splits") or [])}} if bounds else {}),
        **({"skipped": dict(sorted(skipped.items())), "dormant": list((dfo or {}).get("dormant") or [])}
           if dfo is not None else {}),
        "why": "other parts: the water minus the sections its siblings bind; pieces straddling "
               "a sibling's end are withheld, never decided"
               + ("; a DFO place's listed place that does not bind is skipped and named, a dormant one takes "
                  "nothing" if dfo is not None else "")}))
    if dfo is not None:
        # T761 "AREAS AND TIMES": the listed places' sections INSIDE the bounds — where the rest answers after them
        behind = {s: sorted(secs & set(base.sections)) for s, secs in sorted(each.items()) if secs & set(base.sections)}
        if behind:
            diags.append(Diagnostic(eid, rid, REST_BEHIND, {"behind": behind}))
    if not sections:
        return RuleBinding(eid, rid, Outcome.unresolved, (), Reason.no_sections,
                           "the siblings bind every section of the water — no other parts "
                           "remain", tributaries_pending=tribs), diags
    return RuleBinding(eid, rid, Outcome.bound, tuple(sorted(sections)),
                       via_tributary=tuple(s for s in base.via_tributary if s in sections)), diags


def resolve_carve_outs(entry: dict, rule: dict, registry, graph,
                       covered) -> tuple[list[dict], set[str]]:
    """The rule's tributary carve-outs, and every section they block.

    Returns ``(per_carve_out, blocked)``. Each entry of `per_carve_out` is the authored
    extent plus what it actually resolved to, so a caller can SHOW a curator which streams
    an EXCEPT clause removed instead of only the net section count. `blocked` is the union,
    which is what the walk is given.

    Public because the review app has to display exactly what the builder excluded; if it
    recomputed this itself the two could drift, and a curator would confirm a reach that is
    not the one that ships.
    """
    blocked: set[str] = set()
    detail: list[dict] = []
    # ONE PLACE A CARVE-OUT LIVES: the rule's own `tributary_excludes`. There is no entry-wide
    # list — one would cut every rule in the row, including a rule that is about the very water
    # another rule must not reach.
    for ex in rule.get("tributary_excludes") or []:
        # `walk_past` is the carve-out's own flag, not a place: resolved without it.
        past = bool(ex.get("walk_past"))
        got = _resolve.resolve_extent(registry, graph, covered,
                                      {k: v for k, v in ex.items() if k != "walk_past"})
        row = {"extent": ex, "resolved": got is not None,
               "sections": [], "above": 0}
        if past:
            row["walk_past"] = True
        if got is not None:
            secs = set(got.get("sections") or ())
            row["sections"] = sorted(secs)
            # THE CARVE-OUT'S WALK SEEDS FROM THE CUTS ITS EXTENT USED (T141, owner Q100), as the
            # rule's own walk does (`seeding_cuts`) — never re-derived from node bounds.
            row["cuts"] = [list(c) for c in carve_out_cuts(graph, got)]
            starts = [c for c in got.get("cuts") or () if c["end"] == "lower" and c["kind"] == "confluence"]
            if starts:
                row["starts"] = starts               # `carve_out_starts`
            if not past:
                walked = carve_out_walk(graph, row)
                blocked |= walked
                row["above"] = len(walked - secs)      # "and everything upstream of it"
        detail.append(row)
    return detail, blocked


#: POLICY (T141, owner Q100 2026-10-23): A CARVE-OUT'S "AND EVERYTHING UPSTREAM OF IT" IS WALKED FROM
#: THE CUTS ITS EXTENT USED (`seeding_cuts`, the rule walk's one seeding), not from its pieces' node
#: bounds. The two differed only on a braid: node bounds offered every side channel's lower end,
#: wherever it lay. False = the node bounds (the mutation pin).
CARVE_OUT_WALK_SEEDS_FROM_ITS_CUTS = True


def carve_out_cuts(graph, got: dict) -> list[tuple[str, float]]:
    """The places a carve-out's walk seeds from: its resolved extent's lower cuts (`seeding_cuts`)."""
    if not CARVE_OUT_WALK_SEEDS_FROM_ITS_CUTS:
        return _tribs.lower_bound_cuts(graph, got.get("sections") or ())
    return seeding_cuts(graph, [got])


def carve_out_walk(graph, row: dict) -> frozenset[str]:
    """WHAT ONE RESOLVED CARVE-OUT TAKES OUT: its sections, and — unless it is `walk_past` — everything
    upstream of them, walked from the cuts its extent used (`row["cuts"]`, `carve_out_cuts`). The one
    carve-out walk: `resolve_carve_outs` blocks it from the rule's walk, and `build_reaches`' licensing
    carve-out check hands a designation's excluded water exactly it (T141 review: the check used to
    call the walk itself, and was the copy T141 had to remember to re-seed)."""
    secs = frozenset(row.get("sections") or ())
    if row.get("walk_past"):
        return secs
    return secs | _tribs.tributaries_of_reach(
        graph, secs, cuts=[tuple(c) for c in row.get("cuts") or ()])


#: POLICY (T2113, RULINGS T28; owner 2026-12-29, findings page hunt3-end-creeks: "Change both"): A CREEK THAT ONLY MARKS WHERE A
#: CARVE-OUT STARTS IS NOT CARVED OUT. "Atnarko/Bella Coola Rivers, EXCEPT: Burnt Bridge Creek upstream of Sitkatapa Creek":
#: Sitkatapa Creek names the place, it is not Burnt Bridge Creek, and it drains into the river below the line. The
#: carve-out's walk took it (its mouth sits on the cut), so it was under neither row. A fishing rule's walk that collected
#: the river just below the cut takes the creek and what is above it, unless the creek has a row of its own. A licensing
#: record is not asked (T1676 set that creek's class), nor a DFO place (`DFO_JOINING_WATER_STAYS_OUT`). False = the mutation
#: pin.
A_CREEK_WHERE_A_CARVE_OUT_STARTS_STAYS_IN = True


def carve_out_starts(graph, registry, owned, entry: dict, rule: dict, detail: list[dict]) -> list[dict]:
    """The creeks of `A_CREEK_WHERE_A_CARVE_OUT_STARTS_STAYS_IN`: one row per water joining at the confluence cut a carve-out
    starts from, as `_joiners_at` gives it."""
    if not A_CREEK_WHERE_A_CARVE_OUT_STARTS_STAYS_IN or owned is None or is_licensing(rule) \
            or rule.get(JOINING_WATER_STAYS_OUT_KEY):
        return []
    rows: list[dict] = []
    done: set[tuple[str, str]] = set()
    carved = frozenset(s for d in detail for s in d["sections"])
    for d in detail:
        if d.get("walk_past"):
            continue
        for cut in d.get("starts") or ():
            rows += [{**r, "carved": carved}
                     for r in _joiners_at(graph, registry, owned, entry, "", cut["split"], cut["kind"], cut["label"],
                                          cut["blk"], cut["m"], done)
                     if not r["own_row"]]
    return rows


def carve_out_passed(detail: list[dict]) -> set[str]:
    """The sections of the `walk_past` carve-outs in `resolve_carve_outs`' detail: removed from the
    rule, walked through — the named water has its own row, the streams feeding it do not."""
    return {s for row in detail if row.get("walk_past") for s in row.get("sections") or ()}


def cut_places(cut: dict) -> list[tuple[str, float]]:
    """Where ONE used cut lies, as `(blk, measure)`: its principal line first, then the braid's side
    channels it crosses (`extent.CUTS_REPORT_SIDE_CHANNEL_CROSSINGS`, T141)."""
    return [(cut["blk"], cut["m"]), *((b, m) for b, m in cut.get("side") or ())]


def seeding_cuts(graph, per: list[dict | None]) -> list[tuple[str, float]]:
    """EVERY LOWER CUT OF THE RULE, as `(blk, measure)`, for the tributary seeding
    (`tributaries.EVERY_CUT_REACHES_THE_WALK`, T111): each resolved extent's `lower` cuts exactly as
    `resolve_extent` used them, with their side-channel crossings (`cut_places`, T141); an extent
    that resolved with no cut (`whole`, `within`) offers its pieces' lower node bounds
    (`tributaries.lower_bound_cuts`). A watershed part is never walked (`classify`), so it seeds
    nothing. The rule's walk and its carve-outs' walks (`resolve_carve_outs`) both seed here."""
    out: list[tuple[str, float]] = []
    for got in per:
        if got is None or got.get("watershed"):
            continue
        if got.get("cuts"):
            out += [x for c in got["cuts"] if c["end"] == "lower" for x in cut_places(c)]
        else:
            out += _tribs.lower_bound_cuts(
                graph, got.get("seed") if "seed" in got else got.get("sections") or ())
    return out


def confluence_excludes(entry: dict, rule: dict, registry, graph, covered,
                        owned=None, resolved: list[dict | None] | None = None) -> list[dict]:
    """THE WATER JOINING AT EACH OF THE RULE'S CONFLUENCE CUTS, and which side it goes with
    (`tributaries.CONFLUENCE_CUT_EXCLUDES_THE_JOINING_WATER`, user rulings 2026-09-29/30).

    A cut is at a confluence when its boundary is a curated `confluence` cut (the joining stream's
    mouth sits on it), or a point cut whose LABEL puts it NEAR a named confluence ("fishing boundary
    signs near the Mobbs Creek confluence") and the named stream joins its line within
    `CONFLUENCE_NEAR_M`. A cut placed a stated distance from a confluence is not at it: "signs 100 m
    below the Slesse Creek confluence" closes the Chilliwack upstream, Slesse Creek with it.

    Who decides, in order:
      1. the rule's own words — "upstream of and including Hemmingsen Creek" takes it in (walked);
         "but not including the Muchalat" keeps it out;
      2. signs the words put below (or above) the confluence put it inside the reach (the Nass);
      3. a joining water with a ROW OF ITS OWN (`owned`, the corpus's `outside.rowed_waters`,
         any table row but this one) is kept out, it and everything above it;
      4. one with none, at a curated `confluence` cut, is only the rule's END and is kept out too
         (`tributaries.A_CREEK_NAMED_ONLY_AS_A_RULES_END_STAYS_OUT`, T1752, P5);
      5. where 4 does not speak (a licensing record, a cut at signs) it GOES WITH THE CUT, on both sides
         (`tributaries.CONFLUENCE_WATER_WITHOUT_A_ROW_GOES_WITH_THE_CUT`): its subtree is added to
         the walk of a rule on either side (`_expander`).
    For a licensing record: a joining water with no row inherits the designation. One with a row of its own is
    kept out here, also when that row prints no class (T1876 "Left": Crag Creek at the top of the Dean's Class I).

    THE CUTS ARE THE ONES THE EXTENTS USED (T111): each resolved extent's `cuts`
    (`extent.resolve_extent`, after `cut_pick` and the ambiguous-cut rule) — `resolved` is the
    rule's per-extent results when the caller has them (`build_reach`), else they are resolved
    here. No geometry of its own: an ambiguous cut is tested at the one candidate the reach used.

    Returns one row per joining water: ``{"split", "water", "mouths", "sections", "included",
    "own_row", "with_cut", "negated", "only_the_end"}``; `sections` is what is KEPT OUT (empty unless it is).
    Public, like `resolve_carve_outs`, so the review app shows what the builder kept out."""
    if not _tribs.CONFLUENCE_CUT_EXCLUDES_THE_JOINING_WATER:
        return []
    words = " ".join(str(rule.get(k) or "") for k in ("verbatim", "extent_text"))
    rows: list[dict] = []
    done: set[tuple[str, str]] = set()
    extents = rule.get("extents") or []
    if resolved is None:
        resolved = [_resolve.resolve_extent(registry, graph, covered, ex)
                    if isinstance(ex, dict) else None for ex in extents]
    for ex, got in zip(extents, resolved):
        if not isinstance(ex, dict) or got is None or ex.get("watershed") \
                or ex.get("op") not in ("upstream_of", "downstream_of", "between"):
            continue
        for cut in got.get("cuts") or ():
            sid, kind, label = cut["split"], cut["kind"], cut["label"]
            if kind != "confluence" and not ("confluence" in label.lower()
                                             and " near " in f" {label.lower()} "):
                continue
            # THE WHOLE CUT (T141): its principal line, then each side channel it crosses — a joiner
            # hung on a side channel at the cut is at the cut too. A row names the place it was found.
            for i, (blk, m) in enumerate(cut_places(cut)):
                rows += _joiners_at(graph, registry, owned, entry, words, sid, kind, label, blk, m,
                                    done, principal=(i == 0),
                                    stays_out=bool(rule.get(JOINING_WATER_STAYS_OUT_KEY)),
                                    licensing=is_licensing(rule))
    return rows


def is_licensing(rule: dict) -> bool:
    """Is this a LICENSING record (`licensing.PLACED_KINDS`: a class of water, a stamp), not a fishing rule?"""
    # `licensing.as_rule` hands the record's kind over as `type`; a raw record carries it as `kind`
    return rule.get("kind") in PLACED_KINDS or rule.get("type") in PLACED_KINDS


#: POLICY (T679 D5, owner 2026-11-12): AT A DFO PLACE'S CONFLUENCE CUT THE JOINING WATER STAYS OUT unless DFO's words
#: add it ("same as provincial, the joining water stays out unless DFO's words add tributaries"). A DFO place has no
#: table of rows to say which joining water is a water of its own (`owned`), so before T1752 `confluence_excludes` (a water
#: with no row went with the cut) would have taken EVERY joining water in; a DFO place's rule carries
#: `JOINING_WATER_STAYS_OUT_KEY` (`reach.dfo_salmon`), and only its words (rule 1, "including …") or its signs (rule 2)
#: take the joining water in. False = every joining water goes with the cut, as before (the mutation pin).
DFO_JOINING_WATER_STAYS_OUT = True
#: POLICY (T679 D4, owner 2026-11-12): the printed-word reads stay regexes over `verbatim`, and A READ THAT MATCHED BEFORE
#: AND NO LONGER MATCHES STOPS THE RUN, naming the row (`reach.word_reads`, the accepted list
#: `regulations/word_reads.json`). False = the run reports the lost reads and goes on (the mutation pin).
A_WORD_READ_THAT_STOPS_MATCHING_STOPS_THE_RUN = True
#: the rule key a DFO place's rule carries (set by `reach.dfo_salmon`, never by the corpus)
JOINING_WATER_STAYS_OUT_KEY = "_joining_water_stays_out"
#: the rule key of a DFO place that rides in another DFO place's entry (`regs.dfo_salmon.entries`), read by
#: `climbs_head_lakes` alone (T1665)
DFO_SIBLING_KEY = "_dfo_sibling"
#: T761: the key on a DFO place's rest extent (`entries._DFO_REST`, set by `entries.to_reach_input`, never by the
#: corpus): `{dormant: [ids], undrawn: {id: why}}` — the listed places left out of the subtraction, for the diagnostic
DFO_REST_KEY = "_dfo_rest"
#: POLICY (T761, owner 2026-11-15): A DFO PLACE'S REST HAS ITS OWN BOUNDS (`Extent.bounds`): it is the rest of that
#: stretch, not of the whole water ("upstream of CNR bridge … to a point above the Babine, excluding the areas below").
#: False = the bounds are ignored and the rest is of the whole water (the mutation pin).
DFO_REST_HAS_ITS_OWN_BOUNDS = True
#: POLICY (T761): A DFO REST SKIPS A LISTED PLACE THAT DOES NOT BIND, and names it (`complement` `skipped`) — one sibling
#: whose cut is not built no longer leaves the whole rest `complement_unknown` (Nanaimo). A rule-book rest keeps
#: `classify.COMPLEMENT_UNKNOWN_IF_A_SIBLING_DOES_NOT_BIND` (AGENTS 13). False = the DFO rest goes unknown too.
DFO_REST_SKIPS_A_LISTED_PLACE_THAT_DOES_NOT_BIND = True
#: T761 "areas and times": the diagnostic a DFO rest emits with its listed places' sections inside its bounds,
#: `{behind: {listed id: [sections]}}` — lifted into the place's reach row (`reach.dfo_salmon.resolve_all` `behind`),
#: where `deliver.salmon` puts the rest after those places in the chain
REST_BEHIND = "rest_behind"
#: ONE TRIBUTARY LOGIC FOR THE BOOK AND DFO (T1177, owner 2026-11-26: "unless you have exact dfo words saying what they
#: mean by tributaries we should have a single tributary logic that is the saame across the board"). DFO prints no
#: definition of "tributaries": its sport fishing glossary (`fm-gp/rec/definitions-eng.html`, the copies of 2026-10-28
#: and 2026-11-11 under `data/source/dfo/tidal_area_pages/`) has none, its salmon glossary (`fm-gp/salmon-saumon/gloss-eng.html`)
#: only "Head water tributaries: Streams located where runoff begins", and no freshwater region page says what its
#: "including tributaries" takes in. So a DFO place walks as the book's rows do: its lake's through-river is its
#: tributary unless DFO's words keep it out (`_through_rivers`), and a whole-water place climbs its head lake
#: (`climbs_head_lakes`). Which places walk at all is still DFO's words for each place (RULINGS T16, `side_streams`), and
#: the joining water at a DFO confluence cut stays out unless its words add it (T679 D5, `DFO_JOINING_WATER_STAYS_OUT`:
#: a stretch's end, the owner's own ruling for DFO). False = the mutation pin: T743 and T1053's DFO refusals below.
ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES = True
#: HISTORY (T743, 2026-11-15; D5's reason applied to T468; retired by `ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES`): A DFO LAKE
#: PLACE'S THROUGH-RIVER ABOVE THE LAKE STAYED OUT unless DFO's words named it. T468 takes a lake row's through-river in when it has "no row of its own", and a DFO place
#: is resolved with no table of rows (`owned` None), so EVERY through-river read as unrowed: "Redsand Lake, including
#: tributaries" (a lake on the Kitsumkalum mainstem 2 km below Kitsumkalum Lake) took the Kitsumkalum River above it,
#: Kitsumkalum Lake's whole basin with it — 2,635 of its 2,639 sections, 3,086 km — and "Kitsumkalum Lake, including
#: tributaries" took the 1,643 sections of the river above the lake; the Kitsumkalum River has DFO places of its own on
#: the same page. Keyed on the same rule key as D5 (`JOINING_WATER_STAYS_OUT_KEY`), so the reach run and the review app
#: (both shape the rule in `dfo_salmon.entries.to_reach_input`) agree by construction. Reported in the `through_river`
#: diagnostic (`stays_out`). Its switch `DFO_THROUGH_RIVER_STAYS_OUT` is gone: `ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES` off
#: is that behaviour (the mutation pin).


def _joiners_at(graph, registry, owned, entry, words, sid, kind, label, blk, m, done, *,
                principal: bool = True, stays_out: bool = False, licensing: bool = False) -> list[dict]:
    """`confluence_excludes`' rows for the water joining at ONE place `(blk, m)` of cut `sid`. On a
    side channel (`principal=False`) only a joiner the label NAMES is taken: the unnamed fallback of
    a curated confluence cut is its principal line's alone."""
    rows: list[dict] = []
    found = "at the cut"
    if kind == "confluence":
        head = name_key(label.split("\u2192")[0])          # the one name key (T61 2.8)
        joiners = _tribs.confluence_joiners(graph, blk, m, names=(head,)) if head else ()
        if principal:
            joiners = joiners or _tribs.confluence_joiners(graph, blk, m)
            if not joiners and head and THE_WATER_AT_A_CONFLUENCE_CUT_IS_THE_ONE_THAT_BRINGS_ITS_NAMED_WATER:
                joiners, found = _bringer(graph, blk, m, head)
    else:
        near = _tribs.confluence_joiners(graph, blk, m,
                                         near=_tribs.CONFLUENCE_NEAR_M)
        joiners = frozenset(j for j in near
                            if name_key(graph.nodes[j].display_name or "")
                            and name_key(graph.nodes[j].display_name) in name_key(label))
    by_name: dict[str, set[str]] = {}
    for j in joiners:
        by_name.setdefault((graph.nodes[j].display_name or "").strip(), set()).add(j)
    for water, mouths in sorted(by_name.items()):
        if (sid, water) in done:
            continue
        done.add((sid, water))
        included = _rule_includes(words, water)
        negated = not included and _rule_excludes(words, water)
        own = own_rows(registry, owned, mouths, entry.get("entry_id"))
        only_the_end = bool(
            _tribs.A_CREEK_NAMED_ONLY_AS_A_RULES_END_STAYS_OUT and kind == "confluence"
            and not included and not negated and not own and not licensing)
        with_cut = bool(
            not included and not negated and not own and not only_the_end
            and not (stays_out and DFO_JOINING_WATER_STAYS_OUT)
            and _tribs.CONFLUENCE_WATER_WITHOUT_A_ROW_GOES_WITH_THE_CUT)
        subtree = sorted(_tribs.subtree(graph, mouths))
        rows.append({"split": sid, "water": water or "(unnamed)",
                     "mouths": sorted(mouths), "included": included,
                     "negated": negated, "own_row": own, "with_cut": with_cut,
                     "only_the_end": only_the_end,
                     "signs_below": _signs_below(words, water),
                     "signs_above": _signs_above(words, water),
                     "found": found,
                     "blk": blk, "m": m, "subtree": subtree,
                     "sections": [] if (included or with_cut) else subtree})
    return rows


#: POLICY (T804, owner 2026-11-16 question 9: "we need a trigger for why they are out? … what is the condition just so it
#: is a universal rule"): THE WATER JOINING AT A CONFLUENCE CUT IS THE ONE THAT BRINGS THE CUT'S NAMED WATER TO THE
#: LINE. Ruling T9 (a joining water with a row of its own stays out of the stretch rule; one with none goes with the
#: cut) asks which water joins AT the cut, and the lookup asked only for the named stream's own mouth within 1 m of the
#: cut. The Morice's "from Gosnell Creek to Lamprey Creek" cut is named for Gosnell Creek, which never meets the Morice:
#: it joins the Thautil River 222 m above the Thautil's mouth, and the Thautil meets the Morice 20 m below the cut. No
#: joiner was found, T9 never ran, and the closure walked up the Thautil and Gosnell Creek (both with rows of their own)
#: and every stream feeding them: 1,827 sections. When neither the named stream nor any stream joins within 1 m, the
#: joining water is the one meeting the line within `CONFLUENCE_NEAR_M` that is the named stream or carries it (the named
#: stream lies in its subtree), the nearest such — and T9 decides it as before (`found` in the `confluence_cut`
#: diagnostic says how it was found). False = the mutation pin (no joiner, the walk takes it all, as before).
THE_WATER_AT_A_CONFLUENCE_CUT_IS_THE_ONE_THAT_BRINGS_ITS_NAMED_WATER = True


def _bringer(graph, blk: str, m: float, head: str) -> tuple[frozenset, str]:
    """(mouths, how found) of the water that brings the stream named `head` to line `blk` near `m`
    (`THE_WATER_AT_A_CONFLUENCE_CUT_IS_THE_ONE_THAT_BRINGS_ITS_NAMED_WATER`): the named stream's own mouth within
    `CONFLUENCE_NEAR_M`, else the nearest stream meeting the line there whose subtree holds a stream of that name.
    (frozenset(), "") when none does."""
    near = _tribs.CONFLUENCE_NEAR_M
    named = _tribs.confluence_joiners(graph, blk, m, near=near, names=(head,))
    if named:
        return named, "the named water joins near the cut"
    by_dist: dict[str, float] = {}
    for nid in _tribs.confluence_joiners(graph, blk, m, near=near):
        for ei in graph.down_adj.get(nid, []):
            e = graph.edges[ei]
            if e.at_measure is not None and getattr(graph.nodes.get(e.to_node), "blk", None) == blk:
                by_dist[nid] = min(by_dist.get(nid, float("inf")), abs(e.at_measure - m))
        by_dist.setdefault(nid, float("inf"))
    # one water may meet the line by several mouths (a braid): group by name, nearest water first
    groups: dict[str, set[str]] = {}
    for nid in by_dist:
        groups.setdefault((graph.nodes[nid].display_name or "").strip(), set()).add(nid)
    for water, mouths in sorted(groups.items(), key=lambda kv: (min(by_dist[n] for n in kv[1]), kv[0])):
        if not water:
            continue
        if any(name_key(graph.nodes[s].display_name or "") == head for s in _tribs.subtree(graph, mouths)
               if s in graph.nodes):
            d = min(by_dist[n] for n in mouths)
            return frozenset(mouths), ("it carries the named water" + (f", {d:.0f} m from the cut" if d != float("inf")
                                                                         else ""))
    return frozenset(), ""


_OWN_INDEX: dict = {}


def own_rows(registry, owned, mouths, entry_id=None) -> tuple[str, ...]:
    """The table rows OF ITS OWN the water at `mouths` has: the entries in `owned`
    (`outside.rowed_waters`) matching a registry item that holds one of the mouths, other than
    `entry_id` (the cut's own row) and any row whose `see` pointer sends part of its water back to
    `entry_id` ("Downstream of Hwy 20: see Atnarko/Bella Coola Rivers" — Young Creek at the
    Atnarko is the Atnarko row's). Empty when `owned` is None. An `owned` value may list bare
    entry ids (no pointers)."""
    if not owned:
        return ()
    key = (id(registry), id(owned))
    idx = _OWN_INDEX.get(key)
    if idx is None or idx[0] is not registry or idx[1] is not owned:
        by_sec: dict[str, set[str]] = {}
        for item in owned:
            for sec in (registry[item].section_ids if item in registry else ()):
                by_sec.setdefault(sec, set()).add(item)
        if len(_OWN_INDEX) > 8:
            _OWN_INDEX.clear()
        idx = (registry, owned, by_sec)
        _OWN_INDEX[key] = idx
    items = {i for m in mouths for i in idx[2].get(m, ())}
    got: set[str] = set()
    for i in items:
        for row in owned[i]:
            eid, sees = (row, ()) if isinstance(row, str) else row
            if eid != entry_id and entry_id not in sees:
                got.add(eid)
    return tuple(sorted(got))


def _rule_excludes(words: str, water: str) -> bool:
    """Do the rule's words keep the joining water OUT — "…, but not including the Muchalat or Heber
    Rivers"? Matched on the water's first word anywhere in the phrase after "not including"."""
    import re
    first = (water or "").split(" ")[0]
    if not first:
        return False
    for m in re.finditer(r"\bnot\s+includ\w*\s+([^.;]{0,80})", words, re.IGNORECASE):
        if re.search(r"\b" + re.escape(first) + r"\b", m.group(1), re.IGNORECASE):
            return True
    return False


def _signs_above(words: str, water: str) -> bool:
    """The mirror of `_signs_below`: signs the words put ABOVE the joining water's confluence
    ("signs located upstream of the X River confluence, and downstream to …") put the confluence
    inside a reach running DOWN from them, and the joining water is walked (user ruling 2026-09-30:
    signs up- or downstream of a confluence mean the joining water is included)."""
    import re
    first = (water or "").split(" ")[0]
    if not first:
        return False
    return bool(re.search(
        r"\bsigns?\b[^.;]{0,60}?\b(?:upstream|above)\s+(?:of\s+)?(?:the\s+)?"
        r"(?:confluence\s+of\s+(?:the\s+)?[^.;]{0,40}?\band\s+)?" + re.escape(first) + r"\b",
        words, re.IGNORECASE))


def _signs_below(words: str, water: str) -> bool:
    """Do the rule's words put the boundary signs BELOW the joining water's confluence — "from white
    triangular fishing boundary signs located downstream of the Meziadin River confluence, and
    upstream to the Hwy 37 bridge" (Nass River)? Then the curated cut sits on the confluence only
    for want of a sign position: the confluence is INSIDE a reach running up from the signs, and
    the joining water is walked like any tributary (the Slesse principle, "signs 100 m downstream
    of the confluence of the Chilliwack River and Slesse Creek"). "Signs … downstream near the
    confluence of Mobbs Creek" (Lardeau) says only where the signs stand, and is not this."""
    import re
    first = (water or "").split(" ")[0]
    if not first:
        return False
    return bool(re.search(
        r"\bsigns?\b[^.;]{0,60}?\b(?:downstream|below)\s+(?:of\s+)?(?:the\s+)?"
        r"(?:confluence\s+of\s+(?:the\s+)?[^.;]{0,40}?\band\s+)?" + re.escape(first) + r"\b",
        words, re.IGNORECASE))


def _rule_includes(words: str, water: str) -> bool:
    """Do the rule's words take the joining water in — "including Macleod Creek", "upstream of and
    including Hemmingsen Creek", "(including Cameron Cr.)"? Matched on the water's first word, which
    is what the book abbreviates least ("Cameron Cr.", "North White River")."""
    import re
    first = (water or "").split(" ")[0]
    if not first:
        return False
    for m in re.finditer(r"\binclud\w*\s+(?:the\s+)?" + re.escape(first) + r"\b", words,
                         re.IGNORECASE):
        # "…, but not including the Muchalat or Heber Rivers" (Gold River) says the opposite.
        if not re.search(r"\bnot\s*$", words[max(0, m.start() - 8):m.start()], re.IGNORECASE):
            return True
    return False


def _runs_up_from(graph, reach, row) -> bool:
    """Does `reach` go on UP the cut's line from the confluence at `row` (blk, m)?"""
    for s in reach:
        n = graph.nodes.get(s)
        if n is not None and n.blk == row.get("blk") and n.down_m >= row["m"] - 1.0:
            return True
    return False


def _stem_to_first_lake(graph, mouths, registry=None) -> frozenset[str]:
    """A JOINING WATER'S OWN STEM FROM ITS MOUTH UP TO ITS FIRST LAKE: the mouth pieces and
    every stream piece reached from them by the river's own `continuation` edges — never a
    `lake_out` edge (the lake is where the stem ends), never a confluence (a tributary is the
    walk's to collect). What a `between` from the mouth to the lake outlet would select
    (user ruling 2026-10-03, RU-14). Each step up is also one `tributaries.may_enter` allows (T117):
    never into a canal, nor a water the joining river drains into."""
    ctx = _tribs.reach_context(graph, mouths)
    out: set[str] = set()
    stack = sorted(mouths)
    while stack:
        nid = stack.pop()
        if nid in out:
            continue
        # THE WATER KIND, never the node's shape (T121): a river's own polygon or a slough on the
        # stem is the river going on (`water_kind.kind_of`, the registry's answer); a lake stops it
        if _resolve._kind_of(graph, nid, registry) != "stream":
            continue
        out.add(nid)
        for ei in sorted(graph.up_adj.get(nid, [])):
            e = graph.edges[ei]
            if e.kind == "continuation" and e.from_node in graph.nodes \
                    and _resolve._kind_of(graph, e.from_node, registry) == "stream" \
                    and e.from_node not in out \
                    and _tribs.may_enter(ctx, e.from_node, nid, e, via=_tribs.UP) is None:
                stack.append(e.from_node)
    return frozenset(out)


def _runs_down_from(graph, reach, row) -> bool:
    """Does `reach` go on DOWN the cut's line from the confluence at `row` (blk, m)?"""
    for s in reach:
        n = graph.nodes.get(s)
        if n is not None and n.blk == row.get("blk") and n.up_m <= row["m"] + 1.0:
            return True
    return False


def _expander(graph, registry, covered, rule, entry, *, cuts=None, region=None, owned=None,
              resolved=None, heads: bool = False, stops=None):
    """A closure that expands one rule's reach to its tributaries.

    The rule's `tributary_excludes` are resolved to sections and passed as BLOCKED, so each
    removes the named stream *and everything above it*. Blocking during the walk rather than
    subtracting afterwards also stops the walk descending through excluded water into
    catchments that drain only through it.

    `stops` (`lake_row_stops`, the corpus's): every lake row's printed exception, which also stops this walk where
    it climbs through that lake (`A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT`); None: none.

    `region` holds a REGIONAL ROW's walk to its region(s), applied to what the walk returns — the
    walk is what leaves the region, as it is what leaves a `within_area` (`outside.region_limit`).

    `heads` (`climbs_head_lakes`): the walk climbs the head lakes of the rule's own reach — never of a confluence
    stem's, which stops at its first lake (RU-14) — and each is reported (`expand.heads`, the `head_lake` diagnostic).
    """
    detail, excluded = resolve_carve_outs(entry, rule, registry, graph, covered)
    passed = carve_out_passed(detail)
    starts = carve_out_starts(graph, registry, owned, entry, rule, detail)
    # THE ENTRY'S OWN WATER is the extent's, never the walk's
    # (`tributaries.THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER`): every section of every water item
    # the entry matches. An AREA item is not a water — a zone row's walk starts inside it.
    own_water = frozenset(s for i in covered or () if not str(i).startswith("area:")
                          and i in registry for s in registry[i].section_ids)
    # The water joining at a confluence cut, and everything above it (`confluence_excludes`). Never
    # the reach itself: a braid can make a piece of it an ancestor of the joining mouth.
    # Computed on the first walk only: a joining river's subtree can be most of a basin (the
    # Thompson at the Fraser), and most rules never walk.

    def expand(reach, *, only=False):
        if expand.confluence is None:
            rows = confluence_excludes(entry, rule, registry, graph, covered, owned=owned,
                                       resolved=resolved)
            # A joining water whose mouth is IN the reach is the reach going on under another
            # name (the Atnarko's closure runs on up the South Atnarko to Tenas Lake), not a
            # water the cut names to end it.
            for row in rows:
                if set(row["mouths"]) & set(reach):
                    row.update(sections=[], in_reach=True, with_cut=False)
                elif (row.get("signs_below") and _runs_up_from(graph, reach, row)) or (
                        row.get("signs_above") and _runs_down_from(graph, reach, row)):
                    # ...and one whose confluence the rule's words put inside the reach (signs
                    # BELOW it, the reach running up from them: `_signs_below`; or ABOVE it, the
                    # reach running down: `_signs_above`) is walked, whichever piece FWA hung
                    # its mouth on.
                    row.update(sections=[], in_reach=True, with_cut=True)
            expand.confluence = rows
        joining = {s for row in expand.confluence for s in row["sections"]}
        blocked = excluded | (joining - set(reach))
        walk_passed = set(passed)
        applied: list = []
        if stops and A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT:
            # ANOTHER LAKE ROW'S PRINTED EXCEPTION holds for this walk too, ABOVE THAT LAKE, THROUGH IT (the walk applies
            # it, `tributaries_of_reach` `stops`, `tributaries.A_STOP_HOLDS_THROUGH_ITS_LAKE`): never on a walk whose own
            # reach or water is that lake or the excepted water (it is that row's, or its own), and never on a path that
            # does not pass the lake (a lake row inside the excepted river: Windermere Lake on the Columbia above Kinbasket)
            mine = set(reach) | own_water
            applied = [st for st in stops if not ((st.lakes | st.excluded | st.passed) & mine)]
        # EVERY INFLOW OF THE RULE'S LAKE IS ITS TRIBUTARY (T1177): the river on the lake's own line, unless a printed
        # exception keeps it out (`_through_rivers`)
        inflows, drop, expand.through = _through_rivers(graph, registry, owned, entry, rule, reach, own_water,
                                                        blocked)
        # WATER JOINING THE ROW'S OWN STREAM ABOVE ITS LAKE IS THE LAKE'S TRIBUTARY (T1177, Whiteswan): the own stream
        # flowing into the rule's lake is walked past, never collected (it keeps its own rules), and what joins it is
        # collected; then no piece of the own water is the walk's
        climbed, expand.own_climbed = _own_streams_into_its_lakes(graph, registry, reach, own_water, blocked,
                                                                  words=_rule_words(rule))
        if climbed:
            inflows = inflows | climbed
            walk_passed |= own_water - set(reach)
        # A JOINING WATER WITH A ROW OF ITS OWN THAT THE SIGNS PULL INTO THE CUT IS BOUNDED LIKE
        # A `between` (user ruling 2026-10-03, RU-14): its own stem from its mouth up to its
        # FIRST LAKE, walked with the reach — so its tributaries below the lake come with it and
        # the lake at its top stops the walk as a lake at any reach's top does. The Nass's
        # closure "from signs below the Meziadin confluence up to the Hwy 37 bridge" takes the
        # Meziadin River from the Nass to the Meziadin Lake outlet and never the 1,178 streams
        # feeding the lake (Hanna, Tintina, Strohn …). (T1086) That holds for the NASS's stretch rule only: the
        # Meziadin River's OWN ✱ row is a whole-water rule and climbs through Meziadin Lake (RULINGS T18, T1053).
        stems: set[str] = set()
        for row in expand.confluence:
            if row.get("with_cut") and row.get("own_row"):
                stem = _stem_to_first_lake(graph, row["mouths"], registry) - blocked - set(reach) \
                    - own_water
                row["bounded_at_lake"] = True
                row["stem"] = sorted(stem)
                stems |= stem
        climb = frozenset(reach) if heads else frozenset()
        met: list = []
        got = _tribs.expand(graph, frozenset(reach) | stems, only=only, excluded=blocked,
                            passed=walk_passed, cuts=cuts, registry=registry,
                            own=own_water - set(reach) - stems - climbed, climb_from=climb, inflows=inflows,
                            stops=[(st.lakes, st.excluded, st.passed) for st in applied], met=met)
        if climb:
            expand.heads = [{**v, "name": graph.nodes[v["lake"]].display_name or "(unnamed)"}
                            for v in _tribs.head_lake_verdicts(graph, frozenset(reach) | stems, climb_from=climb,
                                                               blocked=blocked, own=own_water - set(reach) - stems)]
        # A JOINING WATER THE RULE'S OWN WORDS TAKE IN, OR ONE THAT GOES WITH THE CUT AND HAS NO ROW OF ITS OWN: its subtree joins the
        # walk on whichever side the rule is — the walk alone would find it on one side only, the
        # piece FWA hung its mouth on. Streams only, like every walk (`tributaries.expand`); a
        # carve-out's water stays out.
        with_cut: set[str] = set()
        for row in expand.confluence:
            if row.get("with_cut") and set(row["mouths"]) & own_water and not row.get("in_reach"):
                row["joined"] = 0              # the entry's own water past the cut: the extent's
                continue
            if (row["included"] and not row.get("in_reach")) or (row.get("with_cut") and not row.get("own_row")):
                add = {s for s in row["subtree"]
                       if s not in blocked and s not in walk_passed and s not in own_water
                       and (not _tribs.STREAMS_ONLY
                            or _resolve._kind_of(graph, s, registry) == "stream")}
                row["joined"] = len(add)
                with_cut |= add
            elif row.get("with_cut"):
                row["joined"] = len(set(row["subtree"]) & got)
        # A CREEK THAT ONLY MARKS WHERE A CARVE-OUT STARTS (`A_CREEK_WHERE_A_CARVE_OUT_STARTS_STAYS_IN`): the river it joins is
        # collected up to the cut, so the creek is too
        for row in starts:
            row["joined"] = 0
            if any((n := graph.nodes.get(s)) is not None and n.blk == row["blk"] and abs(n.up_m - row["m"]) <= 1.0
                   for s in got | set(reach)):
                add = {s for s in row["subtree"] if s not in row["carved"] and s not in joining and s not in own_water
                       and s not in walk_passed
                       and (not _tribs.STREAMS_ONLY or _resolve._kind_of(graph, s, registry) == "stream")}
                row["joined"] = len(add - got)
                with_cut |= add
        expand.carve_starts = starts
        got = frozenset((got | with_cut) - (drop - set(reach) - own_water))
        for row in expand.through:
            if row["inlet"] in inflows:
                # what the walk took through it: the through-river and everything above it the walk reached
                row["joined"] = len(set(_tribs.subtree(graph, {row["inlet"]})) & (got - set(reach)))
        for row in expand.own_climbed:
            # what the walk took through the own stream: what joins it above the lake, never the stream itself
            row["joined"] = len(set(_tribs.subtree(graph, {row["inlet"]})) & (got - set(reach) - own_water))
        # a lake row's exception this walk met: the walk entered that row's lake (`tributaries_of_reach` `met`)
        expand.stopped = sorted({(applied[i].entry_id, applied[i].rule_id) for i in met})
        if region is None:
            return got
        kept = {s for s in got if s in region}
        expand.out_of_region += len(got) - len(kept)
        return kept

    expand.out_of_region = 0
    expand.confluence = None
    expand.through = []
    expand.own_climbed = []
    expand.carve_starts = []
    expand.heads = []
    expand.stopped = []
    return expand


#: POLICY (T1752, P2, owner 2026-11-26: "this should follow the same rules as other tributary climbs. if a cw doesnt say
#: includes tribs it is only for itself ... otherwise the license climbs the same as what we just said and gets overridden
#: by upstream cw titles the same way too"; shown the size, 2026-12-22: "Only the licence"): A DESIGNATION ON ITS WHOLE
#: WATER, TRIBUTARIES INCLUDED, CLIMBS THROUGH ITS HEAD LAKE as a fishing rule does (`climbs_head_lakes`, RULINGS T18):
#: the Stellako's Class II reaches the streams above François Lake, the Lakelse's, the Yakoun's and the Elk's those above
#: their lakes. The law says the same: B.C. Reg. 125/90 Schedule A lists each water as "includes unspecified tributaries
#: unless indicated by an *". What a stream above then carries is `licensing.first_classified_downstream`'s, as before:
#: the first classified water it flows into. The lake itself is walked, never covered. False = the mutation pin (T1053's
#: proposal: no climb).
LICENSING_CLIMBS_HEAD_LAKES = True

#: (T1053) the diagnostic a whole-water walk writes for its head lakes (`build_reach`): `{lakes: [{lake, name, below,
#: climbed, reason}]}`, `reason` the walk's typed refusal of a lake it did not climb
HEAD_LAKE = "head_lake"


#: POLICY (T1665; owner 2026-12-22, q-answers-8, "Does such a closure go on above the lake?": "Yes, closed too"; again
#: 2026-12-28, "i think yes to this we should do it too"): A STRETCH THAT RUNS TO THE TOP OF ITS RIVER CLIMBS THE LAKE
#: THERE. "No Fishing in tributaries upstream of and including Holt Creek" (Cowichan River) stopped at the outlet of
#: Cowichan Lake and left the creeks that feed the lake open; the Alouette's "upstream of 216th Street" stopped at
#: Jacobs Lake, on the North Alouette. An `upstream_of` extent has no upper end of its own, so it climbs as a `whole` one does. A stretch with
#: an upper end ("downstream of Y Lake", "between X and Y Lake") still ends there. The lake itself is walked, never
#: covered (T1), and every guard above it stands. THE BOOK'S ROWS ONLY: he was asked about them, and DFO's places print
#: an upper end that is stored as `upstream_of` ("... upstream to the Great Central Lake Dam", "signs near the outlet of
#: Morice Lake to Gosnell Creek"): a DFO stretch stops at the lake as before. False = the mutation pin.
AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE = True


def climbs_head_lakes(rule: dict) -> bool:
    """Does this rule's walk climb its water's head lakes (`tributaries.A_WHOLE_WATERS_WALK_CLIMBS_ITS_HEAD_LAKE`,
    T1053)? A rule whose extents all run to the top of their water: every one `whole` — a book row's, and since T1177 a
    DFO place's too (`ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES`: DFO prints no meaning of its own for "tributaries") — or
    `upstream_of` in a row of the book (`AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE`, T1665), never a DFO place's
    stretch. A stretch with an upper end ("downstream of Y Lake") never does. With the policy off a DFO place
    (`JOINING_WATER_STAYS_OUT_KEY`) does not climb at all."""
    dfo = bool(rule.get(JOINING_WATER_STAYS_OUT_KEY))
    if dfo and not ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES:
        return False
    open_top = AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE and not dfo and not rule.get(DFO_SIBLING_KEY)
    to_the_top = ("whole", "upstream_of") if open_top else ("whole",)
    extents = rule.get("extents") or []
    return bool(extents) and all(isinstance(ex, dict) and ex.get("op") in to_the_top for ex in extents)


#: POLICY (T772, owner 2026-11-17 "Yes, show me the list"): A THROUGH-RIVER THAT STAYS OUT OF A LAKE'S WALK STAYS OUT
#: WITH ITS SIDE CHANNELS. The walk refuses the river entering the lake on its outlet line (`through_inlets`), but a side
#: channel of that river — a piece carrying the RIVER'S OWN watershed code — that enters the lake by a mouth of its own
#: came in as a lake tributary, with what feeds it: "Kitsumkalum Lake, including tributaries" took 16 side-channel
#: pieces (14.6 km) of the Kitsumkalum River above the lake. When the through-river stays out (the rule's words, or a DFO
#: place's T743; since T1177 a row of its own no longer keeps it out), the river and its side channels entering the
#: lake, and everything above them, are taken out of the walk (`drop`; never the lake's own water or the reach).
#: Reported as `channels_out` on the `through_river` diagnostic. False = the mutation pin.
A_THROUGH_RIVER_STAYS_OUT_WITH_ITS_SIDE_CHANNELS = True

#: POLICY (T1177; owner 2026-11-27, RULINGS T19: "thatr seems like a fair assumption"): A LAKE ROW'S PRINTED EXCEPTION
#: STOPS EVERY WALK THAT CLIMBS THROUGH THAT LAKE. Since every inflow of a rule's lake is its tributary
#: (`tributaries.EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`), a lower lake's walk climbs through the reservoirs above
#: it: Lake Revelstoke's (and Lower Arrow Lake's) "Bull trout catch and release" through Mica Dam into Kinbasket Lake —
#: and, read literally, on up the Columbia River above Kinbasket, the water Kinbasket's own row prints "Does not include
#: Columbia River upstream of Kinbasket Reservoir" for (about 20,800 km). The rulings say "climb through everything" and
#: "only shouldnt be if an exception is listed saying otherwise"; an exception printed on the UPPER lake's row also
#: holds for the lower rows (the narrower reading, built first and then ruled): a carve-out (`tributary_excludes`) of a
#: lake's tributaries row (`tributaries_only`, every water it binds a lake) blocks every other walk where it climbs
#: through that lake (`lake_row_stops`, handed to every walk by `build_reaches`), as it blocks the row's own walk. Never
#: a walk whose own reach or water is that lake or the excepted water. Reported per rule (`lake_stop` diagnostic).
#: False = the literal reading (the mutation pin).
A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT = True
#: (T1177) the diagnostic a walk writes for the lake rows' printed exceptions it was stopped by: `{rows: [[entry, rule]]}`
LAKE_STOP = "lake_stop"


@dataclass(frozen=True)
class LakeStop:
    """One lake row's printed exception (`A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT`): the row's lake
    sections, and what its carve-outs block (`excluded`) and walk past (`passed`), as `resolve_carve_outs` resolves them."""
    entry_id: str
    rule_id: str
    lakes: frozenset
    excluded: frozenset
    passed: frozenset


def _may_be_a_lake_stop(rule) -> bool:
    """A rule `lake_row_stops` resolves: `tributaries_only`, with carve-outs and extents."""
    return bool(rule.get("tributaries_only") and rule.get("tributary_excludes") and rule.get("extents"))


def lake_row_stop_inputs(ents) -> list:
    """What decides `lake_row_stops` besides the graph and the registry, as plain data: each row with a rule it resolves,
    by entry id, with its `matched` items (what `covered_ids` gives its extents: the stop's lakes) and those rules whole
    (extents and carve-outs). A cache of the stops keys on it (the review app, T1177 review round 2)."""
    return [(e["entry_id"], list(e.get("matched") or []), rules)
            for e in sorted(ents, key=lambda x: x["entry_id"])
            if (rules := [r for r in e.get("rules") or [] if _may_be_a_lake_stop(r)])]


def lake_row_stops(ents, registry, graph, covered_fn=None) -> tuple[LakeStop, ...]:
    """Every lake tributaries row's printed exception, for every walk of the run
    (`A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_THROUGH_IT`): a rule with `tributaries_only` and `tributary_excludes`
    whose extents bind lakes only (`extent.resolve_extent`, the registry's water kind). Sorted: one answer per corpus."""
    out: list[LakeStop] = []
    for e in sorted(ents, key=lambda x: x["entry_id"]):
        covered = covered_fn(e, registry) if covered_fn else _covered_ids(e, registry)
        for rule in e.get("rules") or []:
            if not _may_be_a_lake_stop(rule):
                continue
            lakes: set[str] = set()
            for ex in rule["extents"]:
                got = _resolve.resolve_extent(registry, graph, covered, ex) if isinstance(ex, dict) else None
                lakes |= set((got or {}).get("sections") or ())
            if not lakes or any(_resolve._kind_of(graph, s, registry) != "lake" for s in lakes):
                continue
            detail, excluded = resolve_carve_outs(e, rule, registry, graph, covered)
            passed = carve_out_passed(detail)
            if excluded or passed:
                out.append(LakeStop(e["entry_id"], rule["rule_id"], frozenset(lakes), frozenset(excluded),
                                    frozenset(passed)))
    return tuple(out)


#: POLICY (T1177 review): A LAKE AT A STRETCH'S TOP IS NO LAKE THE RULE BINDS. "A stream is not a tributary of itself": a
#: stretch rule ("X River downstream of Y Lake", or an area or cut that sweeps the lake in at the stretch's top) never takes
#: what feeds the lake above it, even if the lake lands in its reach. A lake counts for
#: `tributaries.EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY` when it is the entry's own water or an extent names it
#: (`item_id` / `item_ids`), or when it does not drain straight into a stream piece of the reach. False = every lake in
#: the reach counts (the mutation pin).
A_LAKE_AT_A_STRETCHS_TOP_IS_NO_LAKE_THE_RULE_BINDS = True


#: POLICY (T1177; owner 2026-11-27 ~11:00, Whiteswan Lake's inlet & outlet streams, with the map in front of him:
#: "Include them: No Fishing all year (Recommended)"): WATER JOINING THE ROW'S OWN STREAM ABOVE ITS LAKE IS THE LAKE'S
#: TRIBUTARY. "Everything flowing into a lake is its tributary" (RULINGS T19): a creek that reaches the lake by joining the
#: row's own stream above the lake flows into the lake. The walk never enters the entry's own water
#: (`tributaries.THE_WALK_NEVER_ENTERS_THE_ENTRYS_OWN_WATER`, AGENTS 63), so for Whiteswan's r5 (the lake whole,
#: tributaries only) the outlet item's own line above the lake (1.1 km, r1's) held out the seven creeks and Moose Lake's
#: streams feeding it (14.0 km). Exactly: for a rule whose every reach section is a LAKE, each piece of the entry's own
#: water that is a STREAM and flows straight into one of those lakes (on the lake's own line or not) is walked PAST: the
#: walk climbs through it and the own water above it, collecting what joins them and never the own water itself (it keeps
#: its own rules' extents). Never below the lake (the walk climbs only up), never for a reach holding any stream piece (a
#: river row, a river through a mid-river lake, an outlet stretch: "a stream is not a tributary of itself" holds), never
#: through a carve-out. Reported per inflow (`own_stream_climbed` diagnostic). False = the own water holds what joins it
#: out of the walk (the mutation pin).
WATER_JOINING_THE_ROWS_OWN_STREAM_ABOVE_ITS_LAKE_IS_THE_LAKES_TRIBUTARY = True
#: (T1177) the diagnostic: `{lake, inlet, water, joined}` per own-stream inflow the walk climbed through
OWN_STREAM_CLIMBED = "own_stream_climbed"
#: (T2113) the diagnostic of `A_CREEK_WHERE_A_CARVE_OUT_STARTS_STAYS_IN`: `{split, water, joined}`
CARVE_OUT_START = "carve_out_start"


def _rule_words(rule) -> str:
    """The rule's printed words a printed exception is read from (`_rule_excludes`)."""
    return " ".join(str(rule.get(k) or "") for k in ("verbatim", "extent_text"))


def _own_streams_into_its_lakes(graph, registry, reach, own_water, blocked, *, words: str = "") -> tuple[frozenset, list[dict]]:
    """`WATER_JOINING_THE_ROWS_OWN_STREAM_ABOVE_ITS_LAKE_IS_THE_LAKES_TRIBUTARY`: the pieces of the entry's own water that
    are streams flowing straight into a lake of `reach`, when every piece of `reach` is a lake; and one diagnostic row per
    piece (`joined` filled after the walk). Empty when the policy is off or the reach holds a stream. A printed exception
    keeps a piece out: a carve-out (`blocked`) or the rule's words ("not including X", `_rule_excludes`: reported,
    `negated`)."""
    if not WATER_JOINING_THE_ROWS_OWN_STREAM_ABOVE_ITS_LAKE_IS_THE_LAKES_TRIBUTARY or not reach or not own_water:
        return frozenset(), []
    if any(_resolve._kind_of(graph, s, registry) != "lake" for s in reach):
        return frozenset(), []
    out: set[str] = set()
    rows: list[dict] = []
    for lake in sorted(reach):
        for ei in sorted(graph.up_adj.get(lake, ())):
            src = graph.edges[ei].from_node
            if src in reach or src in out or src not in own_water or src in blocked or src not in graph.nodes \
                    or _resolve._kind_of(graph, src, registry) != "stream" or any(r["inlet"] == src for r in rows):
                continue
            water = (graph.nodes[src].display_name or "").strip()
            negated = bool(water) and _rule_excludes(words, water)
            if not negated:
                out.add(src)
            rows.append({"lake": lake, "inlet": src, "water": water or "(unnamed)", "joined": 0,
                         **({"negated": True} if negated else {})})
    return frozenset(out), rows


#: POLICY (T1177; owner 2026-11-27, Upper Arrow Lake's tributaries: "it should climb all the way to kinbasket lake i
#: think?", confirmed "yes it doesnt matter anyways because lake revelstoke has same regs for its tributaries but yes this
#: is what we do"): A RIVER STRETCH IN A LAKE'S TRIBUTARIES ROW IS THE LAKE'S OWN UPPER END. "UPPER ARROW LAKE'S
#: TRIBUTARIES" binds the lake and the drawdown area, "that water known as either Upper Arrow Lake or Columbia River
#: (depending on the reservoir's level), located between Hwy 1 bridge in Revelstoke and ..." (p.40): FWA draws the lake
#: at low water, so the row's extents add the Columbia from the bridge down to the lake polygon. That stretch is the lake
#: (the lake's head is the bridge), not a river stretch "from x to y": the river above the bridge is the lake's
#: through-river inflow, taken like any (`tributaries.EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`), and the walk
#: climbs on through Lake Revelstoke to Kinbasket's printed exception (`A_LAKES_PRINTED_EXCEPTION_STOPS_EVERY_WALK_
#: THROUGH_IT`). Exactly: a book rule, `tributaries_only`, whose entry's waters are all lakes and whose reach holds one of
#: them and stream pieces that each drain, through the reach's stream pieces, into that lake, some of them ON THE LAKE'S
#: OWN RIVER LINE (the blue line its outflow leaves by, `tributaries._through_blks`; never a tributary's stretch, "Y Creek
#: downstream of Z"); the inflow is each stream or lake joining such a line piece by a main-stem edge
#: (`MAINSTEM_EDGE_KINDS`) from outside the reach (the drawdown's side channel 356368656 is no line piece). Every printed
#: exception still holds (a carve-out, the rule's words). A river row's stretch is untouched ("a stream is not a
#: tributary of itself"), and so is a lake row's stretch that does not drain into its lake. Reported as a
#: `through_river` row. False = the walk stops at the stretch's top, the bridge (the mutation pin).
A_RIVER_STRETCH_IN_A_LAKE_ROW_IS_THE_LAKES_OWN_UPPER_END = True


def _lake_upper_end_inlets(graph, registry, entry, rule, reach, own_water) -> list[tuple[str, str]]:
    """`A_RIVER_STRETCH_IN_A_LAKE_ROW_IS_THE_LAKES_OWN_UPPER_END`: `(lake, inflow)` per main-stem inflow at the top of a
    lake tributaries row's river stretch that drains into the row's lake. Empty when the policy is off or the shape is
    not that."""
    if not A_RIVER_STRETCH_IN_A_LAKE_ROW_IS_THE_LAKES_OWN_UPPER_END or not rule.get("tributaries_only") \
            or rule.get(JOINING_WATER_STAYS_OUT_KEY):
        return []
    matched = [registry.get(i) if hasattr(registry, "get") else None for i in entry.get("matched") or ()]
    if not matched or any(it is None or str(getattr(it.kind, "value", it.kind)).lower() != "lake" for it in matched):
        return []
    kind = {s: _resolve._kind_of(graph, s, registry) for s in reach}
    lakes = {s for s, k in kind.items() if k == "lake" and s in own_water}
    stretch = {s for s, k in kind.items() if k == "stream" and s not in own_water}
    if not lakes or not stretch:
        return []
    # which lake each stretch piece drains into, down through the stretch
    into: dict[str, str] = {}
    for s in sorted(stretch):
        seen, todo, hit = {s}, [s], None
        while todo and hit is None:
            for ei in graph.down_adj.get(todo.pop(), ()):
                t = graph.edges[ei].to_node
                if t in lakes:
                    hit = t
                    break
                if t in stretch and t not in seen:
                    seen.add(t)
                    todo.append(t)
        if hit is None:
            return []                          # a piece that does not drain into the lake: no lake's upper end
        into[s] = hit
    # only the stretch's pieces ON THE LAKE'S OWN RIVER LINE carry the river on above it (a side channel of the drawdown
    # rejoins it); none: a tributary's stretch ("Y Creek downstream of Z"), no lake's upper end
    line = {s for s in stretch if (n := graph.nodes.get(s)) is not None and n.blk
            and n.blk in _tribs._through_blks(graph, into[s])}
    if not line:
        return []
    out: set[tuple[str, str]] = set()
    for s in sorted(line):
        for ei in graph.up_adj.get(s, ()):
            e = graph.edges[ei]
            if e.kind in MAINSTEM_EDGE_KINDS and e.from_node not in reach and e.from_node in graph.nodes:
                out.add((into[s], e.from_node))
    return sorted(out)


def _named_lakes(rule, registry) -> set[str]:
    """The sections of the lakes the rule's extents name by `item_id` / `item_ids`."""
    out: set[str] = set()
    for ex in rule.get("extents") or []:
        if not isinstance(ex, dict):
            continue
        for iid in [ex.get("item_id")] + list(ex.get("item_ids") or []):
            it = registry.get(iid) if iid and hasattr(registry, "get") else None
            k = getattr(it, "kind", None)
            if it is not None and str(getattr(k, "value", k)).lower() == "lake":
                out |= set(it.section_ids)
    return out


def _tops_a_stretch(graph, registry, lake, reach) -> bool:
    """Does the lake drain straight into a STREAM piece of the reach (the lake at the top of a stretch)?"""
    for ei in graph.down_adj.get(lake, ()):
        t = graph.edges[ei].to_node
        if t in reach and _resolve._kind_of(graph, t, registry) == "stream":
            return True
    return False


def _through_rivers(graph, registry, owned, entry, rule, reach, own_water, blocked):
    """THE THROUGH-RIVER OF EVERY LAKE THE RULE BINDS (`tributaries.EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY`,
    T1177; T468 before it): for each lake of `reach`, each inflow the walk would refuse as the river running through it
    (`tributaries.through_inlets`: the stream on the lake's outlet line, or the next lake up it). Returns
    `(inflows, drop, rows)`: the inflows the walk takes as tributaries; what is taken out of the walk with a through-river
    that stays out (`A_THROUGH_RIVER_STAYS_OUT_WITH_ITS_SIDE_CHANNELS`); one `through_river` diagnostic row per inflow
    (`joined` is filled after the walk). Only a printed exception keeps an inflow out: a carve-out (`blocked`), the rule's
    words ("not including X River"), a DFO place's T743 with one logic off (`ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES`); the entry's own water is its
    extents' (AGENTS 63). A row of its own is reported (`own_row`), and keeps the river out only with the policy off (the
    mutation pin: T468's rule)."""
    words = " ".join(str(rule.get(k) or "") for k in ("verbatim", "extent_text"))
    # T743: a DFO place has no rows to say which through-river is a water of its own — it stays out unless named
    stays_out = bool(rule.get(JOINING_WATER_STAYS_OUT_KEY)) and not ONE_TRIBUTARY_LOGIC_FOR_DFO_PLACES
    every = _tribs.EVERY_INFLOW_OF_A_RULES_LAKE_IS_ITS_TRIBUTARY
    inflows: set[str] = set()
    drop: set[str] = set()
    rows: list[dict] = []
    named = _named_lakes(rule, registry) | own_water
    pairs: list[tuple[str, str]] = []
    for lake in sorted(reach):
        if (not every and lake not in own_water) or _resolve._kind_of(graph, lake, registry) != "lake":
            continue
        if A_LAKE_AT_A_STRETCHS_TOP_IS_NO_LAKE_THE_RULE_BINDS and lake not in named \
                and _tops_a_stretch(graph, registry, lake, reach):
            continue
        pairs += [(lake, inlet) for inlet in sorted(_tribs.through_inlets(graph, reach, lake))]
    if every:
        # the river above a lake row's river stretch that is the lake's own upper end (Upper Arrow's drawdown area)
        pairs += _lake_upper_end_inlets(graph, registry, entry, rule, reach, own_water)
    for lake, inlet in pairs:
        if inlet in blocked or inlet in own_water:
            continue
        water = (graph.nodes[inlet].display_name or "").strip()
        own = own_rows(registry, owned, {inlet}, entry.get("entry_id"))
        negated = bool(water) and _rule_excludes(words, water)
        held = stays_out and not (bool(water) and _rule_includes(words, water))
        out = negated or held or (bool(own) and not every)
        if not out:
            inflows.add(inlet)
        channels: set[str] = set()
        if out and A_THROUGH_RIVER_STAYS_OUT_WITH_ITS_SIDE_CHANNELS:
            # the river's side channels entering the lake by mouths of their own: the river's own code, a stream
            code = graph.nodes[inlet].wsc
            channels = {e.from_node for e in (graph.edges[i] for i in graph.up_adj.get(lake, []))
                        if code and e.from_node not in reach and e.from_node != inlet
                        and e.from_node in graph.nodes and graph.nodes[e.from_node].wsc == code
                        and e.from_node not in own_water} if code else set()
            if channels:
                drop |= set(_tribs.subtree(graph, channels)) - set(reach) - own_water
        rows.append({"lake": lake, "inlet": inlet, "water": water or "(unnamed)",
                     "own_row": list(own), "negated": negated, "joined": 0,
                     **({"stays_out": True} if held else {}),
                     **({"channels_out": len(channels)} if channels else {})})
    return frozenset(inflows), drop, rows


def scope_resolutions(e: dict, covered: list[str], registry, graph) -> list[tuple[dict, dict | None]]:
    """Each of the entry's scope extents with what `resolve_extent` made of it (None: unresolved) —
    resolved once per entry for `entry_scope` and `scope_unclassified` both."""
    return [(sc, _resolve.resolve_extent(registry, graph, covered, sc)) for sc in e.get("extents") or []]


#: T546 item 2: A ROW WHOSE SCOPE DOES NOT RESOLVE BINDS NOTHING. When the entry states scope extents and
#: any of them fails, or together they place no section, every rule of the row is unresolved
#: `scope_unresolved` (`entry_scope` returns an EMPTY clip; `build_reach` reads it) — never unclipped,
#: which spread one stretch's closure (or exemption) along the whole river, and never narrowed to the
#: parts that resolved. Guarded by the reach cache's POLICY_VERSION (36).
A_FAILED_SCOPE_UNBINDS_THE_ROW = True


def entry_scope(e: dict, covered: list[str], registry, graph, *, resolved=None):
    """The stretch the ENTRY is about, or (None, []) when it is about the whole water.

    The synopsis qualifies a row in its NAME — "FRASER RIVER (upstream of the CPR Bridge
    at Mission)" — and the rules inside almost never restate it. Returns
    ``(sections, failed)``, `failed` the scope extents that did not resolve; a scope that cannot
    be resolved is REPORTED, never treated as "do not clip", which would silently widen a
    regional row to the entire river.

    A REGIONAL ROW'S REGION is applied by `build_reach`, not here: to the extents that mean "this
    row's water" (`_row_water`), whether or not the row states a scope. The Fraser's four regional
    rows each bound all 251 Fraser sections before it.

    Public because the review app clips with it: two copies of "which stretch is this row" is
    how the app and the bundle came to disagree once already (AGENTS 16).
    """
    out: set[str] = set()
    failed: list[dict] = []
    pairs = scope_resolutions(e, covered, registry, graph) if resolved is None else resolved
    for sc, got in pairs:
        if got is None:
            failed.append(sc)
            continue
        out |= set(got.get("sections") or ())
    if not pairs:
        return None, []
    if A_FAILED_SCOPE_UNBINDS_THE_ROW and (failed or not out):
        # T546 item 2: an EMPTY clip, never None — `build_reach` makes every rule of the row unresolved
        # `scope_unresolved`. A scope resolving to no section is as broken as one that fails, and a part
        # that failed would silently narrow the row to the parts that resolved.
        return frozenset(), failed or [sc for sc, _ in pairs]
    return (out or None), failed


def scope_unclassified(e: dict, covered: list[str], registry, graph, clip, *,
                       resolved=None, why: dict | None = None) -> list[str]:
    """The pieces the entry's scope extents report as unplaceable (straddling), minus any its
    scope placed anyway — what `entry_scope` silently leaves out of every rule of the row.
    `resolved`: `scope_resolutions` already made (the reach run passes the one `entry_scope` read).
    `why`: a dict to fill with each piece's typed reason (`extent`'s `unclassified_why`)."""
    out: set[str] = set()
    pairs = resolved if resolved is not None else (
        (sc, None) for sc in e.get("extents") or [])
    for sc, got in pairs:
        if not isinstance(sc, dict) or sc.get("op") in ("whole", "within"):
            continue
        if resolved is None:
            got = _resolve.resolve_extent(registry, graph, covered, sc)
        if got is not None:
            out |= set(got.get("unclassified") or ())
            if why is not None:
                for p, w in (got.get("unclassified_why") or {}).items():
                    why.setdefault(p, w)
    return sorted(out - set(clip or ()))


def unplaced_pieces(diagnostics) -> list[dict]:
    """T546 item 3: EVERY PIECE THE RUN WITHHELD FROM A BINDING — one row per (entry, rule, piece) of an
    `unclassified` (not included) or `scope_unclassified` diagnostic, with its typed reason. Written to
    `report.json` (`unplaced`), printed by the CLI and counted by the binding diff, so a closure piece the
    reach cannot place (Noons Creek, Seymour River below the cut) is never only a line in a diagnostics file."""
    out = []
    for d in diagnostics:
        if d.kind not in ("unclassified", "scope_unclassified"):
            continue
        pay = d.payload or {}
        if pay.get("included"):
            continue
        reasons = pay.get("reasons") or {}
        for p in pay.get("pieces") or ():
            out.append({"entry_id": d.entry_id, "rule_id": d.rule_id, "piece": p,
                        "reason": reasons.get(p, "unknown"), "kind": d.kind})
    return sorted(out, key=lambda x: (x["entry_id"], x["rule_id"], x["piece"]))


def _row_water(ex: dict, matched=()) -> bool:
    """Does this extent reach as far as "the row's own water" goes — so that a regional row's
    region (`outside.region_limit`) must say where it stops?

    Two shapes do: a `whole` of the row's own water (no item, or only items the row matched —
    Region 2's "No Fishing for steelhead, Fraser River mainstem" names the Fraser it matched), and a
    one-sided cut (`upstream_of`, `downstream_of`), which runs to the end of the water. The Fraser's regional rows are matched to
    the whole river: Region 5's `whole` must mean the Region 5 stretch, and Region 3's "exempt from
    spring closure upstream of the Thompson River" must stop where Region 3 does, not run up the
    Fraser through Regions 5 and 7.

    A reach the book bounds at BOTH ends (`between`), a `whole` of ANOTHER item, and an area are
    where the book put them, even across a region line: the Region 7 Stellako row's fly-only reach
    lies between two signs below the François Lake bridge, inside Region 6's polygon, and holding
    it to Region 7 erased it. A `within_area` already says where it stops.
    """
    if not isinstance(ex, dict) or ex.get("within_area"):
        return False
    op = ex.get("op")
    if op == "whole":
        named = ([ex["item_id"]] if ex.get("item_id") else []) + list(ex.get("item_ids") or [])
        return all(i in set(matched or ()) for i in named)
    return op in ("upstream_of", "downstream_of")


def split_parent_refs(entries, registry, graph) -> list[str]:
    """Every place a record names a lake that is cut into parts, in this build (see
    `pipeline.atlas.waters.added_lakes.split_parents`). Empty = clean."""
    from pipeline.atlas.waters.added_lakes.split_parents import refs_to_parents, split_parents
    return refs_to_parents(entries, split_parents(registry))


def gone_refs(entries, registry) -> list[str]:
    """Every item id an entry names — `matched`, an extent's `item_id` / `item_ids` / `outside_items`
    (entry, rule, licensing, carve-out: `registry.flowing.ID_KEYS`) — that is neither an item of this
    registry nor an id it absorbed (those are `absorbed_refs`' to name). One line each; empty = clean."""
    from pipeline.atlas.registry.flowing import ID_KEYS, alias_map
    amap = alias_map(registry)
    out: list[str] = []

    def scan(o, where: str) -> None:
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ID_KEYS:
                    for i in ([v] if isinstance(v, str) else list(v or ())):
                        if i not in registry and i not in amap:
                            out.append(f"{where} {k}: {i}")
                else:
                    scan(v, where)
        elif isinstance(o, list):
            for x in o:
                scan(x, where)

    for e in iter_entries(entries):
        scan(e, str(e.get("entry_id") or "?"))
    return out


def _area_scope(entry: dict) -> bool:
    """Is the entry's scope an AREA — every scope extent a `within` (a zone chapter's region)?"""
    ex = entry.get("extents") or []
    return bool(ex) and all(isinstance(x, dict) and x.get("op") == "within" for x in ex)


def _clip(got: dict, clip: set[str], area_scope: bool = False) -> dict:
    """Cut a resolved reach down to the entry's scope.

    An empty result is kept as an empty reach rather than turned into None: "this rule
    selects nothing inside this row's stretch" is a real answer, and `classify` turns it
    into `empty_after_scope` rather than confusing it with an unresolvable extent.

    A walk `seed` (an extent limited by `within_area`, `classify.WALK_BEFORE_AREA`) is cut to a
    REACH scope — a row about part of a river walks from that part — but not to an AREA scope: a
    zone chapter's region is the same kind of limit as `within_area`, so it joins it and is
    applied after the walk. Clipping the seed to Region 6 is what emptied "lake trout from the
    Fraser watershed" in the Region 6 table.
    """
    out = {
        **got,
        "sections": [s for s in got.get("sections") or () if s in clip],
        "unclassified": [s for s in got.get("unclassified") or () if s in clip],
    }
    if "seed" in got:
        if area_scope:
            out["within_area"] = [s for s in got.get("within_area") or () if s in clip]
        else:
            out["seed"] = [s for s in got["seed"] if s in clip]
    return out


class ScopeGateError(RuntimeError):
    """A row with rules whose scope does not resolve (`scope_gate`)."""


def scope_gate(bindings) -> None:
    """T546 item 2: raise `ScopeGateError` naming every entry whose rules are unresolved
    `scope_unresolved` — a row with no rules (a pointer row) only stays listed in `report.scope_unresolved`."""
    held: dict[str, int] = {}
    for b in bindings:
        if b.reason is Reason.scope_unresolved:
            held[b.entry_id] = held.get(b.entry_id, 0) + 1
    if held:
        raise ScopeGateError(f"{len(held)} entr{'y' if len(held) == 1 else 'ies'} with rules have a scope that "
                             "does not resolve (every rule held unresolved `scope_unresolved`) — fix the "
                             "entry's scope extents:\n  "
                             + "\n  ".join(f"{e}: {n} rule(s)" for e, n in sorted(held.items())))


class LineOwnerGateError(RuntimeError):
    """A water's rule or DFO place reaches its assigned lines' OLD water through the tributary walk (`line_owner_gate`)."""


def line_owner_gate(graph, registry, entries, bindings, dfo_rows=None, owners=None) -> None:
    """(T1259, review M1 b) THE OLD WATER IS NEVER THE NEW WATER'S TRIBUTARY: for every water that `waters/line_owners.json`
    gave lines to (the graph's assigned pieces, `names.is_assigned_line`), no section of the lines' OLD water (every
    piece carrying an assigned piece's own watershed code, outside the new water's item: the old river's main line and
    its same-code channels) may take a rule of the new water's entries through the tributary walk (`via_tributary`),
    or a section of a DFO place named for the new water. Raises naming each; the walk's own refusal is
    `tributaries.AN_ASSIGNED_LINE_NEVER_LEADS_INTO_ITS_OLD_WATER`, this is the check that it held.

    NEVER A PASS THAT CHECKED NOTHING (re-review 3): `owners` (the curated entries; None reads the curated file) with
    no assigned piece in the graph for one of them is refused (a lost marking, a stale graph); so is a new water with
    no DFO place of its name, unless its entry says why it has none (`no_dfo_places`). `dfo_rows` None: the DFO places
    were not resolved (a run without --out), and it says so."""
    from pipeline.atlas.graph.names import LINE_OWNER_NOTE, is_assigned_line, load_line_owners
    if owners is None:
        from pipeline.common.curated import CURATED
        owners = load_line_owners(CURATED.waters.line_owners)
    codes: dict[str, set] = {}
    for n in graph.nodes.values():
        if is_assigned_line(n) and n.wsc:
            t = next(t for t in n.name_tuples if str(t.note or "").startswith(LINE_OWNER_NOTE))
            codes.setdefault(f"gnis:{t.gnis_id}", set()).add(n.wsc)
    bad = []
    for e in owners or ():
        if e["water"] not in codes:
            bad.append(f"{e['water']}: `line_owners.json` gives it blue lines {list(e['blks'])} but the graph holds no "
                       f"assigned piece of it (a lost marking or a graph built before the entry): nothing was checked")
    by_water = {e["water"]: e for e in owners or ()}
    for new, cs in sorted(codes.items()):
        it = registry.get(new)
        if it is None:
            raise LineOwnerGateError(f"line owners: {new} has assigned lines but no registry item")
        own = set(it.section_ids)
        old = {nid for nid, n in graph.nodes.items() if n.wsc in cs and nid not in own and not is_assigned_line(n)}
        mine = [b for b in bindings if new in ((entries.get(b.entry_id) or {}).get("matched") or ())]
        for b in mine:
            hit = old & set(getattr(b, "via_tributary", ()) or ())
            if hit:
                bad.append(f"{b.entry_id} {b.rule_id}: {len(hit)} section(s) of {new}'s assigned lines' old water "
                           f"through the tributary walk, e.g. {sorted(hit)[:3]}")
        slug = "-".join(str(it.name).lower().split())
        if dfo_rows is None:
            places = "DFO places NOT checked (no --out: they are not resolved in this run)"
        else:
            rows = [r for r in dfo_rows if str(r.get("location_id", "")).split(":")[1:2] == [slug]]
            for row in rows:
                hit = old & set(row.get("sections") or ())
                if hit:
                    bad.append(f"dfo {row['location_id']}: {len(hit)} section(s) of {new}'s assigned lines' old water, "
                               f"e.g. {sorted(hit)[:3]}")
            if not rows and not (by_water.get(new) or {}).get("no_dfo_places"):
                bad.append(f"{new}: no DFO place is named for it ({slug}): its places went unchecked (say why in its "
                           f"entry's `no_dfo_places` if it has none)")
            places = f"{len(rows)} DFO place(s) of {slug}"
        print(f"  line owners  {new}: {len(old):,} old-water section(s) (codes {', '.join(sorted(cs))}) checked "
              f"against {len(mine)} binding(s) of its entries and {places}: {sum(1 for x in bad if new in x)} refused")
    if bad:
        raise LineOwnerGateError("the old water of an assigned line became its new water's tributary, or the check "
                                 "had nothing to check:\n  " + "\n  ".join(bad))


class StraddleGateError(RuntimeError):
    """A braid still straddles a cut after the atlas swept it (`straddle_gate`)."""


#: THE STRADDLE GATE (T67, owner 2026-10-24). The atlas cuts every braid that attaches to the host on both
#: sides of a cut (`splits.braid_sweep`), and the reach reads the cut on every line it crosses
#: (`extent.A_CUT_SEVERS_EVERY_LINE_IT_CROSSES`), so no piece may still be `straddles_the_cut`. One that
#: is means the sweep missed it — the run stops and names it, never places it by a rule of thumb (E15 is
#: gone). The reasons counted are the reach's own typed words (`extent._by_measure`).
STRADDLE_GATE_REASONS = frozenset({"straddles_the_cut", "joins_a_straddling_braid"})


class UnplacedGateError(RuntimeError):
    """A piece the reach could not place that the owner has not accepted (`unplaced_gate`)."""


#: THE KEY OF AN UNPLACED PIECE, as `unplaced_piece_calls.json` names it: who withheld it (an entry id, or a DFO
#: location id), the rule ("" for an entry's scope or a DFO place), the piece, and the reach's typed reason. A piece
#: that moves, or is withheld for another reason, is a new piece: the owner looks again.
UNPLACED_KEY = ("entry_id", "rule_id", "piece", "reason")


def load_unplaced_calls(path=None) -> list[dict]:
    """T632: THE UNPLACED PIECES THE OWNER ACCEPTED — the `accepted` rows of `unplaced_piece_calls.json`
    (`CURATED.waters.unplaced_piece_calls`; a missing file raises). `proposed` rows are NOT read: a proposal is not an
    acceptance (memory: everything added is a proposal). A row missing a key, or accepting a provincial piece that
    straddles a cut (the straddle gate, T67: fixed in the atlas, never accepted), is refused."""
    import json
    from pathlib import Path
    from pipeline.common.curated import CURATED
    p = Path(path) if path is not None else Path(CURATED.waters.unplaced_piece_calls)
    data = json.loads(p.read_text(encoding="utf-8"))
    rows = data.get("accepted")
    if not isinstance(rows, list):
        raise ValueError(f"{p}: `accepted` must be a list")
    for r in rows:
        missing = [k for k in UNPLACED_KEY + ("accepted_by", "accepted_on") if not isinstance(r.get(k), str)]
        if missing:
            raise ValueError(f"{p}: accepted row {r} lacks {missing}")
        if r.get("kind") != "dfo" and r["reason"] in STRADDLE_GATE_REASONS:
            raise ValueError(f"{p}: {r['entry_id']}/{r['rule_id']} {r['piece']}: a provincial piece that straddles a "
                             "cut is never accepted — the atlas's braid sweep must cut it (T67, straddle gate)")
    return rows


def unplaced_verdict(pieces, accepted) -> tuple[list, list]:
    """THE GATE'S RULE (T632), shared with the save-time check (`pipeline.regs.review.withheld`, T779): the pieces no
    `accepted` row names, and the accepted keys (`UNPLACED_KEY` tuples, sorted) that name no piece — stale."""
    def key(x):
        return tuple(x.get(k) or "" for k in UNPLACED_KEY)
    ok = {key(r) for r in accepted}
    have = {key(x) for x in pieces}
    return [x for x in pieces if key(x) not in ok], sorted(ok - have)


def unplaced_gate(pieces, accepted) -> None:
    """T632 (owner 2026-11-11: "stop the build unless accepted"): raise `UnplacedGateError` naming every unplaced
    piece — a provincial rule's or entry scope's (`unplaced_pieces`) or a DFO place's (`dfo_salmon.unplaced`), ANY
    reason — that no `accepted` row names, and every accepted row that names no piece of this run (stale: the piece
    moved, was placed, or its reason changed — the owner looks again; an acceptance never carries over unseen)."""
    bad, stale = unplaced_verdict(pieces, accepted)
    if bad or stale:
        lines = [f"{x['entry_id']}/{x['rule_id'] or '-'}: {x['piece']} ({x['reason']})" for x in bad]
        lines += [f"STALE acceptance {e}/{r or '-'}: {p} ({why}) — no such piece in this run; remove the row"
                  for e, r, p, why in stale]
        raise UnplacedGateError(
            f"{len(bad)} unplaced piece(s) not accepted, {len(stale)} stale acceptance(s) — place the piece (a cut, an "
            "extent) or have the owner accept it in data/curated/waters/unplaced_piece_calls.json `accepted`:\n  "
            + "\n  ".join(lines))


def straddle_gate(diagnostics) -> None:
    """Raise `StraddleGateError` naming every (entry, rule, piece) the reach left straddling a cut."""
    bad = []
    for d in diagnostics:
        if d.kind not in ("unclassified", "scope_unclassified"):
            continue
        reasons = (d.payload or {}).get("reasons") or {}
        for p in sorted(reasons):
            if reasons[p] in STRADDLE_GATE_REASONS:
                bad.append(f"{d.entry_id}/{d.rule_id or '-'}: {p} ({reasons[p]})")
    if bad:
        raise StraddleGateError(f"{len(bad)} piece(s) still straddle a cut after the braid sweep:\n  "
                                + "\n  ".join(bad[:50]) + ("\n  …" if len(bad) > 50 else ""))
