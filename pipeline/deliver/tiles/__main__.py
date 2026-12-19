from __future__ import annotations

import argparse
import time
from pathlib import Path

from pipeline.deliver.tiles import export, ladder, tippe
from pipeline.common.curated import CURATED, GENERATED, ROOTS, SOURCE


def no_archive_refusals(out_dir: Path, no_release: bool, tiles_only: bool) -> list[str]:
    """Why `--no-archive` cannot run here ([] = it can). The live tiles directory pairs its atlas.meta.json with the
    atlas.pmtiles the app reads, so a sidecar naming no version must never land there; and a set with no archive has
    nothing to release or to cut tiles from."""
    out = []
    if Path(out_dir).resolve() == Path(GENERATED.tiles).resolve():
        out.append(f"{out_dir} is the live tiles directory (scratch only)")
    if not no_release:
        out.append("give --no-release too (there is no archive to release)")
    if tiles_only:
        out.append("--tiles-only builds an archive; it cannot be combined")
    return out


def placed_home(out_dir: Path) -> Path:
    """(T1268) Where this tiles build keeps its placed depth lines (`pipeline.bathymetry.placed_contours`): the live
    `GENERATED.bathymetry/placed` ONLY for the live tiles directory; any other `--out` (a `--side` build, a scratch
    build) keeps its own under `<out>/placed`, so a side build never writes live data (AGENTS 17)."""
    from pipeline.bathymetry import placed_contours
    if Path(out_dir).resolve() == Path(GENERATED.tiles).resolve():
        return placed_contours.out_dir()
    return Path(out_dir) / "placed"


def parser() -> argparse.ArgumentParser:
    """The tile step's flags; every input defaults to the live one (`test_mini_deliver_inputs.py` pins that)."""
    ap = argparse.ArgumentParser(prog="python -m pipeline.deliver.tiles")
    ap.add_argument("--build", default=str(GENERATED.build()),
                    help="a completed build dir (graph.pkl, geometries.pkl, registry.json)")
    ap.add_argument("--source", default=None, metavar="DIR",
                    help="(T1333) the source tree every fetched layer is read from: the admin areas, the units, the "
                         "parcels, the watershed groups, the tidal polygon, the fish obstacles (default: the "
                         "configured source root)")
    ap.add_argument("--reaches", type=Path, default=None,
                    help="(T1241) the reach run the side channels bound like their river are cut from "
                         "(`tiles/calm.py`; default: generated.reaches/<the build's name>, the run the build makes)")
    ap.add_argument("--out", default=str(GENERATED.tiles))
    ap.add_argument("--minzoom", type=int, default=4)
    ap.add_argument("--maxzoom", type=int, default=ladder.MAX_ZOOM,
                    help="the archive's deepest zoom (T85: 13; the app overzooms it to z18)")
    ap.add_argument("--limit", type=int, default=None,
                    help="only the first N sections — for a fast smoke test")
    ap.add_argument("--skip-water", action="store_true")
    ap.add_argument("--geojson-only", action="store_true",
                    help="write the layer files but do not run tippecanoe")
    ap.add_argument("--tiles-only", action="store_true",
                    help="run tippecanoe over the layer files ALREADY in --out/layers and "
                         "skip the export. For changes to the tippecanoe invocation, where "
                         "re-deriving the same geometry is ~40 min of wasted work.")
    ap.add_argument("--obstacles-only", action="store_true",
                    help="(T173) write ONLY layers/obstacle.geojsonl (the fish obstacles, from the --source tree) "
                         "and stop; `--tiles-only` then builds it into the atlas")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--release-root", type=Path, default=ROOTS.release,
                    help="where the released tile folder goes: <root>/tiles/<version>/ (default: data/release)")
    ap.add_argument("--bundle", type=Path, default=GENERATED.bundle / "bundle.sqlite",
                    help="the bundle the finished tiles are checked against (default: the live one)")
    ap.add_argument("--retrain-dictionary", action="store_true",
                    help="(T1445) train a NEW zstd dictionary instead of reusing the release before's: every tile's bytes "
                         "change, so no atlas patch (T1447) applies to the next update: a full download")
    ap.add_argument("--no-release", action="store_true",
                    help="stamp the version but do not copy into data/release/tiles/<version>/ (a scratch build)")
    ap.add_argument("--no-archive", action="store_true",
                    help="(T667 slice 8, the mini release) write the layer files and an atlas.meta.json that names NO "
                         "tile version, and run no tippecanoe: a tile set a bundle can be measured against (access, "
                         "T54) that no app can draw. Needs --no-release; refused for the live tiles directory")
    ap.add_argument("--keys-parent", default="auto", metavar="auto|none|DIR|FILE",
                    help="(T1446) the key table this build extends (`common/tile_keys.py`). auto (default): the tiles "
                         "promoted in data/generated/tiles when --out is in data/generated (a live or side build), "
                         "else those already in --out; none: a first table (key == handle); DIR: a tiles dir whose "
                         "atlas.meta.json names its tiles; FILE: a tile_keys.txt[.gz] or section_handles.txt")
    ap.add_argument("--write-contract", action="store_true",
                    help="regenerate pipeline/deliver/tiles/tile-contract.json and stop. The app's "
                         "style is checked against it, so a layer rename cannot silently "
                         "stop drawing.")
    return ap


def main() -> None:
    a = parser().parse_args()

    if a.write_contract:
        import json as _json
        from pipeline.deliver.tiles.layers import contract
        p = Path(__file__).with_name("tile-contract.json")
        p.write_text(_json.dumps(contract(), indent=2) + "\n")
        print(f"wrote {p}")
        return

    build_dir, out_dir = Path(a.build), Path(a.out)
    if a.no_archive:
        no_archive_problems = no_archive_refusals(out_dir, a.no_release, a.tiles_only)
        if no_archive_problems:
            raise SystemExit("--no-archive: " + "; ".join(no_archive_problems))
    layer_dir = out_dir / "layers"
    layer_dir.mkdir(parents=True, exist_ok=True)
    if a.obstacles_only:
        from pipeline.deliver.tiles.obstacles import export_obstacles
        print(f"obstacles -> {layer_dir}: {export_obstacles(layer_dir, a.source)}")
        return
    if not a.no_archive:
        tippe.check()                   # fail before an hour of work, not after (--no-archive runs no tippecanoe)
    if not a.no_release:
        from pipeline.deliver.tiles import assets
        assets.fetch()                  # the glyphs + sprites the release folder needs (cached; P18)

    t0 = time.time()
    if a.tiles_only:
        # The layer files are the export's whole output and nothing here changes them, so a
        # tippecanoe-side change can be validated against the ones already on disk.
        if not any(layer_dir.glob("*.geojsonl")):
            raise SystemExit(f"--tiles-only: no layer files in {layer_dir}. "
                             "Run without it once to export them.")
        # (T299) derived from the stream layer file alone, so it is derived again here
        print(f"  stream_name    {export.export_stream_names(layer_dir)['stream_name']:>9,}")
        # (T1210) and the lake names, from the lake layer file alone
        print(f"  lake_name      {export.export_lake_names(layer_dir)['lake_name']:>9,}")
        # (T1394) and the area labels, from their polygon layer files alone
        print("  area labels    " + ", ".join(f"{k} {v:,}" for k, v in export.export_area_labels(layer_dir).items()))
        out = tippe.build(layer_dir, out_dir / "atlas.pmtiles",
                          minzoom=a.minzoom, maxzoom=a.maxzoom, verbose=a.verbose,
                          keys=_tile_keys(build_dir, out_dir, a.keys_parent, a.release_root))
        print(f"\n{out}  {out.stat().st_size / 1e6:,.1f} MB   "
              f"tiles took {time.time() - t0:,.0f}s")
        _version_and_release(build_dir, out_dir, out, a.no_release, a.release_root, a.retrain_dictionary)
        return

    counts: dict[str, int] = {}
    print("admin geography")
    counts |= export.export_admin(layer_dir, source=a.source)
    # (T1268) the frozen depth placings' lines only; the placed set lives beside THIS build's tiles (`placed_home`)
    counts |= export.export_contours(layer_dir, build_dir, placed=placed_home(out_dir))
    # THE FIELD, for the zooms where a river is a hairline — see tiles/basins.py. Grouped
    # with admin geography rather than with water because it is neither: it is the ground a
    # reading is a claim about, and it draws only below the zoom the rivers take over at.
    from pipeline.deliver.tiles.basins import export_basins
    counts |= export_basins(layer_dir, source=a.source)
    # (T173) the fish obstacles: their three fetched layers, a file each (`tiles/obstacles.py`)
    from pipeline.deliver.tiles.obstacles import export_obstacles
    counts |= export_obstacles(layer_dir, a.source)
    if not a.skip_water:
        print("water")
        # T166: the pieces below the tidal boundaries come off the map; the tidal area is drawn instead
        from pipeline.deliver.tiles import tidal as _tidal
        pieces = _tidal.tidal_pieces(build_dir)
        print(f"  tidal pieces   {len(pieces):>9,}  (below the atlas's tidal boundaries, not drawn)")
        tgeoms: list = []
        route_zooms: dict[str, int | None] = {}
        reaches = a.reaches if a.reaches is not None else Path(GENERATED.reaches) / build_dir.name
        counts |= export.export_streams(build_dir, layer_dir, reaches=reaches, limit=a.limit, tidal=pieces,
                                        tidal_geoms=tgeoms, route_zooms=route_zooms)
        counts |= export.export_stream_names(layer_dir)
        counts |= export.export_waterbodies(build_dir, layer_dir, route_zooms=route_zooms, tidal=pieces,
                                            tidal_geoms=tgeoms)
        counts |= export.export_lake_names(layer_dir)             # (T1210) from the lake layer file just written
        # (T1024) every stream polygon's `lz` against the stream layer AS WRITTEN (no third case)
        from pipeline.deliver.tiles.stream_polygon_lines import check as _check_lz
        print(f"  stream polygons {_check_lz(layer_dir):>8,}  (each `lz` its line's first zoom, or no line, T1024)")
        counts |= _tidal.export_tidal(layer_dir, tgeoms, source=a.source)
    counts |= export.export_area_labels(layer_dir)               # (T1394) from the lake, park and tidal files just written

    print(f"\nfeatures: {sum(counts.values()):,}")
    for k in sorted(counts):                    # (T1268) a size line per layer: its features and its layer file
        f = layer_dir / f"{k}.geojsonl"
        mb = f"{f.stat().st_size / 1e6:>9,.1f} MB" if f.exists() else ""
        print(f"  {k:<16} {counts[k]:>9,}{mb}")
    print(f"export took {time.time() - t0:,.0f}s")

    if a.no_archive:
        _write_sidecar(build_dir, out_dir, None)
        print(f"layers in {layer_dir}; no archive (--no-archive)")
        return
    if a.geojson_only:
        print(f"layers in {layer_dir}")
        return
    out = tippe.build(layer_dir, out_dir / "atlas.pmtiles",
                      minzoom=a.minzoom, maxzoom=a.maxzoom, verbose=a.verbose,
                      keys=_tile_keys(build_dir, out_dir, a.keys_parent, a.release_root))
    mb = out.stat().st_size / 1e6
    print(f"\n{out}  {mb:,.1f} MB   total {time.time() - t0:,.0f}s")
    _version_and_release(build_dir, out_dir, out, a.no_release, a.release_root, a.retrain_dictionary)
    _check_vintage(out_dir, a.bundle)


def keys_parent(spec: str, out_dir: Path, release_root: Path):
    """(T1446) The parent key table `--keys-parent` names: (table, digest) or None (a first table)."""
    from pipeline.common import tile_keys as TK
    if spec == "none":
        return None
    if spec == "auto":
        gen = Path(GENERATED.tiles).resolve().parent
        inside = Path(out_dir).resolve().is_relative_to(gen)
        d = Path(GENERATED.tiles) if inside else Path(out_dir)
    else:
        d = Path(spec)
    if d.is_file():
        table = TK.read_table(d)
        return table, TK.table_digest(table)
    builds = sorted(p for p in Path(GENERATED.atlas.builds).glob("*") if p.is_dir())
    return TK.parent_of_tiles(d, release_root, builds)


def _tile_keys(build_dir: Path, out_dir: Path, spec: str, release_root: Path) -> dict[int, int]:
    """(T1446) Write the key table + `tile-keys` into `out_dir` (read from the parent BEFORE anything is replaced) and
    return the {handle: key} map the archive's ids are written with."""
    from pipeline.common import tile_keys as TK
    return TK.prepare(build_dir, out_dir, keys_parent(spec, out_dir, release_root))


def _version_and_release(build_dir: Path, out_dir: Path, archive: Path, no_release: bool,
                         release_root: Path = ROOTS.release, retrain_dictionary: bool = False) -> None:
    """P18: stamp the tile version into the archive, write the sidecar, and copy archive + mask into
    `data/release/tiles/<version>/` (the shipped set). The archive in `out_dir` stays where the dev server reads it.

    (T1445) THE RELEASED ARCHIVE IS ZSTD (`zstd_encode`: tile compression 4, one trained dictionary in its metadata). The
    gzip archive tippecanoe wrote stays at `archive` (the basemap's cut 13 reads it; every dev tool reads it); the zstd
    copy is made beside it in a scratch folder, STAMPED FIRST (its version is the hash of ITS bytes: the encoding is part
    of the version, so a zstd release can never collide with a gzip one of the same tiles), checked by the tile-format
    guard, and only then released. The gzip archive is stamped with the same version, so the sidecar, the dev archive
    and the released one say one id.

    The gzip archive's metadata is NORMALISED FIRST (`V.normalise`: tippecanoe's `-o <real path>` becomes `<out>`), so the
    zstd copy, its hash and the published archive never carry the checkout's path (T305, AGENTS 19).

    THE DICTIONARY IS REUSED, not trained again, when the release before this one has one (`zstd_encode.
    previous_dictionary`): a new dictionary changes every tile's bytes, and an atlas patch (T1447) copies the tiles an old
    archive holds, so a retrained dictionary would turn every update into a full download. `retrain_dictionary`
    (`--retrain-dictionary`) trains a new one on purpose."""
    import tempfile
    from pipeline.atlas.splits.bc_boundary import drawing_copy
    from pipeline.deliver.tiles import version as V
    from pipeline.deliver.tiles import zstd_encode as Z
    from pipeline.common import tile_keys as TK
    keys = TK.read_meta(out_dir)                        # (T1446) written by `_tile_keys` before the archive was cut
    with tempfile.TemporaryDirectory(prefix=".zstd-", dir=out_dir) as t:
        z = Path(t) / "atlas.pmtiles"
        V.normalise(archive)
        old = None if retrain_dictionary else Z.previous_dictionary(Path(release_root), "atlas")
        got = Z.encode(archive, z, dictionary=old)
        print(f"zstd: dictionary {'reused from the release before' if old else 'trained on this build'}")
        print(f"zstd: {got['src_bytes']:,} -> {got['dst_bytes']:,} bytes ({got['tiles']:,} tiles, dictionary "
              f"{got['dictionary_bytes']:,} B, id {got['dictionary_id']})")
        v = V.stamp(z, build_dir, keys)
        V.stamp(archive, build_dir, keys, version=v)
        Z.check(z)
        print(f"tile version {v}")
        _write_sidecar(build_dir, out_dir, v, keys)
        if not no_release:
            from pipeline.deliver.tiles.calm import CALM_FILE
            d = V.to_release(z, v, Path(release_root), drawing_copy(SOURCE), calm=out_dir / "layers" / CALM_FILE,
                             keys_dir=out_dir if keys is not None else None)
            print(f"released: {d}")


def _check_vintage(out_dir: Path, bundle: Path = GENERATED.bundle / "bundle.sqlite") -> None:
    """Does the bundle that SHIPS still match the tiles just built?

    Not the bundle someone happens to be building — the one at the canonical path, because
    that is the one an app opens. A tile rebuild is exactly when the pair diverges, and the
    last time it did nobody found out until the map went grey.
    """
    from pipeline.common.vintage import report

    ok, msg = report(out_dir, Path(bundle))
    print(msg)
    if not ok:
        print("      Rebuild the bundle against this atlas:\n"
              "          PYTHONPATH=\"$PWD\" .venv/bin/python -m pipeline.deliver.bundle "
              "--build <this build>")


def _write_sidecar(build_dir: Path, out_dir: Path, tile_version: str, keys: dict | None = None) -> None:
    """`atlas.meta.json` — the vintage the bundle has to match.

    A SEPARATE FILE AND NOT PMTILES METADATA, because the app has to read it on both
    platforms: the web map goes through the `pmtiles` protocol and the device map through
    the phone's map engine, and only one of those gives a page access to the archive header.
    A 100-byte JSON file next to the archive is readable by both with no library at all.
    """
    import json

    from pipeline.common.section_handles import digest_for, registry_digest_for

    meta = {"section_handles": digest_for(build_dir), "build": build_dir.name,
            "registry": registry_digest_for(build_dir)}     # P2: names and kinds too (informational, P18)
    if tile_version is not None:                            # None: --no-archive, a set with no archive to name
        meta["tile_version"] = tile_version                 # P18: also stamped inside the archive
    if keys is not None and tile_version is not None:       # (T1446) the ids are keys: the table, its parent
        meta |= {"tile_keys": keys["tile_keys"], "tile_keys_table": keys["table"], "tile_keys_parent": keys["parent"]}
    # T64: how many sections each layer left out on purpose (`layers/undrawn.json`); the bundle
    # build requires that file whenever this says anything was left out
    from pipeline.deliver.tiles.export import UNDRAWN_FILE
    u = out_dir / "layers" / UNDRAWN_FILE
    if u.exists():
        got = json.loads(u.read_text(encoding="utf-8"))
        meta["undrawn"] = {k: len(v) for k, v in sorted(got.items()) if not k.startswith("$")}
    # (T1241) how many side-channel pieces the tiles first draw later (`layers/calm.json`); the bundle build requires
    # that file whenever this says any were, and proves each against its own answers (`bundle/calm.py`)
    from pipeline.deliver.tiles.calm import CALM_FILE
    c = out_dir / "layers" / CALM_FILE
    if c.exists():
        got = json.loads(c.read_text(encoding="utf-8"))
        meta["calm"] = len(got["pieces"])
        # (T1241 second review) the guard's count: a build with any creek left short is refused, so always 0 here
        if "creeks_short" not in got:
            raise SystemExit(f"tiles: {c} has no `creeks_short`: it was cut by code from before the T1241 guard "
                             "(no creek left short) — rebuild the tiles: python -m pipeline build --force tiles")
        meta["calm_creeks_short"] = got["creeks_short"]
    p = out_dir / "atlas.meta.json"
    p.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(f"{p}  {meta}")


if __name__ == "__main__":
    main()
