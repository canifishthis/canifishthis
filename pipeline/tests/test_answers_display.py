"""The answers layer's derived display facts (`pipeline.deliver.answers.display`).

TWO KINDS OF CHECK.

1. AGAINST THE PAGE (always run): `fixtures/answers_page_v35.json.gz` holds the consumer page v35's
   own inputs (its 492 rules and 28 waters, reshaped) and what its own functions made of them —
   `kindOf`, `bands`, `sayRule` per rule; `partLabels`, `runsLabel`, `partPlace`, `partLabel`,
   `partKm` per water — computed by running the page's JavaScript in node (agent D, 2026-10-06;
   agent C's `answers/reference` harness runs the whole page the same way). The port must give the
   same strings, so the page can drop its copy.
2. ON THE LIVE BUNDLE (skipped without one): the rule order is the export's, a bundle rule and the
   export's decoded rule give the same facts, every export part maps to exactly one key, and
   "closed all year" is the status index's answer.
"""
from __future__ import annotations

import re

import gzip
import json
from pathlib import Path

import pytest

from pipeline.deliver.answers import display as X
from pipeline.tests import under_test
from pipeline.tests.conftest import need, BUNDLE_HINT, EXPORT_HINT

FIXTURE = Path(__file__).parent / "fixtures" / "answers_page_v35.json.gz"
#: the fixture's rules whose page sentence T103 (a no-keep slot, Morley Lake) and T104 (weekdays/hours, Kootenay
#: Lake's Lower West Arm) correct
T103_SLOTS, T104_HELD = 3, 2


@pytest.fixture(scope="module")
def page():
    return json.loads(gzip.decompress(FIXTURE.read_bytes()))


def _flat(r: dict) -> dict:
    return {**r["fields"], "type": r["type"], "family": r["family"], "dimension": r["dimension"]}


def page_doc(fx: dict):
    """The page's waters reshaped to the decoded export model: each part's [id, via] pairs become
    a rule set of its own (reach / trib)."""
    rules = {k: {**r, "provenance": {"rank": r["rank"]}} for k, r in fx["rules"].items()}
    rulesets, waters = {}, {wid: {"name": n} for wid, n in fx["wnames"].items()}
    ws = {}
    for wi, w in enumerate(fx["waters"]):
        parts = []
        for pi, p in enumerate(w["parts"]):
            sid = f"{wi}.{pi}"
            rulesets[sid] = {"reach": [k for k, v in p["rules"] if v == "reach"],
                             "trib": [k for k, v in p["rules"] if v == "trib"]}
            parts.append({"ruleset": sid, "sections": p["sections"], "runs": p["runs"]})
        ws[w["id"]] = {**w, "parts": parts}
    for k, v in ws.items():
        waters.setdefault(k, v)
    return {"rules": rules, "rulesets": rulesets, "entries": fx["entries"],
            "splits": fx["splits"], "waters": waters}, ws


# --------------------------------------------------------------------------------------------
# 1. The page's own outputs
# --------------------------------------------------------------------------------------------

def test_rule_kind_bands_and_plain_match_the_page(page):
    bad, possession, t103, t104, q63 = [], 0, 0, 0, 0
    for k, r in page["rules"].items():
        x, want = _flat(r), page["expect"]["rules"][k]
        got = {"kind": X.kind_of(x), "closed": X.is_closure_gate(x), "bands": X.bands(x),
               "plain": X.plain(x)}
        if x.get("period") == "possession" and x.get("take"):
            # a documented page bug (d10, rows F6): the page calls a possession limit with a
            # number "annual" and says "a day" of it
            possession += 1
            assert want["kind"] == "annual"
            want = dict(want, kind="possession_cap", plain=want["plain"] and (want["plain"].replace(
                " a day", " in possession").replace("Keep up to", "Have no more than")
                + f" {X._home()}"))   # ROUND20g 3: the exception its own sentence
        if x.get("per_daily") and want["plain"]:
            # user ruling Q15/Q39 (answers 2.3): the possession quota says its exception, in the
            # answers' one wording — the page said "Don’t carry more than N days’ worth of …"
            m = re.match(r"^(.*?)Don’t carry more than (\d+) days’ worth of (.+?)(, [^,]*)?\.$",
                         want["plain"])
            assert m, want["plain"]
            # ROUND20g 3 (owner): "Possession: 2 days’ quota." and the exception its own sentence
            times = "the daily quota" if m[2] == "1" else f"{m[2]} days’ quota"
            of = "" if re.search(r"game fish|^fish", m[3]) else f" for {m[3]}"
            want = dict(want, plain=f"{m[1]}Possession: {times}{of}{m[4] or ''}. {X._home()}")
        if want["plain"]:
            # ROUND19 2 (owner): every size reads "50 cm (20 in)" — the page said cm only
            from pipeline.deliver.answers.common import cm_in
            want = dict(want, plain=re.sub(r"(\d+(?:\.\d+)?) cm\b", lambda m: cm_in(float(m[1])), want["plain"]))
        if want["plain"]:
            # UR1 G (user panel): "Write each … on your licence right away" — the page said "Record each"
            want = dict(want, plain=want["plain"].replace("Record each", "Write each").replace("record each", "write each"))
        w = {f: v for f, v in (x.get("when") or {}).items() if f in ("weekdays", "hours") and v}
        if want["plain"] and w:
            # T104 (owner 2026-10-22, one `when_words`): the page's sentence dropped the rule's weekdays and hours
            # (Kootenay Lake's Lower West Arm "Keep up to 5 kokanee a day" on the Saturday-and-Sunday rule)
            from pipeline.deliver.answers.common import when_words
            t104 += 1
            want = dict(want, plain=f"{want['plain'][:-1]}, {when_words(w, 'plain')}.")
        if want["plain"] and X.size_shape(x.get("lengths"))["slot"] and got["plain"] != want["plain"]:
            # T103 (one `size_shape`): the page read a no-keep slot as a floor AND a ceiling — "90 cm (35.4 in) or
            # longer, none over 60 cm (23.6 in)", a size nobody can meet; the slot is said as the title says it
            m = re.search(r"(\d+) cm \([\d.]+ in\) or longer, none over (\d+) cm", want["plain"])
            assert m and int(m[2]) < int(m[1]), want["plain"]
            t103 += 1
            want = dict(want, plain=got["plain"])
        if want["plain"] and x.get("take") is None and re.search(r"(?i)\bkeep only\b", want["plain"]) \
                and got["plain"] != want["plain"]:
            # Q63 (owner 2026-10-28): a size rule with no count is said in the must-be / release style, the fish first
            # — never "Keep only lake trout, none over …" (read as "only lake trout may be kept"); the same sizes
            assert re.search(r"must be .+; release any (longer|shorter|other size)", got["plain"]), got["plain"]
            assert set(re.findall(r"(\d+) cm", got["plain"])) == set(re.findall(r"(\d+) cm", want["plain"])), \
                (got["plain"], want["plain"])
            q63 += 1
            want = dict(want, plain=got["plain"])
        if x.get("period") == "annual" and x.get("origin") and want["plain"]:
            # T1675 (answers-3): the page's sentence left out "hatchery", which the book prints for the yearly 10
            want = dict(want, plain=want["plain"].replace(" steelhead", f" {x['origin']} steelhead"))
        if got != want:
            bad.append((k, got, want))
    assert not bad, bad[:3]
    assert q63 > 0
    assert possession == 3
    assert (t103, t104) == (T103_SLOTS, T104_HELD), (t103, t104)
    kinds = {v["kind"] for v in page["expect"]["rules"].values()}
    assert {"gear", "pool", "gate", "sizecap", "size", "annual", "duty", "while"} <= kinds
    assert sum(v["plain"] is not None for v in page["expect"]["rules"].values()) > 150


def test_part_labels_match_the_page(page, monkeypatch):
    # review C2 (answers 2.1): the page's own words (the golden) said only "N side channels"; a part of side channels
    # only is read as the answers step reads it (`side_facts`: no bundle here, so no area). (T1172, owner 2026-11-26:
    # "Distance only to tell parts apart") the ONE such part of a water says "Side channel" where the page said its lone
    # channel's own ends ("Side channel (from the mouth up to …)"); a water of several keeps the page's words. The
    # distances (which the page never said: read as it did here) are pinned in `test_side_channel_parts_say_where_they_join`
    monkeypatch.setattr(X.part, "_from_mouth", lambda side: "")
    from pipeline.deliver.answers.display.builders import held_facts, side_facts
    doc, ws = page_doc(page)
    bad = []
    for want in page["expect"]["waters"]:
        # (T1199 PR 2) the page was cut before the cut rule: every stretch between two crossings of one area lay inside
        # it, and carried its rule (`part.AREA_HELD`, which a bundle gives)
        held = {(want["id"], "held", i): {str(r["from"])[5:].split("@")[0] for r in p.get("runs") or []
                                         if str(r.get("from") or "").startswith("area:") and r["from"] == r.get("to")}
                for i, p in enumerate(ws[want["id"]].get("parts") or []) if p}
        held[("cut_areas",)] = {X.part.area_key(a) for v in held.values() for a in v}
        wf = held_facts(want["id"], side_facts(want["id"], ws[want["id"]], {}), held)
        W = X.Water(want["id"], wf, doc)
        lone = sum(1 for p in W.parts if X.part.side_only(p)) == 1
        got = {"labels": X.part_labels(W), "runs": [X.runs_label(doc, p) for p in W.parts],
               "place": [X.part_place(W, i) for i in range(len(W.parts))],
               "hint": [X.part_label(W, i) for i in range(len(W.parts))],
               # the page's partKm says 1e9 for "no measure"; answers/2 says null (P7)
               "km": [1e9 if X.part_km(p) is None else X.part_km(p) for p in W.parts]}
        # ROUND10 W2: a part with a main run no longer says "… and N side channels" (the golden did);
        # W3: a hint the page cut at 60 characters ("including Six Mile…") is said whole now
        want = {**want, **{f: [re.sub(r" and \d+ side channels?\b", "", t) for t in want[f]]
                           for f in ("labels", "runs")}}
        if lone:
            want = {**want, **{f: [re.sub(r"^Side channel \(from [^)]*\)", "Side channel", t) for t in want[f]]
                               for f in ("labels", "runs")}}
        # (T1172, owner 2026-11-26: "it should be \"[name] eco reserve\" everywhere") the short form the page never said
        want = {**want, **{f: [X.part.eco_reserve(t) for t in want[f]] for f in ("labels", "runs", "hint")}}
        want["labels"] = [g if w.endswith("…") and g.startswith(w[:-1]) and len(g) > len(w) else w
                          for g, w in zip(got["labels"], want["labels"])]
        bad += [(want["name"], f, got[f], want[f]) for f in got if got[f] != want[f]]
    assert not bad, bad[:3]
    thompson = next(w for w in page["expect"]["waters"] if w["name"] == "Thompson River")
    assert thompson["place"][0] and len(set(thompson["labels"])) == len(thompson["labels"])


# --------------------------------------------------------------------------------------------
# Rulings the sentences carry (mutation-pinned: each flips with the one field it reads)
# --------------------------------------------------------------------------------------------

def test_trout_includes_char_unless_char_are_excluded():
    """AGENTS 46: "trout" is TROUT_CHAR; with `species_except: [CHAR]` it is trout alone."""
    both = {"type": "retention_limit", "species": ["TROUT_CHAR"], "take": 2}
    assert X.plain(both) == "Keep up to 2 trout and char a day, all kinds together."
    only = dict(both, species_except=["CHAR"])
    assert X.plain(only) == "Keep up to 2 trout a day, all kinds together."
    assert X.plain(dict(only, take=1)) == "Keep up to 1 trout a day."


def test_plain_says_place_origin_size_and_dates():
    x = {"type": "retention_limit", "species": ["TROUT_CHAR"], "take": 2, "water": "stream",
         "origin": "hatchery", "lengths": [{"max_cm": 30, "take": 0}],
         "when": {"dates": [{"from_month": 5, "from_day": 1, "to_month": 10, "to_day": 31}]}}
    assert X.plain(x) == ("In streams, keep up to 2 trout and char a day, all kinds together, "
                          "30 cm (11.8 in) or longer, hatchery only, May 1–Oct 31.")
    assert X.plain(dict(x, take=0)) == \
        "In streams, release every hatchery trout and char, May 1–Oct 31."
    shut = {"type": "retention_limit", "species": ["ALL_GAME_FISH"], "take": 0, "may_target": 0}
    assert X.plain(shut) == "No fishing."
    assert X.rule_facts(shut) == {"kind": "gate", "title": "No fishing", "closure": True, "plain": "No fishing."}
    assert "closure" not in X.rule_facts(dict(shut, may_target=1))


def test_bands_first_range_wins_and_uncovered_is_zero_on_a_pool():
    pool = {"type": "retention_limit", "take": 4,
            "lengths": [{"min_cm": 50, "take": 1}, {"max_cm": 30, "take": 0},
                        {"min_cm": 20, "max_cm": 60}]}
    assert X.bands(pool) == [[0, 30, 0], [30, 50, 4], [50, None, 1]]
    # a daily pool keeps only the ranges it names: 30-50 cm uncovered takes 0
    gap = dict(pool, lengths=pool["lengths"][:2])
    assert X.bands(gap) == [[0, 50, 0], [50, None, 1]]
    clause = dict(pool, within={"rule_id": "x"}, lengths=[{"min_cm": 50, "take": 1}])
    assert X.kind_of(clause) == "sizecap"
    assert X.bands(clause) == [[0, 50, None], [50, None, 1]]


def test_steelhead_line_codes():
    assert X.steelhead_line(None, True) is None
    assert X.steelhead_line("possible", True) == "possible_with_rules"
    assert X.steelhead_line("possible", False) is None
    assert X.steelhead_line("known", True) == "known_with_rules"
    assert X.steelhead_line("known", False) == "known_no_rules"


# --------------------------------------------------------------------------------------------
# 2. The live bundle
# --------------------------------------------------------------------------------------------

def _bundle():
    from pipeline.deliver.answers import common
    p = common.bundle_path()
    need(None, "bundle", p, BUNDLE_HINT)
    return common.load(p)


def _export(B):
    from pipeline.deliver.answers import common
    from pipeline.deliver.export import codec as export_codec
    regs = under_test.export().parent
    data, guide = common.load_export(regs)
    try:
        common.check_export(B, data, guide)
    except common.AnswersError as e:
        pytest.fail(f"the export at {regs} is not this bundle's pair: {e} — {EXPORT_HINT}")
    return data, guide, export_codec.expand(data, guide)


@pytest.fixture(scope="module")
def live():
    B = _bundle()
    data, guide, doc = _export(B)
    return B, doc, data


@pytest.mark.needs_bundle
def test_rule_order_is_the_exports(live):
    B, doc, _ = live
    assert [f"{e}::{r}" for e, r in sorted(B.index, key=B.index.__getitem__)] == list(doc["rules"])


@pytest.mark.needs_bundle
def test_a_bundle_rule_and_the_exports_rule_say_the_same(live):
    """The facts are computed from the bundle; the page reads the export's fields. They must give
    the same kind, bands and sentence for every rule."""
    B, doc, _ = live
    facts = X.build_rules(B)
    bad = []
    for i, (k, x) in enumerate(doc["rules"].items()):
        flat = {**(x.get("fields") or {}), "type": x["type"], "family": x["family"],
                "dimension": x.get("dimension"), "label": x.get("label"), "verbatim": x.get("verbatim")}
        # the bundle side also knows a closure's proviso (Z12, its sibling rules) and the subsets
        # the ladders ask for (G3, the rows' frames): neither is a field of the rule itself
        mine = {f: v for f, v in facts[i].items() if f not in ("unless_opened", "subsets")}
        if X.rule_facts(flat) != mine:
            bad.append((k, X.rule_facts(flat), facts[i]))
    assert not bad, bad[:3]
    assert X.build_rules(B) == facts                                    # deterministic


@pytest.mark.needs_bundle
def test_every_export_part_has_one_key_and_closed_all_year_is_the_status_index(live):
    from pipeline.deliver import status_index as SI
    from pipeline.deliver.answers import common
    B, doc, data = live
    keys, parts = common.part_keys(B, data)
    n = sum(1 for w in doc["waters"].values() for p in w["parts"] if p.get("ruleset") is not None)
    assert sum(1 for ks in parts.values() for k in ks if k is not None) == n
    import sqlite3
    from pipeline.deliver.verdicts.store import VerdictStore
    store = VerdictStore.open(Path(B.path).with_name("verdicts.sqlite"), B.path)
    rule_keys = sorted({common.rule_key(k) for k in keys})
    closed = [k for k in rule_keys if X.closed_all_year(store, B.key_ix[k])]
    assert closed, "some rule set is closed all year (e.g. a water's 'No fishing' row)"
    db = sqlite3.connect(f"file:{B.path}?mode=ro", uri=True)
    rep = dict(db.execute("SELECT key_ix, rep_sid FROM rule_key"))
    for k in closed[:5] + rule_keys[:: max(1, len(rule_keys) // 25)]:   # against the reader itself
        sid = rep[B.key_ix[k]]
        days = [(1, 1), (4, 15), (7, 1), (10, 31)]
        by_reader = all(SI.status_by_reader(sid, d, B.path) in (SI.CLOSED, SI.TIDAL) for d in days)
        if X.closed_all_year(store, B.key_ix[k]):
            assert by_reader, k


def test_side_channel_parts_say_where_they_join():
    """Review C2: "5 side channels" gave no place; the branch runs' `km_from` (the main stem's measure where each
    meets it, from the mouth) says where — (T1172, owner 2026-11-26: "Distance only to tell parts apart", "No verb for
    a leaving channel") only on a water with more than one such part (`SIDE_APART`), and with no verb."""
    doc = {"waters": {}}
    side = [{"from": "source", "to": "mouth", "km_from": k, "km_to": k, "branch": True}
            for k in (5.46, 4.08, 1.12)]
    apart = {X.part.SIDE_APART: True}
    assert X.runs_label(doc, {"runs": side, **apart}) == "3 side channels, 1.1–5.5 km from the mouth"
    assert X.runs_label(doc, {"runs": side[:1], **apart}) == "Side channel, 5.5 km from the mouth"
    # the one such part of its water: no distance
    assert X.runs_label(doc, {"runs": side}) == "3 side channels"
    assert X.runs_label(doc, {"runs": side[:1]}) == "Side channel"
    assert X.runs_label(doc, {"runs": side[:1], X.part.SIDE_APART: False}) == "Side channel"
    none = [dict(r, km_from=None) for r in side]
    assert X.runs_label(doc, {"runs": none, **apart}) == "3 side channels"
    # a lone channel with no measure, told apart: its run's words
    assert X.runs_label(doc, {"runs": none[:1], **apart}).startswith("Side channel (from ")
