"""T1333 STEP 1: COPY EACH LAYER OUT OF THE OLD ONE-FILE GEOPACKAGES into its own file of the new layout, unchanged.

    scripts/heavy.sh split 30 -- .venv/bin/python -m pipeline.tools.split_source_gpkg          # every layer
    .venv/bin/python -m pipeline.tools.split_source_gpkg --only wildlife_management_units   # one (small) layer

The same features, so the readers can move file by file and prove parity against the live atlas (built from the old
files): GDAL makes each empty layer and SQLite copies its rows and spatial index as stored (`copy_layer`: never the
whole layer in memory, streams is 7 GB), then each is proved IDENTICAL to its source, row by row (every column, the
geometry blob included, in FID order; `table_digest`), column by column (`pragma table_info`) and in its spatial
index. A layer that is not identical fails the run and its
file is not put in place. Each new file is written to `<stem>.partial.gpkg` and renamed only once every one of its layers is
proved, so a stopped run leaves nothing half-made in the layout.

Each layer's source day, basis and rows are carried from the old sidecar (`<old>.source.json`) under its new name,
with the file's licence (`data/fetch_data.py` `datasets()`); a layer the old sidecar never dated (fish_obstacles, the
tidal boundary: `UNDATED`) is dated by its gpkg `last_change` (the day in B.C.), the basis saying so, as T561 recorded
the rest on 2026-11-10; any other layer without a day stops the copy.

A ONE-OFF: deleted with the old files in step 5. A refresh after this is the normal fetch (`data/fetch_data.py`).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
import sys
from pathlib import Path

from pipeline.common import source_dates
from pipeline.common.curated import SOURCE

#: (old file, old layer, new layer): every layer the readers use, under its new name (`SOURCE_LAYERS`). The four dead
#: layers (forest_service_roads, water_access_points, land_parcels_private, osm_admin_boundaries) are not here: the
#: owner's "remove all the stale data" (2026-11-30), deleted with the old file, never moved.
RENAMES = {
    "fwa_gpkg": [("streams", "streams"), ("lakes", "lakes"), ("wetlands", "wetlands"),
                 ("manmade", "manmade_waterbodies"), ("watersheds", "named_watersheds"),
                 ("watershed_groups", "watershed_groups"), ("parks_bc", "provincial_parks"),
                 ("parks_nat", "national_parks"), ("historic_sites", "historic_sites"),
                 ("wma", "wildlife_management_areas"), ("wmu", "wildlife_management_units"),
                 ("bathymetry_polygons", "bathymetry_sheet_footprints"), ("pfma_areas", "fishery_management_areas"),
                 ("aboriginal_lands", "aboriginal_lands"), ("land_access", "restricted_access_areas"),
                 ("waterfalls", "waterfalls"), ("land_parcels_crown", "parcels_by_owner_type"),
                 ("tidal_boundary", "tidal_boundary")],
    "coast_gpkg": [("rivers", "river_polygons"), ("land", "assessment_watersheds")],
    "fish_obstacles": [("fiss", "fiss_obstacles"), ("dams", "dams"), ("pscis", "pscis_crossings")],
}

#: (T1332) layers fetched straight into their own file by `data/fetch_data.py`: never a layer of an old file, so
#: nothing to copy. With RENAMES' targets they make up `SOURCE_LAYERS`, so a forgotten rename still fails the test.
#: (T218, in T1296) `lake_depth_slices` likewise: never a layer of the one-file gpkg.
FETCHED_INTO_THE_LAYOUT = frozenset({"fish_observations", "fwa_obstructions", "lake_surveys", "rec_sites",
                                     "lake_depth_slices"})


def _old(field: str) -> Path:
    # the obstacles file was never a named source file (it is replaced by three, `bc/`): its one old spelling
    return SOURCE / "fish_obstacles" / "fish_obstacles.gpkg" if field == "fish_obstacles" else getattr(SOURCE, field)


def _ro(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"file:{path}?mode=ro", uri=True)


def table_digest(db: sqlite3.Connection, table: str) -> tuple[int, str]:
    """(rows, sha256 over every row in FID order, every column's value as SQLite holds it)."""
    fid = next(c[1] for c in db.execute(f'pragma table_info("{table}")') if c[5])
    h, n = hashlib.sha256(), 0
    for row in db.execute(f'SELECT * FROM "{table}" ORDER BY "{fid}"'):
        h.update(repr(row).encode())
        n += 1
    return n, h.hexdigest()


def _columns(db: sqlite3.Connection, table: str) -> list:
    return [c[1:] for c in db.execute(f'pragma table_info("{table}")')]


def _geom_column(db: sqlite3.Connection, schema: str, table: str) -> str:
    return db.execute(f"SELECT column_name FROM {schema}.gpkg_geometry_columns WHERE table_name = ?",
                      (table,)).fetchone()[0]


def copy_layer(src: Path, layer: str, dest: Path, new: str) -> None:
    """`layer` of `src` into `dest` as `new`, BYTE FOR BYTE. GDAL makes the empty layer (its schema, the GeoPackage
    metadata, the spatial index and its triggers: the same columns, `prove` checks); SQLite copies the rows and the
    spatial index's rows as they are stored. GDAL's own row copy is not exact: its Arrow path writes a datetime with a
    `Z` it never had (`1982-03-22T00:00:00` -> `...Z`, the sheet footprints' DRAFT_DATE, 2026-11-30)."""
    import pyogrio.raw as raw

    with raw.open_arrow(src, layer=layer, where="1 = 0", return_fids=True, use_pyarrow=True) as (meta, reader):
        if meta["fid_column"] != "fid":
            raise SystemExit(f"{src} {layer}: its FID column is {meta['fid_column']!r}, not 'fid'")
        raw.write_arrow(reader, dest, layer=new, driver="GPKG", geometry_name=meta["geometry_name"],
                        geometry_type=meta["geometry_type"], crs=meta["crs"], append=dest.exists(),
                        layer_options={"FID": "fid"}, FID="fid")
    db = sqlite3.connect(f"file:{dest}", uri=True)
    try:
        db.execute(f"ATTACH DATABASE 'file:{src.resolve()}?mode=ro' AS old")
        if db.execute(f'SELECT count(*) FROM main."{new}"').fetchone()[0]:
            raise SystemExit(f"{dest} {new}: GDAL wrote rows into what was to be an empty layer")
        g, og = _geom_column(db, "main", new), _geom_column(db, "old", layer)
        # the spatial index's triggers call SpatiaLite functions this SQLite lacks: set aside, rows copied, restored
        triggers = db.execute("SELECT name, sql FROM main.sqlite_master WHERE type = 'trigger' AND tbl_name = ?",
                              (new,)).fetchall()
        for name, _sql in triggers:
            db.execute(f'DROP TRIGGER main."{name}"')
        db.execute(f'INSERT INTO main."{new}" SELECT * FROM old."{layer}"')
        db.execute(f'INSERT INTO main."rtree_{new}_{g}" SELECT * FROM old."rtree_{layer}_{og}"')
        for _name, sql in triggers:
            db.execute(sql)
        extent = db.execute("SELECT min_x, min_y, max_x, max_y FROM old.gpkg_contents WHERE table_name = ?",
                            (layer,)).fetchone()
        db.execute("UPDATE main.gpkg_contents SET min_x = ?, min_y = ?, max_x = ?, max_y = ? WHERE table_name = ?",
                   (*extent, new))
        db.execute(f'UPDATE main.gpkg_ogr_contents SET feature_count = (SELECT count(*) FROM main."{new}") '
                   f'WHERE table_name = ?', (new,))
        db.commit()
        db.execute("DETACH DATABASE old")
    finally:
        db.close()


def _metadata(db: sqlite3.Connection, table: str) -> dict:
    """What GDAL reads about a layer beside its rows, the layer's own name taken out: its geometry column (type, srs,
    z, m), its spatial reference's definition, its extent and srs in gpkg_contents, its feature count, its extensions,
    and its triggers' SQL."""
    def strip(text):
        return None if text is None else text.replace(table, "<layer>")
    gc = db.execute("SELECT column_name, geometry_type_name, srs_id, z, m FROM gpkg_geometry_columns "
                    "WHERE table_name = ?", (table,)).fetchone()
    return {
        "geometry_column": gc,
        "srs": db.execute("SELECT organization, organization_coordsys_id, definition FROM gpkg_spatial_ref_sys "
                          "WHERE srs_id = ?", (gc[2],)).fetchone(),
        "contents": db.execute("SELECT data_type, min_x, min_y, max_x, max_y, srs_id FROM gpkg_contents "
                               "WHERE table_name = ?", (table,)).fetchone(),
        "feature_count": db.execute("SELECT feature_count FROM gpkg_ogr_contents WHERE table_name = ?",
                                    (table,)).fetchone(),
        "extensions": sorted((strip(c), e, d) for c, e, d in db.execute(
            "SELECT column_name, extension_name, definition FROM gpkg_extensions WHERE table_name = ?", (table,))),
        "triggers": sorted(strip(r[0]) for r in db.execute(
            "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?", (table,))),
    }


def prove(src: Path, layer: str, dest: Path, new: str) -> int:
    """Raise unless `dest`'s `new` is `src`'s `layer`: the same columns, rows, spatial index and metadata
    (`_metadata`). Its row count."""
    with _ro(src) as a, _ro(dest) as b:
        if _columns(a, layer) != _columns(b, new):
            raise SystemExit(f"{dest} {new}: columns differ from {src} {layer}:\n  {_columns(a, layer)}\n  "
                             f"{_columns(b, new)}")
        was, now = table_digest(a, layer), table_digest(b, new)
        if was != now:
            raise SystemExit(f"{dest} {new}: not identical to {src} {layer} (rows, sha256 {was} -> {now})")
        ia = a.execute(f'SELECT * FROM "rtree_{layer}_{_geom_column(a, "main", layer)}" ORDER BY id')
        ib = b.execute(f'SELECT * FROM "rtree_{new}_{_geom_column(b, "main", new)}" ORDER BY id')
        if any(x != y for x, y in zip(ia, ib)) or next(ia, None) is not None or next(ib, None) is not None:
            raise SystemExit(f"{dest} {new}: its spatial index differs from {src} {layer}'s")
        ma, mb = _metadata(a, layer), _metadata(b, new)
        if ma != mb:
            raise SystemExit(f"{dest} {new}: its metadata differs from {src} {layer}'s: "
                             f"{sorted(k for k in ma if ma[k] != mb[k])}")
    return now[0]


#: the layers no sidecar ever dated (the obstacles file had none; the tidal copy states no day): dated by the day
#: they were written. Any other layer without a day stops the copy, never re-dated by its file.
UNDATED = {("fish_obstacles", "fiss"), ("fish_obstacles", "dams"), ("fish_obstacles", "pscis"),
           ("fwa_gpkg", "tidal_boundary")}


def _last_change(path: Path, layer: str) -> str:
    """The day (in B.C.) GDAL last wrote `layer`: gpkg_contents.last_change is UTC."""
    import datetime
    from zoneinfo import ZoneInfo
    with _ro(path) as db:
        stamp = db.execute("SELECT last_change FROM gpkg_contents WHERE table_name = ?", (layer,)).fetchone()[0]
    utc = datetime.datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    return utc.astimezone(ZoneInfo("America/Vancouver")).date().isoformat()


def day_of(field: str, src: Path, old: str, rows: int) -> dict:
    """The day, basis and rows a layer carries into its new file: its old sidecar's, or (an `UNDATED` layer) the day
    it was written, said as such. A missing day or count anywhere else, or a count that is not the file's, stops."""
    rec = (source_dates.read(src) or {}).get(old)
    if rec is None:
        if (field, old) not in UNDATED:
            raise SystemExit(f"{source_dates.sidecar(src)} dates no {old!r}: only {sorted(UNDATED)} may go undated")
        return {"date": _last_change(src, old),
                "basis": f"not dated at fetch; the day (B.C.) it was written into {src.name} (gpkg last_change), "
                         f"recorded by T1333's split"}
    if rec.get("rows") != rows:
        raise SystemExit(f"{src} {old}: its sidecar counts {rec.get('rows')} rows, the file holds {rows:,}")
    return rec


def split(only: set[str] | None = None) -> list[str]:
    """Copy and prove every layer (or `only` these new names); put each file in place. The lines it reports."""
    from data.fetch_data import datasets

    entries = datasets()
    plan: dict[Path, list] = {}
    for field, moves in RENAMES.items():
        for old, new in moves:
            if only is None or new in only:
                plan.setdefault(Path(entries[new]["dest"]), []).append((field, _old(field), old, new))
    if only and (unknown := only - {n for moves in plan.values() for _f, _s, _o, n in moves}):
        raise SystemExit(f"--only: no layer {', '.join(sorted(unknown))}")
    out = []
    for dest, moves in sorted(plan.items()):
        if dest.exists() or source_dates.sidecar(dest).exists():
            raise SystemExit(f"{dest} or its sidecar exists: this copies into an empty layout only (delete both to "
                             f"copy again)")
        licences = {json.dumps(entries[n]["licence"], sort_keys=True) for _f, _s, _o, n in moves}
        if len(licences) != 1:
            raise SystemExit(f"{dest}: its layers name {len(licences)} licences; a file holds one")
        part = dest.with_name(dest.stem + ".partial.gpkg")
        part.unlink(missing_ok=True)
        source_dates.sidecar(part).unlink(missing_ok=True)
        part.parent.mkdir(parents=True, exist_ok=True)
        for field, src, old, new in moves:
            if not src.is_file():
                raise SystemExit(f"{src} is missing: `python -m pipeline.tools.source_pins fetch` restores it")
            copy_layer(src, old, part, new)
            rows = prove(src, old, part, new)
            rec = day_of(field, src, old, rows)
            source_dates.record(part, new, rec["date"], rec["basis"], rows=rows, licence=entries[new]["licence"])
            out.append(f"{old} -> {dest.relative_to(SOURCE._dir())}:{new}  {rows:,} rows identical")
        # the sidecar first: a file in place always has its record (a stop between leaves a sidecar the next run refuses)
        source_dates.sidecar(part).rename(source_dates.sidecar(dest))
        part.rename(dest)
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", nargs="+", help="new layer names (SOURCE_LAYERS) to copy; default every one")
    args = ap.parse_args(argv)
    for line in split(set(args.only) if args.only else None):
        print(line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
