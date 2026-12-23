"""Promote generated matches into the curated store, with a trust level on every row.

    python -m pipeline.gauges.generate.promote --dry-run              # what would change, every demotion
    python -m pipeline.gauges.generate.promote --only 08KG001 08MH166 # splice just these stations in
    python -m pipeline.gauges.generate.promote                        # all of it; refused if anything demotes
    python -m pipeline.gauges.generate.promote --accept-demotions     # ...once a person has read the list
    python -m pipeline.gauges.generate.promote --keep-confirmed       # ...keep the row of a confirmed gauge that moved

It reads the matcher's RAW output (`--matches`, default `GENERATED.gauges.match`) and writes the curated
`matches.json` + `candidates.json`. That curated pair is also the BASELINE: what is in it now is what a
promote can demote.

A FULL PROMOTE IS NOT A NO-OP (T94). The size signal reads node magnitudes from the CURRENT bundle and
matched lines move between builds: on 2026-10-10 a full match + promote demoted 25 stations and rewrote
1,042 rows when the owner wanted two reviewed stations added. So:

    --only S ...    changes exactly those stations' rows (promoted or queued); every other row of
                    both files is left as it was, byte for byte.
    a full promote  lists each demotion (station, trust before -> after) and REFUSES (exit 2,
                    nothing written) unless `--accept-demotions`. `--only` obeys the same rule for
                    the stations it names.
    a CONFIRMED gauge whose new match is on another water, or on none, is refused the same way (T1713):
                    record its water in the review, or `--keep-confirmed` keeps its stored row.

WHAT PROMOTION IS. The matcher produces guesses. Most are obviously right, a few are
obviously wrong, and a person has looked at the ones in between. Promotion is the step that
writes down WHICH, so that everything downstream — and every future regenerate — can tell
the three apart.

    bound       a person stated the water outright. A regenerate must never touch it.
    reviewed    a person checked the guess and agreed. A regenerate may FLAG a drift but
                must never silently replace it.
    auto        every independent check agreed and nobody looked. Free to replace.
    wrong       the guess is bad and the right water is not known yet. A worklist.
    none        genuinely no such water.

AUTO-PROMOTION NEEDS FOUR INDEPENDENT SIGNALS TO AGREE, and independence is the whole point
— every failure found in review came from signals that were secretly the same signal:

    name        the FWA name appears in the station name on a word boundary
                (the display name, or the one the matcher matched on: `matched_name`, T159)
    distance    within the radius the match itself accepted
    size        ECCC's surveyed DRAINAGE_AREA_GROSS agrees with the node's stream magnitude
                within one decade. THE ONLY SIGNAL ECCC SUPPLIES ITSELF — `wsc` is copied
                off the node being judged and cannot referee it
    kind        the Water Office's stated water-body type is consistent with lake vs channel

Any disagreement and the row stays a candidate: it is written to `data/generated/` with its
evidence, and appears in the review queue. It is never promoted on a majority vote.
"""

from __future__ import annotations

import argparse
import json
import math
from collections import Counter
from pathlib import Path

from pipeline.common.curated import CURATED, GENERATED, SOURCE
from pipeline.gauges import review as _review
from pipeline.gauges.liveness import speaks_now
from pipeline.gauges.matches import TRUST_STATUS
from pipeline.gauges.generate.match import (
    AREA_TOLERANCE_DECADES, KM2_PER_MAGNITUDE, _contains_word, waterbody_name,
)
from pipeline.gauges.generate.waterbody_type import load_types
from pipeline.gauges.matches import match_path, read_match
from pipeline.common.safe_write import atomic_write
from pipeline.deliver.tiles.names import normalise

#: Highest first. A promote may only ever RAISE a row's trust, never lower it.
ORDER = ("bound", "reviewed", "wrong", "none", "auto", "candidate")


def _area_fits(area: float | None, mag: int | None) -> bool | None:
    """True / False / None where either side has nothing to say."""
    if not area or not mag or mag <= 0:
        return None
    return abs(math.log10(area / (mag * KM2_PER_MAGNITUDE))) <= AREA_TOLERANCE_DECADES


def _kind_fits(stated: str | None, on_lake: bool) -> bool | None:
    """Does ECCC's stated water-body type agree with where we put the station?

    `None` for anything but the two words we understand. ECCC types a slough as "Lake",
    which is coarse rather than wrong, so an unknown value must not read as disagreement.
    """
    if stated == "Lake":
        return on_lake
    if stated == "River":
        return not on_lake
    return None


def evidence(m, station: dict, mag: int | None, stated: str | None) -> dict:
    """Every independent signal, and whether it agrees. `None` means "no opinion"."""
    want = waterbody_name(station.get("name", ""))
    got = normalise(m.name or "")
    # THE NAME THE MATCHER USED (T159): it accepts any name the node carries ("Arrow Reservoir"
    # on the node displayed "Lower Arrow Lake"), so the check must too, or such a station can
    # never auto-promote. `name_is_exact` stays about the display name.
    used = normalise(getattr(m, "matched_name", "") or "")
    return {
        "name_agrees": any(bool(n) and _contains_word(want, n) for n in (got, used)),
        "name_is_exact": got == want,
        "distance_m": m.distance_m,
        "area_km2": station.get("area_km2"),
        "mag": mag,
        "area_agrees": _area_fits(station.get("area_km2"), mag),
        "stated_kind": stated,
        "kind_agrees": _kind_fits(stated, bool(m.wbk)),
    }


def promotable(ev: dict) -> bool:
    """Auto-promote only when nothing disagrees.

    `None` is not agreement and not disagreement — a station with no published drainage
    area cannot confirm or deny anything, and refusing those would leave most of the roster
    permanently in the queue. What blocks a promotion is an explicit False.
    """
    return ev["name_agrees"] and False not in (ev["area_agrees"], ev["kind_agrees"])


def _placement(d) -> dict:
    """The owner's placement fields of a decision, as row fields (only those set): the channel (T682 `line` -> `blk`),
    where the cut goes, which side it reads, and no cut at all (T691 phase 2)."""
    out: dict = {}
    if d.line:                       # T682: the channel the owner placed it on (`review.Decision.line`)
        out["blk"] = d.line
    if d.cut_at is not None:
        out["cut_at"] = [float(d.cut_at[0]), float(d.cut_at[1])]
    if d.reads:
        out["reads"] = d.reads
    if not d.cut:
        out["cut"] = False
    return out


def build(matches, stations, types, mags, rev=None) -> tuple[list[dict], list[dict]]:
    """`(promoted, candidates)` — every station, sorted, with its trust and evidence."""
    rev = _review.load().stations if rev is None else rev
    by_id = {s["station"]: s for s in stations}
    promoted, candidates = [], []
    for m in sorted(matches, key=lambda m: m.station):
        d = rev.get(m.station)
        st = by_id.get(m.station, {})
        ev = evidence(m, st, mags.get(m.station), types.get(m.station))
        # EVERY FIELD OF THE MATCH SURVIVES. A promoted row is the StationMatch plus a
        # trust and its evidence — not a summary of it. Dropping `lon`/`lat` here would
        # take the coordinate away from `nodes_for` and the gauge cuts, which is the one
        # fact ECCC publishes and the only thing that survives a re-sectioning.
        row = {"station": m.station, "station_name": st.get("name", ""),
               "status": m.status, "resolved_by": m.resolved_by,
               "distance_m": m.distance_m, "reason": m.reason,
               "lon": m.lon, "lat": m.lat,
               "wbk": [m.wbk] if m.wbk else [], "wsc": [m.wsc] if m.wsc else [],
               "also": list(m.also), "name": m.name, "blk": m.blk,
               **({"matched_name": m.matched_name} if m.matched_name else {}),
               "evidence": ev}
        if d is not None and d.verdict in ("bound", "bind"):
            row |= {"trust": "bound", "status": TRUST_STATUS["bound"], "wbk": list(d.wbk), "wsc": list(d.wsc), "note": d.note}
            row |= _placement(d)
        elif d is not None and d.verdict == "confirmed":
            row |= {"trust": "reviewed", "status": TRUST_STATUS["reviewed"], "note": d.note, "reviewed": d.reviewed}
            row |= _placement(d)
        elif d is not None and d.verdict == "wrong":
            # (T550 item 6) the stored status agrees with the decision (`matches.TRUST_STATUS`)
            row |= {"trust": "wrong", "status": TRUST_STATUS["wrong"], "wbk": [], "wsc": [], "note": d.note}
        elif d is not None and d.verdict == "none":
            row |= {"trust": "none", "status": TRUST_STATUS["none"], "wbk": [], "wsc": [], "note": d.note}
        elif m.status != "matched":
            candidates.append(row | {"trust": "candidate", "why": m.reason or m.status})
            continue
        elif promotable(ev):
            row |= {"trust": "auto", "status": TRUST_STATUS["auto"]}
        else:
            why = [k for k in ("name_agrees", "area_agrees", "kind_agrees") if ev[k] is False]
            candidates.append(row | {"trust": "candidate", "why": ", ".join(why) or "unmatched"})
            continue
        promoted.append(row)
    return promoted, candidates



# ------------------------------------------------------------------ what a promote writes (T94)

#: Below every trust: the station is in neither file after the promote.
ABSENT = "absent"


def _rank(trust: str) -> int:
    """Position in ORDER (0 = highest); a station in neither file ranks below `candidate`."""
    return ORDER.index(trust) if trust in ORDER else len(ORDER)


def trust_after(station: str, promoted: dict, candidates: dict) -> str:
    """The trust a station holds in a `(promoted, candidates)` pair of station maps."""
    if station in promoted:
        return promoted[station]["trust"]
    return "candidate" if station in candidates else ABSENT


def demotions(before: dict, promoted: dict, candidates: dict) -> list[tuple[str, str, str]]:
    """`(station, was, now)` for every row of the baseline PROMOTED map that would end up lower.

    THE ONE DEFINITION of a demotion; the full promote and `--only` both ask it. A row of the
    baseline's review queue is not in it — a candidate has no trust to lose.
    """
    out = []
    for sid in sorted(before):
        was, now = before[sid].get("trust", "candidate"), trust_after(sid, promoted, candidates)
        if _rank(now) > _rank(was):
            out.append((sid, was, now))
    return out


def left_their_water(rows: dict, rev: dict) -> list[tuple[str, tuple, list]]:
    """(T1713, r2-curate-2) `(station, confirmed keys, the row's keys)` for every row a person CONFIRMED whose match shares
    no water with the one confirmed, or names none. The matcher marks such a drift and nothing read the mark: the row was
    written on the new water and still called reviewed. Compared as `match.match_stations` does: any shared key is fine."""
    out = []
    for sid in sorted(rows):
        d = rev.get(sid)
        if d is None or d.verdict != "confirmed" or not d.keys:
            continue
        got = [k for k in [*(rows[sid].get("wbk") or []), *(rows[sid].get("wsc") or [])] if k]
        if not set(got) & set(d.keys):
            out.append((sid, tuple(d.keys), got))
    return out


def merge(before: dict, before_cand: dict, promoted: list[dict], candidates: list[dict],
          only: list[str] | None = None) -> tuple[dict, dict]:
    """The `(promoted, candidates)` station maps to write, sorted by station.

    Full (`only` None): the fresh result, whole. `--only`: the baseline, with exactly the named
    stations replaced by their fresh row in whichever file it now belongs; every other row is the
    baseline's own. A named station the fresh match does not carry is an error, never a skip.
    """
    fresh_p = {r["station"]: r for r in promoted}
    fresh_c = {c["station"]: c for c in candidates}
    if only is None:
        return dict(sorted(fresh_p.items())), dict(sorted(fresh_c.items()))
    missing = [s for s in only if s not in fresh_p and s not in fresh_c]
    if missing:
        raise SystemExit(f"--only: not in the fresh match: {', '.join(missing)}")
    new_p, new_c = dict(before), dict(before_cand)
    for sid in only:
        new_p.pop(sid, None)
        new_c.pop(sid, None)
        if sid in fresh_p:
            new_p[sid] = fresh_p[sid]
        else:
            new_c[sid] = fresh_c[sid]
    return dict(sorted(new_p.items())), dict(sorted(new_c.items()))


def _stations(path: Path) -> dict | None:
    """A promoted-shape file's `stations` map. None when the file is absent, or is a bare match
    LIST — what the matcher used to write over the curated file; that baseline has no trust left."""
    if not path.exists():
        return None
    top = json.loads(path.read_text("utf-8"))
    blob = top.get("stations") if isinstance(top, dict) else None   # a top-level list: no trust either
    return blob if isinstance(blob, dict) else None


MATCHES_ABOUT = (
    "Gauge matches, PROMOTED. Every row carries a `trust`: bound (a person "
    "stated the water), reviewed (a person checked the guess), auto (four "
    "independent checks agreed, nobody looked), wrong (bad, right answer not "
    "known yet — a worklist), none (no such water). Generated by "
    "`python -m pipeline.gauges.generate.promote`; the decisions it reads are "
    "in the curated review beside this file, which no program writes.")
CANDIDATES_ABOUT = (
    "Generated matches NOT promoted: at least one independent check "
    "disagreed. Evidence is attached so a reviewer can see which. "
    "Regenerable — never edit by hand; record decisions in the curated "
    "review instead.")


def dump(about: str, rows: dict) -> str:
    """The on-disk shape both files share: `indent=1`, ASCII escapes, a trailing newline. A
    committed file read and dumped back is byte-identical, which is what lets `--only` leave
    every row it was not asked about exactly as it was."""
    return json.dumps({"_about": about, "stations": rows}, indent=1) + "\n"


def load_inputs(matches_path: Path):
    """`(matches, stations, types, mags, review)` — everything `build` reads, from disk."""
    matches = read_match(matches_path)
    if not matches:
        raise SystemExit(f"no matches at {matches_path} — run pipeline.gauges.generate.match")
    stations = json.loads((SOURCE.hydrometric_stations).read_text("utf-8"))
    types = load_types()
    # Magnitudes come from the last bundle: the promote decides TRUST, not placement, and
    # re-deriving 2,097 node magnitudes would mean loading the atlas for a bookkeeping pass.
    mags: dict[str, int] = {}
    bundle = GENERATED.bundle / "bundle.sqlite"
    if bundle.exists():
        import sqlite3
        mags = {s: m for s, m in sqlite3.connect(bundle).execute(
            "SELECT station, mag FROM gauge WHERE mag IS NOT NULL")}
    return matches, stations, types, mags, _review.load().stations


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="report (demotions too), write nothing")
    ap.add_argument("--matches", type=Path, default=GENERATED.gauges.match,
                    help="the matcher's raw output to promote from")
    ap.add_argument("--out", type=Path, default=match_path(),
                    help="the promoted file (also the baseline)")
    ap.add_argument("--candidates", type=Path, default=GENERATED.gauges.candidates,
                    help="the review queue (also the baseline)")
    ap.add_argument("--only", nargs="+", metavar="STATION",
                    help="change only these stations' rows; every other row is kept as it is")
    ap.add_argument("--accept-demotions", action="store_true",
                    help="write although rows would lose trust (once a person has read the list)")
    ap.add_argument("--keep-confirmed", action="store_true",
                    help="write the others, and keep the stored row of a confirmed gauge whose new match is on another water")
    a = ap.parse_args(argv)

    matches, stations, types, mags, rev = load_inputs(a.matches)
    promoted, candidates = build(matches, stations, types, mags, rev)
    live = {s["station"] for s in stations if speaks_now(s)}
    counts = Counter(r["trust"] for r in promoted)
    print(f"{len(promoted):,} promoted, {len(candidates):,} left as candidates")
    for k in ORDER:
        if counts.get(k):
            hot = sum(1 for r in promoted if r["trust"] == k and r["station"] in live)
            print(f"  {counts[k]:5,}  {k:9s} ({hot} transmitting)")
    if candidates:
        why = Counter(c["why"] for c in candidates)
        print("  candidates, by what disagreed:")
        for w, n in why.most_common(6):
            print(f"    {n:5,}  {w}")

    before, before_cand = _stations(a.out), _stations(a.candidates)
    if before is None:
        if a.only:
            raise SystemExit(f"--only needs a promoted baseline at {a.out} and there is none (absent, "
                             f"or a bare match list): restore it with  git checkout -- {a.out}")
        if not a.accept_demotions:
            print(f"\nREFUSED, nothing written: {a.out} is absent or not a promoted file, so what this "
                  f"would demote is unknown. Restore it (git checkout -- {a.out}), or pass "
                  f"--accept-demotions for a first promote.")
            return 2
        before = {}
    if a.only and before_cand is None:
        raise SystemExit(f"--only needs the review queue at {a.candidates} and there is none")
    new_p, new_c = merge(before, before_cand or {}, promoted, candidates, a.only)

    # asked of the rows this run brings, so a `--only` elsewhere is not stopped by them
    ours = {s: r for s, r in new_p.items() if a.only is None or s in a.only}
    moved = left_their_water(ours, rev)
    if moved:
        print(f"{len(moved)} CONFIRMED GAUGE(S) whose new match is on another water, or on none:")
        for sid, was, now in moved:
            print(f"  {sid}  confirmed on {', '.join(was)}; now {', '.join(now) or 'no water'}")
        if a.keep_confirmed and (bare := [sid for sid, _w, _n in moved if sid not in before]):
            raise SystemExit(f"--keep-confirmed: no stored row to keep for {', '.join(bare)}")
        if a.keep_confirmed:
            new_p.update({sid: before[sid] for sid, _w, _n in moved})
            print("  their stored rows are kept as they are (--keep-confirmed)")
    changed = sorted(s for s in set(before) | set(new_p) if before.get(s) != new_p.get(s))
    head = ", ".join(changed[:8]) + (" ..." if len(changed) > 8 else "")
    print(f"\n{len(changed):,} promoted row(s) would change" + (f": {head}" if changed else ""))
    down = demotions(before, new_p, new_c)
    if down:
        print(f"{len(down)} DEMOTION(S), rows that would lose trust:")
        for sid, was, now in down:
            print(f"  {sid}  {was} -> {now}")
    if a.dry_run:
        print("\n--dry-run: nothing written")
        return 0
    if moved and not a.keep_confirmed:
        print("\nREFUSED, nothing written. Look at each gauge above on the map: record its water in the curated review, "
              "or rerun with --keep-confirmed to keep its stored row and write the others.")
        return 2
    if down and not a.accept_demotions:
        print("\nREFUSED, nothing written. Splice in what you meant with --only <station ...>, or rerun "
              "with --accept-demotions once a person has reviewed every line above.")
        return 2

    atomic_write(a.candidates, dump(CANDIDATES_ABOUT, new_c))
    from pipeline.common.curated_write import write_any       # T600: the curated matches: backed up and logged
    write_any(a.out, dump(MATCHES_ABOUT, new_p), tool="pipeline.gauges.generate.promote",
              source=f"{len(changed)} row(s) changed" + (f", only {' '.join(a.only)}" if a.only else ""))
    print(f"\nwrote {a.out}")
    print(f"      {a.candidates}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
