"""THE MANIFEST (`app-manifest/2`, MINIMAL-PACKAGING §6.2): what an app reads first, on every launch.

    {"format": "app-manifest/2", "data_release": "<id>",
     "tiles":   {"compatible": ["<handles16>.*" | "<keys16>.*"], "current": {id, url, bytes, sha256, codec?} | null, "assets": …, "mask": …,
                "patches": [{from, url, bytes, sha256}] (T1447, absent: none)},
               (T919 c) `assets`: {id, url (the folder), files_sha256, pin, pack: {url, bytes, sha256, unpacked} (the folder as one file;
               `unpacked`: the bytes its members take on disk)}
     "basemap": {id, url, bytes, sha256, codec?} | null,     (T1445 `codec`: "zstd" when the archive is zstd, absent for gzip)
     "files":   {"<name>": {url, bytes, gz, sha256, format, section_handles}, …},
     "regulations": {"valid_until": "<date>" | null, "versions": {…}},
     "synopsis": {id, url, bytes, sha256} | null,   (T215: OUR copy of the synopsis PDF, raw, beside the data files)
                  (T354: + `append`, the page index the app's cited-page-first append needs; synopsis.py)
     "sources": {"synopsis": {title, date}, "dfo"|"fwa"|"basemap"|"hydat": {date}},   (only when the build passes it)
     "bundle":  {"entries_digest": "<16 hex>", "reach_digest": "<16 hex>"},          (only when the build passes it)
     "water_digests": {url, bytes, sha256, format, waters},  (of the uncompressed list: no zlib-build field)   (T1030: the release's per-water digest list)
     "changed_waters": <int>,       (T1030: waters whose rules differ from the release it replaces; ABSENT: unknown)
     "changed_waters_from": "<id>"} (T1030: the release that count was taken against; with it, or neither)

`water_digests` / `changed_waters` / `changed_waters_from` (T1030, `water_digests.py`) are written by the build after the id is minted and are
outside it (`rebase.said_of` reads neither): the count depends on the predecessor, so the same content cut after two
different releases is one id. The app reads `changed_waters` (the inbox's "N waters changed") only when `changed_waters_from` is the release the device
held before, and never the list.

`bundle` (T133) names the corpus and the reach run the release was cut from — its bundle's `meta` digests — so the
curation-review tool can tell that a release IS the bundle beside it (and so carries each entry's digest, the bundle's
`entry_digests`) without opening a shipped file. The app ignores it.

A data release built on an atlas is compatible with EVERY tile build of that atlas (`compatible` names the sid space
only), unless a tile build hides what the release did not prove (T1276, `tiles_compatible`). `tiles.current` is filled
from the tile version folder when one exists (P18; the tile rebuild is human-run), else null: the app then keeps the
tiles it holds when they match `compatible`.

(T1276) THE CALM VINTAGE. A tile build first draws some side channels only zoomed in (`tiles/calm.py`); the bundle build
proves those pieces against its own answers (`bundle/calm.check`), for the CURRENT tile build only. An older tile build
of the same atlas, cut from an older reach run, may hide a piece this release answers otherwise (a channel that since
gained its own closure). So `compatible` stays `["<handles16>.*"]` only when every tile build of this sid space that a
published release named hides nothing outside the proven set (T1462: both read from the committed record
`release/published_tiles.json`, never the release root's folders); else it names the exact ids that
do (the current one first), and the app refuses any other pairing (`tiles-incompatible`) and fetches the current
tiles. A build with no record proves nothing. A narrowed list is part of the release id (`rebase.said_of`); the
wildcard is not, so every release cut before T1276 keeps its id. A build no published release named is outside what a
release can judge; a phone installs data and tiles as one set (`install.ts`), so it never pairs new data with old
tiles while the manifest names current ones.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Dict, List, Optional

from pipeline.common import source_dates, sources
from pipeline.common.curated import SOURCE
from pipeline.common.safe_write import atomic_write
from pipeline.deliver import lake_facts as LF

FORMAT = "app-manifest/2"

#: THE SOURCES WHOSE DATE A RELEASE STATES (`sources`), in the order the app lists them (emitted to the app's
#: pack.generated.ts). The live sources (the gauge feed, the weather, the online imagery) are dated by the app from
#: what it fetched, the tiles by their version. Owner 2026-10-21: "the date each source of info was updated".
#: (T1333) Each is a registry dataset's `release_key` (`pipeline.common.sources.RELEASE_KEYS`), never typed here.
SOURCE_KEYS = sources.RELEASE_KEYS


def manifest(data_release: str, files: Dict[str, dict], handles16: str, *, tiles: Optional[dict] = None,
             basemap: Optional[dict] = None, valid_until: Optional[str] = None,
             regs_versions: Optional[dict] = None, sources: Optional[dict] = None,
             bundle: Optional[dict] = None, synopsis: Optional[dict] = None,
             compatible: Optional[List[str]] = None) -> dict:
    # (T1269) THE RETIRED NAME IS REFUSED AT RUN TIME, not only by a test over the contract: apps up to 0.9.0 read `lakes`
    # and would light their Depth colouring from it with no depth credit. The lake facts ship as `lake-facts`.
    if LF.RETIRED_FILE in files:
        raise ValueError(f"release {data_release}: a file named `{LF.RETIRED_FILE}` is retired (apps up to 0.9.0 read it "
                         f"and colour Depth with no depth credit); the lake facts ship as `{LF.RELEASE_FILE}`")
    t = {"compatible": compatible or [f"{handles16}.*"], "current": None, "assets": None, "mask": None, **(tiles or {})}
    out = {"format": FORMAT, "data_release": data_release, "tiles": t, "basemap": basemap, "files": files,
           "regulations": {"valid_until": valid_until, "versions": regs_versions}}
    if sources is not None:
        out["sources"] = sources
    if synopsis is not None:
        out["synopsis"] = synopsis
    if bundle is not None:
        out["bundle"] = bundle_block(bundle)
    return out


#: the bundle `meta` digests a release states (`bundle`), and nothing else of the bundle's meta
BUNDLE_KEYS = ("entries_digest", "reach_digest")


def bundle_block(bundle_meta: dict) -> dict:
    """`bundle`: the corpus and reach-run digests of the bundle a release is cut from (its `meta`). A bundle that
    states either as empty is refused: a release says what it was made from, or nothing."""
    out = {k: bundle_meta.get(k) for k in BUNDLE_KEYS}
    missing = [k for k, v in out.items() if not v]
    if missing:
        raise SystemExit(f"release: the bundle states no {missing} — rebuild it: python -m pipeline.deliver bundle")
    return out


LATEST = "LATEST"


def write_latest(release_root, rid: str) -> None:
    """T72: name `rid` as THE release under `release_root` (one line, the id). Written by the release step only — a
    folder touched later (a copy, a test, an inspection) never becomes current by its mtime."""
    atomic_write(Path(release_root) / LATEST, rid + "\n")


CANDIDATE = "CANDIDATE"


def write_candidate(release_root, rid: str) -> None:
    """(T408) Name `rid` as the release WAITING for its checks (`deliver all --hold-latest`, written by `pipeline
    release`). LATEST is untouched; `pipeline release` promotes it (`write_latest`) once every check passes."""
    atomic_write(Path(release_root) / CANDIDATE, rid + "\n")


def latest(release_root) -> Optional[Path]:
    """THE RELEASE ON DISK: the release `release_root/LATEST` names (T72), else — a root the release step never wrote
    a pointer into (a test's, an old checkout's) — the newest `r-*` folder holding a manifest (by the manifest's
    mtime; a release id is a content hash, so name order is arbitrary), or None when there is none. One answer for
    every reader that asks "which release is current" (publish, the curation-review tool's vintage, the fixture tools)."""
    root = Path(release_root)
    pointer = root / LATEST
    if pointer.is_file():
        named = root / pointer.read_text().strip()
        if not (named / "manifest.json").is_file():
            raise SystemExit(f"release: {pointer} names {named.name}, which has no manifest — re-run the release step")
        return named
    dirs = releases(root)
    return dirs[0] if dirs else None


def live(release_root) -> Path:
    """THE LIVE RELEASE, strictly (T560 item 6 / T601 item 2): the folder `release_root/LATEST` names, which must hold a
    manifest. No modified-time fallback — a reader that needs the live release raises, naming the cause, when there is
    no pointer or it names a pruned or half-copied folder (`latest` keeps its fallback for roots no release wrote)."""
    root = Path(release_root)
    pointer = root / LATEST
    if not pointer.is_file():
        raise SystemExit(f"release: no {pointer} — no release is live here (`python -m pipeline release --staging` "
                         "promotes one)")
    named = root / pointer.read_text(encoding="utf-8").strip()
    if not (named / "manifest.json").is_file():
        raise SystemExit(f"release: {pointer} names {named.name}, which has no manifest — re-run the release step")
    return named


def releases(release_root) -> List[Path]:
    """Every `r-*` folder under `release_root` holding a manifest, newest manifest first (the prune's order too)."""
    root = Path(release_root)
    dirs = [d for d in root.glob("r-*") if (d / "manifest.json").is_file()] if root.is_dir() else []
    return sorted(dirs, key=lambda d: ((d / "manifest.json").stat().st_mtime_ns, d.name), reverse=True)


_DAY = re.compile(r"^(\d{4})-?(\d{2})-?(\d{2})")


def _day(text: Optional[str]) -> Optional[str]:
    """"20260717" / "2026-07-15T23:21:10Z" -> "2026-07-17" / "2026-07-15"; anything else is not a date (None)."""
    m = _DAY.match((text or "").strip())
    return f"{m.group(1)}-{m.group(2)}-{m.group(3)}" if m else None


def _pmtiles_osm_day(archive: Path) -> Optional[str]:
    """The OpenStreetMap data a Protomaps build was cut from (`planetiler:osm:osmosisreplicationtime` in the archive's
    metadata — PMTiles v3: the header names the metadata's offset, length and compression). Reads the header and the
    metadata only; anything that is not a v3 archive, or states no replication time, is no date."""
    import gzip
    import json
    import struct
    if not archive.exists():
        return None
    with archive.open("rb") as f:
        h = f.read(127)
        if len(h) < 127 or h[:7] != b"PMTiles" or h[7] != 3:
            return None
        offset, length = struct.unpack("<QQ", h[24:40])
        f.seek(offset)
        raw = f.read(length)
    try:
        meta = json.loads(gzip.decompress(raw) if h[97] == 2 else raw)
    except (OSError, ValueError):
        return None
    return _day(meta.get("planetiler:osm:osmosisreplicationtime")) if isinstance(meta, dict) else None


def _dfo_day(rules_dir: Path) -> Optional[str]:
    """The newest "Date modified" DFO prints on the region salmon pages the release's federal rules were parsed from
    (`<dfo_salmon>/rules/region-*.json` `date_modified`); a page that states none is skipped."""
    import json
    days = []
    for p in sorted(Path(rules_dir).glob("region-*.json")) if Path(rules_dir).is_dir() else []:
        d = _day(json.loads(p.read_text(encoding="utf-8")).get("date_modified"))
        if d:
            days.append(d)
    return max(days) if days else None


def sources_block(data_dir, *, synopsis_title: str, dfo_rules) -> dict:
    """`sources`: each source's last update, READ FROM THE INPUTS, never the clock of this run (AGENTS 19: two runs on
    the same inputs write the same bytes). A source whose inputs record no date is null, and the app says it is not
    recorded rather than guessing.

      synopsis   the printed edition (its title; the repo PDF carries no date of its own)
      dfo        the newest "Date modified" on the DFO region salmon pages the federal rules were parsed from
      fwa        the FWA publication the streams layer is from (`fwa/fwa.source.json`, written by the fetch:
                 `pipeline.common.source_dates`) — never the day the layer was written into the GeoPackage
                 (`gpkg_contents.last_change`, T561: it showed a 2024 FWA as 2026 and hid the app's stale notice)
      basemap    the OpenStreetMap replication the Protomaps basemap was cut from (`protomaps/basemap.pmtiles` metadata)
      hydat      the HYDAT release the gauges' record years (the climatology) were built from (`eccc/hydat.release`)
    """
    d = Path(data_dir)
    hydat = SOURCE.under(d).hydat_release
    return {"synopsis": {"title": synopsis_title, "date": None},
            "dfo": {"date": _dfo_day(Path(dfo_rules))},
            "fwa": {"date": source_dates.day(SOURCE.under(d).fwa, "streams")},
            "basemap": {"date": _pmtiles_osm_day(SOURCE.under(d).basemap)},
            "hydat": {"date": _day(hydat.read_text()) if hydat.exists() else None}}


def narrowed(compatible) -> Optional[List[str]]:
    """(T1276) `tiles.compatible` when it names exact tile ids, None when it is the one sid-space wildcard (the
    default, `manifest`): only a narrowed list is part of the release id."""
    c = list(compatible or ())
    return None if not c or (len(c) == 1 and c[0].endswith(".*")) else c


def tiles_compatible(handles16: str, current: str, proven: frozenset, published=None) -> Optional[List[str]]:
    """(T1276) Which tile builds a release proved against `proven` (the pieces its bundle checked, `bundle.calm.check`)
    may pair with: None (the wildcard) when every build of this sid space a published release named hides nothing else,
    else the exact ids that do, `current` first. (T1462, owner 2026-12-07 "Published releases") The builds and what each
    hides come ONLY from the committed record (`published_tiles.load`; `published` for a test), never from the release
    root's folders: the same id on any machine, blind to an extra, unpublished or deleted local folder. A build recorded
    with no hidden set (released before T1276) proves nothing."""
    from pipeline.deliver.release import published_tiles as PT
    builds = PT.load() if published is None else published
    ok, bad = [current], []
    for name in sorted(k for k in builds if k.startswith(handles16 + ".") and k != current):
        hidden = builds[name]
        (ok if hidden is not None and hidden <= proven else bad).append(name)
    return ok if bad else None


def codec_key(archive: Path) -> dict:
    """(T1445) `{"codec": "zstd"}` for a zstd archive, `{}` for gzip: the tile-format guard (`zstd_encode.check`) runs here
    too, so a manifest never names an archive the app's readers refuse (no dictionary, wrong id, a tile the dictionary
    cannot decode). Gzip carries no key, so every release cut before zstd keeps its id (`rebase.said_of`); the release
    gate (`app_gate`) reads the key and holds a zstd release to `zstd_encode.MIN_APP`."""
    from pipeline.deliver.tiles import zstd_encode as Z
    c = Z.check(archive)
    return {} if c == "gzip" else {"codec": c}


def tiles_block(release_root, handles16: str, tiles_meta) -> Optional[dict]:
    """`tiles.current/assets/mask` from the tile set the PROMOTED tiles are, or None (unstamped or not built yet); and
    `compatible` when it must name exact tile builds (T1276, `tiles_compatible`).

    Which set is current is what `tiles_meta` (data/generated/tiles/atlas.meta.json) says it is, never "the last folder
    by name": the build half of a version is a hash, so name order is arbitrary. A stamped version from another sid
    space, or one whose release folder is missing, is refused — the release would otherwise name tiles the app cannot
    pair or cannot fetch.
    """
    import hashlib
    import json
    from pathlib import Path
    meta = Path(tiles_meta)
    if not meta.exists():
        return None
    version = json.loads(meta.read_text()).get("tile_version")
    if not version:
        return None
    v = Path(release_root) / "tiles" / version
    # (T1446) KEYED TILES: their ids are tile keys, and their folder's `tile-keys` maps them to THIS release's handles.
    # The tile version's prefix is that file's digest, so the pair stays exact: tiles <-> tile-keys <-> data.
    from pipeline.common import tile_keys as TK
    space = TK.check_release_file(v / TK.BIN, handles16, version) if (v / TK.BIN).exists() else handles16
    if not version.startswith(space + "."):
        raise SystemExit(f"release: the promoted tiles are {version}, not this sid space ({space}.*)")
    if not (v / f"atlas-{version}.pmtiles").exists():
        raise SystemExit(f"release: the promoted tiles are {version} but {v} holds no atlas — "
                         "run the tile step's release copy (python -m pipeline.deliver.tiles) first")

    def entry(p: Path) -> dict:
        return {"url": f"tiles/{v.name}/{p.relative_to(v)}", "bytes": p.stat().st_size,
                "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
    out = {"current": {"id": v.name, **entry(v / f"atlas-{v.name}.pmtiles"), **codec_key(v / f"atlas-{v.name}.pmtiles")},
           "mask": entry(v / "bc_outside.geojson")}
    # (T1276) the pieces the bundle proved are the ones the tiles beside `tiles_meta` hide (the build reads that set)
    from pipeline.deliver.bundle.calm import load as calm_of
    from pipeline.deliver.tiles.calm import read_record
    proven = frozenset(p for p, _r, _z in calm_of(meta.parent)[0])
    kept = read_record(v)
    if kept is not None and kept != proven:
        raise SystemExit(f"release: {v} records other hidden side channels than {meta.parent}/layers holds — the "
                         "promoted tiles are not the build the bundle was proved against; rebuild the tiles")
    narrow = tiles_compatible(space, version, proven)
    if narrow is not None:
        out["compatible"] = narrow
    elif space != handles16:
        out["compatible"] = [f"{space}.*"]              # (T1446) every build of this key table, as for handles
    assets = sorted(v.glob("map-assets-*/assets.json"))
    if assets:
        from pipeline.deliver.tiles.assets import ensure_pack, files_sha256, unpacked_bytes
        a = assets[-1]
        out["assets"] = {"id": a.parent.name, "url": f"tiles/{v.name}/{a.parent.name}/",
                         "files_sha256": files_sha256(a), "pin": json.loads(a.read_text())["pin"],
                         # (T919 c) the same files as ONE download (written here for a tile version released before
                         # it: a new file beside the folder); an app that predates `pack` reads `url` as before
                         "pack": {**entry(ensure_pack(a.parent)), "unpacked": unpacked_bytes(a.parent)}}
    return out


def basemap_block(release_root, basemap_meta) -> dict:
    """`basemap`: `{id, url, bytes, sha256}` of the released basemap (T75). A release WITHOUT one is refused (T416):
    no `basemap.meta.json` beside the tiles used to give `basemap: null`, and a fresh machine then shipped a release
    with no ground at all, silently. Release one first (bootstrap does: it builds it from `data/source/protomaps/basemap.pmtiles`,
    T1383; our build output is never pinned).

    Which basemap is current is what the sidecar the basemap step wrote says (`tiles.basemap.to_release`), never "the
    last folder". Its released copy is hashed again here, so a manifest can never name bytes it does not point at; a
    sidecar naming a folder that is missing or holds other bytes is refused."""
    import json
    from pipeline.deliver.tiles.version import sha256_file
    meta = Path(basemap_meta)
    fix = ("build and release one first: scripts/bootstrap.sh (from protomaps/basemap.pmtiles), or "
           "python -m pipeline.deliver.tiles.basemap --out <tiles>/basemap.pmtiles")
    if not meta.exists():
        raise SystemExit(f"release: no released basemap ({meta} is missing) — a release must name its ground; {fix}")
    m = json.loads(meta.read_text())
    vid = m.get("basemap_version")
    if not vid:
        raise SystemExit(f"release: {meta} names no basemap_version — {fix}")
    p = Path(release_root) / "basemap" / vid / f"{vid}.pmtiles"
    if not p.exists():
        raise SystemExit(f"release: the basemap is {vid} but {p} is missing — "
                         "python -m pipeline.deliver.tiles.basemap --release-only")
    sha = sha256_file(p)
    if sha != m.get("sha256") or p.stat().st_size != m.get("bytes"):
        raise SystemExit(f"release: {p} is not the basemap {meta} describes — re-run the basemap release")
    return {"id": vid, "url": f"basemap/{vid}/{vid}.pmtiles", "bytes": p.stat().st_size, "sha256": sha, **codec_key(p)}
