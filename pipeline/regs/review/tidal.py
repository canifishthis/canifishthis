"""T212: THE TIDAL CANDIDATES as a review target — a mark of scope "tidal" is held against these.

The candidates are a proposal file (`data/generated/review/tidal/tidal-candidates.json`, written by
`pipeline.tools.audit.tidal_candidates`): one per stream, where its tidal boundary would be cut. The
curation review shows them (its Tidal mode); ACCEPTING one is a mark (scope "tidal", answer P) that carries
the proposed cut as a `NewSplit` — never a splits.json edit (T185 turns marks into reviewed changes).

A tidal mark's prints are its candidate's: `meaning` the proposal (where the cut goes), `binding` what it
stands on (the polygon's crossing and the sources). A regenerated file that moves the cut makes the mark
stale ("rule changed"); one that only adds a source makes it stale as "binding moved".
"""
from __future__ import annotations

import hashlib
import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Optional

from pipeline.common.curated import GENERATED

def path() -> Path:
    """The candidates file, per call (moved only with the whole tree by `GENERATED_ROOT`)."""
    return GENERATED.review / "tidal/tidal-candidates.json"


def pass2_path() -> Optional[Path]:
    """T212 PASS 2 (`pipeline.tools.audit.tidal_pass2`): what DFO's own area / closure / PFMA / freshwater
    descriptions imply, per stream — merged in as EVIDENCE only, from the same tree as the candidates (a
    `GENERATED_ROOT` copy reads its own, and none when it holds none)."""
    return GENERATED.review / "tidal/pass2/proposals.json"


IMPLIES_WORDS = {"is": "names the boundary here", "confirms_mouth": "DFO confirms the mouth (tidal water at the mouth)", "at_or_above": "tidal at least to here (boundary at or above)",
                 "at_or_below": "freshwater down to here (boundary at or below)", "context": "names the stream"}


def _web(ev: dict) -> dict:
    """One pass-2 evidence as a `triage.web` row (the Tidal tab's evidence list shows these)."""
    lo = ev.get("located") or {}
    loc = ({"measure": lo["measure"], "coord": lo.get("coord"), "located_by": lo.get("located_by")}
           if lo.get("measure") is not None and ev.get("effective") != "context" else None)
    page = ev.get("page_type", "").replace("_", " ")
    return {"id": ev.get("entry"), "marker": f"DFO pass 2 · {IMPLIES_WORDS.get(ev.get('effective') or 'context')}"
                                              f"{' · ' + ev['label'] if ev.get('label') else ''}",
            "kind": "dfo_pass2", "quote": ev.get("text"), "url": ev.get("url"),
            "site": f"DFO {page}{' Area ' + '/'.join(ev.get('area') or []) if ev.get('area') else ''} (pass 2, via web.archive.org)",
            "confidence": ev.get("confidence") or "low", "located": loc,
            "agrees": {"agrees": True, "consistent": True, "moves": False}.get(ev.get("vs_t212") or "")}


def _alt(pr: dict, mouth_m: float) -> dict:
    return {"id": "dfo2", "kind": "words", "label": f"DFO pass 2: {IMPLIES_WORDS.get(pr.get('implies'), '')}",
            "measure": pr["measure"], "above_mouth_m": round(float(pr["measure"]) - mouth_m, 1),
            "coord": pr.get("coord"), "words": f"DFO pass 2: {(pr.get('source_text') or '')[:200]}",
            "source": pr.get("url"), "located_by": pr.get("located_by"), "confidence": pr.get("confidence"),
            "supported": pr.get("implies") == "is", "proposed": False}


def merge_pass2(by_id: dict, order: list, doc2: dict) -> tuple[dict, list]:
    """THE PASS-2 EVIDENCE MERGED IN, additively: on a listed candidate (a copy) its evidence joins
    `triage.web`, its located point joins `alternates`, `pass2` says how it bears on the proposal, and a
    candidate pass 2 MOVES (no owner mark yet) or whose mark it contradicts is put back in the "missed" triage (the
    review queue). A DECIDED water stays decided (T678, owner 2026-11-11): a move is not a reopen once the owner
    has marked it; only words newer than the mark do that (`mark_conflict`, and `pass2.wording` -> "DFO wording
    changed", `wording_changed`). `proposed`, `polygon` and `sources` are never touched, so no mark goes stale. A
    stream with no candidate becomes one (`pass2_new`), its proposal the pass-2 point."""
    import copy
    by_id, order = dict(by_id), list(order)
    for p in doc2.get("proposals") or []:
        evs = [e for e in p.get("evidence") or []]
        evs.sort(key=lambda e: (e.get("effective") == "context", {"high": 0, "medium": 1}.get(e.get("confidence"), 2)))
        web = [_web(e) for e in evs[:8]]
        pr = p.get("proposed")
        dm = p.get("dfo_mouth")
        info = {"status": p["status"], "mark_conflict": p.get("mark_conflict"), "proposed": pr,
                "n_entries": len(evs), "dfo_mouth": dm, "wording": list(p.get("wording") or [])}
        r0 = by_id.get(p["id"])
        if r0 is not None:
            r = copy.deepcopy(r0)
            t = r.setdefault("triage", {"class": None, "web": []})
            t["web"] = [*(t.get("web") or []), *web]
            if pr and pr.get("coord") and pr.get("implies") not in ("context", "confirms_mouth"):
                r["alternates"] = [*(r.get("alternates") or []), _alt(pr, float(r["mouth"]["measure"]))]
            if dm:
                # DFO CONFIRMS THE MOUTH (owner 2026-10-28): at the mouth with nothing upstream -> high; else listed
                r["dfo_mouth"] = dm["verdict"]
                r["dfo_mouth_why"] = dm["why"]
                if dm["verdict"] == "upgrade":
                    r["confidence_before_pass2"] = r.get("confidence")
                    r["confidence"] = "high"
                    r["why"] = f"DFO confirms the mouth; {r.get('why') or ''}".strip("; ")
            if (p["status"] == "moves" and not p.get("owner_mark")) or p.get("mark_conflict"):
                t["class_before_pass2"] = t.get("class")
                t["class"] = "missed"
                t["why"] = (f"DFO pass 2 {'contradicts the mark' if p.get('mark_conflict') else 'moves the proposal'}: "
                            f"{IMPLIES_WORDS.get((pr or {}).get('implies'), '')} at "
                            f"{(pr or {}).get('above_mouth_m', 0):.0f} m ({(pr or {}).get('located_by')})"
                            + (f"; was: {t.get('why')}" if t.get("why") else ""))
            r["pass2"] = info
            by_id[p["id"]] = r
            continue
        if not pr or not pr.get("coord") or not p.get("items"):
            continue
        mouth = p.get("mouth") or {}
        m0 = float(mouth.get("measure") or 0.0)
        label = ("mouth (tidal boundary)" if pr.get("implies") == "confirms_mouth" else "tidal boundary (DFO pass 2)")
        by_id[p["id"]] = {
            "id": p["id"], "water": p["water"], "blk": p["blk"], "wsc": p.get("wsc"), "gnis_id": p.get("gnis_id"),
            "enters": "tidal_water", "items": p["items"], "item_names": [p["water"]], "zones": [],
            "proposed": {"measure": pr["measure"], "coord": pr["coord"], "above_mouth_m": pr["above_mouth_m"],
                         "basis": f"DFO pass 2: {pr.get('basis')}", "split_label": label,
                         "split_name": f"{p['water']}: {label}", "aliases": ["tidal boundary"], "reuse": None},
            "polygon": {"crossing": "pass2 only", "measure": None, "coord": None, "cuts": [], "n_cuts": 0,
                        "inside_pieces": 0, "outside_below_m": 0.0, "gaps_filled": [], "ignored_pieces": [],
                        "multi_crossing": False, "mouth_gap_m": 0.0},
            "mouth": {"measure": m0, "coord": mouth.get("coord")},
            "sources": [], "confidence": pr.get("confidence") or "low", "why": pr.get("basis"),
            "words_disagree": False, "agreement": "pass 2 only",
            "triage": {"class": "missed", "edited": None, "edit_sites": [], "web": web,
                       "why": "not a T212 candidate: a DFO line in tidal water crosses this stream (pass 2)"},
            "alternates": [{**_alt(pr, m0), "proposed": True},
                           *([{"id": "mouth", "kind": "mouth", "label": "FWA mouth", "measure": m0, "above_mouth_m": 0.0,
                               "coord": mouth["coord"]}] if mouth.get("coord") else [])],
            "pass2": {**info, "new": True}, "pass2_new": True,
            **({"dfo_mouth": "new", "dfo_mouth_why": dm["why"]} if dm else {})}
        order.append(p["id"])
    return by_id, order


#: DFO'S DEFAULT RULE (owner 2026-10-28) — DFO Pacific's recreational-fishing definitions page, cached with the
#: other DFO pages (data/source/dfo/tidal_area_pages/2026-10-28/fm-gp/rec/definitions-eng.html, snapshot 20260421173623)
DEFAULT_URL = "https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/definitions-eng.html"
DEFAULT_CACHE = "data/source/dfo/tidal_area_pages/2026-10-28/fm-gp/rec/definitions-eng.html"  # path-label: provenance text in the output (the page's date), never opened
DEFAULT_QUOTE = ("Tidal water boundary: Unless otherwise specified, the tidal boundary is a straight line drawn between "
                 "the two most seaward points of land located on either side of the mouth of a river or stream.")
DEFAULT_REASON = "DFO default (unless otherwise specified): the mouth"
#: a DFO line in tidal water this close (m) above the mouth is at the mouth (`tidal_pass2.MOUTH_TOL_M`)
DEFAULT_LINE_M = 150.0


def specified_by(r: dict, evs: list) -> list[str]:
    """WHAT NAMES THIS STREAM'S TIDAL BOUNDARY ITSELF, located on the line: a word source located there
    (synopsis box / row, DFO tidal-area page or notice, a curated split), a web finding located there (a
    sign, bridge, road, rail, line — not "other"), or a DFO pass-2 entry whose words name the boundary ("is"). Words
    that could not be located, a polygon crossing, a guess, a gauge — none of these specify it."""
    out = []
    for s in r.get("sources") or []:
        if s.get("kind") != "tidal_gauge" and s.get("measure") is not None:
            out.append(f"{s['kind']}: {s.get('source')}")
    for w in (r.get("triage") or {}).get("web") or []:
        # "other" is a finding that is not a boundary landmark (Marble River: a habitat survey's tidal reach)
        if w.get("kind") not in ("dfo_pass2", "dfo_default", "other") and (w.get("located") or {}).get("measure") is not None:
            out.append(f"web ({w.get('kind')}): {w.get('marker')}")
    for e in evs:
        if e.get("effective") == "is" and (e.get("located") or {}).get("measure") is not None:
            out.append(f"DFO pass 2 names it: {e.get('label') or e.get('entry')}")
        elif _sign_words(e) and e.get("effective") == "at_or_below" and (e.get("located") or {}).get("measure") is not None:
            out.append(f"DFO tidal boundary signs: {(e.get('located') or {}).get('located_by')}")
    wp = r.get("words_point")
    if wp and wp.get("measure") is not None:          # `tidal_words`: the words' landmark, resolved on the line
        out.append(f"the words' landmark: {wp.get('located_by')}")
    if r.get("id") in WORDS_LOCATED:
        out.append(f"the words' landmark: {WORDS_LOCATED[r['id']]['located_by']}")
    return list(dict.fromkeys(out))


#: DFO's TRIANGULAR SIGNS (the definitions page: "A tidal boundary may also be designated by a fishery officer by
#: placing a triangular sign near the mouth"): a freshwater page's "white triangular fishing boundary signs located
#: near / at the mouth / the X Bridge" names the tidal boundary (not "near the Meziadin confluence")
SIGN_RE = re.compile(r"triang\w* (?:fishing )?boundary signs?(?: located)? (?:near|at) (?:the )?(?:mouth|[\w' ()-]{0,40}bridge)", re.I)


def _sign_words(e: dict) -> bool:
    return bool(SIGN_RE.search(e.get("text") or ""))


#: SOURCES THAT MENTION "THE TIDAL BOUNDARY" WITHOUT NAMING IT (relative distances, a bare name): not boundary
#: words — DFO's default applies (owner 2026-10-28, Mamin)
NOT_NAMING = {
    "tidal:360873432": "Mamin River: the third bridge is ~10 km upstream of the tidal boundary — places the bridge, not the boundary",
    "tidal:360863736": "Deena Creek: the second bridge is ~5 km upstream of the tidal boundary — places the bridge, not the boundary",
    "tidal:360883982": "Dean River: \"downstream to the tidal boundary\" — names no landmark",
    "tidal:354155031": "Marble River: \"from the Marble River tidal boundary downstream\" — names no landmark",
}

#: WORDS LOCATED HERE (owner 2026-10-28, "try hard to locate them"): resolved against the basemap roads / the mouth
WORDS_LOCATED = {
    "tidal:360877679": {"measure": 1566.6, "coord": [-129.960007, 54.996629], "confidence": "medium",
                        "words": "The tidal waters of Gingolx (Kincolith) River from the Gingolx Highway Bridge downstream "
                                 "(DFO Area 3 page); freshwater: upstream of white triangular fishing boundary signs located "
                                 "at the Kincolith River Bridge (DFO Region 6 freshwater page)",
                        "label": "Gingolx Highway Bridge (tidal boundary)",
                        "located_by": "the only road crossing of the lower Ksi Gingolx (basemap: 'Grassy Point Street' @ 1567 m, "
                                      "the village end of the Gingolx highway) — both DFO pages name the bridge"},
    "tidal:354153710": {"measure": None, "coord": None, "confidence": "low",
                        "words": "yellow triangle signs at the estuary mark the tidal/non-tidal boundary (web)",
                        "label": "mouth (tidal boundary)",
                        "located_by": "\"at the estuary\": the FWA mouth (the signs themselves are not pinned; low)"},
}


def boundary_words(r: dict, evs: list) -> list[str]:
    """EVERY SOURCE THAT NAMES THE TIDAL BOUNDARY IN WORDS (owner 2026-10-28, Serpentine), located or not: a
    word source (synopsis box / row, DFO page / notice, curated split, line) unless it only mentions the
    boundary (`NOT_NAMING`), a web finding of a landmark (not "other"), a pass-2 entry whose words name the
    boundary ("is"), DFO's triangular boundary signs (`SIGN_RE`), an owner-stated boundary, a resolved landmark."""
    if r.get("id") in NOT_NAMING:
        return []
    out = [f"{s['kind']}: {s.get('words') or s.get('source')}" for s in r.get("sources") or []
           if s.get("kind") != "tidal_gauge"]
    out += [f"web ({w.get('kind')}): {w.get('marker')}" for w in (r.get("triage") or {}).get("web") or []
            if w.get("kind") not in ("dfo_pass2", "dfo_default", "other")]
    out += [f"DFO pass 2: {(e.get('text') or '')[:160]}" for e in evs
            if e.get("implies") == "is" or (_sign_words(e) and e.get("page_type") == "freshwater")]
    if (r.get("words_point") or {}).get("words"):
        out.append(r["words_point"]["words"])
    if r.get("id") in WORDS_LOCATED:
        out.append(WORDS_LOCATED[r["id"]]["words"])
    return list(dict.fromkeys(out))


#: OWNER-STATED BOUNDARIES (words in their own right): Nitinat Lake is a tidal lagoon, so it and the river
#: below are tidal; the owner moved the cut up from the lake's head (23,306.5 m) to the upper end of Sturgeon Pool (2026-12-24, T1806)
OWNER_STATED = {
    "tidal:354155007": {"measure": 24606.0, "coord": [-124.669603, 48.828602],
                        "words": "owner 2026-10-28: Nitinat Lake and below are tidal; 2026-12-24: \"At the upper end of the pool, 1,300 m\"",
                        "label": "upper end of Sturgeon Pool (tidal boundary)"},
}


def located_words(r: dict, evs: list) -> list[tuple[float, str]]:
    """Every located word point as (m above the mouth, what): sources, the resolved landmark, pass-2 "is" and sign rows."""
    m0 = float((r.get("mouth") or {}).get("measure") or 0.0)
    out = [(float(s["measure"]) - m0, f"{s['kind']}: {s.get('source')}") for s in r.get("sources") or []
           if s.get("kind") != "tidal_gauge" and s.get("measure") is not None and str(s.get("kind")) != "curated_split_offset"]
    wp = r.get("words_point") or {}
    if wp.get("measure") is not None:
        out.append((float(wp["measure"]) - m0, f"landmark: {wp.get('located_by')}"))
    for e in evs:
        lo = e.get("located") or {}
        if lo.get("above_mouth_m") is not None and (e.get("effective") == "is" or (_sign_words(e) and e.get("effective") == "at_or_below")):
            out.append((float(lo["above_mouth_m"]), f"DFO pass 2: {e.get('label') or e.get('entry')}"))
    return out


def words_conflict(r: dict, evs: list, p2: dict | None, at_m: float = 0.0) -> list[str]:
    """WHERE WORDS DISAGREE (owner 2026-10-28: only words make a conflict, never the polygon) — with the row's point
    (`at_m` above the mouth: the located words, else the mouth), with each other, or with the owner's mark: a DFO
    line in tidal water crossing above the point, located words more than 300 m apart, a pass-2 entry the mark
    breaks; on a mouth row, a pass-2 source naming an upstream boundary."""
    out = []
    for e in evs:
        lo = e.get("located") or {}
        if e.get("effective") == "at_or_above" and lo.get("above_mouth_m") is not None \
                and lo["above_mouth_m"] > at_m + DEFAULT_LINE_M:
            out.append(f"a DFO line in tidal water crosses {lo['above_mouth_m']:.0f} m above the mouth, above the "
                       f"proposed {at_m:.0f} m ({e.get('label') or e.get('entry')})")
    pts = located_words(r, evs)
    if pts and max(p for p, _ in pts) - min(p for p, _ in pts) > 300.0:
        lo_, hi_ = min(pts), max(pts)
        out.append(f"the words disagree with each other: {lo_[1]} at {lo_[0]:.0f} m vs {hi_[1]} at {hi_[0]:.0f} m")
    dm = (p2 or {}).get("dfo_mouth") or {}
    if dm.get("upstream_sources") and at_m < 1 and not pts:
        out.append(f"upstream sources: {'; '.join(dm['upstream_sources'][:3])}")
    if (p2 or {}).get("mark_conflict"):
        out.append(f"words disagree with the owner's mark ({', '.join((p2.get('mark_conflict_entries') or [])[:3])})")
    return out


def default_verdict(r: dict, evs: list, p2: dict | None = None) -> Optional[dict]:
    """DFO'S DEFAULT (owner 2026-10-28): a stream nothing specifies (`specified_by` empty) takes the boundary
    at its FWA mouth — "high", or "conflict" where WORDS disagree (`words_conflict`). THE POLYGON IS IGNORED
    for cuts (owner 2026-10-28): it only draws the labelled tidal area on the map. None: words specify it."""
    if specified_by(r, evs):
        return None
    unlocated = [s for s in r.get("sources") or [] if s.get("kind") != "tidal_gauge" and s.get("measure") is None]
    note = (f"; {len(unlocated)} source(s) mention a boundary but locate nothing (e.g. {unlocated[0].get('source')})"
            if unlocated else "; no source specifies a boundary")
    against = words_conflict(r, evs, p2)
    if against:
        return {"verdict": "conflict", "why": f"{DEFAULT_REASON}{note} — but {'; '.join(against)}"}
    return {"verdict": "high", "why": f"{DEFAULT_REASON}{note}"}


def _mouth_proposal(r: dict, measure: float, coord, basis: str, label: str) -> dict:
    above = round(measure - float((r.get("mouth") or {}).get("measure") or 0.0), 1)
    return {"measure": measure, "coord": coord, "above_mouth_m": above, "basis": basis, "split_label": label,
            "split_name": f"{r['water']}: {label}", "aliases": [] if above < 1 else ["tidal boundary"], "reuse": None}


def apply_default(by_id: dict, doc2: dict | None) -> dict:
    """THE CUT COMES ONLY FROM WORDS OR DFO'S DEFAULT (owner 2026-10-28), at load, additively. Per candidate:
    `specified` (what names the boundary), `words_conflict`, `dfo_default` high | conflict | None + `why`. A
    default row's `proposed` becomes the FWA mouth (a polygon proposal is dropped; an owner-stated boundary —
    Nitinat — is proposed where stated); the file's own proposal is kept as `proposed_t212`, which `prints`
    holds marks against, so no mark goes stale. `confidence` stays the candidate's (`proposals` grades a
    non-mouth cut by it; the default's grade is `dfo_default`)."""
    import copy
    p2_by = {p["id"]: p for p in (doc2 or {}).get("proposals") or []}
    out = {}
    for cid, r0 in by_id.items():
        r = copy.deepcopy(r0)
        p2 = p2_by.get(cid)
        evs = (p2 or {}).get("evidence") or []
        stated = OWNER_STATED.get(cid)
        r["specified"] = ([stated["words"]] if stated else []) + specified_by(r, evs)
        r["boundary_words"] = ([stated["words"]] if stated else []) + boundary_words(r, evs)
        # located words -> "words name it"; words that name a boundary but are not located -> "locate" (never the default)
        r["words_status"] = "located" if r["specified"] else ("locate" if r["boundary_words"] else None)
        dv = None if (stated or r["words_status"]) else default_verdict(r, evs, p2)
        wl = WORDS_LOCATED.get(cid)
        if wl and not stated:
            m0 = float((r.get("mouth") or {}).get("measure") or 0.0)
            at_m = wl["measure"] if wl["measure"] is not None else m0
            at_c = wl["coord"] or (r.get("mouth") or {}).get("coord")
            r["proposed_t212"] = r.get("proposed")
            r["proposed"] = _mouth_proposal(r, at_m, at_c, f"the words: {wl['located_by']}", wl["label"])
            r["words_confidence"] = wl["confidence"]
            r["alternates"] = [{**a, "proposed": False} for a in r.get("alternates") or []] + [
                {"id": "words-loc", "kind": "words", "label": wl["located_by"], "measure": at_m,
                 "above_mouth_m": r["proposed"]["above_mouth_m"], "coord": at_c, "words": wl["words"],
                 "proposed": True, "supported": True, "confidence": wl["confidence"]}]
        else:
            sign = next((e for e in evs if _sign_words(e) and e.get("effective") == "at_or_below"
                         and (e.get("located") or {}).get("measure") is not None), None)
            if sign is not None and not stated and not (r.get("proposed") or {}).get("basis", "").startswith("the words"):
                lo = sign["located"]
                r["proposed_t212"] = r.get("proposed")
                r["proposed"] = _mouth_proposal(r, float(lo["measure"]), lo.get("coord") or (r.get("mouth") or {}).get("coord"),
                                                f"the words (DFO triangular tidal boundary signs): {lo.get('located_by')}",
                                                "tidal boundary signs (tidal boundary)" if float(lo.get("above_mouth_m") or 0) >= 1
                                                else "mouth (tidal boundary)")
                r["words_confidence"] = "medium"
        r["dfo_default"] = dv["verdict"] if dv else None
        r["dfo_default_why"] = dv["why"] if dv else None
        mouth = r.get("mouth") or {}
        if stated:
            r["proposed_t212"] = r.get("proposed")
            r["proposed"] = _mouth_proposal(r, stated["measure"], stated["coord"], f"the words: {stated['words']}", stated["label"])
            r["alternates"] = [{**a, "proposed": False} for a in r.get("alternates") or []] + [
                {"id": "owner0", "kind": "words", "label": stated["words"], "measure": stated["measure"],
                 "above_mouth_m": r["proposed"]["above_mouth_m"], "coord": stated["coord"], "words": stated["words"],
                 "proposed": True, "supported": True}]
        elif r["words_status"] == "locate":
            # named, not located: no point is proposed — the polygon's is never one; the owner places it
            r["proposed"] = {**(r.get("proposed") or {}), "basis": "the words name a boundary that is not located yet — place it"}
            r["proposed_t212"] = r0.get("proposed")
            r["alternates"] = [{**a, "proposed": False,
                                **({"label": f"{a.get('label')} (ignored for cuts)"} if a.get("kind") == "polygon" else {})}
                               for a in r.get("alternates") or []]
        elif dv:
            t = r.setdefault("triage", {"class": None, "web": []})
            t["web"] = [{"id": "dfo-default", "marker": DEFAULT_REASON, "kind": "dfo_default", "quote": DEFAULT_QUOTE,
                         "url": DEFAULT_URL, "site": f"DFO Pacific recreational fishing definitions (cached: {DEFAULT_CACHE})",
                         "confidence": "high" if dv["verdict"] == "high" else "medium",
                         "located": ({"measure": mouth.get("measure"), "coord": mouth.get("coord"), "located_by": "the FWA mouth"}
                                     if mouth.get("coord") else None),
                         "agrees": dv["verdict"] == "high"}, *(t.get("web") or [])]
            if mouth.get("coord") is not None:
                r["proposed_t212"] = r.get("proposed")
                r["proposed"] = _mouth_proposal(r, float(mouth.get("measure") or 0.0), mouth["coord"], DEFAULT_REASON,
                                                "mouth (tidal boundary)")
                r["alternates"] = [{**a, "proposed": a.get("kind") == "mouth",
                                    **({"label": f"{a.get('label')} (ignored for cuts)"} if a.get("kind") == "polygon" else {})}
                                   for a in r.get("alternates") or []]
        at_m = float((r.get("proposed") or {}).get("above_mouth_m") or 0.0) if r["words_status"] == "located" else 0.0
        r["words_conflict"] = words_conflict(r, evs, p2, at_m)
        r["group"] = ("conflict" if r["words_conflict"] else "words" if r["words_status"] == "located"
                      else "locate" if r["words_status"] == "locate" else "mouth")
        out[cid] = r
    return out


@lru_cache(maxsize=2)
def _load(p: str, _mtime: float, p2: str | None = None, _mtime2: float | None = None) -> dict:
    doc = json.loads(Path(p).read_text())
    by_id = {r["id"]: r for r in doc.get("candidates") or []}
    order = [r["id"] for r in doc.get("candidates") or []]
    pass2 = doc2 = None
    if p2:
        doc2 = json.loads(Path(p2).read_text())
        by_id, order = merge_pass2(by_id, order, doc2)
        pass2 = doc2.get("counts")
    by_id = apply_default(by_id, doc2)
    return {"coverage": {**(doc.get("coverage") or {}), **({"pass2": pass2} if pass2 else {})},
            "about": doc.get("_about") or "", "by_id": by_id, "order": order}


def load(p: Path | None = None) -> dict:
    """{coverage, about, by_id, order}; a missing file RAISES (T429: an empty set would write an empty tidal file on
    the next mark); the pass-2 evidence merged in when its file is there (`merge_pass2`)."""
    p = Path(p or path())
    mt = p.stat().st_mtime
    p2 = pass2_path()
    try:
        mt2 = p2.stat().st_mtime if p2 is not None else None
    except FileNotFoundError as ex:   # (T1232) was "no pass 2": the evidence and the reworded-words stale marks vanished
        raise FileNotFoundError(f"{p2} is missing: the tidal pass-2 evidence is read from it (5 tidal marks point at rows "
                                "that exist only there). Re-make it: .venv/bin/python -m pipeline.tools.audit.tidal_pass2 "
                                "propose --basemap data/source/protomaps/basemap.pmtiles") from ex
    return _load(str(p), mt, str(p2) if p2 else None, mt2)


#: the stale reason a decided water reopens with when DFO's own words on it changed after the mark (T678)
WORDING_CHANGED = "DFO wording changed"


def wording_changed(row: dict, mark_date: str | None) -> list[dict]:
    """DFO'S WORDS ON THIS WATER THAT CHANGED AFTER THE OWNER DECIDED IT (T678, owner 2026-11-11: decided waters stay
    decided unless their own DFO text changed): the pass-2 `wording` rows (new, reworded or gone words that say
    something about tidal water) dated after `mark_date`. [] when there is no mark date or nothing changed since."""
    if not mark_date:
        return []
    return [w for w in ((row.get("pass2") or {}).get("wording") or []) if str(w.get("date") or "") > str(mark_date)]


def candidate(cid: str, p: Path | None = None) -> Optional[dict]:
    return load(p)["by_id"].get(cid)


def _h(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def prints(row: dict) -> dict:
    """THE PRINTS of a candidate (`marks.Prints` shape): no book text; one `split:<id>` record."""
    # held against the FILE's proposal (`proposed_t212` when the default / an owner-stated boundary replaced it)
    pr = row.get("proposed_t212") or row.get("proposed") or {}
    meaning = {"water": row.get("water"), "blk": row.get("blk"), "measure": pr.get("measure"),
               "label": pr.get("split_label")}
    binding = {"polygon": row.get("polygon"),
               "sources": sorted(json.dumps([s.get("kind"), s.get("source"), s.get("measure")])
                                 for s in row.get("sources") or [])}
    return {"text": None, "records": [{"key": f"split:{row['id']}", "meaning": _h(meaning),
                                       "binding": _h(binding)}]}


def prints_of(cid: str, p: Path | None = None) -> Optional[dict]:
    row = candidate(cid, p)
    return prints(row) if row is not None else None
