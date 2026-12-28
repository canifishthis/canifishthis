"""Build the REGISTRY — the parser's single source of truth (DESIGN decision 2026-08-14).

Groups the stream graph's section-nodes into `RegistryItem`s (gnis -> wsc -> blk for streams; wbk for
lakes) and, for each, collects the **bindable boundaries** on it — the cut-points a rule's `Extent`
selects against. Boundaries come from the nodes' section bounds: curated splits (`split:{id}`) and the
auto lake edges (`lake:{wbk}`) the graph build already made. Names/variants come straight from the
graph nodes (which merged blk-chains and applied name_variants), so a confluence like Sitkatapa —
named only in name_variants, not FWA GNIS — is labelled correctly here.

    from pipeline.atlas.registry import build_registry
    registry = build_registry(graph)        # {item_id: RegistryItem}
"""

import logging
import re
from collections import Counter, defaultdict
from dataclasses import replace

from pipeline.atlas.graph.names import plain_name
from pipeline.common.models import (WATERBODY_KINDS, NameRecord, NameSource, NodeKind, RegistryBoundary, RegistryItem,
                                   StreamGraph, StreamNode)
from pipeline.common.name_sources import is_official, label_of
from pipeline.common.names import key
from pipeline.common.split_ids import readable_slug
from pipeline.common.utils.wsc import trim_wsc
from pipeline.common.utils import wsc as _wsc
from pipeline.common.water_kind import flows
from pipeline.common.registry_kinds import is_water

logger = logging.getLogger(__name__)


_slug = readable_slug          # T560 item 5: one slug (common/split_ids)


def _wsc_gnis_map(graph: StreamGraph) -> dict[str, str]:
    """wsc -> the gnis of the river that OWNS that code (`wsc.code_owner`, T560 item 3: highest magnitude, lowest blk
    on a tie — the rule the graph's side-channel naming uses), so braided/unnamed segments (no gnis of their own, no
    inherited name) join their stream's item and don't fragment it. It was the first gnis met in node order."""
    by_code: dict[str, list[StreamNode]] = defaultdict(list)
    for n in graph.nodes.values():
        if n.kind not in WATERBODY_KINDS and n.gnis_id and n.wsc:
            by_code[trim_wsc(n.wsc)].append(n)
    return {k: _wsc.code_owner(ns, lambda n: (n.stream_magnitude or 0, n.stream_order or 0), lambda n: n.blk).gnis_id
            for k, ns in by_code.items()}


def _effective_gnis(n: StreamNode, wsc_gnis: dict[str, str]) -> str:
    """The gnis identifying this node's river: its own gnis, else one carried on an inherited name
    tuple (side-channel / name-variant), else its WSC's gnis. Empty if the river has no gnis at all."""
    if n.gnis_id:
        return n.gnis_id
    for t in n.name_tuples:
        if t.gnis_id:
            return t.gnis_id
    return wsc_gnis.get(trim_wsc(n.wsc), "") if n.wsc else ""


def item_id(n: StreamNode, wsc_gnis: dict[str, str]) -> str:
    """gnis (own / inherited / WSC's) -> wsc -> blk for streams; wbk for lakes. gnis-first; wsc before blk."""
    if n.kind in WATERBODY_KINDS:
        return f"wbk:{n.wbk}"
    g = _effective_gnis(n, wsc_gnis)
    if g:
        return f"gnis:{g}"
    if n.wsc:
        return f"wsc:{trim_wsc(n.wsc)}"
    return f"blk:{n.blk}"


_SRC_RANK = {s: i for i, s in enumerate(NameSource)}


def name_records(names, tuples) -> tuple[NameRecord, ...]:
    """T224: one `NameRecord` per name in `names` (order kept, duplicates dropped): the best-ranked tuple that
    carries the name gives its source, label and ref. A name no tuple carries (a curator's pinned name) is
    `override` — a person typed it."""
    best: dict[str, object] = {}
    for t in tuples:
        if t.name and (t.name not in best or _SRC_RANK[t.source] < _SRC_RANK[best[t.name].source]):
            best[t.name] = t
    out = []
    for nm in dict.fromkeys(n for n in names if n):
        t = best.get(nm)
        if t is None:
            out.append(NameRecord(name=nm, source=NameSource.override.value, label=label_of(NameSource.override)))
        else:
            out.append(NameRecord(name=nm, source=t.source.value, label=t.label or label_of(t.source),
                                  ref=t.ref, official=is_official(t.source)))
    return tuple(out)


def _primary_name(iid: str, nodes) -> str:
    """The name the item itself goes by: the display name of the nodes that own the item's gnis, else
    the most common display name (ties -> longest, for determinism)."""
    g = iid.split(":", 1)[1] if iid.startswith("gnis:") else ""
    own = [n.display_name for n in nodes if n.display_name and g and n.gnis_id == g]
    if own:
        return Counter(own).most_common(1)[0][0]
    names = Counter(n.display_name for n in nodes if n.display_name)
    if not names:
        return ""
    return max(names.items(), key=lambda kv: (kv[1], len(kv[0])))[0]


def _own_names(iid: str, nodes) -> set[str]:
    """The item's OWN searchable names: its nodes' name-tuple names, EXCEPT a name borrowed from a DIFFERENT
    waterbody (its gnis is not one of this item's own). Blind Slough is a side channel of the Stave, so its nodes
    carry ('Stave River', side_channel, gnis 14589) — kept on the node (for grouping/relationship) but NOT a
    searchable alias of Blind Slough, else 'Stave River' would resolve to two items.

    Own gnis = the item's gnis-key + any member node's own gnis + every gnis on a GAZETTED name tuple. That last
    part matters for lakes: FWA gives a waterbody up to three gazetted names (GNIS_NAME_1/2/3), each with its own id,
    so Nation Lakes legitimately answers to 'Tsayta Lake' (gnis 29218) as well. Those are the feature's OWN names;
    only an INHERITED name (side-channel / a name_variants entry keyed to a neighbour's gnis) is borrowed. A name
    tagged with SOMEONE ELSE'S gnis is a borrowed neighbour name, whatever attached it: the side-channel inheritance
    is one path; a name_variants entry keyed to the mainstem's gnis is the other, and it lands on the same inheriting
    nodes — which is how the reg name 'FRASER RIVER' became a searchable alias of all 15 Fraser channel items."""
    own_gnis = {n.gnis_id for n in nodes if n.gnis_id}
    own_gnis |= {t.gnis_id for n in nodes for t in n.name_tuples if t.gnis_id and t.source == NameSource.gazette}
    if iid.startswith("gnis:"):
        own_gnis.add(iid.split(":", 1)[1])
    return {t.name for n in nodes for t in n.name_tuples if t.name and not (t.gnis_id and t.gnis_id not in own_gnis)}


def split_distinct_names(groups: dict[str, list]) -> dict[str, list]:
    """Give a differently-NAMED side channel its own item instead of folding it into the mainstem.

    A channel with no GNIS of its own inherits the mainstem's name tuple (and so its gnis), which is
    what keeps unnamed braids attached to their river — correct. But when curation or the gazetteer
    gave that channel a name of its OWN, `display_name` already says it is a distinct water, and the
    synopsis regulates it as one (McArthur Island Slough on the Thompson, Squamish Powerhouse Channel
    on the Squamish). Folding it in did two kinds of damage: its regulation resolved to the whole
    mainstem (a no-powered-boats slough rule landing on all 82 sections of the Thompson), and the
    item took ITS name, because the item name was the longest member name — which is how the Fraser
    was displayed as 'Seabird Island North Side Channel' and the Squamish as 'Squamish Powerhouse
    Channel'.

    So: the mainstem keeps the item id and its own name; each other display name moves to its own item
    keyed by its lowest blk (the form `item_id` already uses for a stream with no gnis), which is also
    what a curated `blue_line_keys` pin resolves to.

    Only a node with NO gnis of its own moves. A node that OWNS the item's gnis is a gazetted reach of
    that very river, and curation renaming it ("Sicamous Narrows" for one reach of the Shuswap,
    '"Diana" Creek' for one of the Kloiya) does not make it a different water — splitting those out
    would give the river a second item answering to its own name and turn every plain "SHUSWAP RIVER"
    row ambiguous. Naming is handled for them by `_primary_name` instead."""
    out: dict[str, list] = {}
    for iid, nodes in groups.items():
        g = iid.split(":", 1)[1] if iid.startswith("gnis:") else ""
        main = _primary_name(iid, nodes)
        movable = [n for n in nodes
                   if n.display_name and n.display_name != main and n.gnis_id != g and not n.gnis_id]
        if not movable:
            out.setdefault(iid, []).extend(nodes)
            continue
        move = set(id(n) for n in movable)
        out.setdefault(iid, []).extend(n for n in nodes if id(n) not in move)
        extra: dict[str, list] = defaultdict(list)
        for n in movable:
            extra[n.display_name].append(n)
        for dn, ns in extra.items():
            blks = sorted(b for b in {n.blk for n in ns} if b)
            out.setdefault(f"blk:{blks[0]}" if blks else f"{iid}:{_slug(dn)}", []).extend(ns)
    return out


#: POLICY (owner Q1, 2026-10-24, T67): A DITCH IS NOT ITS RIVER. A stream piece every line of which is FWA
#: EDGE_TYPE 2300 ("Manmade – Secondary Flow") and which has no gnis of its own joined its river's item only
#: because FWA gives it the river's watershed code — the Serpentine's 168th St drainage grid (blk 355995609,
#: 355996889). It leaves the river's item and is in no item: it carries the zone rules only, never the
#: river's. An item made of nothing but such pieces (a canal that IS the water) keeps them. False is the
#: mutation pin. The braid sweep reads the same predicate (`braid_sweep.water_key`), so a ditch is never cut
#: as the river's braid either.
DITCHES_LEAVE_RIVER_ITEMS = True


def is_ditch(n: StreamNode, river_names: frozenset = frozenset()) -> bool:
    """A 2300-only stream piece with no name of its own (`DITCHES_LEAVE_RIVER_ITEMS`): no gnis, and every
    name it carries is inherited from its river (`NameSource.side_channel`). A 2300 line a curator or a
    gauge named (the Quinsam Diversion, `name_variants.json`) is a water of its own and stays. "2300-only" counts
    its WATER CROSSINGS (1450) as the ditch's own (T1012, `fwa_edge_types.is_ditch_lines`): the Serpentine's grid
    pieces are 2300 + 1450, and 12 such pieces (13.9 km, 7 rivers) were still in their river's item."""
    from pipeline.common.fwa_edge_types import is_ditch_lines
    if n.kind != NodeKind.stream or n.gnis_id or not is_ditch_lines(n.edge_types):
        return False
    inherited = {t.gnis_id for t in n.name_tuples if t.source == NameSource.side_channel and t.gnis_id}
    return all(t.source == NameSource.side_channel
               or (A_RIVERS_NAME_ON_ITS_DITCH_IS_INHERITED and t.gnis_id and t.gnis_id in inherited
                   and (t.name, t.source, t.gnis_id) in river_names)
               for t in n.name_tuples)


def river_names(iid: str, nodes) -> frozenset:
    """(name, source, gnis) of every name the river's OWN pieces carry (the nodes owning the item's gnis): a name a
    ditch shares with them reached it as the river's (`A_RIVERS_NAME_ON_ITS_DITCH_IS_INHERITED`)."""
    g = iid.split(":", 1)[1] if iid.startswith("gnis:") else ""
    return frozenset((t.name, t.source, t.gnis_id) for n in nodes if g and n.gnis_id == g for t in n.name_tuples)


#: POLICY (T1240 class 3, Q1 above): A RIVER'S OWN NAME ON ITS DITCH IS INHERITED. A name variant scoped to a river's
#: gnis (`name_variants.json` `target.gnis_ids`: Mahood Creek's "Bear Creek" / "Mahood Creek", source regulation)
#: reaches every piece carrying that gnis, the ditches that inherited it (`side_channel` tuples) too; such a tuple names
#: the river, not the ditch, so the ditch is still a ditch, when the river's own pieces carry that same name (`river_
#: names`): a curated variant naming only the ditch keeps it a water (Mahood's four 2300 + 1450 lines into its mouth's polygon,
#: 2.9 km, a part of their own reading none of the river's rules). False = the mutation pin: the four stay in Mahood.
A_RIVERS_NAME_ON_ITS_DITCH_IS_INHERITED = True


def drop_ditches(groups: dict[str, list]) -> dict[str, list]:
    """`groups` with every ditch piece (`is_ditch`) taken out of a stream item that has other pieces."""
    out: dict[str, list] = {}
    for iid, nodes in groups.items():
        if nodes and nodes[0].kind not in WATERBODY_KINDS:
            names = river_names(iid, nodes)
            keep = [n for n in nodes if not is_ditch(n, names)]
            if keep:
                out[iid] = keep
                continue
        out[iid] = nodes
    return out


#: POLICY (owner 2026-11-11, T637): A WATER NAMED ONLY BY CURATION IS ONLY ITS NAMED PIECES. An item keyed `wsc:` or
#: `blk:` has no gnis anywhere on its code, so it exists only because a curated name (`name_variants.json`) named some
#: of its pieces. Its NAMELESS pieces (no display name, no name tuple) joined it only by sharing the watershed code — the
#: hillside above an accepted cut whose reach-window name ends at the cut (the Okanagan River Oxbows channels 500162,
#: 466472, 461418-565942): the oxbow row's spring-closure exemption reached them through the code. They go back to no
#: item (zone rules only), as before the name existed. A `gnis:` item (a gazetted river and its braids) and a lake are
#: untouched. False is the mutation pin.
CURATED_NAME_ITEMS_KEEP_ONLY_NAMED = True


def _carries_a_name(n: StreamNode) -> bool:
    return bool(n.display_name) or bool(n.name_tuples)


def drop_nameless_from_curated_items(groups: dict[str, list]) -> dict[str, list]:
    """`groups` with every nameless piece taken out of a `wsc:` / `blk:` stream item that has a named piece
    (`CURATED_NAME_ITEMS_KEEP_ONLY_NAMED`). A group with no named piece at all is left as it is: the named-items
    filter in `build_registry` (or an override pin) decides it, exactly as before."""
    out: dict[str, list] = {}
    for iid, nodes in groups.items():
        if iid.startswith(("wsc:", "blk:")) and nodes and nodes[0].kind not in WATERBODY_KINDS:
            keep = [n for n in nodes if _carries_a_name(n)]
            if keep:
                out[iid] = keep
                continue
        out[iid] = nodes
    return out


STILL_RE = re.compile(r"\b(lake|lakes|pond|reservoir|lagoon)\b", re.I)
#: T547 §5 / T606 item 2: a lake drops a flowing name when ANY stream item owns it (its primary or one of its own
#: names), not only a stream's primary. Measured on the atlas promoted 2026-11-12: exactly five lakes move (Kluskoil,
#: Tsacha, Tundra, both Euchiniko Lakes polygons), each losing 'West Road River' and 'BLACKWATER RIVER'.
LAKE_CHECKS_EVERY_STREAM_NAME = True


def _norm_name(s: str) -> str:
    """THE name key (`pipeline.common.names.key`, T61 2.8): "Pend-d'Oreille River" is "Pend D'Oreille River"."""
    return key(s)


def _ref_ids(nodes) -> tuple[str, ...]:
    """Every FWA id these nodes answer to, prefixed — the ids an override might pin to this item.
    The matcher builds `id_index: ref_id -> item_id` from these to resolve curated pins.

    Streams answer to gnis (own + name-tuple gnis) + trimmed wsc + blk. LAKES answer to gnis + wbk
    ONLY: a lake node also carries the through-river's wsc/blk (the stream threading it), and emitting
    those would let a *stream* override's wsc/blk pin resolve onto the lake — a false duplicate match.
    A lake is identified by wbk (and any GNIS_ID_1/2/3 on its name tuples), never by a river code."""
    ids: set[str] = set()
    for n in nodes:
        for g in {n.gnis_id, *(t.gnis_id for t in n.name_tuples)}:
            if g:
                ids.add(f"gnis:{g}")
        if n.wbk:
            ids.add(f"wbk:{n.wbk}")
        if n.kind in WATERBODY_KINDS:
            continue                                     # wsc/blk belong to the through-river, not the lake
        if n.wsc:
            ids.add(f"wsc:{trim_wsc(n.wsc)}")
        if n.blk:
            ids.add(f"blk:{n.blk}")
    return tuple(sorted(ids))


def _boundary(b) -> RegistryBoundary | None:
    """A section end -> a bindable boundary with a READABLE id. Splits already have a readable id
    ('goat_creek_into_atnarko_river'); lakes get slug(label) ('tenas_lake') + keep the wbk."""
    if b is None:                       # natural end (outlet/headwaters) — not a bindable cut
        return None
    bid = b.boundary_id or ""
    wbk = ""
    if bid.startswith("split:"):
        rid = bid[len("split:"):]
    elif bid.startswith("lake:"):
        wbk = bid[len("lake:"):]
        rid = _slug(b.label) or f"lake_{wbk}"
    else:
        rid = bid or _slug(b.label)     # outlet / headwaters
    return RegistryBoundary(id=rid, label=b.label or "", kind=b.kind.value, ref=bid, wbk=wbk,
                            aliases=tuple(b.aliases or ()),
                            names=tuple(getattr(b, "names", ()) or ()))


def _expand(aliases, item_slug: str) -> tuple[str, ...]:
    """Alias refs -> the ids a rule can actually bind.

    A pickup relabels the boundary it reuses and carries the displaced ids forward (`sectionizer.
    _pickup`), but a ref is not always a name. `split:x` is `x` with a prefix, so the lookup's
    `{bid, "split:"+bid}` finds it. `lake:329016195` is a wbk, and the id a rule binds is the
    readable one minted right below — item slug + slug(label). Nothing recorded that spelling, so
    every displaced lake edge came back unbindable: `stamp_river__great_central_lake` resolved to
    nothing while the boundary sat there answering to a number.

    `_pickup` hands over the raw `label:<text>` and this expands it, so the readable-id rule lives
    in exactly one place. A `label:` alias is consumed here and never reaches registry.json."""
    out: list[str] = []
    for a in aliases:
        if a.startswith("label:"):
            rid = _slug(a[len("label:"):])
            if rid:
                out.append(f"{item_slug}__{rid}")
        else:
            out.append(a)
    return tuple(dict.fromkeys(out))


#: T547 §3 / T606 item 2: a lake boundary's clash suffix (`_2`, `_3`) is numbered BY THE BOUNDARY ITSELF — its lowest
#: place on the item's lines, (blue line key, route measure), then its ref — never by the order the item's nodes are
#: met, which a new cut or re-sectioning elsewhere on the river can change. A rule binding `nanaimo_river__nanaimo_
#: lakes_2` must keep meaning Second Nanaimo Lake. Measured on the atlas promoted 2026-11-12: 140 of the 141 clash
#: groups keep their numbers; Teslin River's two Hutsigola Lake edges (on two blue lines) swap, and nothing names them.
CLASH_SUFFIX_BY_PLACE = True


def item_boundaries(nodes, item_slug: str) -> tuple[RegistryBoundary, ...]:
    """The item's bindable boundaries, in the order first met, each with its readable id.

    One boundary, two instances: a lake is the UPPER bound of the piece below it and the LOWER bound of the piece
    above, and an alias is recorded on just one of those edges, so a repeat MERGES its aliases and names (skipping it
    dropped the alias whenever the un-aliased edge was seen first). Curated split ids are already globally unique and
    encode their context; auto boundaries (lake/outlet/headwaters) are item-prefixed so a shared lake stays unique per
    river, and two of them with one readable id are numbered by place (`CLASH_SUFFIX_BY_PLACE`)."""
    first: dict[str, RegistryBoundary] = {}                 # ref -> the boundary, merged; insertion = first met
    place: dict[str, tuple] = {}                            # ref -> its lowest (blk, route measure)
    for n in nodes:
        for end in (n.lower_bound, n.upper_bound):
            rb = _boundary(end)
            if rb is None:
                continue
            rb = replace(rb, aliases=_expand(rb.aliases, item_slug))
            at = (n.blk or "", end.route_measure if end.route_measure is not None else -1.0)
            if rb.ref in first:
                place[rb.ref] = min(place[rb.ref], at)
                if rb.aliases or rb.names:
                    prev = first[rb.ref]
                    merged = tuple(dict.fromkeys((*prev.aliases, *rb.aliases)))
                    names = tuple(sorted(set(prev.names) | set(rb.names)))
                    if merged != prev.aliases or names != prev.names:
                        first[rb.ref] = replace(prev, aliases=merged, names=names)
                continue
            first[rb.ref] = rb
            place[rb.ref] = at
    refs = list(first)
    if CLASH_SUFFIX_BY_PLACE:
        # curated splits mint first (their id is the curated one), then the auto edges by place
        order = ([r for r in refs if r.startswith("split:")]
                 + sorted((r for r in refs if not r.startswith("split:")), key=lambda r: (place[r], r)))
    else:
        order = refs
    rid_of: dict[str, str] = {}
    taken: set[str] = set()
    for ref in order:
        rb = first[ref]
        base = rb.id if ref.startswith("split:") else f"{item_slug}__{rb.id}"
        rid, i = base, 2
        while rid in taken:
            rid = f"{base}_{i}"; i += 1
        taken.add(rid)
        rid_of[ref] = rid
    return tuple(RegistryBoundary(id=rid_of[r], label=first[r].label, kind=first[r].kind, ref=r, wbk=first[r].wbk,
                                  aliases=first[r].aliases, names=first[r].names) for r in refs)


def pinned_by_override(overrides_path=None) -> dict[str, str]:
    """`{item_id: name}` for waterbodies an OVERRIDE names by key, and FWA does not name at all.

    THE REGISTRY KEEPS NAMED WATERS ONLY, and that is right: the 1.7M nameless stream pieces are
    bloat, and a regulation can only match something it can name. But "nameless" is decided from
    FWA and the curated name file, and there is a third naming authority the check never consulted
    — a curator writing the waterbody keys down in `overrides.json`.

    The Bluey Lake potholes are the case. The book closes nine of them:

        UNNAMED LAKES (located immediately north and south of Bluey Lake)
        **No Fishing** — known by Ministry of Forests designations as lakes
        711, 712, 713, 364 and 309 on Map 92H-088

    FWA names none of the nine. Two carry stocking names ("BLUEY 1", "BLUEY 2") through
    `name_variants.json`, so those two became items; the other seven were dropped as nameless, and
    the override that lists all nine could only bind the two that existed. A **No Fishing** closure
    silently covered two ninths of the water it names — the dangerous direction, and invisible,
    because the two that did bind made the entry look resolved.

    An override naming a key IS a name for this purpose. The item takes the override's own
    `name_verbatim`, which is what the book calls the water, so several potholes under one heading
    share a name — they are one regulated water with several polygons, and that is exactly how the
    override already describes them.
    """
    from pipeline.regs.matching.matcher import load_overrides, override_typed_ids
    if overrides_path is None:
        # The same default `reach.covered.make_matcher` resolves; "__default__" is that function's
        # sentinel, not a path, and `load_overrides` would read it as a missing file and return [].
        from pipeline.atlas.reach.covered import default_overrides
        overrides_path = default_overrides()        # curated: a missing file raises (P2)
        if not overrides_path.exists():
            raise FileNotFoundError(f"{overrides_path} not found")
    out: dict[str, str] = {}
    for e in load_overrides(overrides_path):
        nm = ((e.get("criteria") or {}).get("name_verbatim") or "").strip()
        if not nm:
            continue
        for tid in override_typed_ids(e):
            if tid.startswith("wbk:"):
                out.setdefault(tid, nm)
    return out


def build_registry(graph: StreamGraph, prof=None, pinned: dict[str, str] | None = None, *,
                   source=None, city_mouths=None) -> dict[str, RegistryItem]:
    """Group section-nodes into RegistryItems (one coded stream / lake = one item) with their
    bindable boundaries. gnis-first grouping, braid-unified via the WSC->gnis map.

    ``source``: the source tree the drainage areas are read from (`pfma_drainage.basin_areas`: the management areas
    and the FWA streams) — the atlas build passes its own (`--source`, T1333; T667 slice 8: the mini release builds
    from an invented one); None reads the configured source root, as every caller did before.

    ``city_mouths`` (`pfma_drainage.city_tidal_mouths` of the build's added streams, T1246): the city creeks' own
    tidal mouths, so each takes the Area its mouth lies in. Refused as None when the graph holds an added city line
    (a negative blk): the creeks would silently drain to no Area.

    ``prof`` (optional ``pipeline.common.utils.profiling.Profiler``) breaks the ~60-min stage into
    sub-phases; pass one or set env ``PIPELINE_PROFILE=1`` to see where the time goes."""
    import time
    from pipeline.common.utils.profiling import Profiler
    prof = prof or Profiler()
    pinned = pinned if pinned is not None else pinned_by_override()

    with prof.phase("wsc_gnis map (scan all nodes)"):
        wsc_gnis = _wsc_gnis_map(graph)
    with prof.phase("group nodes by item_id"):
        groups: dict[str, list[StreamNode]] = defaultdict(list)
        for n in graph.nodes.values():
            groups[item_id(n, wsc_gnis)].append(n)
        if DITCHES_LEAVE_RIVER_ITEMS:
            groups = drop_ditches(groups)
        groups = split_distinct_names(groups)      # a NAMED side channel is its own water, not a reach
        if CURATED_NAME_ITEMS_KEEP_ONLY_NAMED:
            groups = drop_nameless_from_curated_items(groups)   # T637: a curated name ends at its cut

    registry: dict[str, RegistryItem] = {}
    _t_items = time.perf_counter()
    # The names of everything that will become a STREAM item — the set a lake's borrowed through-river
    # name is checked against below. Built here so it costs one pass, not one per item. Its primary name
    # AND its own names (T547 §5, `LAKE_CHECKS_EVERY_STREAM_NAME`): gnis:26104's primary is 'West Road
    # (Blackwater) River', so 'West Road River' and 'BLACKWATER RIVER', which FWA hangs on the five lakes
    # it threads, were missed when only primaries were compared.
    stream_primary_names = {
        _norm_name(_primary_name(i, ns))
        for i, ns in groups.items() if ns[0].kind not in WATERBODY_KINDS
    }
    if LAKE_CHECKS_EVERY_STREAM_NAME:
        stream_primary_names |= {_norm_name(v) for i, ns in groups.items() if ns[0].kind not in WATERBODY_KINDS
                                 for v in _own_names(i, ns)}
    stream_primary_names.discard("")

    for iid, nodes in groups.items():
        kind = nodes[0].kind.value if nodes[0].kind in WATERBODY_KINDS else "stream"
        name = _primary_name(iid, nodes)                     # split_distinct_names left one display name per item
        own_names = _own_names(iid, nodes)                  # never a name borrowed from a neighbour
        if kind in {k.value for k in WATERBODY_KINDS} and STILL_RE.search(name or ""):
            # A LAKE MUST NOT ANSWER TO THE RIVER THAT THREADS IT. FWA hangs the through-river's
            # gazetted name on the lake polygon (GNIS_NAME_2/3), so `_own_names` cannot catch it:
            # the name carries the LAKE's own gnis, not a neighbour's. The result is that an exact
            # search for a river hits two items and has to be disambiguated by hand — Yakoun Lake
            # answered to 'YAKOUN RIVER', Mosquito Lake to 'PALLANT CREEK', Lakelse Lake to
            # 'LAKELSE RIVER' (the last is the binding this repo's matcher docstring names as a
            # historical wrong answer). 21 items corpus-wide.
            #
            # Only dropped when a REAL STREAM ITEM already owns that name (its primary or one of its own
            # names, `LAKE_CHECKS_EVERY_STREAM_NAME`): then the
            # name has an unambiguous home and the lake is still findable by its own. The other 7
            # cases keep it, because dropping a name nothing else answers to would make the water
            # unsearchable under a name the gazetteer really does give it.
            # "Flows" is THE ONE definition (`common.water_kind.flows`, head noun): the same
            # question the flowing-polygon fold asks, so the two cannot disagree about a name.
            own_names = {v for v in own_names
                         if not (flows("lake", v) and _norm_name(v) in stream_primary_names)}
        if own_names:
            variants = tuple(sorted(own_names))              # has its own name — drop borrowed neighbour names
        else:
            # a channel with NO name of its own: keep the inherited mainstem name so it stays searchable
            # (else it has no search key at all). Its gnis grouped it under the mainstem, so no ambiguity.
            variants = tuple(sorted({t.name for n in nodes for t in n.name_tuples if t.name}))
        # NAMED items only (DESIGN §Registry): a reg can only match a named item, so the ~1.7M unnamed
        # stream pieces are pure bloat (they blow registry.json to ~458MB). Keep anything with a display
        # name OR a name variant; drop the truly-nameless. Area items are added separately below.
        if not name and not variants:
            # …unless a curator named this exact key in `overrides.json`. See `pinned_by_override`.
            if iid not in pinned:
                continue
            name = pinned[iid]
        item_slug = _slug(name) or iid.replace(":", "_")
        registry[iid] = RegistryItem(
            id=iid, name=name, kind=kind, variants=variants,
            name_sources=name_records([name, *variants], [t for n in nodes for t in n.name_tuples]),
            section_ids=tuple(n.node_id for n in nodes),
            boundaries=item_boundaries(nodes, item_slug),
            ref_ids=_ref_ids(nodes),
        )

    prof.add("build named items + boundaries", time.perf_counter() - _t_items)

    # area items (kind=area): every admin closure a node was flagged INSIDE (node.in_areas, set by
    # the graph's area_boundary inside-pass). Layer-agnostic — parks_bc / parks_nat / wma / ecological
    # reserves / the historical trail all land here. A `within(area)` rule resolves to these sections.
    with prof.phase("area items"):
        area_nodes: dict[str, list[StreamNode]] = defaultdict(list)
        for n in graph.nodes.values():
            for area in n.in_areas:
                area_nodes[area].append(n)
        for area, nodes in area_nodes.items():
            # A blanket area is flagged with its catalog id (`area:{kind}:{slug}`) so the id stays
            # stable and collision-safe; a rule-scoped `area_boundary` split flags a bare label.
            aid = area if area.startswith("area:") else f"area:{_slug(area)}"
            registry[aid] = RegistryItem(id=aid, name=area, kind="area", variants=(),
                                         section_ids=tuple(n.node_id for n in nodes), boundaries=())

    # DRAINAGE areas (kind=area, id `area:drains_to:pfma_N`). Same shape as the blanket areas
    # above and resolved by the same `within` branch, but membership comes from the FLOW, not from
    # point-in-polygon: DFO Region 6 section E says "all streams flowing INTO tidal water Area 5",
    # and those streams are freshwater above the marine polygon, so nothing contains them.
    #
    # Deliberately NOT stamped onto `node.in_areas`: that field is rendered as user-facing text by
    # `StreamNode.location_identifier`, so stamping would print "within area:drains_to:pfma_5"
    # across the whole north coast.
    with prof.phase("drainage areas"):
        # P2 / plan 2.13: NO SILENT SKIP. Without the PFMA layer DFO section E's tidal scopes do not resolve, and a
        # warning in a 60-minute log is how they would vanish from a shipped atlas; the build stops, naming the fetch.
        from pipeline.atlas.splits import pfma_drainage
        if city_mouths is None and any(n.blk.startswith("-") for n in graph.nodes.values() if n.blk):
            raise ValueError("the graph holds added city lines but build_registry got no `city_mouths` "
                             "(pfma_drainage.city_tidal_mouths): their Areas cannot be found (T1246)")
        try:
            # T349: + Region 2's 13/15/16/28/29; the atlas build's own source tree (T1333)
            basins = pfma_drainage.basin_areas(pfma_drainage.MINTED_AREAS,
                                               pfma_drainage.SOURCE if source is None else source,
                                               city_mouths=city_mouths or ())
        except Exception as exc:                      # noqa: BLE001 — re-raised, never swallowed
            raise SystemExit(f"registry: drainage areas could not be built ({exc}) — DFO section E's tidal scopes "
                             "need the fishery management areas (`fishery_management_areas`) and the FWA streams: python -m pipeline.tools.source_pins fetch") from exc
        if basins:
            drain: dict[str, list[StreamNode]] = defaultdict(list)
            for n in graph.nodes.values():
                area = pfma_drainage.area_of(getattr(n, "wsc", "") or "", basins)
                if area:
                    drain[pfma_drainage.area_id(area)].append(n)
            for aid, nodes in drain.items():
                registry[aid] = RegistryItem(id=aid, name=aid, kind="area", variants=(),
                                             section_ids=tuple(n.node_id for n in nodes),
                                             boundaries=())
            logger.info("drainage areas: %s",
                        {k: len(v) for k, v in sorted(drain.items())})

    # BASIN areas (kind=area, id `area:basin:400-`). A watershed IS a prefix of the FWA code, so
    # "the Skeena watershed" is a set the registry can hold rather than a walk every consumer has
    # to repeat. Cross-checked against the tributary walk: of the 84,624 sections `build_reach`
    # reaches from the Skeena, 84,617 carry prefix `400-` — 99.99%.
    #
    # Only the MAJOR watersheds are minted (a code whose first group is not 9XX): there are a
    # handful, they are the ones regulations name as watersheds, and minting all 15,720 coastal
    # basins would add more registry items than there are waters.
    with prof.phase("basin areas"):
        from pipeline.atlas.registry.basins import node_basin_code
        basin_nodes: dict[str, list[StreamNode]] = defaultdict(list)
        for n in graph.nodes.values():
            # `wsc`, or for a lake FWA codes `999` the named watershed containing it (`basin_wsc`) —
            # the SAME reading `basins.basin_members` gives a sub-basin, so the two agree.
            code = node_basin_code(n)
            head = _wsc.root(code)
            if head and not _wsc.in_nine_hundreds(code):
                basin_nodes[f"area:basin:{head}-"].append(n)
        for aid, nodes in basin_nodes.items():
            registry[aid] = RegistryItem(id=aid, name=aid, kind="area", variants=(),
                                         section_ids=tuple(n.node_id for n in nodes),
                                         boundaries=())
        logger.info("basin areas: %s", {k: len(v) for k, v in sorted(basin_nodes.items())})
    prof.report("build_registry")
    return registry


#: T679 #6 (prepared 2026-11-20; ON since the wave-4 atlas build, owner 2026-11-20 11:11 "Turn both on"): THE REGISTRY OWNS EVERY NAMED
#: NODE. A section of no registry water still carried its FWA name: the tiles labelled it (`Owners.label` falls back
#: to `node.display_name`), the bundle's span words named a cut with it, and the app opened it as unnamed on a tap. On:
#: the build clears `display_name` on every node no stream / lake / wetland item holds (`clear_unheld_names`), after
#: the final registry and before graph.pkl is written; `name_tuples` stay (provenance, and the passes `atlas.sidecars`
#: re-runs read them). Measured on every build (`step10_report.json`). Flipping it changes labels: rebuild + diff.
NAMED_NODES_ARE_IN_ITEMS = True


def _held(registry: dict) -> set[str]:
    out: set[str] = set()
    for it in registry.values():
        if str(getattr(it, "kind", "") or "") in ("stream", "lake", "wetland"):
            out.update(it.section_ids)
    return out


def unheld_named(graph: StreamGraph, registry: dict) -> list[str]:
    """The nodes carrying a `display_name` that no stream / lake / wetland item of `registry` holds, sorted."""
    held = _held(registry)
    return sorted(nid for nid, n in graph.nodes.items() if (n.display_name or "").strip() and nid not in held)


def count_by_kind(graph: StreamGraph, nids) -> dict[str, int]:
    out: dict[str, int] = {}
    for nid in nids:
        k = str(getattr(graph.nodes[nid].kind, "value", graph.nodes[nid].kind))
        out[k] = out.get(k, 0) + 1
    return dict(sorted(out.items()))


def clear_unheld_names(graph: StreamGraph, registry: dict) -> int:
    """T679 #6: clear `display_name` on every node `unheld_named` lists (a frozen node is replaced). Returns the count."""
    from dataclasses import replace
    nids = unheld_named(graph, registry)
    for nid in nids:
        graph.nodes[nid] = replace(graph.nodes[nid], display_name="")
    return len(nids)


def add_boundary_confidence(registry: dict[str, RegistryItem], split_defs) -> dict[str, RegistryItem]:
    """(T207) Each curated boundary carries its split's authored `confidence` (`SplitDef.confidence`):
    a boundary whose own id is a split authored `medium` or `low` says so; every other stays `high`
    (an alias's confidence is its own split's, never the place's). Display only — no bind changes."""
    conf = {sd.id: sd.confidence for sd in (split_defs or ()) if sd.confidence != "high"}
    if not conf:
        return registry
    out = {}
    for iid, it in registry.items():
        bs = tuple(replace(b, confidence=conf[b.id]) if b.ref.startswith("split:") and b.id in conf else b
                   for b in it.boundaries)
        out[iid] = it if bs == it.boundaries else replace(it, boundaries=bs)
    return out


def add_waterbody_items(registry: dict[str, RegistryItem], names: dict[str, tuple],
                        kind: str) -> dict[str, RegistryItem]:
    """Add NAMED waterbodies from an FWA polygon layer as registry items keyed by wbk, for any wbk NOT
    already an item. Covers two gaps where the graph alone misses a regulated, named waterbody:

      - ``kind='lake'``    — isolated named lakes/reservoirs with NO through-stream fid never become
                             graph nodes (Frazer Lake, etc.), so they'd otherwise be unmatchable.
      - ``kind='wetland'`` — wetlands (marshes/ponds/sloughs) are never noded (a stream overlays them).

    These items have no section_ids/boundaries (not in the graph) — just enough for the matcher to
    point an Entry at them (by name or a curated ``wbk``/``gnis`` pin); the resolver binds their polygon
    at resolve time. ``names`` = get_lake_names / get_wetland_names output ({wbk: ((name, gnis_id), ...)}).
    ref_ids = the wbk + every paired gnis. A wbk already in the registry (a graph node owns it) is
    skipped, so richer node-derived items always win. Mutates + returns."""
    for wbk, pairs in names.items():
        iid = f"wbk:{wbk}"
        if iid in registry:                              # a graph node already owns this wbk
            continue
        nms = [nm for nm, _ in pairs if nm]
        name = max(nms, key=len) if nms else ""
        if not name:
            continue
        refs = {f"wbk:{wbk}"} | {f"gnis:{gid}" for _, gid in pairs if gid}
        registry[iid] = RegistryItem(
            id=iid, name=name, kind=kind,
            variants=tuple(sorted(set(nms))),
            name_sources=tuple(NameRecord(name=nm, source=NameSource.gazette.value, label=label_of(NameSource.gazette),
                                          official=True) for nm in dict.fromkeys([name, *sorted(set(nms))])),
            ref_ids=tuple(sorted(refs)),
        )
    return registry


def add_curated_wbk_items(registry: dict[str, RegistryItem], name_variants: list[dict]) -> dict[str, RegistryItem]:
    """Mint registry items for waterbodies named ONLY by curation. A `name_variants` entry can target a
    wbk that is an ISOLATED, FWA-UNNAMED lake — no through-stream (so no graph node) and not picked up by
    `add_waterbody_items` (which only adds FWA-NAMED lakes). Such a wbk has no object for its curated name
    to attach to (e.g. Redstart Lake's 2nd polygon). Treat a name_variants name as making the wbk 'named':
    add an item keyed by wbk with the curated name so a `waterbody_keys` override resolves to it and it is
    searchable. Runs AFTER `add_waterbody_items` so richer FWA/graph items always win. ref_ids = the wbk
    (enough for a wbk pin); kind defaults to lake. Mutates + returns."""
    for e in name_variants:
        t = e.get("target", {})
        wbks = list(t.get("wbks", [])) + ([t["wbk"]] if t.get("wbk") else [])
        names = [plain_name(n["name"]) for n in e.get("names", []) if n.get("name")]
        if not wbks or not names:
            continue
        disp = next((plain_name(n["name"]) for n in e["names"] if n.get("name") and n.get("display")), names[0])
        for w in wbks:
            iid = f"wbk:{w}"
            if iid in registry:                          # a graph node / FWA-named item already owns it
                continue
            from pipeline.common.models import NameTuple
            tuples = []
            for n in e["names"]:
                if not n.get("name"):
                    continue
                try:
                    src = NameSource(n.get("source", "regulation"))
                except ValueError:
                    src = NameSource.alias
                tuples.append(NameTuple(plain_name(n["name"]), src, label=n.get("source_label") or "", ref=n.get("source_ref") or ""))
            registry[iid] = RegistryItem(
                id=iid, name=disp, kind="lake",
                variants=tuple(sorted(set(names))),
                name_sources=name_records([disp, *sorted(set(names))], tuples),
                ref_ids=(f"wbk:{w}",),
            )
    return registry


def attach_wbk_variants(registry: dict[str, RegistryItem], name_variants: list[dict],
                        report: dict | None = None) -> dict[str, RegistryItem]:
    """(T926, owner 2026-11-19 23:59: every entry of `name_variants.json`, as it stands, finds its water) Every name of a
    whole-feature `wbks` entry is a VARIANT of that waterbody's item. `apply_name_variants` attaches names to GRAPH NODES
    and runs before the isolated waterbodies are minted (`build.py`), so a lake with no stream through it — Lilypad Lake's
    "LAKE #905", Teanook Lake's "TEANOOK L.", Big Horn Reservoir's "BIGHORN RESERVOIR", 21 names on 16 lakes — kept only
    its gazetted name, and search never found it by the name the stocking record or the bathymetry sheet gives it.

    ONLY ADDS: a name the item lacks joins `variants` and `name_sources` (its file source, `name_records`); the shown name,
    the kind, the sections and every other field stay. A wbk an item absorbed (`aliases`) names that item. Reach-scoped
    entries are a stream's and stay `apply_name_variants`'s. Idempotent: the atlas build and `pipeline.atlas.sidecars` run
    it last on the registry they write.

    (T926 review) THE MATCHERS READ VARIANTS TOO: `regs.matching.matcher.build_name_index` keys every name and variant, and
    a key that named one water must never come to name two (a DFO row, a batch, a backfill would turn ambiguous). So a name
    whose matcher key (`matcher._norm`) already names ANOTHER water — or that another item took first in this pass — is
    NOT attached; it goes to `report["skipped"]` ({item, name, key, names}), never dropped silently. A wbk no item holds
    goes to `report["no_item"]`. A name `source` that is no `NameSource` is refused (the file is wrong)."""
    from pipeline.common.models import NameTuple
    from pipeline.common.registry_kinds import is_water
    from pipeline.regs.matching.matcher import _norm
    rep = report if report is not None else {}
    rep.setdefault("skipped", [])
    rep.setdefault("no_item", [])
    owner = {iid: iid for iid in registry}
    for iid, it in registry.items():
        for a in it.aliases:
            owner.setdefault(a, iid)
    add: dict[str, list[NameTuple]] = defaultdict(list)
    for e in name_variants:
        t = e.get("target") or {}
        if e.get("reach") or t.get("reach"):
            continue
        wbks = list(t.get("wbks", [])) + ([t["wbk"]] if t.get("wbk") else [])
        for w in wbks:
            iid = owner.get(f"wbk:{w}")
            if iid is None:
                rep["no_item"].append(f"wbk:{w}")
                continue
            for n in e.get("names") or ():
                if not n.get("name"):
                    continue
                try:
                    src = NameSource(n.get("source", "regulation"))
                except ValueError:
                    raise ValueError(f"name_variants: {n['name']!r} on wbk:{w} has source {n.get('source')!r}, which "
                                     f"is no NameSource ({', '.join(s.value for s in NameSource)})") from None
                add[iid].append(NameTuple(plain_name(n["name"]), src, n.get("note", ""), label=n.get("source_label") or "",
                                          ref=n.get("source_ref") or ""))
    # the matcher's name index as it stands (`build_name_index`): key -> the waters it names
    names_of: dict[str, set[str]] = defaultdict(set)
    for it in registry.values():
        if is_water(it):
            for nm in {it.name, *it.variants}:
                k = _norm(nm)
                if k:
                    names_of[k].add(it.id)
    for iid in sorted(add):
        it = registry[iid]
        have = {it.name, *it.variants}
        new = []
        for t in add[iid]:
            if t.name in have or any(x.name == t.name for x in new):
                continue
            k = _norm(t.name)
            held = names_of.get(k, set()) if k else set()
            # a key this water already answers to is no change to the index (its "CAMPBELL L." beside "Campbell Lake")
            others = sorted(held - {iid}) if iid not in held else []
            if others and is_water(it):
                if not any(s["item"] == iid and s["name"] == t.name for s in rep["skipped"]):
                    rep["skipped"].append({"item": iid, "name": t.name, "key": k, "names": others})
                continue
            new.append(t)
            if k and is_water(it):
                names_of[k].add(iid)
        if not new:
            continue
        names = tuple(dict.fromkeys(t.name for t in new))
        got = {r.name for r in it.name_sources}
        recs = tuple(r for r in name_records(names, new) if r.name not in got)
        registry[iid] = replace(it, variants=tuple(sorted({*it.variants, *names})),
                                name_sources=(*it.name_sources, *recs))
    rep["no_item"] = sorted(set(rep["no_item"]))
    return registry


#: (T926, owner 2026-11-20 09:39: "#14A" -> "Show Floatplane Lake") a number with at most two letters stuck to it, before
#: or after, optionally after "#": "#14A", "14A", "UL22", "#15", "5566-2". One token, no space between letters and digits.
#: (T1986, owner 2026-12-25) "Lake", "Lk" and "No." before it make no name of it: "Lake 2518", "LK# 2084", "Lake No.1".
#: "Unnamed 3-20" stays as it is: no outside source proves its other name (`stocking/matches.json`, "held"). A word of its own does ("L3 Pond", "Kettle Lake 2"), and so does the type word after ("180 Lake").
_NUMBER_TAG = re.compile(r"(?:(?:lakes?|lk)\b\.?\s*)?(?:no\b\.?\s*)?#?\s*[A-Za-z]{0,2}\d+(?:[-./]\d+)*[A-Za-z]{0,2}", re.I)
#: "UNNAMED RUTHERFORD #5": a record's own word for a lake without a name, never one to show instead of a number
_UNNAMED = re.compile(r"\s*unnamed\b", re.I)


def is_number_name(name: str) -> bool:
    """(T926, owner 2026-11-20 ~06:55: "Never show a number name"; 09:39: a number with a letter on it counts too) A
    stocking record's lake number: a name with no letter in it ("5566", "#5566", "5566-2"), or a number with at most two
    letters stuck to it (`_NUMBER_TAG`: "#14A", "14A"), also after "Lake" or "No." ("Lake 5567"; T1986). A name
    with a word of its own in it ("Pigeon Lake #2", "L3 Pond") is a name."""
    s = (name or "").strip()
    return bool(s) and (not any(c.isalpha() for c in s) or _NUMBER_TAG.fullmatch(s) is not None)


def show_lettered_names(registry: dict[str, RegistryItem], report: list | None = None) -> dict[str, RegistryItem]:
    """(T926, owner 2026-11-20 ~06:55, "Never show a number name (Recommended)") A water whose SHOWN name is a number
    (`is_number_name`: the stocking number "5566" outranked the bathymetry sheet's "PIGEON LAKE #2", since stocking is the
    better-ranked source) shows a name with letters when it has one; the number stays a variant, so search still finds it
    by it. Which lettered name: the one the most of its names agree on (records sharing its matcher key: "PIGEON LAKE #2"
    and "Pigeon Lake # 2" over "CONTROL (PIGEON)"), then the better source, then the order the names came in. It is
    stored EXACTLY as the file gives it, never re-cased here: the bundle and the tiles case every shown name with the one
    caser (`bundle.place_names.display_case`), and a caser that rewrites words ("TEANOOK L." -> "Teanook Lake") would add
    a matcher key another water owns. ONLY the shown name and the order of `name_sources` (the shown one first) change:
    the set {name, *variants} is the same set, so every matcher key stays (asserted). A water with no lettered name keeps
    its number. Each change is appended to `report` ({item, was, now}). Idempotent.

    WHERE IT RUNS: through `finish_names`, on the registry about to be written — in the atlas build after every other
    registry pass (`tidal.add_mouth_boundaries` included: a mouth boundary id is slugged from the name it was made with,
    and must be the same id whether the registry came from a build or from `pipeline.atlas.sidecars`)."""
    from pipeline.regs.matching.matcher import _norm
    rep = report if report is not None else []
    for iid in sorted(registry):
        it = registry[iid]
        if not is_number_name(it.name):
            continue
        # candidates: the water's OWN names only (name + variants) — a name only a source record carries is no name of it
        # here, and showing it would change the name set (the guard below would stop the build)
        own = {it.name, *it.variants}
        recs = [r for r in it.name_sources if r.name in own and not is_number_name(r.name)]
        lettered = [n for n in dict.fromkeys([*(r.name for r in recs), *(v for v in it.variants if not is_number_name(v))])
                    if not _UNNAMED.match(n)]
        if not lettered:
            continue
        rank = {r.name: _SRC_RANK[NameSource(r.source)] for r in recs}
        keys = [_norm(r.name) for r in it.name_sources if r.name]
        best = min(lettered, key=lambda n: (-keys.count(_norm(n)), rank.get(n, len(_SRC_RANK)), lettered.index(n)))
        names = {it.name, *it.variants}
        variants = tuple(sorted(set(it.variants) | {it.name}))       # the number stays a variant; nothing else moves
        if {best, *variants} != names or {_norm(n) for n in {best, *variants}} != {_norm(n) for n in names}:
            raise AssertionError(f"show_lettered_names: {iid} would change its names or matcher keys")
        # its own record; a variant no record names gets the honest "source not recorded" one
        first = next((r for r in it.name_sources if r.name == best), None) or NameRecord(
            name=best, source=NameSource.alias.value, label=label_of(NameSource.alias))
        registry[iid] = replace(it, name=best, variants=variants,
                                name_sources=(first, *(r for r in it.name_sources if r.name != best)))
        rep.append({"item": iid, "was": it.name, "now": best})
    return registry


def finish_names(registry: dict[str, RegistryItem], name_variants: list[dict], out_dir, log=print) -> dict[str, RegistryItem]:
    """(T926) THE LAST NAME STEP of a registry about to be written — ONE helper, so the atlas build and
    `pipeline.atlas.sidecars` cannot run it differently: every whole-feature wbk name onto its item
    (`attach_wbk_variants`), THEN a lettered shown name for a water shown by a number (`show_lettered_names`; the order
    matters: a lake's only lettered name may come from the variants file). Both reports are written into `out_dir`."""
    wv: dict = {}
    registry = attach_wbk_variants(registry, name_variants, wv)
    write_wbk_variant_report(wv, out_dir, log)
    sn: list = []
    registry = show_lettered_names(registry, sn)
    write_shown_name_report(sn, out_dir, log)
    return registry


#: (T926) the file `show_lettered_names`'s report is written to, beside `registry.json`
SHOWN_NAME_REPORT = "shown_name_report.json"


def write_shown_name_report(rep: list, out_dir, log=print) -> None:
    """Write `show_lettered_names`'s changes beside the registry and say each one."""
    import json
    from pathlib import Path
    (Path(out_dir) / SHOWN_NAME_REPORT).write_text(json.dumps(rep, indent=1) + "\n", encoding="utf-8")
    log(f"  shown names (T926): {len(rep)} water(s) shown by a lettered name instead of a number -> {SHOWN_NAME_REPORT}")
    for r in rep:
        log(f"    {r['item']}: {r['was']!r} -> {r['now']!r}")


#: (T926 review) the file `attach_wbk_variants`'s report is written to, beside `registry.json`
WBK_VARIANT_REPORT = "wbk_variant_report.json"


def write_wbk_variant_report(rep: dict, out_dir, log=print) -> None:
    """Write `attach_wbk_variants`'s report beside the registry and SAY every name it did not attach (a matcher key that
    already names another water) and how many wbks name no item — nothing is held back silently."""
    import json
    from pathlib import Path
    (Path(out_dir) / WBK_VARIANT_REPORT).write_text(json.dumps(rep, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    log(f"  wbk variants (T926): {len(rep.get('skipped', []))} name(s) not attached — their matcher key already names "
        f"another water; {len(rep.get('no_item', []))} wbk(s) no item holds -> {WBK_VARIANT_REPORT}")
    for s in rep.get("skipped", []):
        log(f"    not attached: {s['name']!r} on {s['item']} (key {s['key']!r} names {', '.join(s['names'])})")


def add_lake_parts(registry: dict[str, RegistryItem],
                   part_of: dict[str, str], *, subset: bool = False) -> dict[str, RegistryItem]:
    """`RegistryItem.part_of` for every curated lake PART: `part_of` is {part wbk: parent wbk}, the
    relation `added_lakes.geojson` carries on each part (`added_lakes.ingest.merge` reports it).

    THE RELATIONSHIP TRAVELS WITH THE ATLAS. The ingest re-stamps the fids inside each part to
    `wbk:-{id}` and the graph mints the parts as waters of their own; this is the one place the
    relation is written down, so the bundle (`item.part_of`) and every reader of it get the atlas's
    answer and never open the curated file.

    REFUSED, not skipped, when the polygons and this build disagree: a part that is not an item
    here was drawn after the graph was built; a parent that is not a water here names a lake this
    atlas does not have. Either way a reader grouping by `part_of` would show a lake with a rung
    missing, and nothing would say so. (T1253) `subset`: a small build (--bbox / --gnis) has only the lakes inside its
    box, so a part or parent it does not have is outside it, not a disagreement. Mutates + returns."""
    bad: list[str] = []
    parents: set[str] = set()
    for child_wbk, parent_wbk in sorted(part_of.items()):
        child, parent = f"wbk:{child_wbk}", f"wbk:{parent_wbk}"
        if subset and (child not in registry or parent not in registry):
            continue
        if child not in registry:
            bad.append(f"{child} is not in this build's registry")
        elif parent not in registry:
            bad.append(f"{child} is part_of {parent}, which is not a water here")
        else:
            registry[child] = replace(registry[child], part_of=parent)
            parents.add(parent)
    if bad:
        raise SystemExit("registry.part_of: added_lakes.geojson and this build disagree:\n  "
                         + "\n  ".join(bad))
    # A LAKE CUT INTO PARTS OWNS NO SECTION OF ITS OWN (user ruling 2026-10-03, RU-11). Its parts
    # tile it (measured: 99.98-99.99 % of Kootenay, Williston and Shannon), so its whole polygon is
    # a GHOST that could only ever carry the zone base — an angler opening "Kootenay Lake" was told
    # Region 4's 5 rainbow while the Main Body said 10. The item stays (its name, its gauges,
    # `part_of` points at it) with NO sections: the bundle refuses a parent that keeps one, search
    # finds the parts, the tiles do not draw the ghost.
    for parent in sorted(parents):
        if registry[parent].section_ids:
            registry[parent] = replace(registry[parent], section_ids=())
    return registry


def outside_area_items(registry: dict[str, RegistryItem],
                       area_defs: list[dict], *, subset: bool = False) -> dict[str, RegistryItem]:
    """A WATER THE BOOK'S GEOGRAPHY PUTS OUTSIDE AN AREA ITS POLYGON TOUCHES (user ruling
    2026-10-03: Kennedy Lake is OUTSIDE Pacific Rim National Park Reserve, as Kootenay Lake is
    outside the Creston Valley WMA).

    A lake is never cut, so `mark_inside_areas` flags one that merely reaches into a polygon
    (`_waterbody_overlap_counts`: 1,000 m² of a 65 km² lake), and the registry's area item then
    lists it — and EVERY reader of that item followed: the park's closure (`within area:…`), the
    province-wide rules and licences written "outside national parks" (`outside_area_kind`,
    `province_except`), the designations that stop at a park. Kennedy Lake read closed, with no
    provincial licence valid on it. The fact is geography, so it is stated ONCE, on the area
    definition (`areas.json`, `outside_items`: {area slug: [item ids]}), and applied here to the
    one registry item every reader asks — never on a rule, never in a reader.

    IDEMPOTENT: the sidecar step (`atlas.sidecars`) reloads a build's registry.json, which already
    holds the exclusion, and applies the pass again — an item with no section in the area is
    already outside and is accepted. (Membership cannot tell "already applied" from "never
    touched", so the old "the exclusion names nothing" refusal broke every second run; the
    geometry that could tell them apart is not this pass's input.)

    (T796, owner 2026-11-16: "take out the lakes but add a note") A LAKE WITH NO ITEM OF ITS OWN is named by its
    section handle, `lake:<waterbody id>` (a lake is never cut, so its one section IS the lake): an unnamed pond, or a
    widening pond folded into its creek (the Cormier Creek pond in the Blue/Dease Rivers reserve) — naming the creek's
    item would take the whole creek out. Only that section leaves the area.

    REFUSED when the file and this build disagree: an area, item or lake section the registry does not have.
    (T1253) `subset`: a small build (--bbox / --gnis) has only the areas, items and lakes inside its box, so one it
    does not have is outside it, not a disagreement: skipped. Mutates + returns."""
    bad: list[str] = []
    known: set[str] | None = None
    for ad in area_defs or []:
        for slug, items in sorted((ad.get("outside_items") or {}).items()):
            aid = f"area:{ad['id']}:{slug}"
            area = registry.get(aid)
            if area is None and subset:
                continue
            if area is None:
                bad.append(f"{aid} is not an area of this build (`{ad['id']}` / {slug!r})")
                continue
            held = set(area.section_ids)
            gone: set[str] = set()
            for item in items:
                it = registry.get(item)
                if it is None and str(item).startswith("lake:"):
                    if known is None:
                        known = {s for x in registry.values() for s in x.section_ids}
                    if item not in known and subset:
                        continue
                    if item not in known:
                        bad.append(f"{aid}: outside lake section {item} is no section of this build")
                        continue
                    gone |= {item} & held               # none: already outside (idempotent)
                    continue
                if it is None and subset:
                    continue
                if it is None:
                    bad.append(f"{aid}: outside item {item} is not in this build's registry")
                    continue
                gone |= set(it.section_ids) & held      # none: already outside (idempotent)
            if gone:
                registry[aid] = replace(area, section_ids=tuple(
                    s for s in area.section_ids if s not in gone))
    if bad:
        raise SystemExit("registry.outside_area_items: areas.json and this build disagree:\n  "
                         + "\n  ".join(bad))
    return registry


def add_mu_sets(registry: dict[str, RegistryItem], geoms: dict,
                mu_polys: dict, wbk_polys: dict | None = None) -> dict[str, RegistryItem]:
    """Enrich NAMED stream/lake items with the SET of MUs their geometry passes through (line/area ×
    WMU). Only the matcher needs this (to break same-name collisions), and only named items collide,
    so unnamed streams are skipped. A river spanning several MUs carries all of them.

    Geometry source per item: its graph sections (``section_ids`` -> ``geoms``) when noded; else its own
    FWA waterbody polygon (``wbk_polys[wbk]``) for isolated lakes/wetlands that never became graph nodes
    — so EVERY named item gets real MUs, not just the graph-noded ones. Mutates + returns."""
    if not mu_polys:
        return registry
    from shapely.ops import unary_union
    from shapely.strtree import STRtree

    wbk_polys = wbk_polys or {}
    mu_ids = list(mu_polys)
    polys = [mu_polys[m] for m in mu_ids]
    tree = STRtree(polys)
    for iid, it in list(registry.items()):
        if not is_water(it) or not it.name:                  # named streams/lakes only
            continue
        parts = [geoms[nid] for nid in it.section_ids if geoms.get(nid) is not None]
        if parts:
            g = unary_union(parts)
        else:                                                # isolated lake/wetland: use its own polygon
            wbk = iid.split(":", 1)[1] if iid.startswith("wbk:") else ""
            g = wbk_polys.get(wbk)
            if g is None:
                continue
        hits = {mu_ids[i] for i in tree.query(g) if g.intersects(polys[i])}
        if hits:
            registry[iid] = replace(it, mus=tuple(sorted(hits)))
    return registry


def add_region_units(registry: dict[str, RegistryItem], region_polys: dict,
                     mu_polys: dict) -> dict[str, RegistryItem]:
    """Give each `area:region:*` item the management units that lie in it (majority of the MU's
    area), as its `mus`. Mutates + returns.

    WHY. Region 7 is printed as two zones, 7A (Omineca) and 7B (Peace), but a regional row's id
    carries only "7" and the MUs it was printed under — `r7:williston_lake_in_zone_a@7-30+7-37+7-38`.
    Read as "7", the row may bind anywhere in 7A and 7B together, and the Zone A Williston row's
    tributary walk bound 7,707 Zone B sections. The MUs say which zone: every 7-xx unit lies wholly
    in one (7-30, 7-37, 7-38 in 7A; 7-31, 7-36 in 7B). `reach.outside.entry_regions` reads this to
    resolve each MU to its zone. Majority, not intersection: MU and region lines are drawn from the
    same units, so a neighbour touches along the whole shared edge.
    """
    if not region_polys or not mu_polys:
        return registry
    for rid in sorted(region_polys):
        if rid not in registry:
            continue
        rp = region_polys[rid]
        if rp is None or rp.is_empty:
            continue
        units = []
        for mu, mp in sorted(mu_polys.items()):
            if mp is None or mp.is_empty or not mp.intersects(rp):
                continue
            if mp.intersection(rp).area > 0.5 * mp.area:
                units.append(mu)
        registry[rid] = replace(registry[rid], mus=tuple(units))
    return registry
