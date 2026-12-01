"""Emit THE ACCESS TAGS VECTORS (T1357): the shared fixture both sides hold the access tags to (AGENTS 40, 29a's pattern).

    python -m pipeline.tools.emit.access_vectors            # write expected.json + access-tags.bin from input.json
    python -m pipeline.tools.emit.access_vectors --check    # fail if either is stale or hand-edited (CI, pnpm check)
    python -m pipeline.tools.emit.access_vectors --refresh [--bundle FILE]
                                                            # DATA STEP: re-read the real cases' sections from a bundle
                                                            # into input.json (then run without flags, and look at the diff)

  app/fixtures/access/input.json      the cases: per page, its sections as the composer reads them (length along the
                                      water, each area's share, each tier's union share), the subject word, and for a
                                      real case the water it is (`--refresh` re-reads those from the bundle; a `hand`
                                      case is written by hand and never refreshed)
  app/fixtures/access/expected.json   per case, the frame Python writes (`answers/access/tags.frame`): the tags in
                                      order, their words, area names and `warn`, and the whole tap sentence. The app's
                                      test (T1358) draws these and asserts the whole strings (AGENTS 33)
  app/fixtures/access/access-tags.bin the same frames as an `access-tags/1` file (`release/access_tags.encode_tags`):
                                      case i of a part is item ord i with its pieces, a section case's sid is 1000 + i;
                                      section handles 0, items digest of the case names. The app's decoder must
                                      decode it to expected.json's frames

THE CHAINS (`chains` in both files): every water's joinable parts as the bundle holds them (`parts` [part_ix, grp, run,
tidal], `marks` [down_part, [up_parts]]) and the spans Python lists for them (`tags.chains`): every connected set the
map's `mergeNav` can join. T1358's test runs mergeNav's adjacency over the same parts and marks and must reach the same
spans. The real chains are every chain of the bundle (`--refresh`); the hand ones pin a fork (a mark with several
`up`), a gap span (pieces 1 and 3 joined through a fork) and the per-chain cap (`refused`).

`--check` proves vectors = composer(input) and the bytes = encoder(those frames); a word changed in `words.py` fails it
until the vectors are written again (and the diff shows every sentence that moved).

THE CASES (owner 2026-12-01, the sheet he picked from: five real waters) plus the joined span the owner asked for the
same day ("make surew when sections merge in front end because of same rulkes etc thatr the tags are handled well"):
Cowichan River pieces 1-2, whose two parts differ (52% / 3% Indigenous land), read as ONE page over both.
"""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from pathlib import Path
from typing import List, Optional, Sequence

from pipeline.common.curated import REPO_ROOT
from pipeline.deliver.answers.access import tags as T

HERE = REPO_ROOT / "app" / "fixtures" / "access"
INPUT = HERE / "input.json"
EXPECTED = HERE / "expected.json"
BIN = HERE / "access-tags.bin"
OUT_TS = REPO_ROOT / "app" / "packages" / "core" / "src" / "accessTags.generated.ts"
FORMAT = "access-tags-vectors/1"
_BY = "python -m pipeline.tools.emit.access_vectors"
HANDLES = "0" * 16
SECTION_BASE = 1000

#: the real cases: (name, water, item, pieces (part_ix, mouth first)). A part's number on the page is its part_ix + 1.
REAL = [
    ("cowichan-part-1", "Cowichan River, part 1 of 6", "gnis:12227", (0,)),
    ("tlell-part-2", "Tlell River, part 2 of 2", "gnis:35583", (1,)),
    ("coquitlam-part-4", "Coquitlam River, part 4 of 4", "gnis:19986", (3,)),
    ("celistown", "Celistown Creek (one part)", "gnis:11748", (0,)),
    ("blaney-part-5", "Blaney Creek, part 5 of 5", "gnis:13643", (4,)),
    ("cowichan-parts-1-2-joined", "Cowichan River, parts 1 and 2 joined on the map", "gnis:12227", (0, 1)),
]


def _sec_json(s: T.Sec) -> dict:
    return {"m": s.m, "areas": [list(a) for a in s.areas], "union": dict(sorted(s.union.items()))}


def _sec(d: dict) -> T.Sec:
    return T.Sec(d["m"], tuple((a[0], a[1], int(a[2])) for a in d["areas"]), dict(d["union"]))


def refresh(bundle: Path) -> dict:
    """input.json with the REAL cases re-read from `bundle` (the hand cases kept as they are)."""
    old = json.loads(INPUT.read_text()) if INPUT.exists() else {"cases": []}
    with sqlite3.connect(f"file:{bundle}?mode=ro", uri=True) as db:
        land = T.bundle_sections(db)
        cases = []
        for name, water, item, pieces in REAL:
            row = db.execute("SELECT ord FROM item WHERE item_id = ?", (item,)).fetchone()
            if row is None:
                raise SystemExit(f"{_BY} --refresh: {item} ({water}) is not in {bundle}")
            o = row[0]
            n = db.execute("SELECT COUNT(*) FROM part WHERE ord = ?", (o,)).fetchone()[0]
            secs = []
            for ix in pieces:
                rows = db.execute("SELECT sid, m FROM part_section WHERE ord = ? AND part_ix = ? ORDER BY sid",
                                  (o, ix)).fetchall()
                if not rows:
                    raise SystemExit(f"{_BY} --refresh: {water} has no part {ix} in {bundle}")
                for sid, m in rows:
                    a, u = land.get(sid, ((), {}))
                    secs.append(_sec_json(T.Sec(m, a, u)))
            cases.append({"name": name, "water": water, "item": item, "pieces": list(pieces), "parts": n,
                          "subject": "part" if n > 1 else "water", "sections": secs})
        chains = refresh_chains(db)
    hand = [c for c in old["cases"] if c.get("hand")]
    hand_chains = [c for c in old.get("chains", []) if c.get("hand")]
    return {"_about": old.get("_about", ""), "cases": cases + hand, "chains": chains + hand_chains}


def refresh_chains(db: sqlite3.Connection) -> List[dict]:
    """Every water of the bundle with a joinable chain: its parts and marks as the bundle holds them (`tags.chains`'s
    inputs), by item id."""
    plist = db.execute("SELECT ord, part_ix, grp, run, tidal FROM part ORDER BY ord, part_ix").fetchall()
    marks = [(o, d, json.loads(u)) for o, d, u in
             db.execute("SELECT ord, down_part, up_parts FROM part_mark ORDER BY ord, mark_ix")]
    out = []
    for o in sorted(T.chains(plist, marks)):
        item, name = db.execute("SELECT item_id, name FROM item WHERE ord = ?", (o,)).fetchone()
        out.append({"name": f"chain-{item}", "water": name, "item": item,
                    "parts": [[ix, g, r, t] for oo, ix, g, r, t in plist if oo == o],
                    "marks": [[d, list(u)] for oo, d, u in marks if oo == o]})
    return out


def spans(c: dict) -> dict:
    """A chain case's spans (`tags.chains`), or the refusal it must meet."""
    try:
        got = T.chains([(0, *p) for p in c["parts"]], [(0, d, u) for d, u in c["marks"]]).get(0, [])
    except T.AccessTagsError as e:
        return {"name": c["name"], "refused": str(e)}
    return {"name": c["name"], "spans": [list(x) for x in got]}


def compose(inp: dict) -> dict:
    out: List[dict] = []
    for c in inp["cases"]:
        f = T.frame([_sec(s) for s in c["sections"]], c["subject"], c["name"])
        out.append({"name": c["name"], "water": c["water"], "subject": c["subject"], "frame": f})
    return {"format": FORMAT, "by": _BY,
            "_about": "GENERATED from input.json by the composer (pipeline/deliver/answers/access/tags.py); never edit. "
                      "Each case's frame is what the app draws, whole; access-tags.bin holds the same frames.",
            "cases": out, "chains": [spans(c) for c in inp.get("chains", [])]}


def encode(inp: dict, exp: dict) -> bytes:
    from pipeline.deliver import water_facts as WF
    from pipeline.deliver.release.access_tags import encode_tags
    parts, sections = {}, {}
    for i, (c, e) in enumerate(zip(inp["cases"], exp["cases"])):
        if c["subject"] == "section":
            sections[SECTION_BASE + i] = e["frame"]
        else:
            parts[(i, tuple(c["pieces"]))] = e["frame"]
    return encode_tags(parts, sections, handles=HANDLES,
                       items_digest=WF.items_digest([c["name"] for c in inp["cases"]]))


def generated_ts() -> str:
    """`core/src/accessTags.generated.ts`: the file's magic, version and the tier order the decoder checks frames by (AGENTS 40:
    the decoder types none of them again)."""
    from pipeline.deliver.answers.access import words as W
    from pipeline.deliver.release import access_tags as F
    tiers = ", ".join(json.dumps(t) for t in W.ORDER)
    return (f"// GENERATED by `{_BY}` from pipeline/deliver/release/access_tags.py and answers/access/words.py. Do not edit.\n"
            "//\n// THE ACCESS TAGS FILE (T1357): its format, magic and layout version, and the tiers a tag may carry.\n\n"
            f"export const ACCESS_TAGS_FORMAT = {json.dumps(F.FORMAT)};\n"
            f"export const ACCESS_TAGS_MAGIC = [{', '.join(str(b) for b in F.MAGIC)}] as const;\n"
            f"export const ACCESS_TAGS_VERSION = {F.VERSION};\n"
            f"export const ACCESS_TAGS_TIERS = [{tiers}] as const;\n")


def _dump(d: dict) -> str:
    return json.dumps(d, ensure_ascii=False, indent=1) + "\n"


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--bundle", type=Path, default=None)
    a = ap.parse_args(argv)
    if a.refresh:
        from pipeline.common.curated import GENERATED
        bundle = a.bundle or (GENERATED.bundle / "bundle.sqlite")
        INPUT.write_text(_dump(refresh(bundle)))
        print(f"{_BY}: wrote {INPUT.relative_to(REPO_ROOT)} from {bundle}")
    inp = json.loads(INPUT.read_text())
    exp = compose(inp)
    text, data = _dump(exp), encode(inp, exp)
    if a.check:
        ts = generated_ts()
        stale = [p.name for p, ok in ((EXPECTED, EXPECTED.exists() and EXPECTED.read_text() == text),
                                      (BIN, BIN.exists() and BIN.read_bytes() == data),
                                      (OUT_TS, OUT_TS.exists() and OUT_TS.read_text() == ts)) if not ok]
        if stale:
            print(f"{_BY} --check: stale {', '.join(stale)} (run `{_BY}` and commit)", file=sys.stderr)
            return 1
        print("access tags vectors up to date")
        return 0
    EXPECTED.write_text(text)
    BIN.write_bytes(data)
    OUT_TS.write_text(generated_ts())
    print(f"{_BY}: wrote {EXPECTED.relative_to(REPO_ROOT)}, {BIN.relative_to(REPO_ROOT)} and {OUT_TS.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
