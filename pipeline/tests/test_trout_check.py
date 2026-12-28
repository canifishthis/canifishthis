"""THE PROOF (trout table plan, T810 ticket J; contract 2.10): `answers/trout/check.py` reads every shipped trout table back
with G's grammar and proves it says the same law as today's answers and the keeping engine, every key and segment.

Anchors:
  (a) THE MINI CHAIN (no data: `mini_chain` builds it once per run; every release carries the section since the cutover,
      ticket L): the card gate's stamp carries the proof (`trout_check`), which checked every non-NULL trout cell and
      found nothing; the proof over the decoded answers with their bundle is clean.
  (b) MUTATIONS on that release's tables, one per check (contract 2.10): a wrong number, a dropped fish, a shifted date,
      an unparseable sentence, a size edge, an origin, a closure's scope, a possession line, a shared band's span: each
      fails. The floor: a stamp that checked fewer tables than the file holds, or none, is refused.
  (c) THE RE-AIMED CHECKS (fight list item 9; ticket L), each firing on a planted trout case OF THE CUTOVER FORM: T793's
      origin words (`tree.origin_unsaid`), T805's limit across rows (`tree.across_unsaid`), the tree gate's numbers
      (`card_check.check_tree` / `check_caps`: the engine's baskets), the possession line
      (`card_check.possession_problems` with F0's lead) — and each old check, which walks `group`, sees nothing of the
      same planted case once the covered rows carry no group: J is what stops it.
  (d) THE DECODER IS SEPARATE: `check.py` imports nothing from the builder.
  (e) THE BUILDER FAULTS THE PROOF FOUND (ticket J's full side build): each fix's pin off makes the proof fail its case.
  (f) the live named waters (`needs_bundle`): every segment of every pinned water proved.
"""
from __future__ import annotations

import ast
import copy
import json
from pathlib import Path

import pytest

from pipeline.deliver.answers import common as C
from pipeline.deliver.answers import encode as E
from pipeline.deliver.answers.trout import check as J
from pipeline.deliver.answers.trout import table as T
from pipeline.deliver.answers.trout import words as W

CHECK = Path(J.__file__)


# ------------------------------------------------------------------------------------------------------ the side release

class _Side:
    """The mini chain (`mini_chain`): its answers decoded (the cutover form), its export and bundle."""

    def __init__(self, deliver: Path):
        self.dir = deliver
        self.bundle = str(self.dir / "bundle.sqlite")
        self.raw = (self.dir / "ui-rules-answers.json").read_bytes()
        self.wire = json.loads(self.raw)
        self.data, _guide = C.load_export(self.dir)
        self.model = E.decode(self.wire, self.data)

    def keys_with_tables(self):
        return [k for k, cells in enumerate(self.model.sections["trout"]) if any(cells)]

    def prove(self, k, cells=None, frames=None) -> list:
        """The proof over key `k`, its cells (and rows frames) replaced."""
        m = copy.copy(self.model)
        m.sections = dict(self.model.sections)
        if cells is not None:
            m.sections["trout"] = list(m.sections["trout"])
            m.sections["trout"][k] = cells
        if frames is not None:
            m.sections["rows"] = list(m.sections["rows"])
            m.sections["rows"][k] = frames
        return J.check_model(m, self.bundle, self.data, keys=[k], log=lambda *_: None)["problems"]


@pytest.fixture(scope="module")
def side(tmp_path_factory):
    from pipeline.tests import mini_chain
    return _Side(mini_chain.deliver(tmp_path_factory))


def _cells(side, k):
    return copy.deepcopy(side.model.sections["trout"][k])


def _first(side, pred):
    """(key, segment) of the first table `pred(cell)` holds for."""
    for k in side.keys_with_tables():
        for j, c in enumerate(side.model.sections["trout"][k]):
            if c is not None and pred(c):
                return k, j
    raise AssertionError("no table of the side release has the planted feature")


def _row(cell, key):
    return next((bi, ri, r) for bi, b in enumerate(cell["table"]["boxes"]) for ri, r in enumerate(b["rows"])
                if r["key"] == key)


# ---------------------------------------------------------------------------------------------- (a) the release is proved

def test_the_card_gate_stamp_carries_the_proof_over_every_trout_cell(side):
    st = json.loads((side.dir / "card-check.json").read_text())
    tc = st["card_check"]["trout_check"]
    cells = sum(1 for cells in side.wire["sections"]["trout"]["at"] for x in cells if x is not None)
    assert tc == {"tables_checked": cells, "cells": cells, "problems": 0}
    assert cells >= 15                                            # not vacuous
    from pipeline.deliver.answers.card_check import stamp_problems
    assert stamp_problems(side.dir / "ui-rules-answers.json", side.raw) == []


def test_the_side_release_is_proved_every_key_and_segment(side):
    got = J.check_model(side.model, side.bundle, side.data, log=lambda *_: None)
    assert got["problems"] == []
    assert got["tables"] == got["cells"] >= 15


def test_every_text_of_the_side_release_reads_back(side):
    """G's grammar reads every text of every table (contract 2.10: none is free text)."""
    n = 0
    for cells in side.model.sections["trout"]:
        for c in cells:
            if c is not None:
                J.Table(c)
                for b in c["table"]["boxes"]:
                    for r in b["rows"]:
                        W.parse_sheet_head(r["sheet"]["head"])
                        for h in r["sheet"]["here"]:
                            W.parse_sheet_line(h["t"])
                n += 1
    assert n >= 15


#: one text of every form the tables of a full side build say (`fixtures/trout_texts.json`: [reader, text]; built from
#: r-46e4355a7277's bundle with `--trout-table`, ticket J; T907: the fold's words lowered as the build now says them),
#: each read by G's grammar
TEXTS = json.loads((Path(__file__).parent / "fixtures" / "trout_texts.json").read_text())
READERS = {"top": W.parse_top_full, "fold": W.parse_fold, "together": W.parse_together, "elsewhere": W.parse_elsewhere,
           "strip": W.parse_strip, "line": W.parse_row_line, "quiet": W.parse_quiet, "head": W.parse_sheet_head,
           "here": W.parse_sheet_line, "band": W.parse_band}


@pytest.mark.parametrize("reader,text", TEXTS, ids=[f"{r}:{i}" for i, (r, _t) in enumerate(TEXTS)])
def test_every_form_a_full_build_says_reads_back(reader, text):
    READERS[reader](text)


@pytest.mark.parametrize("reader,text", TEXTS, ids=[f"{r}:{i}" for i, (r, _t) in enumerate(TEXTS)])
def test_a_garbled_text_of_every_form_is_refused(reader, text):
    """Contract 2.10: a text G's grammar cannot read fails the proof, never passes as free text."""
    with pytest.raises(W.WordsError):
        READERS[reader](text.replace(" ", "  ", 1) if " " in text else text + " x")


def test_the_grammar_reads_the_numbers_back():
    assert W.parse_row_line("only 1 over 50 cm (19.7 in), counting any brook or lake trout you keep") == \
        ("size_count", 1, 50, ("EB", "LT"))
    assert W.parse_row_line("up to 2 over 30 cm (11.8 in), and up to 1 over 50 cm (19.7 in)") == \
        ("also", ("size", 2, 30, None, (), ((1, 50),)))
    assert W.parse_row_line("none over 50 cm (19.7 in) if you’ve already kept a cutthroat trout over 50 cm (19.7 in)") == \
        ("also", ("size", 1, 50, None, ("CT",), ()))
    assert W.parse_size("60 cm (23.6 in) or less, or 90 cm (35.4 in) or longer") == ((0, 60), (90, W.INF))
    assert W.parse_size("any length, 50 cm (19.7 in) or less") == ((0, 50),)
    assert W.parse_possession("in your possession: no more than 2 lake trout, only 1 over 50 cm (19.7 in)") == \
        ("count", 2, ("LT",), ((1, ((50, W.INF),)),))
    assert W.parse_possession("in your possession: 1 day’s limit, not 2") == ("days", 1, 2)
    assert W.parse_top_full("Keep 2 trout and char {day}, or 4 if they’re hatchery rainbow trout 50 cm (19.7 in) or less") == \
        ("up_to", 2, ((4, ("RB",), ((0, 50),), "hatchery"),), (), ())
    assert W.parse_top_full("Keep 2 trout and char {day}, plus 2 Dolly Varden/bull trout") == ("up_to", 2, (), (), ((2, ("DV",)),))
    assert W.parse_top_full("Keep 6 rainbow trout or steelhead and 4 other trout and char {day}") == \
        ("apart", ((6, ("RB", "ST")),), 4)
    assert W.parse_elsewhere("Kept 2 on another stream? None more here.") == (("kept", 2, "stream", None), ("more", 0))
    assert W.parse_sheet_line("1 total from these 4: this fish and brook trout, wild rainbow trout and lake trout.") == \
        ("shared", "1 total from these 4", (("EB", None), ("RB", "wild"), ("LT", None)))


# ---------------------------------------------------------------------------------------------------- (b) the mutations

def _mutated(side, pred, change):
    k, j = _first(side, pred)
    cells = _cells(side, k)
    change(cells[j])
    return side.prove(k, cells)


def test_mutation_a_wrong_number_fails(side):
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep")
        n = W.parse_head(b["head"])[1]
        b["head"] = W.head_keep(n + 1)
        for x in b["bands"]:
            if x["kind"] == "upto":
                x["text"] = W.band_upto(n + 1)
    assert _mutated(side, lambda c: any(b["kind"] == "keep" for b in c["table"]["boxes"]), change)


def test_mutation_a_dropped_fish_fails(side):
    # not a last row of steelhead: its hatchery link is refused first, before the missing fish is looked for (T1947)
    def drops(b):
        return b["kind"] == "keep" and len(b["rows"]) > 1 and not b["rows"][-1]["key"].startswith("ST")

    def change(c):
        b = next(b for b in c["table"]["boxes"] if drops(b))
        drop = b["rows"][-1]
        b["rows"] = b["rows"][:-1]
        b["bands"] = [x for x in b["bands"] if x["from"] < len(b["rows"])]
        b["bands"][-1]["to"] = min(b["bands"][-1]["to"], len(b["rows"]) - 1)
        if c["dates"]:
            c["dates"]["sheet"].pop(drop["key"], None)
            c["dates"]["row"] = {k: v for k, v in c["dates"]["row"].items() if k != f"0:{len(b['rows'])}"}
    got = _mutated(side, lambda c: any(drops(b) and (b["bands"][-1]["from"] < len(b["rows"]) - 1 or b["bands"][-1]["kind"] == "upto")
                                       for b in c["table"]["boxes"]), change)
    assert any("said nowhere in the table" in p for p in got), got


def _shifted_date(side):
    def change(c):
        d = c["dates"]
        lvl = next(x for x in ("card", "top") if d.get(x))
        p = W.parse_date_line(d[lvl])
        shifted = W.until(p.last - 1, p.then) if p.form == "tighter" else W.until_bare(p.last - 1)
        d[lvl] = W.card_line(shifted) if lvl == "card" else shifted
        if lvl == "top":
            d["fold"] = d["top"]
    return _mutated(side, lambda c: c["dates"] and (c["dates"].get("card") or c["dates"].get("top")) and
                    W.parse_date_line(c["dates"].get("card") or c["dates"]["top"]).form in ("tighter", "opens"), change)


DATE_MARK = "today's answer lasts to day"


def test_mutation_a_shifted_date_fails(side):
    got = _shifted_date(side)
    assert any(DATE_MARK in p for p in got), got


def test_mutation_an_unparseable_sentence_fails(side):
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep")
        b["rows"][0]["lines"] = (*b["rows"][0]["lines"], "keep a few of the small ones")
    got = _mutated(side, lambda c: any(b["kind"] == "keep" for b in c["table"]["boxes"]), change)
    assert any("WordsError" in p and "keep a few" in p for p in got), got


def test_mutation_a_size_edge_fails(side):
    def change(c):
        _bi, _ri, r = _row(c, "RB")
        r["lines"] = tuple(W.size_line("40 cm (15.7 in) or less") if x == "50 cm (19.7 in) or less" else x
                           for x in r["lines"])
        r["sheet"]["here"] = [{**h, "t": h["t"].replace("50 cm (19.7 in) or less", "40 cm (15.7 in) or less")}
                              for h in r["sheet"]["here"]]
    got = _mutated(side, lambda c: any(r["key"] == "RB" and "50 cm (19.7 in) or less" in r["lines"]
                                       for b in c["table"]["boxes"] for r in b["rows"]), change)
    assert any("RB" in p and "45 cm" in p for p in got), got


def test_mutation_an_origin_fails(side):
    """The "Hatchery only" label dropped: the row reads as the same law for both origins, and wild ones go back."""
    def change(c):
        for b in c["table"]["boxes"]:
            for r in b["rows"]:
                if r["label"]:
                    r["label"] = None
                    r["sheet"]["here"] = [h for h in r["sheet"]["here"] if h["t"] != W.SHEET_HATCHERY_ONLY]
        c["table"]["hatch_link"] = any(b["label"] or any(r["label"] or r["origin"] for r in b["rows"])
                                       for b in c["table"]["boxes"])
    got = _mutated(side, lambda c: any(r["label"] for b in c["table"]["boxes"] for r in b["rows"]), change)
    assert any("different laws" in p or "the engine" in p for p in got), got


def test_mutation_a_scope_fails(side):
    def change(c):
        d = c["dates"]
        lvl = next(x for x in ("card", "top") if d.get(x) and "closed to all fishing" in d[x])
        d[lvl] = d[lvl].replace("closed to all fishing", "closed to trout and char")
        if lvl == "top":
            d["fold"] = d["top"]
        for k, v in d["sheet"].items():
            d["sheet"][k] = tuple(s.replace("the water is closed to all fishing", "it is closed to trout and char")
                                  for s in v)
    got = _mutated(side, lambda c: c["dates"] and any("closed to all fishing" in (c["dates"].get(x) or "")
                                                      for x in ("card", "top")), change)
    assert any("what tightens" in p for p in got), got


def _possession_line(side):
    """A possession line where the fish's possession is the page's lead (F0)."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep")
        r = b["rows"][0]
        r["lines"] = (*r["lines"], "in your possession: 1 day’s limit, not 2")
        r["sheet"]["here"] = [*r["sheet"]["here"], {"t": W.possession_sheet(
            "in your possession: 1 day’s limit, not 2" + W._home()), "bold": False}]
    return _mutated(side, lambda c: any(b["kind"] == "keep" and b["rows"][0]["fish"] != "ST"
                                        for b in c["table"]["boxes"]), change)


POSSESSION_MARK = "its possession is the page's"


def test_mutation_a_possession_line_fails(side):
    """The re-aimed possession check fires: the line says a number where the page's lead speaks for the fish."""
    got = _possession_line(side)
    assert any(POSSESSION_MARK in p for p in got), got


@pytest.mark.parametrize("where,text", [
    ("box", "In your possession: no more than 1 trout and char in all"),
    ("box", "In your possession: 1 day’s limit, not 2"),
    ("row", "in your possession: no more than 1 trout and char in all"),
    ("row", "in your possession: 1 day’s limit, not 2"),
], ids=["box-count", "box-days", "row-count", "row-days"])
def test_mutation_a_table_only_possession_line_the_rules_do_not_say_fails(side, where, text):
    """The T809 re-review's plant (the cutover diff leaves table-only possession wording to J): a keep box's own
    possession line (G2 Q4, `Box.possession`) or a row's line, stating numbers the possession rules do not (the mini
    world's only possession rule is the region's 2 days' quota, the page's lead), fails J's possession proof."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and b["rows"][0]["fish"] != "ST")
        if where == "box":
            b["possession"] = text
        else:
            r = b["rows"][0]
            r["lines"] = (*r["lines"], text)
    got = _mutated(side, lambda c: any(b["kind"] == "keep" and b["rows"][0]["fish"] != "ST"
                                       for b in c["table"]["boxes"]), change)
    assert any(POSSESSION_MARK in p for p in got), got


def _shared_band(side):
    """Two rows a box keeps up to its number each, planted as one shared band of 1."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and
                 [x["kind"] for x in b["bands"][:2]] == ["upto", "upto"])
        n = W.parse_head(b["head"])[1]
        text = W.band_in(n, W.band_shared(1, 2)) if len(b["rows"]) > 2 else W.band_shared(1, 2)   # (R3: names the box)
        b["bands"] = [{"from": 0, "to": 1, "text": text, "kind": "shared"}, *b["bands"][2:]]
        for r in b["rows"][:2]:
            r["sheet"]["head"] = W.sheet_keep(text, n)
    return _mutated(side, lambda c: any(b["kind"] == "keep" and [x["kind"] for x in b["bands"][:2]] == ["upto", "upto"]
                                        for b in c["table"]["boxes"]), change)


JOINT_MARK = "the engine accepts it"


def test_mutation_a_shared_band_span_fails(side):
    """The engine's baskets accept two of the band's fish; the table refuses them."""
    got = _shared_band(side)
    assert any(JOINT_MARK in p for p in got), got


def test_mutation_a_table_where_q_d3_says_null_fails(side):
    k, j = _first(side, lambda c: True)
    cells = _cells(side, k)
    frames = copy.deepcopy(side.model.sections["rows"][k])
    for f in frames:
        f["fish"] = {S: v for S, v in f["fish"].items() if S not in C.trout_char()}
    assert any("Q-D3" in p for p in side.prove(k, cells, frames))


def _zero_band(side):
    """(T810 L, the sweep's builder fault) a Keep row planted "only 0": a fish kept nowhere belongs under Release."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and b["bands"][0]["kind"] == "upto"
                 and b["bands"][0]["to"] == 0)
        b["bands"][0] = {"from": 0, "to": 0, "text": W.band_own(0), "kind": "own"}
        r = b["rows"][0]
        r["sheet"]["head"] = W.sheet_keep(W.band_own(0), W.parse_head(b["head"])[1])
    return _mutated(side, lambda c: any(b["kind"] == "keep" and b["bands"][0]["kind"] == "upto"
                                        and b["bands"][0]["to"] == 0 for b in c["table"]["boxes"]), change)


# ------------------------------------------------- (T810 L, the re-review's FIX FIRST) each new J check pinned, no data

def _released_ct(side):
    """(key, segment) of the mini world's Sample Lake: its "all cutthroat trout catch and release" (take 0 inside the
    lake's 1) keeps no cutthroat; the rows frame answers release (T846) and the table stands it under Release."""
    for k in side.keys_with_tables():
        for j, c in enumerate(side.model.sections["trout"][k]):
            if c is None:
                continue
            rel = [r["fish"] for b in c["table"]["boxes"] if b["kind"] == "release" for r in b["rows"]]
            f = side.model.sections["rows"][k][j]
            ct = ((f.get("fish") or {}).get("CT") or {}).get("wild") or {}
            if "CT" in rel and J.asked(f).get("CT") == "release" \
                    and any(x[1] == "moot" and x[2] == ct.get("win") for x in ct.get("roles") or ()):
                return k, j                     # the share governs; the lake's quota of 1 is moot for the cutthroat
    raise AssertionError("the mini world has no cutthroat held to 0 (Sample Lake's sample_lake.r2)")


def _ct_answered_keep(side, k):
    """Key `k`'s rows frames with the cutthroat answered keep, 1 a day, as the frame read before T846."""
    frames = copy.deepcopy(side.model.sections["rows"][k])
    for f in frames:
        for o, dec in ((f or {}).get("fish") or {}).get("CT", {}).items():
            if isinstance(dec, dict) and "status" in dec:
                dec.update(status="keep", daily=1, lines=[])
    return frames


def test_a_fish_held_to_zero_stands_under_release_and_j_holds_it(side, monkeypatch):
    """The zero -> Release guard (a backstop since T846 answers such a fish release at the source): J accepts a fish its
    frame answers keep under Release only where the engine keeps none of it. Mutation: the guard off
    (A_NONE_KEPT_IS_RELEASE) and the same table fails."""
    k, _j = _released_ct(side)
    old = _ct_answered_keep(side, k)
    assert side.prove(k) == []
    assert side.prove(k, frames=old) == []
    monkeypatch.setattr(J, "A_NONE_KEPT_IS_RELEASE", False)
    assert any("CT sits in the release box" in p for p in side.prove(k, frames=old))


_T846_OFF = """
import pickle, sys
from pathlib import Path
from pipeline.deliver.answers import answers as A
from pipeline.deliver.answers import common as C
from pipeline.deliver.answers.rows import evaluate as V
from pipeline.deliver.export.claims import load
d, claims, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
c = load(claims)
data, guide = C.load_export(d)
V.A_ZERO_SHARE_RELEASES = False
m = A.build(str(d / "bundle.sqlite"), d, workers=1, export=(data, guide), verdicts=str(d / "verdicts.sqlite"),
            book=(c.synopsis, c.row_boxes), log=lambda *_: None)
out.write_bytes(pickle.dumps(m.sections["rows"]))
"""


def _ct_status(frame):
    return {o: dec["status"] for o, dec in (frame.get("fish") or {}).get("CT", {}).items()
            if isinstance(dec, dict) and "status" in dec}


def test_t846_a_take_0_share_of_the_quota_releases_its_fish_in_the_decided_answer(side, tmp_path_factory):
    """T846 (Bella Coola cutthroat, atnarko_bella_coola_rivers.r4): the mini world's Sample Lake, "Trout/char daily
    quota = 1 (all cutthroat trout catch and release)": the decided cutthroat answer is release, governed by the
    take-0 share (sample_lake.r2), its rainbow still keep 1. Mutation: A_ZERO_SHARE_RELEASES off answers the
    cutthroat keep again (built in a child process under the mini chain's own environment)."""
    import pickle
    import subprocess
    import sys
    from pipeline.tests import mini_chain
    from pipeline.tools import mini_release as M
    k, j = _released_ct(side)
    f = side.model.sections["rows"][k][j]
    st = _ct_status(f)
    assert st and set(st.values()) == {"release"}, st
    assert J.asked(f).get("RB") == "keep"
    b = mini_chain.built(tmp_path_factory)
    out = tmp_path_factory.mktemp("t846-off") / "off.pickle"   # (T1493 A2) its own: the build may be shared
    r = subprocess.run([sys.executable, "-c", _T846_OFF, str(b / "deliver"), str(b / "fed" / "claims.json"), str(out)],
                       cwd=M.REPO_ROOT, env=M._env(), capture_output=True, text=True)
    assert r.returncode == 0, r.stderr[-3000:]
    off = pickle.loads(out.read_bytes())[k][j]
    assert set(_ct_status(off).values()) == {"keep"}, _ct_status(off)


def _keepable_under_release(side):
    """Sample Lake's rainbow trout (kept here) moved under Release."""
    k, j = _released_ct(side)
    cells = _cells(side, k)
    t = cells[j]["table"]
    keep = next(b for b in t["boxes"] if b["kind"] == "keep")
    rel = next(b for b in t["boxes"] if b["kind"] == "release")
    i = next(i for i, r in enumerate(keep["rows"]) if r["fish"] == "RB")
    row = keep["rows"][i]
    keep["rows"] = tuple(r for r in keep["rows"] if r is not row)
    bands = []
    for x in keep["bands"]:
        if x["from"] <= i <= x["to"] and x["from"] == x["to"]:
            continue
        sh = (1 if x["from"] > i else 0)
        bands.append({**x, "from": x["from"] - sh, "to": x["to"] - (1 if x["to"] >= i else 0)})
    keep["bands"] = tuple(bands)
    rel["rows"] = tuple(rel["rows"]) + ({**row, "lines": (), "quiet": (),
                                         "sheet": {**row["sheet"], "head": W.SHEET_RELEASE, "here": ()}},)
    if cells[j]["dates"]:
        cells[j]["dates"] = None
    return k, cells


def test_a_keepable_fish_under_release_fails(side, monkeypatch):
    """`_engine_keeps`: a fish the engine keeps here, stood under Release, fails. Mutation: `_engine_keeps` always
    False lets the box through (the fish-alone proof still sees it)."""
    k, cells = _keepable_under_release(side)
    assert any("RB sits in the release box" in p for p in side.prove(k, cells))
    monkeypatch.setattr(J, "_engine_keeps", lambda *a: False)
    assert not any("RB sits in the release box" in p for p in side.prove(k, cells))


def test_a_possession_same_as_the_day_the_rules_do_not_say_fails(side, monkeypatch):
    """`_same_as_the_day`: "In your possession: just N, the same as the day" on a box whose possession is the page's two
    days fails. Mutation: the check returning nothing accepts it."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and len(b["rows"]) > 1)
        b["possession"] = f"In your possession: just {W._n(W.parse_head(b['head'])[1])}, the same as the day"
    pred = lambda c: any(b["kind"] == "keep" and len(b["rows"]) > 1 for b in c["table"]["boxes"])  # noqa: E731
    mark = "the same as the day', but"
    assert any(mark in p for p in _mutated(side, pred, change))
    monkeypatch.setattr(J, "_same_as_the_day", lambda *a: [])
    assert not any(mark in p for p in _mutated(side, pred, change))


def test_a_list_of_two_subjects_without_its_labels_fails():
    """The subject-label check, no data: Kathie Lake's two kept-elsewhere sentences (the zone's pool, the lake's brook
    trout) need their subjects; dropped, J fails; labelled, it passes."""
    zone = "Your own limit, counted across every water in Zone A you fish, lakes and streams alike."
    lake = ("This lake’s rule: 10 a day here. Brook trout you kept anywhere else count toward those 10. They also "
            "count toward Zone A’s 5 trout and char a day.")
    rows = [{"kind": "keep", "members": ["RB", "CT", "LT"], "daily": 5, "scope": {"of": "region"}},
            {"kind": "keep", "members": ["EB"], "daily": 10, "scope": {"of": "water"}}]

    def problems(lines):
        import types
        cell = {"covers": [0, 1], "table": {"elsewhere": lines}}
        c = J.Cell(cell, {"rows": rows}, {}, None, lambda *_: {})
        T_ = types.SimpleNamespace(elsewhere_says=[(t, W.parse_elsewhere_says(t)) for t in lines
                                                   if not W.is_elsewhere_line(t)])
        return J.elsewhere_said_problems(c, T_)
    assert problems([f"Trout and char: {zone}", f"Brook trout: {lake}"]) == []
    assert any("a line without its subject" in p for p in problems([zone, f"Brook trout: {lake}"]))


@pytest.mark.parametrize("on", [True, False], ids=["checked", "mutation: the check off"])
def test_a_size_limit_the_table_states_is_in_the_kept_elsewhere_list(monkeypatch, on):
    """Byers Lake (trout-2): the sheet says "Only 1 over 50 cm (20 in)." and the list said only that fish kept elsewhere
    count toward the lake's 2. A line over the same or a smaller size is enough; a region's own row is not asked."""
    import types
    monkeypatch.setattr(J, "A_ELSEWHERE_SIZE_PROOF", on)
    over = "Kept trout or char over 50 cm (20 in) elsewhere? It counts here too: at most 1 over 50 cm (20 in) a day in all."
    small = over.replace("50 cm (20 in)", "40 cm (16 in)")
    big = over.replace("50 cm (20 in)", "60 cm (24 in)")

    def problems(lines, of="water"):
        row = types.SimpleNamespace(fish="RB", r={"sheet": {"here": [{"t": "Only 1 over 50 cm (20 in)."}]}})
        T_ = types.SimpleNamespace(elsewhere=[(t, W.parse_elsewhere(t)) for t in lines], rows=[row])
        c = J.Cell({"covers": [0], "table": {}}, {"rows": [{"kind": "keep", "members": ["RB"], "daily": 2,
                                                            "scope": {"of": of}}]}, {}, None, lambda *_: {})
        return J.elsewhere_size_problems(c, T_)
    want = ["RB: the sheet says 'Only 1 over 50 cm (20 in).' and the kept-elsewhere list says nothing of a fish that size "
            "kept elsewhere"] if on else []
    assert problems([]) == want and problems([big]) == want
    assert problems([over]) == problems([small]) == problems([], of="region") == []


def test_a_kept_elsewhere_sentence_never_says_both_apart_and_counted():
    """trout-1 (RULINGS T17): "they don’t use it up. They also count toward …" said two opposite things."""
    apart = "This lake’s rule: 10 a day here. Brook trout you kept anywhere else count toward those 10. These fish are " \
            "counted apart from the region’s total: they don’t use it up."
    assert W.parse_elsewhere_says(apart)[4:] == (True, None)
    with pytest.raises(W.WordsError, match="do not use up a total and that they count toward it"):
        W.parse_elsewhere_says(apart + " They also count toward Zone A’s 5 trout and char a day.")


def test_the_size_band_is_read_as_a_limit_over_its_size(side):
    """`Table.limits` reads a size band "counts toward the N · only 1 over 50 cm (19.7 in) between them" as "these rows,
    over 50 cm: at most 1": two fish of its rows over 50 cm are refused; the band said with 2, they are kept."""
    k, j = _first(side, lambda c: any(b["kind"] == "keep" and len(b["rows"]) > 1 and W.parse_head(b["head"])[1] >= 2
                                      and [x["kind"] for x in b["bands"][:2]] == ["upto", "upto"]
                                      for b in c["table"]["boxes"]))

    def table(k_):
        c = copy.deepcopy(side.model.sections["trout"][k][j])
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and len(b["rows"]) > 1
                 and W.parse_head(b["head"])[1] >= 2 and [x["kind"] for x in b["bands"][:2]] == ["upto", "upto"])
        n = W.parse_head(b["head"])[1]
        b["strip"] = None
        b["bands"] = ({"from": 0, "to": 1, "text": W.band_size(n, k_, 50, 2), "kind": "size"}, *b["bands"][2:])
        for r in b["rows"][:2]:
            r["lines"] = tuple(x for x in r["lines"] if W.parse_row_line(x)[0] == "size")
        return J.Table(c), [(r["fish"], "hatchery", 60.0, "here") for r in b["rows"][:2]]
    T1, two = table(1)
    T2, _ = table(2)
    assert all(T.row_for(*f[:3]) is not None for T in (T1, T2) for f in two)
    assert not T1.accepts(two) and T2.accepts(two)


# ------------------------------------- (T810 L, the re-review of a5aabd870) every stated cap exact; the no-data pins

def _own_cap(c):
    return next(((bi, x) for bi, b in enumerate(c["table"]["boxes"]) if b["kind"] == "keep" for x in b["bands"]
                 if x["kind"] == "own" and W.band_total(x["text"]) is not None), None)


@pytest.mark.parametrize("plant", ["one higher", "dropped"])
def test_a_redundant_own_cap_said_wrong_fails(side, monkeypatch, plant):
    """The mini world's Fixture River: the steelhead's own "counts toward the 2 · only 1" is also implied by the strip;
    said "only 2" (the sheet kept consistent), or dropped to "counts toward the 2", the joint proof still passes — the
    stated-cap proof does not. Mutation: the pin off lets it through."""
    def change(c):
        bi, x = _own_cap(c)
        n, k = W.band_total(x["text"]), W.parse_band(x["text"])[1]
        x["kind"], x["text"] = ("own", W.band_in(n, W.band_own(k + 1))) if plant == "one higher" else \
            ("upto", W.band_upto(n))
        b = c["table"]["boxes"][bi]
        r = b["rows"][x["from"]]
        r["sheet"]["head"] = W.sheet_keep(x["text"], W.parse_head(b["head"])[1])
        r["sheet"]["here"] = tuple(h for h in r["sheet"]["here"] if not h["t"].startswith("This fish: only"))
    got = _mutated(side, lambda c: _own_cap(c) is not None, change)
    if plant == "one higher":
        assert any(J.STATED_MARK in p for p in got), got
    monkeypatch.setattr(J, "A_STATED_CAP_EXACT", False)
    assert not any(J.STATED_MARK in p for p in _mutated(side, lambda c: _own_cap(c) is not None, change))


def test_a_shared_band_without_the_box_number_the_top_does_not_name_fails(side, monkeypatch):
    """R3: "counts toward the N" is left out only where the top line names the band's count. Mutation: the pin off."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and len(b["rows"]) > 2
                 and [x["kind"] for x in b["bands"][:2]] == ["upto", "upto"])
        b["bands"] = [{"from": 0, "to": 1, "text": W.band_shared(7, 2), "kind": "shared"}, *b["bands"][2:]]
    pred = lambda c: any(b["kind"] == "keep" and len(b["rows"]) > 2 and [x["kind"] for x in b["bands"][:2]] ==  # noqa
                         ["upto", "upto"] for b in c["table"]["boxes"])
    mark = "says no overall limit"
    assert any(mark in p for p in _mutated(side, pred, change))
    monkeypatch.setattr(J, "A_TOTAL_UNSAID_ONLY_WHERE_THE_TOP_NAMES_IT", False)
    assert not any(mark in p for p in _mutated(side, pred, change))


def _keep_cell(side, rows_at_least=2):
    k, j = _first(side, lambda c: any(b["kind"] == "keep" and len(b["rows"]) >= rows_at_least
                                      for b in c["table"]["boxes"]))
    return copy.deepcopy(side.model.sections["trout"][k][j])


def test_a_nested_band_is_read_as_a_limit_without_data(side):
    """`Box.inner` read by J (no data): inside a band over three rows, a nested "only 1 between them" over two of them
    refuses two of their fish; without it the two are kept."""
    c = _keep_cell(side, 3)
    b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and len(b["rows"]) >= 3)
    n = W.parse_head(b["head"])[1]
    m = len(b["rows"])
    b["strip"], b["possession"], b["label"] = None, None, None
    b["bands"] = ({"from": 0, "to": m - 1, "text": W.band_shared(n, m), "kind": "shared"},)
    for r in b["rows"]:
        r["lines"], r["label"] = (), None
    two = [(r["fish"], "hatchery", 20.0, "here") for r in b["rows"][:2]]
    free = J.Table(c)
    b["inner"] = ({"from": 0, "to": 1, "text": W.band_shared(1, 2), "kind": "shared"},)
    held = J.Table(c)
    assert n >= 2 and free.accepts(two) and not held.accepts(two)


def test_the_most_specific_date_level_holds_a_row_without_data(side):
    """`_texts_by_row` (no data): a row's own date wins over its box's, the box's over the card line's."""
    c = _keep_cell(side)
    bi = next(i for i, b in enumerate(c["table"]["boxes"]) if b["kind"] == "keep" and len(b["rows"]) >= 2)
    b = c["table"]["boxes"][bi]
    c["dates"] = {"top": None, "card": "Until Oct 31, then release", "fold": None,
                  "box": {str(bi): "until Sep 30, then release"}, "band": {},
                  "row": {f"{bi}:0": "until Aug 31, then release"}, "sheet": {}}
    got = J._texts_by_row(J.Table(c))
    assert got[b["rows"][0]["key"]] == ("row", "until Aug 31, then release")
    assert got[b["rows"][1]["key"]] == ("box", "until Sep 30, then release")


def test_if_wild_sizes_only_the_wild_fish_without_data(side):
    """`Row.wild_ranges` (no data): a merged row "50 cm (19.7 in) or less if wild" keeps a hatchery fish of any length and
    a wild one only to 50 cm."""
    c = _keep_cell(side, 1)
    b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep")
    r = b["rows"][0]
    r["origin"], r["label"], r["split"] = None, None, True
    r["lines"] = (W.size_if_wild("50 cm (19.7 in) or less"),)
    b["label"] = None
    T_ = J.Table(c)
    S = r["fish"]
    assert T_.row_for(S, "hatchery", 70.0) is not None and T_.row_for(S, "wild", 40.0) is not None
    assert T_.row_for(S, "wild", 70.0) is None


def test_mutation_a_band_naming_another_total_fails(side):
    """(Owner 2026-11-18 00:52) a shared band names the overall limit first; J holds that number to the box's."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and len(b["rows"]) > 2
                 and [x["kind"] for x in b["bands"][:2]] == ["upto", "upto"])
        n = W.parse_head(b["head"])[1]
        text = W.band_in(n + 1, W.band_shared(1, 2))
        b["bands"] = [{"from": 0, "to": 1, "text": text, "kind": "shared"}, *b["bands"][2:]]
        for r in b["rows"][:2]:
            r["sheet"]["head"] = W.sheet_keep(text, n)
    got = _mutated(side, lambda c: any(b["kind"] == "keep" and len(b["rows"]) > 2 and
                                       [x["kind"] for x in b["bands"][:2]] == ["upto", "upto"]
                                       for b in c["table"]["boxes"]), change)
    assert any("names" in p for p in got), got


def test_mutation_a_keep_row_with_a_zero_fails(side):
    assert any(J.ZERO_MARK in p for p in _zero_band(side))


@pytest.mark.parametrize("flag,plant,mark", [
    ("A_DATE_PROOF", _shifted_date, DATE_MARK),
    ("A_POSSESSION_PROOF", _possession_line, POSSESSION_MARK),
    ("A_JOINT_PROOF", _shared_band, JOINT_MARK),
    ("A_NO_ZERO_KEEP_ROW", _zero_band, J.ZERO_MARK),
], ids=["dates", "possession", "joint", "zero"])
def test_each_proof_pin_off_silences_its_check(side, monkeypatch, flag, plant, mark):
    """The pins are wired: with a check off, its planted fault no longer draws its message (another check may still see
    the same fault from its side)."""
    assert any(mark in p for p in plant(side))
    monkeypatch.setattr(J, flag, False)
    assert not any(mark in p for p in plant(side))


# -------------------------------------------------------------------------------------------------------- the floor

def _stamp(side, change):
    import shutil
    from pipeline.deliver.answers.card_check import STAMP_NAME, stamp_problems
    import tempfile
    # (T1493 A2) never inside the mini chain's build (the xdist workers may share it); removed when the check is read
    with tempfile.TemporaryDirectory(prefix="floor-") as tmp:
        d = Path(tmp)
        shutil.copy(side.dir / "ui-rules-answers.json", d / "ui-rules-answers.json")
        st = json.loads((side.dir / STAMP_NAME).read_text())
        change(st["card_check"])
        (d / STAMP_NAME).write_text(json.dumps(st))
        return stamp_problems(d / "ui-rules-answers.json", side.raw)


def test_a_stamp_that_checked_fewer_tables_than_the_file_holds_is_refused(side):
    def fewer(st):
        st["trout_check"]["tables_checked"] -= 1
    assert any("the floor" in p for p in _stamp(side, fewer))


def test_a_stamp_with_no_trout_proof_is_refused(side):
    assert any("no trout proof" in p for p in _stamp(side, lambda st: st.pop("trout_check")))


def test_a_stamp_whose_trout_proof_found_problems_is_refused(side):
    def bad(st):
        st["trout_check"]["problems"] = 1
    assert any("trout proof found 1" in p for p in _stamp(side, bad))


def test_the_committed_mini_release_answers_hold_the_section():
    """Ticket L: every release carries the trout section, the committed mini release too, so its stamp needs the proof
    (answers without it are refused at packaging: `test_trout_section`)."""
    from pipeline.deliver.answers.card_check import trout_cells
    from pipeline.tests import under_test
    from pipeline.deliver.store.release import province_store
    st = province_store(under_test.mini())
    try:
        raw = st.answers_bytes()
    finally:
        st.close()
    assert trout_cells(json.loads(raw)) >= 15


# ---------------------------------------------------------------------------------------------- (c) the re-aimed checks

def _cell(side, k, j, frame=None):
    c = side.model.sections["trout"][k][j]
    return J.Cell(c, frame or side.model.sections["rows"][k][j], side.model.sections["display"][k][j],
                  side.model.sections["licence"][k][j], lambda ref: {}, None, False, {}, side.data["rule_ids"]), J.Table(c)


def test_reaimed_t793_an_origin_condition_is_said_on_the_table(side):
    """T793 (`tree.origin_unsaid`) re-aimed: a keep row with an origin condition holding a table fish; the table says an
    origin for it (the label) — and with the label dropped, the check fires."""
    k, j = _first(side, lambda c: any(r["label"] for b in c["table"]["boxes"] for r in b["rows"]))
    frame = copy.deepcopy(side.model.sections["rows"][k][j])
    S = next(r["fish"] for b in side.model.sections["trout"][k][j]["table"]["boxes"] for r in b["rows"] if r["label"])
    row = next(r for r in frame["rows"] if r.get("kind") == "keep" and S in (r.get("members") or ()))
    row["conds"] = [*(row.get("conds") or []), {"c": "origin", "o": "wild", "who": [S], "r": 0}]
    c, Tb = _cell(side, k, j, frame)
    assert J.origin_problems(c, Tb) == []
    # the old check walks the row's group: the covered row has none since the cutover, so it sees nothing here
    from pipeline.deliver.answers.tree import origin_unsaid
    assert row.get("group") is None and origin_unsaid(frame) == []
    cell = copy.deepcopy(side.model.sections["trout"][k][j])
    for b in cell["table"]["boxes"]:
        for r in b["rows"]:
            r["label"] = None
        b["label"] = None
    c2 = J.Cell(cell, frame, c.display, c.licence, c.rule, None, False, {}, c.ids)
    assert any(f"{S} has an origin condition" in p for p in J.origin_problems(c2, J.Table(cell)))


def test_reaimed_t805_a_limit_across_rows_is_said_across_them(side):
    """T805 (`tree.across_rows`) re-aimed: two keep rows holding one origin's limit (a planted "Wild trout/char daily
    quota = 2" on each) must be said once across them (`together`); a table that says it nowhere fails."""
    k, j = _first(side, lambda c: sum(len(b["rows"]) for b in c["table"]["boxes"] if b["kind"] == "keep") >= 2)
    frame = copy.deepcopy(side.model.sections["rows"][k][j])
    keep = [r for r in frame["rows"] if r.get("kind") == "keep" and set(r.get("members") or ()) & C.trout_char()]
    cell = side.model.sections["trout"][k][j]
    fish = [r["fish"] for b in cell["table"]["boxes"] if b["kind"] == "keep" for r in b["rows"]]
    a, b_ = fish[0], fish[1]
    keep[0]["members"] = [S for S in keep[0]["members"] if S != b_]
    frame["rows"].append({**copy.deepcopy(keep[0]), "members": [b_], "all_members": [b_], "conds": []})
    for r, S in ((keep[0], a), (frame["rows"][-1], b_)):
        r["conds"] = [*(r.get("conds") or []), {"c": "origin2", "o": "wild", "daily": 2, "who": [S], "r": 7}]
    c, Tb = _cell(side, k, j, frame)
    assert any("wild limit of 2 across rows" in p for p in J.origin_problems(c, Tb))
    # the old check walks each keep row's group: none on the covered rows since the cutover, so it is silent here
    from pipeline.deliver.answers.tree import across_unsaid
    assert all(r.get("group") is None for r in keep) and across_unsaid(frame) == []
    told = copy.deepcopy(cell)
    told["table"]["together"] = {"text": W.together_origin(2, "wild", None), "src": [told["table"]["src"][0]]}
    told["table"]["top"]["second"] = told["table"]["together"]["text"]
    c2 = J.Cell(told, frame, c.display, c.licence, c.rule, None, False, {}, c.ids)
    assert not any("across rows" in p for p in J.origin_problems(c2, J.Table(told)))


def test_reaimed_tree_gate_a_number_the_engine_does_not_prove_fails(side):
    """The tree gate's numbers (`card_check.check_tree` / `check_caps`) re-aimed: a row's own limit planted below the
    engine's ("only 1" on a fish the box keeps up to its number) fails the alone count and the baskets."""
    def change(c):
        b = next(b for b in c["table"]["boxes"] if b["kind"] == "keep" and b["bands"][0]["kind"] == "upto")
        b["bands"][0] = {**b["bands"][0], "text": W.band_own(1), "kind": "own"}
        b["rows"][0]["sheet"]["head"] = W.sheet_keep(W.band_own(1), W.parse_head(b["head"])[1])
        b["rows"][0]["sheet"]["here"] = [*b["rows"][0]["sheet"]["here"], {"t": W.sheet_own(1), "bold": False}]
    pred = lambda c: any(b["kind"] == "keep" and b["bands"][0]["kind"] == "upto" and  # noqa: E731
                         W.parse_head(b["head"])[1] > 1 for b in c["table"]["boxes"])
    got = _mutated(side, pred, change)
    assert any("alone, the engine" in p for p in got), got
    # the old tree gate (`card_check.check_model` -> `check_group` -> `check_tree` / `check_caps`) proves `group` trees:
    # the covered trout rows carry none since the cutover, so on this key it has no trout card left to prove
    k, j = _first(side, pred)
    covered = side.model.sections["trout"][k][j]["covers"]
    assert covered and all(side.model.sections["rows"][k][j]["rows"][i].get("group") is None for i in covered)


def test_reaimed_possession_the_old_gate_sees_no_trout_kind_and_j_fires(side):
    """`card_check.possession_problems` ran on each trout kind of a group tree (`check_group`, T805 B); since the cutover
    no covered row has a group, so it is reached only through J (`check.possession_problems`, F0's lead): a planted
    possession line where the page's lead speaks for the fish fails J."""
    for k, cells in enumerate(side.model.sections["trout"]):
        for j, c in enumerate(cells):
            if c is not None:
                rows = side.model.sections["rows"][k][j]["rows"]
                assert not any(rows[i].get("group") or rows[i].get("elsewhere") for i in c["covers"]), (k, j)
    assert any(POSSESSION_MARK in p for p in _possession_line(side))


def test_reaimed_possession_problems_takes_f0s_lead():
    """`card_check.possession_problems` re-aimed with `lead` (F0's `card.page_possession`): a fish whose own multiplier the
    lead covers says no line; one the lead does not cover says its number and the lead's ("1 day’s limit, not 2")."""
    import types
    from pipeline.deliver.answers.card_check import possession_problems as PP

    def rule(key, k, per_daily, species):
        return types.SimpleNamespace(key=key, k=k, f={"per_daily": per_daily, "species": species}, rule_id=key,
                                     entry_id="e")
    page = rule("e::page", "possession", 2, ["ALL_GAME_FISH"])
    lake = rule("e::lt", "possession", 1, ["LT"])
    P = types.SimpleNamespace(cands=[page, lake], verdict=lambda S, o: {"e::page": ["speaks"], "e::lt": ["speaks"]})
    line = lambda w: [f"in your possession: {w} (fish at home don’t count)"]
    assert PP(P, {"species": ["LT"], "n": 3, "duties": line("1 day’s limit, not 2")}, "LT", lead=page) == []
    assert PP(P, {"species": ["LT"], "n": 3, "duties": []}, "LT", lead=page)            # fires: its own line missing
    assert PP(P, {"species": ["LT"], "n": 3, "duties": line("1 day’s limit, not 3")}, "LT", lead=page)
    # the lead is the lake trout's own multiplier: it says no line (F0: the page's lead speaks for it)
    P2 = types.SimpleNamespace(cands=[lake], verdict=lambda S, o: {"e::lt": ["speaks"]})
    assert PP(P2, {"species": ["LT"], "n": 3, "duties": []}, "LT", lead=lake) == []
    assert PP(P2, {"species": ["LT"], "n": 3, "duties": line("1 day’s limit")}, "LT", lead=lake)


@pytest.mark.parametrize("per_daily,species,refused", [
    (1, ["ALL_GAME_FISH"], False), (2, ["ALL_GAME_FISH"], True), (1, ["RB"], True), (None, None, True)])
def test_a_row_silent_on_its_possession_passes_only_where_the_page_says_one_day(monkeypatch, per_daily, species, refused):
    """(T1658, r3-gear-1) the Liard River watershed's bull trout, "daily and possession quotas = 1" (p.65): the row "only
    1", no possession line. Under the page's "2 days' quota" that is refused (it passed)."""
    import types
    from pipeline.deliver.answers import card as CD
    own = types.SimpleNamespace(key="liard::bt", k="possession_cap", rule_id="bt", entry_id="liard",
                                f={"take": 1, "species": ["DV"], "within": None, "parts": "{}"})
    lead = None if per_daily is None else types.SimpleNamespace(
        key="page", k="possession", rule_id="page", entry_id="page", f={"per_daily": per_daily, "species": species})
    P = types.SimpleNamespace(cands=[own] + ([lead] if lead else []), verdict=lambda S, o: {"liard::bt": ["speaks"]})
    monkeypatch.setattr(CD, "page_possession", lambda P, model: lead)
    monkeypatch.setattr(J, "reading_model", lambda frame, rule: {})
    row = types.SimpleNamespace(fish="DV", key="DV", poss=None, poss_text=None, lines=[("only 1", ("only", 1))],
                                band=None, b=0)
    c = types.SimpleNamespace(P=P, frame={}, ids=())
    got = J.possession_problems(c, types.SimpleNamespace(keep_rows=[row]))
    assert got == (["row DV: kind ['DV']: its own possession (liard::bt) is on no line"] if refused else [])


# ------------------------------------------------------------------------------------------- (d) a separate decoder

def test_the_proof_imports_nothing_from_the_builder():
    tree = ast.parse(CHECK.read_text())
    names = set()
    for n in ast.walk(tree):
        if isinstance(n, ast.ImportFrom):
            names.add(n.module or "")
            names |= {f"{n.module}.{a.name}" for a in n.names}
        elif isinstance(n, ast.Import):
            names |= {a.name for a in n.names}
    builder = ("pipeline.deliver.answers.trout.table", "pipeline.deliver.answers.trout.sheets",
               "pipeline.deliver.answers.trout.timeline")
    assert not [x for x in names if x.startswith(builder)], names


# ------------------------------------------------------------------------------- (e) the builder faults the proof found

def _recomposed(side, monkeypatch, flag, tmp_path_factory):
    """Every side key's tables composed again with one of F's fixes turned off, from the rows the builder read (before
    the rows 34 cut: `mini_chain.trout_inputs`); the proof over them."""
    from pipeline.tests import mini_chain
    m = mini_chain.trout_inputs(tmp_path_factory)
    _data, _guide, rules = mini_chain.export(tmp_path_factory)
    monkeypatch.setattr(T, flag, False)
    probs = []
    for k in side.keys_with_tables():
        got = T.compose_key(m.sections["rows"][k], m.sections["display"][k], m.segments[k], m.moments[k], rules,
                            licences=m.sections["licence"][k])
        cells = [None if f is None else json.loads(json.dumps(f, ensure_ascii=False)) for f in got]
        probs += side.prove(k, cells)
    return probs


@pytest.mark.parametrize("flag", ["A_KIND_SIZE_CAP_IS_SHARED", "A_RAINBOW_STOPS_AT_THE_STEELHEAD_SIZE"])
def test_each_fix_the_proof_found_turned_off_fails_the_side_release(side, monkeypatch, flag, tmp_path_factory):
    if flag == "A_RAINBOW_STOPS_AT_THE_STEELHEAD_SIZE":
        monkeypatch.setattr(T, "USES_THE_LINE", True)      # the fault is a steelhead's "uses the 1" line (off by default)
    assert _recomposed(side, monkeypatch, flag, tmp_path_factory)


@pytest.mark.parametrize("on", [False, True], ids=["off (default)", "on"])
def test_the_uses_the_line_switch_proves_the_law_either_way(side, monkeypatch, tmp_path_factory, on):
    """(Owner 2026-11-18 00:52 / 01:07) "uses the 1 over 50 cm" is said only with its switch on (off by default: the
    strip's size cap holds the law), and J proves every table of the side release either way."""
    from pipeline.tests import mini_chain
    m = mini_chain.trout_inputs(tmp_path_factory)
    _data, _guide, rules = mini_chain.export(tmp_path_factory)
    monkeypatch.setattr(T, "USES_THE_LINE", on)
    probs, n = [], 0
    for k in side.keys_with_tables():
        got = T.compose_key(m.sections["rows"][k], m.sections["display"][k], m.segments[k], m.moments[k], rules,
                            licences=m.sections["licence"][k])
        cells = [None if f is None else json.loads(json.dumps(f, ensure_ascii=False)) for f in got]
        n += sum(t.startswith("uses the ") for c in cells if c for b in c["table"]["boxes"] for r in b["rows"]
                 for t in r["lines"])
        probs += side.prove(k, cells)
    assert (n > 0) == on and probs == [], probs[:5]


# ---------------------------------------------------------------------------------------- (f) the live named waters

@pytest.mark.needs_bundle
def test_every_segment_of_the_named_waters_is_proved(request):
    from pipeline.tests.test_trout_table import CASES, _Live
    from pipeline.tests import under_test
    BUNDLE = under_test.path("bundle")
    live = _Live(request)
    m = live.model
    # a case may pin its part by its upper end's token (the Fraser below the Chilcotin): `live.part` reads it
    keys = sorted({m.parts[item][live.part(name)] for name, (item, _part, _md) in CASES.items()})
    m.sections["trout"] = [[None] * len(s) for s in m.segments]
    for k in keys:
        got = T.compose_key(m.sections["rows"][k], m.sections["display"][k], m.segments[k], m.moments[k], live.rules,
                            licences=m.sections["licence"][k])
        m.sections["trout"][k] = [None if f is None else json.loads(json.dumps(f, ensure_ascii=False)) for f in got]
        # (T810 L) the rows as they ship beside the table: cut over (`answers.cut_over`), as the build does
        from pipeline.deliver.answers import answers as A
        from pipeline.deliver.answers import licence as L
        from pipeline.deliver.answers.stamps import DEFAULT_PROFILE
        m.sections["rows"][k] = A.cut_over(m.sections["rows"][k], m.sections["trout"][k], m.sections["licence"][k],
                                           m.segments[k], m.moments[k], L.document_names(str(BUNDLE)),
                                           L.profile_index(DEFAULT_PROFILE))
    data, _g = C.load_export(under_test.path("export_dir"))
    got = J.check_model(m, str(BUNDLE), data, keys=keys, log=lambda *_: None)
    assert got["tables"] == got["cells"] > 50
    assert got["problems"] == [], got["problems"][:10]


#: each fix the proof's full side build found in F's builder -> (a water it shows on, its part, what the proof says with
#: the fix off). The book: Sheldens Creek, a stream that was not a steelhead water (a steelhead kept under 50 cm uses no
#: "1 over 50 cm"; unpinned below, T1250); Inkaneep Creek (Region 8: "2 from streams" inside the 5; the brook trout's own 20 counted apart);
#: Humphrys Creek (Kitimat: wild rainbow trout 1 a day, its own row); Shamrock Creek (the kind's 2 held together);
#: Fraser River in Region 3 (one "1 over 50 cm" over every trout); the Kitimat River (Region 6's "1 trout from
#: streams Jul 1-Oct 31" holds brown, cutthroat and WILD rainbow trout together: its hatchery rainbow quota lifts hatchery
#: fish only).
#: `A_SHARE_HOLDS_ITS_UNLIFTED_FISH` is no longer pinned here: its one case was Kaslo River / Keen Creek, whose "Bull trout
#: daily quota = 2" lifted nothing, and T834 (RULINGS T17) now lifts it (`bundle.rules.lifts._share_lifts`). Measured on
#: the T834 side build over the live atlas and reach: the flag off leaves every answer byte-identical (5,950 tables, 0
#: problems), so no live water shows the fault; the flag stays in the builder for a row the rule does not lift.
#: `A_RAINBOW_STOPS_AT_THE_STEELHEAD_SIZE` is no longer pinned here: its case was Sheldens Creek (wsc:950-016367, part 0),
#: a stream that was not steelhead water, and T1250 (#384, RULINGS S14, owner 2026-11-27 "Pacific streams now, barriers
#: in 0.11.0") makes it a Pacific stream, steelhead-known (its water file's steelhead value 2 -> 1). Measured on the 0.10.0
#: candidate r-2b369cc1459e's shipped trout tables (1,388 tables, 1,752 answer keys, 79 steelhead keep rows): no keep
#: box's size strip without an extra holds a steelhead row kept under its size, so no live water shows the fault (on
#: r-0aec88ed3edb: 1 table, drawn on 96 parts of 94 waters, Sheldens Creek among them, every one steelhead value 2 there
#: and 1 now); the flag stays in the builder, and the mini world's side release still holds it
#: (`test_each_fix_the_proof_found_turned_off_fails_the_side_release`).
FOUND = {
    # T810 L: Ape Creek (Bella Coola, "all cutthroat trout catch and release" inside the 1 trout/char a day): cutthroat
    # trout under Release, never a Keep row "catch and release" with "only 0" (79 tables, 35 waters)
    "A_ZERO_COUNT_IS_RELEASE": ("gnis:10549", 0, J.ZERO_MARK),
    "A_APART_SAYS_THE_BOX_MOST": ("blk:356370187", 0, "the top line says"),
    "A_WILD_QUOTA_FROM_EVERY_ROW": ("gnis:2046", 0, "RB wild at"),
    "A_KIND_NUMBER_IS_SHARED": ("blk:356196726", 0, "the engine refuses it"),
    # the Fraser below the Chilcotin, by its upper end (as test_trout_table's FRASER_BELOW_CHILCOTIN): 0.12.0 cut it at
    # Alkali Creek and at Mary Ann Creek below, so the part that shows the fault moved 19 -> 21
    "A_KIND_SIZE_CAP_IS_SHARED": ("gnis:39325", "fraser_river__chilcotin_river_into_fraser_river", "the engine refuses it"),
    # RE-PINNED (T931 A): since T854 (RULINGS C2 refined 2026-11-18) Region 6's "1 trout from streams Jul 1-Oct 31" holds
    # brook and lake trout too, and the Kitimat's part 0 no longer shows the fault with the flag off (measured: parts 1
    # and 3 do, Jul 1's basket of a wild rainbow beside another kept trout); pinned on part 1
    "A_WILD_QUOTA_JOINS_ITS_COUNT": ("gnis:3225", 1, "the engine refuses it"),
}


@pytest.fixture(scope="module")
def found(request):
    from pipeline.deliver.answers import answers as A
    from pipeline.deliver.export.codec import expand
    from pipeline.tests.conftest import BUNDLE_HINT, EXPORT_HINT, need
    from pipeline.tests import under_test
    BUNDLE, EXPORT_DIR = under_test.path("bundle"), under_test.path("export_dir")
    need(request, "bundle", BUNDLE, BUNDLE_HINT)
    need(request, "bundle", EXPORT_DIR / "ui-rules-export.json", EXPORT_HINT)
    data, guide = C.load_export(EXPORT_DIR)
    rules = T.Rules.from_export(data, expand(data, guide))
    # ONE MODEL PER WATER (T834): the proof's random baskets follow the key's position in the model, so a model shared by
    # every pin made each pin depend on which other waters were built (dropping Kaslo from FOUND hid the Kitimat's fault)
    models: dict = {}

    def of(item):
        from pipeline.deliver.answers.rows import evaluate as V
        key = (item, V.A_ZERO_SHARE_RELEASES)                  # T846: a pin that turns the source fix off builds afresh
        if key not in models:
            models[key] = A.build(str(BUNDLE), EXPORT_DIR, workers=1, items=[item], sections=["rows", "display"],
                                  export=(data, guide), log=lambda *_: None)
        return models[key], data, rules, str(BUNDLE)
    return of


def _found_problems(found, item, part) -> list:
    model, data, rules, bundle = found(item)
    m = copy.copy(model)
    m.sections = dict(model.sections)
    if isinstance(part, str):           # a part pinned by its upper end's token, as `test_trout_table.CASES` pins one
        hits = [i for i, p in enumerate(data["waters"][item]["parts"]) if any(run[0] == part for run in p[3])]
        assert len(hits) == 1, f"{item}: {len(hits)} parts have their upper end at {part!r}: {hits}"
        part = hits[0]
    k = m.parts[item][part]
    m.sections["trout"] = [[None] * len(s) for s in m.segments]
    got = T.compose_key(m.sections["rows"][k], m.sections["display"][k], m.segments[k], m.moments[k], rules,
                        licences=m.sections["licence"][k])
    m.sections["trout"][k] = [None if f is None else json.loads(json.dumps(f, ensure_ascii=False)) for f in got]
    return J.check_model(m, bundle, data, keys=[k], log=lambda *_: None)["problems"]


@pytest.mark.needs_bundle
@pytest.mark.parametrize("flag", sorted(FOUND))
def test_each_fault_the_full_side_build_found_is_fixed_and_pinned(found, monkeypatch, flag):
    item, part, mark = FOUND[flag]
    assert not any(mark in p for p in _found_problems(found, item, part))
    monkeypatch.setattr(T, flag, False)
    if flag == "A_WILD_QUOTA_JOINS_ITS_COUNT":
        # (round 4, R2) a lone row's own cap now sits in its band, which also holds the law here: the fault shows
        # through the row's own line, as it was found
        monkeypatch.setattr(T, "A_OWN_CAP_IN_THE_BAND", False)
    if flag == "A_ZERO_COUNT_IS_RELEASE":
        # T846 answers the Bella Coola's cutthroat release at the source, so the table's backstop shows its fault only
        # with the source fix off too
        from pipeline.deliver.answers.rows import evaluate as V
        monkeypatch.setattr(V, "A_ZERO_SHARE_RELEASES", False)
    if flag == "A_APART_SAYS_THE_BOX_MOST":
        # T810 G2 Q1 also brings a box's number down to what it holds here, which hides this fault: pin it alone
        monkeypatch.setattr(T, "A_HEAD_SAYS_WHAT_IS_KEPT_HERE", False)
    assert any(mark in p for p in _found_problems(found, item, part))
