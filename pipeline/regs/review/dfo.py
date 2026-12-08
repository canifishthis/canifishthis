"""THE DFO SALMON EXTENTS as review targets (T164): one target per scraped DFO location.

    data/curated/dfo_salmon/places/region-*.json   the curated geography (read only)
    <generated>/regs/dfo_salmon/typed/region-*.json             the re-scraped rules (read only)

A DFO location is a named water's reach as the DFO notice words it ("from the Highway 16 bridge
downstream to the confluence with the Bulkley"), with the curated EXTENT it binds (ops + split ids;
`entries.Binding`). The review marks it like an entry (`marks.Mark`, scope `dfo`, target the
`location_id`) and on the same store: a verdict, an extent fix, and NEW SPLIT proposals
(`marks.NewSplit`) for the cuts the notice names that do not exist yet. Nothing here writes: a
proposal becomes a reviewed change through T185.

THE PRINTS a DFO mark is held against (memory dfo-salmon-churn-asymmetry: curate the geography once,
re-scrape the rules every run):

    text      the notice's own words for the place (water + specific area) — T
    meaning   the scraped table rows riding on the location — stamped, but NEVER compared (T366,
              owner 2026-11-03): a re-scrape that changes them stales no DFO mark; the change goes
              to the DFO digest (`dfo_salmon.refresh`, `marks._place_only`)
    binding   the curated geography: the water's registry items + the location's extent — P goes
              stale only when the curated geography moves, never on a re-scrape
"""
from __future__ import annotations

import hashlib
import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Mapping, Optional

#: How a DFO locator's `op` becomes an extent, and how many cut-points it needs
#: (`splitwork._OP_ARITY`, the one table — imported lazily there; repeated here only as the fallback
#: when that module cannot import).
def op_arity() -> dict[str, tuple[str, int]]:
    try:
        from pipeline.regs.dfo_salmon.splitwork import _OP_ARITY
        return dict(_OP_ARITY)
    except Exception:  # noqa: BLE001 — the review must open without the DFO toolchain
        return {"between": ("between", 2), "upstream_of": ("upstream_of", 1),
                "downstream_of": ("downstream_of", 1), "whole_water": ("whole", 0),
                "tributaries_only": ("whole", 0), "whole_water_excluding": ("between", 2)}


def default_dir() -> Path:
    from pipeline.common.curated import CURATED
    return Path(CURATED.dfo_salmon.places)


def default_typed_dir() -> Path:
    from pipeline.common.curated import GENERATED
    return Path(GENERATED.regs.dfo_salmon) / "typed"


def page_url(slug: str) -> Optional[str]:
    """The DFO notice page a region's locations were scraped from."""
    from pipeline.regs.dfo_salmon.fetch import _BASE      # a missing constant is a bug, not "no page"
    return _BASE.format(slug=slug)


def _stamp(d: Path) -> tuple:
    return tuple((p.name, p.stat().st_mtime_ns) for p in sorted(Path(d).glob("region-*.json"))) \
        if Path(d).exists() else ()


@lru_cache(maxsize=4)
def _load(d: str, _stamp_key: tuple) -> dict:
    """slug -> the region file, as JSON."""
    out = {}
    for p in sorted(Path(d).glob("region-*.json")):
        out[p.stem.split("region-", 1)[1]] = json.loads(p.read_text(encoding="utf-8"))
    return out


def regions(d: Path | None = None) -> dict:
    d = Path(d or default_dir())
    return _load(str(d), _stamp(d))


@lru_cache(maxsize=4)
def _typed(d: str, _stamp_key: tuple) -> dict[str, dict]:
    """fingerprint -> {rows, rules} from the typed feed (the re-scraped rules)."""
    out: dict[str, dict] = {}
    for p in sorted(Path(d).glob("region-*.json")):
        for loc in json.loads(p.read_text(encoding="utf-8")).get("locators", []):
            out[loc["fingerprint"]] = {"rows": list(loc.get("rows") or []),
                                       "rules": list(loc.get("rules") or [])}
    return out


def typed(d: Path | None = None) -> dict[str, dict]:
    d = Path(d or default_typed_dir())
    return _typed(str(d), _stamp(d))


def locations(d: Path | None = None) -> dict[str, tuple[str, dict, Optional[dict]]]:
    """location_id -> (region slug, the location, its water record or None)."""
    out = {}
    for slug, doc in regions(d).items():
        by_id = {w["water_id"]: w for w in doc.get("waters") or []}
        for loc in doc.get("locations") or []:
            out[loc["location_id"]] = (slug, loc, by_id.get(loc.get("water_id")))
    return out


def find(location_id: str, d: Path | None = None):
    return locations(d).get(location_id)


def rule_rows(loc: Mapping, typed_dir: Path | None = None,
              feed: Mapping[str, dict] | None = None) -> tuple[list[str], list[dict]]:
    """The scraped table rows and typed rules riding on a location (every fingerprint it holds —
    the newest wording first is not assumed; rows are de-duplicated in order). `feed`: a
    fingerprint -> {rows, rules} map to read instead of the typed dir (a refresh preview)."""
    feed = feed if feed is not None else typed(typed_dir)
    rows: list[str] = []
    rules: list[dict] = []
    for fp in loc.get("fingerprints") or []:
        got = feed.get(fp)
        if not got:
            continue
        rows += [r for r in got["rows"] if r not in rows]
        rules += got["rules"]
    return rows, rules


def place_text(loc: Mapping) -> str:
    """The notice's own words for the place: the water, then its specific area (verbatim)."""
    st = loc.get("source_text") or {}
    return f"{st.get('waters') or loc.get('water') or ''}\n{st.get('specific_area') or ''}"


def _h(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def geography(loc: Mapping, water: Optional[Mapping]) -> dict:
    """The curated geography a P answer is about: the water's items and the location's extent
    (the cached section list is not part of it — a convenience, never a source of truth)."""
    b = {k: v for k, v in (loc.get("binding") or {}).items() if k != "sections_cached"}
    return {"items": list((water or {}).get("item_ids") or []),
            "water_tributaries": (water or {}).get("tributaries"), "binding": b}


def same_place_bindings(loc: Mapping, water: Optional[Mapping]) -> set[str]:
    """Every binding print that reads THE SAME PLACE as the geography now (`geography`): the water's tributaries flag
    is read only when the place has none of its own (`dfo_salmon.entries` `includes_tributaries`: the place's flag,
    else its water's) and no `rest` extent (a rest's listed places inherit it). A place with its own flag reads the
    same whatever the water's says (T803 item 1, owner 2026-11-16: the Cowichan's water flag turned off under two
    places that already said off). Anything else in the geography moved is a move."""
    g = geography(loc, water)
    b = loc.get("binding") or {}
    out = {_h(g)}
    if b.get("tributaries") is not None and not any(e.get("op") == "rest" for e in b.get("extents") or []):
        out |= {_h({**g, "water_tributaries": v}) for v in (True, False, None)}
    # T807 (owner 2026-11-16): a named water's place stores NO side-stream setting when it is what DFO's words say (a
    # matching save stores nothing): a mark made while the place stored that same value read the same place
    from pipeline.regs.dfo_salmon import side_streams as SS
    if b.get("tributaries") is None and SS.applies(loc):
        was = {**g, "binding": {**g["binding"], "tributaries": SS.derived_of(loc).tributaries}}
        out |= {_h({**was, "water_tributaries": v}) for v in (True, False, None)}
    return out


def prints(loc: Mapping, water: Optional[Mapping], typed_dir: Path | None = None,
           feed: Mapping[str, dict] | None = None) -> dict:
    """THE PRINTS of a DFO location NOW (`marks.Prints` shape): text, and one `entry` record whose
    meaning is the scraped rows and whose binding is the curated geography (module doc)."""
    rows, _ = rule_rows(loc, typed_dir, feed)
    return {"text": place_text(loc),
            "records": [{"key": "entry", "meaning": _h(rows), "binding": _h(geography(loc, water))}]}


def prints_of(location_id: str, d: Path | None = None, typed_dir: Path | None = None) -> Optional[dict]:
    got = find(location_id, d)
    if got is None:
        return None
    _slug, loc, water = got
    return prints(loc, water, typed_dir)


def need(loc: Mapping) -> dict:
    """How many cut-points the location's op takes, how many its extent has, and what is missing."""
    st = loc.get("source_text") or {}
    op, n = op_arity().get(st.get("op") or "", (None, None))
    ex = (loc.get("binding") or {}).get("extents") or []
    have = sum(len(e.get("splits") or []) for e in ex)
    return {"op": op, "points": n, "have": have, "bound": bool(ex),
            "missing": max(0, (n or 0) - have) if not ex else 0}


# --------------------------------------------------------------------------- T449: a place wholly in tidal water

#: Words that put the PLACE IN tidal water ("tidal portions of the Nanaimo River", "the tidal waters of"). Never a
#: boundary of it ("downstream to the tidal boundary", "tidal water fishing boundary signs" — those places are the
#: freshwater above the limit) nor a scope ("all streams flowing into tidal water Area 5").
TIDAL_PLACE_WORDS = re.compile(r"(?<!into )\btidal\s+(?:portions?|waters?|reach(?:es)?|parts?)\b"
                               r"(?!\s+(?:fishing\s+)?boundar)", re.I)
#: the notice ops that run DOWNSTREAM from their first anchor: a place below the tidal-limit cut reads as one of these
TIDAL_OPS = ("downstream_of", "between")
#: a cut label's words that name no place in particular (what is left must be in the notice: "Cedar Road bridge" -> cedar)
_LABEL_STOP = frozenset("the of a an at on in to and near river creek slough bridge road rd highway hwy dam tidal "
                        "boundary sign signs limit mouth confluence with railway cn cp cpr crossing falls".split())


def tidal_limits_on(water: Optional[Mapping], registry: Mapping, limits_by_blk: Mapping) -> list:
    """The tidal-limit rows (`atlas.splits.tidal.Limit`, waters/tidal_limits.json) on the blue lines of the water's
    registry items (each item's `blk:` ref ids)."""
    blks: set[str] = set()
    for iid in (water or {}).get("item_ids") or []:
        it = registry.get(iid)
        if it is not None:
            blks |= {r[4:] for r in it.ref_ids if r.startswith("blk:")}
    return [limits_by_blk[b] for b in sorted(blks) if b in limits_by_blk]


def tidal_proposal(loc: Mapping, water: Optional[Mapping], limits: list, labels: Mapping[str, str]) -> Optional[dict]:
    """THE "TIDAL WATER" PROPOSAL (T449, owner 2026-11-06) for one DFO place, or None. Proposed — never decided here;
    the owner accepts or rejects it with a DFO mark (call "tidal water" / "not tidal") — when ALL of:

      1. the place binds nothing yet (no extent) and is not already accepted (`tidal_water`);
      2. its words put it IN tidal water (`TIDAL_PLACE_WORDS`: "tidal portions of …", not "to the tidal boundary");
      3. its water has a decided tidal limit (`limits`: `tidal_limits_on`), and for that limit either
         - `mouth` / `whole`: the freshwater map holds no tidal stretch of it (it ends at the mouth / is all tidal), or
         - `split` / `cut`: the notice runs DOWNSTREAM from it (op downstream_of / between) and names the cut — a word of
           its label other than the generic ones (`_LABEL_STOP`) is in the notice: every anchor is at or below the cut.

    Returns {limit, split, label, words, why}: what the proposal rests on, said on the screen."""
    if (loc.get("binding") or {}).get("extents") or loc.get("tidal_water"):
        return None
    st = loc.get("source_text") or {}
    text = st.get("specific_area") or ""
    said = TIDAL_PLACE_WORDS.search(text)
    if said is None:
        return None
    words = set(_gnorm(text).split())
    for lim in limits:
        if lim.limit in ("mouth", "whole"):
            return {"limit": lim.limit, "split": None, "label": None, "words": [said.group(0)],
                    "why": f"the notice says \"{said.group(0)}\", and {lim.name or 'the water'}'s tidal limit is "
                           + ("its mouth: the freshwater map holds none of its tidal water" if lim.limit == "mouth"
                              else "the whole water")}
        if (st.get("op") or "") not in TIDAL_OPS:
            continue
        label = labels.get(lim.split) if lim.limit == "split" else str((lim.at or {}).get("label") or "")
        named = sorted((set(_gnorm(label).split()) - _LABEL_STOP) & words)
        if named:
            return {"limit": lim.limit, "split": lim.split, "label": label, "words": [said.group(0), *named],
                    "why": f"the notice says \"{said.group(0)}\" and runs downstream from the {label} "
                           f"(\"{' '.join(named)}\" in its words), {lim.name or 'the water'}'s tidal limit: every "
                           "anchor is at or below it"}
    return None


def tidal_context() -> tuple[dict, dict]:
    """(tidal-limit rows by blk, cut label by split id) — the curated tidal limits (`atlas.splits.tidal.load`, which
    refuses a missing file) and waters/cuts.json's labels."""
    from pipeline.atlas.splits import tidal as T
    from pipeline.common.curated import CURATED
    cuts = json.loads(Path(CURATED.waters.cuts).read_text(encoding="utf-8"))
    labels = {sp["id"]: sp.get("label") or sp["id"] for wb in cuts.get("waterbodies") or []
              for sp in wb.get("splits") or [] if isinstance(sp, dict) and sp.get("id")}
    return {l.blk: l for l in T.load()}, labels


def tidal_sweep(registry: Mapping, d: Path | None = None) -> list[dict]:
    """Every DFO place in every region the rule proposes as wholly tidal: [{location_id, water, text, why}]."""
    limits, labels = tidal_context()
    out = []
    for lid, (_slug, loc, water) in sorted(locations(d).items()):
        if not loc.get("water_id"):
            continue
        got = tidal_proposal(loc, water, tidal_limits_on(water, registry, limits), labels)
        if got is not None:
            out.append({"location_id": lid, "water": loc.get("water") or "", "status": loc.get("status") or "active",
                        "text": (loc.get("source_text") or {}).get("specific_area") or "", "why": got["why"]})
    return out


# --------------------------------------------------------------------------- historic groups

#: words that never tell two places apart (place-word comparison)
_GROUP_STOP = frozenset("the of a an to at from in on and or approximately approx located that portion "
                        "waters water is are as by with its for be all known".split())
#: how alike two places' words must be (Jaccard) to be grouped without DFO's own duplicate link
GROUP_ALIKE = 0.85


def _gnorm(s: Optional[str]) -> str:
    import re
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", (s or "").lower()).split())


def _place_text(loc: Mapping) -> str:
    st = loc.get("source_text") or {}
    return f"{st.get('waters') or loc.get('water') or ''} {st.get('specific_area') or ''}"


def _water_identity(loc: Mapping, water: Optional[Mapping]) -> tuple:
    """A water's identity across rewordings / name variants: its registry items, else its
    normalised name."""
    its = (water or {}).get("item_ids") or []
    return tuple(sorted(its)) if its else ("name", _gnorm(loc.get("water")))


def _place_facts(text: str) -> tuple[frozenset, frozenset, tuple]:
    """(place words, numbers, the guards that must agree: direction words and a tributary call)."""
    import re
    t = text.lower()
    words = frozenset(w for w in re.findall(r"[a-z0-9]+", t) if w not in _GROUP_STOP)
    nums = frozenset(re.findall(r"\d+(?:\.\d+)?", t))
    guards = (("upstream" in t or "above" in t), ("downstream" in t or "below" in t),
              bool(re.search(r"(including|excluding|not including)\s+(its\s+)?tributar", t)),
              bool(re.search(r"\bexcluding|\bexcept|not including", t)))
    return words, nums, guards


def group_why(hist: Mapping, cur: Mapping, cur_id: str) -> Optional[tuple[str, float]]:
    """Why a historic place is the same place as a current one on the same water, or None:
    DFO's own duplicate link, or the place words alike (`GROUP_ALIKE`) with the same numbers, the
    same direction words and the same tributary / exception call."""
    if hist.get("duplicate_of") == cur_id and hist.get("duplicate_confirmed") is not False:
        return "DFO lists it as a rewording (duplicate_of)", 1.01
    if hist.get("duplicate_of") == cur_id:               # the owner contested the link: apart
        return None
    # T532 (owner 2026-11-09): a wording taken out of its group (`duplicate_confirmed` false, the entry model's
    # CONTESTED state) stands alone — alike words never group it again, with any place, from either side
    if hist.get("duplicate_confirmed") is False or cur.get("duplicate_confirmed") is False:
        return None
    (a, an, ag), (b, bn, bg) = _place_facts(_place_text(hist)), _place_facts(_place_text(cur))
    if an != bn or ag != bg or not (a | b):
        return None
    j = len(a & b) / len(a | b)
    if j < GROUP_ALIKE:
        return None
    return f"same water, place words {round(j * 100)}% alike, same numbers and direction", j


def groups(locs: Mapping[str, tuple[str, dict, Optional[dict]]] | None = None) -> dict[str, dict]:
    """HISTORIC PLACES GROUPED WITH THE CURRENT ONE THEY REWORD (owner 2026-10-28): each dormant
    location joins the active location on the same water (`_water_identity`) it is most alike
    (`group_why`), so one extent decision labels the group. -> location id -> {id, canonical,
    members: [{id, why}]} for every member (canonical first, its why None); a place in no group is
    absent. Read only; recording writes one mark per member the reviewer keeps (`group` links them)."""
    locs = locs if locs is not None else locations()
    by_water: dict[tuple, list[str]] = {}
    hist: list[str] = []
    for lid, (_s, loc, water) in locs.items():
        if (loc.get("status") or "active") == "active":
            by_water.setdefault(_water_identity(loc, water), []).append(lid)
        else:
            hist.append(lid)
    joined: dict[str, list[tuple[str, str]]] = {}
    for h in hist:
        _s, loc, water = locs[h]
        best = None
        for c in by_water.get(_water_identity(loc, water), []):
            got = group_why(loc, locs[c][1], c)
            if got and (best is None or got[1] > best[2]):
                best = (c, got[0], got[1])
        if best:
            joined.setdefault(best[0], []).append((h, best[1]))
    # HISTORIC-ONLY PLACES (owner 2026-11-02, the North Alouette): a dormant place no live one
    # rewords is still a place of its own; its dormant rewordings (DFO's duplicate_of, or alike
    # words on the same water) group with it, so it is one item and never vanishes
    placed = {h for ms in joined.values() for h, _w in ms}
    rest = [h for h in hist if h not in placed]
    canon_of = {h: h for h in rest}

    def root(x: str) -> str:
        while canon_of[x] != x:
            x = canon_of[x]
        return x
    for h in rest:
        _s, loc, water = locs[h]
        dup = loc.get("duplicate_of") if loc.get("duplicate_confirmed") is not False else None
        if dup in canon_of and root(dup) != root(h):
            canon_of[root(h)] = root(dup)
            continue
        for c in rest:
            if c == h or root(c) == root(h):
                continue
            if _water_identity(loc, water) == _water_identity(locs[c][1], locs[c][2]) \
                    and group_why(loc, locs[c][1], c):
                canon_of[root(h)] = root(c)
                break
    for h in rest:
        c = root(h)
        if c != h:
            why = group_why(locs[h][1], locs[c][1], c)
            joined.setdefault(c, []).append((h, why[0] if why else "DFO lists it as a rewording (duplicate_of)"))
    out: dict[str, dict] = {}
    for c, ms in joined.items():
        g = {"id": f"grp:{c}", "canonical": c,
             "members": [{"id": c, "why": None}] + [{"id": h, "why": w} for h, w in sorted(ms)]}
        for m in g["members"]:
            out[m["id"]] = g
    return out


# --------------------------------------------------------------------------- wordings (owner 2026-11-02)

def default_history_dir() -> Path:
    """(T1021) the DFO page cache's history/ (config.yaml `cache.dfo_salmon`, one name for every reader)."""
    from project_config import get_config
    return get_config().dfo_salmon_cache / "history"


def _page_date(name: str) -> Optional[tuple[str, str]]:
    import re
    m = re.match(r"region(\w+?)_(\d{4})(\d{2})(\d{2})", name)
    return (m.group(1), f"{m.group(2)}-{m.group(3)}-{m.group(4)}") if m else None


@lru_cache(maxsize=2)
def _wordings(d: str, _stamp_key: tuple) -> dict[str, dict]:
    from pipeline.regs.dfo_salmon.locations import extract
    from pipeline.regs.dfo_salmon.parse import parse_region
    from pipeline.regs.dfo_salmon.untangle import untangle
    out: dict[str, dict] = {}
    for f in sorted(Path(d).glob("region*_*.html")):
        got = _page_date(f.name)
        if got is None:
            continue
        slug, day = got
        try:
            locs, _r, _s = extract(untangle(parse_region(f.read_text(encoding="utf-8", errors="replace"), slug)))
        except Exception:  # noqa: BLE001 — an unparseable saved page dates nothing
            continue
        for loc in locs:
            w = out.setdefault(loc.fingerprint, {"waters": loc.water, "specific_area": loc.specific_area,
                                                 "dates": []})
            if day not in w["dates"]:
                w["dates"].append(day)
    for w in out.values():
        w["dates"].sort()
    return out


def wordings(history_dir: Path | None = None) -> dict[str, dict]:
    """EVERY WORDING DFO EVER PRINTED, from the saved pages (`cache/dfo_salmon/history`): fingerprint
    -> {waters, specific_area, dates: the page dates it was on}. ~1 s, cached per the dir's files."""
    from pipeline.regs.dfo_salmon.fetch import require_cache_dir
    d = require_cache_dir(Path(history_dir or default_history_dir()), "the DFO page history")   # (T1066)
    st = tuple((p.name, p.stat().st_mtime_ns) for p in sorted(d.glob("region*_*.html")))
    return _wordings(str(d), st)


def location_wordings(loc: Mapping, history_dir: Path | None = None) -> list[dict]:
    """A location's wordings (one per fingerprint it holds): the words and the page dates. A wording
    on no saved page (a page newer than the archive) keeps the location's own words, no dates."""
    ws = wordings(history_dir)
    st = loc.get("source_text") or {}
    out = []
    for fp in loc.get("fingerprints") or []:
        w = ws.get(fp)
        out.append({"fingerprint": fp,
                    "text": (w or {}).get("specific_area") if w else (st.get("specific_area") or ""),
                    "dates": list((w or {}).get("dates") or [])})
    return out or [{"fingerprint": None, "text": st.get("specific_area") or "", "dates": []}]


def places(locs: Mapping[str, tuple[str, dict, Optional[dict]]], water_id: str,
           grouped: Mapping[str, dict] | None = None) -> list[dict]:
    """THE PLACES ON ONE WATER (owner 2026-11-02): its locations folded into places — a place is a
    group (`groups`: a current wording and its historic rewordings, or a historic-only place and
    its rewordings) or a lone location; a confirmed variant (`duplicate_of`, not contested) joins the
    place of the location it rewords. -> [{id (the canonical location), members: [location id]}],
    live places first, in location order."""
    grouped = grouped if grouped is not None else groups(locs)
    on = [lid for lid, (_s, l, _w) in locs.items() if l.get("water_id") == water_id]
    canon: dict[str, str] = {}
    for lid in on:
        g = grouped.get(lid)
        canon[lid] = g["canonical"] if g else lid
    for lid in on:                                        # a variant rides the place it rewords
        l = locs[lid][1]
        dup = l.get("duplicate_of")
        if canon[lid] == lid and dup in canon and dup != lid and l.get("duplicate_confirmed") is not False:
            seen = {lid}
            while canon.get(dup, dup) != dup and dup not in seen:
                seen.add(dup)
                dup = canon[dup]
            canon[lid] = canon.get(dup, dup)
            for x in on:
                if canon[x] == lid:
                    canon[x] = canon[lid]
    out: dict[str, list[str]] = {}
    for lid in on:
        out.setdefault(canon[lid], []).append(lid)
    live = lambda c: any((locs[x][1].get("status") or "active") == "active" for x in out[c])  # noqa: E731
    order = sorted(out, key=lambda c: (not live(c), on.index(c) if c in on else 0))
    return [{"id": c, "members": [c] + [x for x in out[c] if x != c]} for c in order]
