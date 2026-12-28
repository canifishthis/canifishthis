"""The frozen gauge match: the record, and reading and writing it.

WHY THIS IS NOT IN `generate/`. The build and the bundler READ this file; only the matcher
writes it. If the reader lived beside the matcher, every consumer would import the module
that needs 2.8 GB of pickled geometry and an STRtree over two million sections just to
learn where a station is — and "the build must not re-run matching" would be a convention
rather than a fact about the import graph.

So: the record and its IO live here, `generate/match.py` produces it, and
`consume/` reads it and cannot reach the matcher at all.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, fields
from pathlib import Path

from pipeline.common.curated import CURATED, GENERATED
from pipeline.common.safe_write import atomic_write

@dataclass(frozen=True)
class StationMatch:
    """One station's outcome, addressed by keys the FWA owns rather than by a node id.

    NODE IDS ARE BUILD OUTPUT. `{blk}:{down_m}` is assigned by the sectionizer, so it moves
    the moment a river is cut differently — which the gauge splits do, deliberately, on the
    very next build. A match frozen as node ids is therefore stale by construction: it names
    sections the graph it is being read against does not have.

    THE ADDRESS IS A PLACE AND A WATER, and nothing derived.

        streams   the station's published coordinate + `wsc`, the FWA watershed code
        lakes     the station's published coordinate + `wbk`, the FWA waterbody key

    A route measure would work too — FWA measures survive re-sectioning — but it is a number
    WE compute from the coordinate, and freezing a derived value means every consumer
    inherits whatever we believed about projection on the day the file was written. The
    coordinate is the primary fact: ECCC publishes it, it does not move, and each consumer
    projects it itself against the graph in front of it.

        the build   a `gauge` point anchor at the coordinate, scoped by `wsc`
        the bundle  the nearest section on that water, taking the UPSTREAM one where the
                    gauge sits on a boundary — that is the water it has just measured

    One frozen fact, no cached derivative that can disagree with it.
    """
    station: str
    status: str                  # matched | no_match | unresolved
    resolved_by: str | None      # name+radius | alias | override
    distance_m: float | None
    reason: str | None = None
    # --- the address (empty when unmatched) ---
    lon: float | None = None     # the station's own published position
    lat: float | None = None
    wsc: str = ""                # FWA watershed code: the river and its side channels
    wbk: str = ""                # FWA waterbody key, when the station is on a lake
    # --- review aids, never an input to anything ---
    name: str = ""               # the water the atlas calls this, at the time of matching
    #: The name the matcher actually matched on (normalised), when that is NOT the display name:
    #: a node displayed "Lower Arrow Lake" also answers to "Arrow Reservoir", which is what
    #: ECCC calls it. Empty when the display name matched. promote's name check reads it (T159).
    matched_name: str = ""
    #: the blue line it matched. Diagnostic (see the note above), with ONE reader (T682, owner 2026-11-12): where the
    #: atlas cut several channels at the gauge, the bundle places the station at the cut on THIS line
    #: (`consume.place.owner_line`) — how the owner moves a gauge off a side channel onto the river beside it.
    blk: str = ""
    node_id: str | None = None   # the node it matched IN THAT BUILD. Diagnostic only.
    #: Additional FWA keys a curated `bind` named, beyond the one in `wsc`/`wbk`. A lake
    #: outlet describes both the lake and the stream leaving it. RECORDED, NOT YET CONSUMED
    #: — widening the match to several waters reaches split_defs, nodes_for and the shed
    #: walk, so the curation is captured now and acted on when those are ready.
    also: tuple[str, ...] = ()
    #: (T691 phase 2, owner 2026-11-13) WHERE THE CUT GOES, `(lon, lat)` on the matched line, when it is not where the
    #: station stands: a dam's outflow gauge sits a few hundred metres below the dam, but what it measures is what the
    #: dam lets out, so its cut is the dam (Revelstoke, Keenleyside, Corra Linn) or the channel's foot (Skins Lake
    #: spillway). The published `lon`/`lat` stay the station's own; only the atlas's gauge anchor reads this
    #: (`consume.cuts.split_defs`). None: the cut is at the station.
    cut_at: tuple[float, float] | None = None
    #: (T691 phase 2) WHICH SIDE OF ITS CUT THE STATION SPEAKS FOR. "" (every station until now): the section that
    #: BEGINS at the cut and runs upstream — the water that has just flowed past it. "below": the section whose UPPER
    #: end is the cut — a dam's outflow gauge measures the river leaving the dam, not the reservoir above it
    #: (`consume.place.nodes_at_cuts`). Closed vocabulary: `READS`.
    reads: str = ""
    #: (T691 phase 2, owner 2026-11-13 on 08JB013 North Beach Creek: "rematch no cut") False: matched and placed, but
    #: the atlas does NOT cut the river at it (HYDAT lists it Discontinued while ECCC's roster still says Active).
    cut: bool = True


#: (T691 phase 2) every `reads` word a row may carry. Anything else raises: a typo would place a gauge on the wrong side.
READS = ("", "below")


#: THE ONE FROZEN FACT about where BC's gauges are, committed and reviewable.
#:
#: Beside `splits.json` and `added_streams.build.json`, and generated the same way: run it
#: against a completed build, commit the answer, and the NEXT build reads it. It has to be
#: two-pass because matching compares a station's name against every name a node carries,
#: and those include `name_variants.json`, which is applied during the build.
#: Asked at the call, never kept as a constant (T1455): it follows the curated root.
def match_path() -> Path:
    return CURATED.gauges.matches


#: How the committed file (`match_path`) is (re)made, for every error that names it (T94): the matcher
#: writes the RAW match to `GENERATED.gauges.match` and only `promote` writes the curated pair.
REGENERATE = ("python -m pipeline.gauges.generate.match --build <a completed build> && "
              "python -m pipeline.gauges.generate.promote --only <station ...>")


#: The two files only `promote` writes (the curated matches.json and, T324, the review queue under data/generated);
#: the raw match may land anywhere else.
def promote_paths() -> tuple[Path, Path]:
    return match_path(), GENERATED.gauges.candidates


def refuse_curated(path: Path) -> None:
    """Stop when `path` is one of the two promote-owned gauge files (T94). THE one check, asked by the
    matcher before it loads a build and by `write_match` before it writes: the raw match written
    over `matches.json` drops every trust a person gave, and over `candidates.json` the queue."""
    path = Path(path)
    for curated in promote_paths():
        same = path.resolve() == curated.resolve() or (
            path.exists() and curated.exists() and path.samefile(curated))
        if same:
            raise SystemExit(f"refusing to write the raw match over the curated {curated} — it would "
                             "drop every trust a person gave. Write it elsewhere and promote from "
                             "there (T94).")


def write_match(matches: list[StationMatch], path: Path) -> Path:
    """Write the RAW match (never a curated file: `refuse_curated`). Sorted by station, so a diff
    reads as a list of gauges. No default path: the old default was the curated file (T94)."""
    refuse_curated(path)
    atomic_write(path, json.dumps({
        "_about": "Where each hydrometric station sits: its own published coordinate plus "
                  "the FWA key for the water it is on — `wsc` for a stream, `wbk` for a "
                  "lake. NOT node ids, which are build output and move whenever a river is "
                  "re-sectioned, and NOT a route measure, which is a number we derive from "
                  "the coordinate rather than a fact anyone published. RAW, GENERATED by "
                  "`python -m pipeline.gauges.generate.match --build <a completed build>`; do not "
                  "hand-edit. Read by `python -m pipeline.gauges.generate.promote`, which writes "
                  "the curated matches.json the atlas and the bundle read (T94).",
        "stations": [asdict(m) for m in sorted(matches, key=lambda m: m.station)],
    }, indent=1) + "\n")
    return path


#: (T550 item 6) every `trust` word a promoted row may carry, and the status it reads as. Closed: anything else raises.
TRUST_STATUS: dict[str, str] = {"auto": "matched", "reviewed": "matched", "bound": "matched",
                                "wrong": "unresolved", "none": "no_match", "candidate": "unresolved"}


def trust_disagreements(path: Path | None = None) -> list[str]:
    """(T550 item 6) Stations whose stored `status` disagrees with their `trust` (the reader goes by `trust`; any other
    reader keying on `status` would place a gauge a person marked wrong). `promote` writes them agreeing."""
    path = path or match_path()
    blob = json.loads(path.read_text(encoding="utf-8")).get("stations", [])
    rows = list(blob.values()) if isinstance(blob, dict) else blob
    return sorted(str(r.get("station")) for r in rows
                  if r.get("trust") in TRUST_STATUS and "status" in r and r["status"] != TRUST_STATUS[r["trust"]])


def read_match(path: Path | None = None) -> list[StationMatch]:
    """The frozen match. A missing file is an ERROR (P2, no missing-file fallbacks): read as empty,
    it built a bundle with no gauge tables that looked healthy.

    TWO SHAPES, one meaning. A promoted file keys rows by station and carries `trust` and
    `evidence` alongside; the pre-promotion file was a bare list. Both parse to the same
    `StationMatch`, because everything downstream wants the ADDRESS — a coordinate and an
    FWA key — and does not care how confident anyone was about it.

    `wsc`/`wbk` arrive as lists in the promoted shape (a lake outlet legitimately describes
    both the lake and the stream below it). The first is the match; the rest go to `also`,
    which nothing consumes yet.
    """
    path = path or match_path()
    if not path.exists():
        committed = any(path.resolve() == c.resolve() for c in promote_paths())
        raise FileNotFoundError(
            f"no gauge matches at {path} — "
            + (f"restore the committed file (git checkout -- {path}) or regenerate it: {REGENERATE}"
               if committed else
               "make it: python -m pipeline.gauges.generate.match --build <a completed build>"))
    blob = json.loads(path.read_text(encoding="utf-8")).get("stations", [])
    rows = list(blob.values()) if isinstance(blob, dict) else blob
    known = {f.name for f in fields(StationMatch)}
    out = []
    for r in rows:
        r = dict(r)
        extra = []
        for key in ("wsc", "wbk"):
            v = r.get(key)
            if isinstance(v, list):
                r[key] = v[0] if v else ""
                extra += v[1:]
        r["also"] = tuple(r.get("also") or ()) + tuple(extra)
        # A promoted row records a decision as `trust`; the reader keeps the status
        # vocabulary the rest of the pipeline speaks. (T550 item 6) A CLOSED vocabulary: a hand edit's typo or a new
        # word ("rejected", "Wrong") used to read as "matched" and place the station.
        trust = r.get("trust")
        if trust:
            if trust not in TRUST_STATUS:
                raise ValueError(f"{path}: station {r.get('station')!r} has trust {trust!r}, not one of "
                                 f"{sorted(TRUST_STATUS)} — fix the row (a trust word places or refuses a gauge)")
            r["status"] = TRUST_STATUS[trust]
        # (T691 phase 2) the cut's own place, the side it reads, whether it is cut — each refused when malformed
        if r.get("reads", "") not in READS:
            raise ValueError(f"{path}: station {r.get('station')!r} has reads {r.get('reads')!r}, not one of {READS}")
        if r.get("cut_at") is not None:
            ca = r["cut_at"]
            if not (isinstance(ca, (list, tuple)) and len(ca) == 2 and all(isinstance(x, (int, float)) for x in ca)):
                raise ValueError(f"{path}: station {r.get('station')!r} has cut_at {ca!r}, not [lon, lat]")
            r["cut_at"] = (float(ca[0]), float(ca[1]))
        if "cut" in r and not isinstance(r["cut"], bool):
            raise ValueError(f"{path}: station {r.get('station')!r} has cut {r['cut']!r}, not true/false")
        out.append(StationMatch(**{k: v for k, v in r.items() if k in known}))
    return out


# ---------------------------------------------------------------- the atlas's record (N8, audit F28)

#: THE MATCHES AN ATLAS CUT AT, written into its build directory: `{"matches_sha256", "cut",
#: "stamped_after_build"}`. The atlas cuts rivers at their gauges from `match_path()`; the bundle places
#: every station from it again, later. Two reads, so two versions could meet — a river cut
#: at a gauge the bundle no longer puts there — and nothing noticed. The bundle compares this record
#: with the file it is about to read (`check_record`) and refuses a difference.
RECORD = "gauge_matches.json"


def matches_digest(path: Path | None = None) -> str:
    """sha256 of the matches file's bytes (16 hex), the identity the atlas records."""
    import hashlib
    return hashlib.sha256(Path(path or match_path()).read_bytes()).hexdigest()[:16]


#: The fields of a gauge cut that shape the graph: which boundary, where, scoped how. `label` and
#: `_name` are review text the sectionizer never reads.
_CUT_KEYS = ("id", "station", "anchor", "wsc", "proximity_m")


def cuts_digest_of(rows: list[dict]) -> str:
    """sha256 (16 hex) of the gauge CUT SET — `consume.cuts.split_defs` rows, the only thing the atlas
    takes from the matches file. A station that is not a cut (a lake gauge, one ECCC calls discontinued, an
    unresolved row) can change without moving any boundary, so it must not demand an atlas rebuild."""
    import hashlib
    canon = sorted(({k: r.get(k) for k in _CUT_KEYS} for r in rows), key=lambda r: r["id"])
    return hashlib.sha256(json.dumps(canon, sort_keys=True).encode()).hexdigest()[:16]


def cuts_digest(path: Path | None = None, stations_path: Path | None = None) -> str:
    """`cuts_digest_of` the cuts the matches file at `path` makes, over the station roster the atlas
    reads (`SOURCE/bc_hydrometric_stations.json`, whose liveness picks which stations cut)."""
    from pipeline.common.curated import SOURCE
    from pipeline.gauges.consume.cuts import split_defs
    from pipeline.gauges.consume.shed import load_stations
    return cuts_digest_of(split_defs(read_match(path), load_stations(
        Path(stations_path or SOURCE.hydrometric_stations))))


def write_record(build_dir: Path, *, cut: bool, sha: str | None, cuts_sha: str | None = None,
                 stamped_after_build: bool = False) -> Path:
    """Write RECORD into an atlas build directory. `cut` False (`--no-gauge-splits`): no gauge cut
    is in the graph, so no version of the file can disagree with it. `cuts_sha` is the cut set's
    digest (`cuts_digest_of`): a later matches file that changes no cut is the same graph."""
    p = Path(build_dir) / RECORD
    atomic_write(p, json.dumps({"matches_sha256": sha if cut else None, "cut": bool(cut),
                             "cuts_sha256": cuts_sha if cut else None,
                             "stamped_after_build": bool(stamped_after_build)},
                            indent=1, sort_keys=True) + "\n")
    return p


def check_record(build_dir: Path, path: Path | None = None, stations_path: Path | None = None) -> None:
    """Refuse (SystemExit) unless the atlas at `build_dir` cut at the matches file now at `path` — the
    same bytes, or (T159) a file whose CUT SET is the one the atlas recorded: rows that are no cut
    (lake gauges, stations not transmitting) are the bundle's alone and cannot disagree with the graph."""
    path = Path(path or match_path())
    rec_path = Path(build_dir) / RECORD
    if not rec_path.exists():
        raise SystemExit(
            f"gauge matches: {build_dir} records no {RECORD} — the atlas predates the record (N8), so "
            f"which matches.json it cut its rivers at is unknown. Rebuild the atlas: "
            f"python -m pipeline build --atlas --promote\n"
            f"  (T435: the old --stamp-atlas / --record-cuts judged by file times and are gone)")
    rec = json.loads(rec_path.read_text(encoding="utf-8"))
    if not rec.get("cut"):
        return
    now = matches_digest(path)
    if rec.get("matches_sha256") == now:
        return
    cuts_rec = rec.get("cuts_sha256")
    cuts_now = cuts_digest(path, stations_path)
    if cuts_rec and cuts_rec == cuts_now:
        print(f"gauge matches: {path} is {now}, not the {rec.get('matches_sha256')} the atlas read, "
              f"but its cut set is the atlas's ({cuts_now}) — no boundary moves")
        return
    raise SystemExit(
        f"gauge matches: the atlas at {build_dir} cut its rivers at matches.json "
        f"{rec.get('matches_sha256')} (cuts {cuts_rec}), but {path} is now {now} (cuts {cuts_now}) — "
        f"the bundle would place stations where the atlas did not cut. Rebuild the atlas "
        f"(python -m pipeline.atlas.build, via `python -m pipeline build --atlas --promote`), or "
        f"restore the matches it was built with.")
