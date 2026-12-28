"""Reading the fetched source layers — the one door to the Freshwater Atlas and the other provincial geometry.

WAS `data/data_extractor.py`, v1-era code living in the DATA folder. `data/` now holds
source, curated and generated data and no code at all; this is the pipeline's, and every
real caller is under `atlas/` — the graph builder, the blk chains, the boundary, the
added-streams minting.

(T1333) THE ACCESSOR READS A SOURCE TREE, never one GeoPackage: `SOURCE` (the configured source root) or
`SOURCE.under(dir)` (a `--source DIR` flag, the mini release's scratch world). Each layer is found by its name through
`tree.require(name)` (`pipeline.common.curated.SOURCE_LAYERS`): its own file, in a folder per publisher and licence.
A missing file or layer raises naming the fetch; there is no other file to fall back to.

`get_layer(geometry=False)` is the one thing worth knowing: `columns=` narrows the
ATTRIBUTES and says nothing about the shapes, so a caller wanting one key column still
deserialised every polygon in the layer. `wetlands` was read five times that way, at
375,178 polygons a time.
"""

import os
import sqlite3

import geopandas as gpd
import pandas as pd
import pyogrio
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Union

try:
    from tqdm import tqdm
except ImportError:

    def tqdm(x, **kwargs):
        return x


def source_tree(source_dir: Union[str, Path, None] = None):
    """(T1333) The source tree a reader reads: `SOURCE` (the configured source root) when `source_dir` is None, else
    `SOURCE.under(source_dir)` (a `--source DIR` flag)."""
    from pipeline.common.curated import SOURCE
    return SOURCE if source_dir is None else SOURCE.under(Path(source_dir))


def _held(path: Path) -> frozenset:
    """The layers a GeoPackage holds (`gpkg_contents`), opened read-only."""
    db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        return frozenset(r[0] for r in db.execute("SELECT table_name FROM gpkg_contents"))
    finally:
        db.close()


class FWADataAccessor:
    """
    High-performance accessor for the fetched source layers (the FWA and the other provincial geometry).
    Uses 'pyogrio' and 'arrow' for fast spatial and attribute queries.
    """

    def __init__(self, tree) -> None:
        # A SOURCE TREE (T1333), never a path: a caller still handing one file would read its old layer names from it
        if isinstance(tree, (str, bytes, os.PathLike)) and not hasattr(tree, "require"):
            raise TypeError(f"FWADataAccessor takes a source tree (SOURCE, or SOURCE.under(dir)), not a path: {tree!r}")
        self.tree = tree
        self._present: Dict[str, bool] = {}

    def path_of(self, layer_name: str) -> Path:
        """The file `layer_name` is read from (`tree.require`: it must exist and hold the layer)."""
        return self.tree.require(layer_name)[0]

    def has_layer(self, layer_name: str) -> bool:
        """Does `layer_name`'s file hold it (a `SOURCE_LAYERS` name: an unknown one raises)? Its FILE must be there:
        a missing file raises naming its fetch (`tree.require`), never reads as "no such layer" (W46: the one-file gpkg
        was always whole; the split files can go missing one at a time, T1333 2a review)."""
        if layer_name not in self._present:
            path, layer = self.tree.layer(layer_name)
            if not path.is_file():
                self.tree.require(layer_name)                       # raises: the file is missing
            self._present[layer_name] = layer in _held(path)
        return self._present[layer_name]

    @property
    def layer_names(self) -> List[str]:
        """Every `SOURCE_LAYERS` layer whose file is present and holds it: a LISTING of the tree (what a scratch tree
        has). A reader asks `has_layer` (a missing file raises), never this."""
        from pipeline.common.curated import SOURCE_LAYERS
        return [n for n in SOURCE_LAYERS if self.tree.layer(n)[0].is_file() and self.has_layer(n)]

    def list_layers(
        self, with_details: bool = False
    ) -> Union[List[str], Dict[str, str]]:
        """
        Returns available layers.

        Args:
            with_details: If True, returns dict with layer names as keys and
                         geometry types as values. If False, returns list of layer names.

        Returns:
            List of layer names or dict of {layer_name: geometry_type}
        """
        if with_details:
            return {name: dict(pyogrio.list_layers(self.path_of(name)))[name] for name in self.layer_names}
        return self.layer_names

    # ── Column normalization rules ──────────────────────────────────────
    # Applied uniformly by _normalize_columns() so EVERY access path
    # (get_layer, get_attributes, get_features_by_attribute) returns
    # consistent Python types that match pickle metadata keys.

    NUMERIC_ID_COLUMNS = [
        "GNIS_ID",
        "GNIS_ID_1",
        "GNIS_ID_2",
        "WATERBODY_KEY",
        "WATERBODY_POLY_ID",
        "LINEAR_FEATURE_ID",
        "BLUE_LINE_KEY",
        # Admin layer ID fields
        "NATIONAL_PARK_ID",
        "ADMIN_AREA_SID",
        "NAMED_WATERSHED_ID",
        "osm_id",
        # Obstacles (fish-passage) layer id
        "FISH_OBSTACLE_POINT_ID",
    ]

    STRING_COLUMNS = [
        "FWA_WATERSHED_CODE",
        "FEATURE_CODE",
        "EDGE_TYPE",
        # Admin layer fields
        "SITE_ID",  # UUID for historic sites
        "PROTECTED_LANDS_CODE",  # Classification code for parks_bc
        # Name/text columns — arrow-backed reads surface SQL NULL as float NaN
        # (which is truthy in Python), so normalising here to "" is the single
        # source that keeps `x or ""` fallbacks from leaking a literal "nan".
        "GNIS_NAME",
        "GNIS_NAME_1",
        "GNIS_NAME_2",
        "ENGLISH_NAME",
        "PROTECTED_LANDS_NAME",
        "WILDLIFE_MANAGEMENT_AREA_NAME",
        "GAME_MANAGEMENT_ZONE_NAME",
        "COMMON_SITE_NAME",
        "name",
        # Obstacles (fish-passage) layer text fields
        "OBSTACLE_NAME",       # obstacle type ("Falls", "Beaver Dam", ...)
        "OBSTACLE_CODE",
        "GAZETTED_NAME",       # waterbody the obstacle sits on
        "NEW_WATERSHED_CODE",  # Watershed-Atlas 50k code (renamed -> WATERSHED_CODE_50K below)
        "TRIMMED_WATERSHED_CODE",
        "WATERBODY_TYPE",
    ]

    INT_COLUMNS = ["STREAM_ORDER", "STREAM_MAGNITUDE"]

    def _normalize_columns(
        self, df: Union[pd.DataFrame, gpd.GeoDataFrame]
    ) -> Union[pd.DataFrame, gpd.GeoDataFrame]:
        """
        Apply consistent type normalization to all known columns present in *df*.

        - Numeric ID columns → str  (float64 169001887.0 → "169001887", 0/null → "")
        - String columns     → str  (null → "")
        - Integer columns    → int | None
        """
        for col in self.NUMERIC_ID_COLUMNS:
            if col in df.columns:
                df[col] = df[col].apply(
                    lambda x: (
                        "" if pd.isnull(x) or x == 0 or x == "" else str(int(float(x)))
                    )
                )

        for col in self.STRING_COLUMNS:
            if col in df.columns:
                df[col] = df[col].apply(lambda x: "" if pd.isnull(x) else str(x))

        for col in self.INT_COLUMNS:
            if col in df.columns:
                df[col] = df[col].apply(
                    lambda x: None if pd.isnull(x) or x == "" else int(float(x))
                )

        # The obstacles layer's Watershed-Atlas code is the SAME 50k scheme as the streams layer's
        # WATERSHED_CODE_50K, but written DASHED+fully-padded ("910-290700-99900-41500-0000-...")
        # whereas streams store it undelimited ("910290700999004150..."). Normalise it to the
        # canonical dashed, zero-trimmed form via the shared formatter (proper zero-dropping, not a
        # naive dash strip) and rename to WATERSHED_CODE_50K — the join to streams then runs the
        # same format_wsc_50k() on the stream value. Only fires on the obstacles layer (nothing
        # else carries NEW_WATERSHED_CODE), so this is a no-op elsewhere.
        if "NEW_WATERSHED_CODE" in df.columns and "WATERSHED_CODE_50K" not in df.columns:
            from pipeline.common.utils.wsc import format_wsc_50k
            df["NEW_WATERSHED_CODE"] = df["NEW_WATERSHED_CODE"].apply(
                lambda v: format_wsc_50k(str(v).replace("-", "")))
            df = df.rename(columns={"NEW_WATERSHED_CODE": "WATERSHED_CODE_50K"})
        return df

    # ── Public access methods ─────────────────────────────────────────

    def get_layer(
        self,
        layer_name: str,
        columns: Optional[List[str]] = None,
        bbox: Optional[Tuple[float, float, float, float]] = None,
        geometry: bool = True,
        where: Optional[str] = None,
    ) -> gpd.GeoDataFrame:
        """
        Loads a full layer or a spatial subset, with a progress bar.
        All columns are normalized to consistent Python types.

        :param columns: List of specific columns to load (saves memory).
        :param bbox: Tuple of (minx, miny, maxx, maxy) to filter spatially.
        :param geometry: read the geometry column. **Pass False when you only want
            attributes** — `columns=` narrows the ATTRIBUTES and does nothing about the
            shapes, so a caller asking for one key column still deserialised every polygon
            in the layer.

            Measured on the province: `lakes` is read four times and `wetlands` five, all
            but one of them for a key or a name, and each was paying for 386,025 / 375,178
            polygons it discarded. `streams` is read once and does want its geometry, which
            is why this is a parameter and not a blanket change.
        :param where: an OGR SQL attribute filter (T355: the review app's split preview reads one
            water's blue lines inside its bbox — the rtree narrows, the filter keeps that water).
        """
        path = self.path_of(layer_name)
        if not geometry:
            # pyogrio directly: `gpd.read_file` has no way to say "attributes only", and
            # this is the whole point of the flag. Returns a plain DataFrame.
            df = pyogrio.read_dataframe(
                path, layer=layer_name, columns=columns, bbox=bbox,
                read_geometry=False, use_arrow=True, where=where,
            )
            df = self._normalize_columns(df)
            print(f"  loaded '{layer_name}': {len(df):,} rows (attributes only)")
            return df
        gdf = gpd.read_file(
            path,
            layer=layer_name,
            engine="pyogrio",
            use_arrow=True,
            columns=columns,
            bbox=bbox,
            where=where,
        )
        gdf = self._normalize_columns(gdf)

        # NO row-by-row pass here. This used to materialise a list of one namedtuple PER ROW --
        # every column value for every row -- purely to animate a progress bar, then discard it.
        # On the 4.9M-row `streams` layer that is ~0.7 GB held alongside the GeoDataFrame for no
        # result, and the full build sits close enough to this machine's memory ceiling that the
        # kernel took the whole process group during the read. `gpd.read_file` with pyogrio is
        # already eager, so the "forces load" it claimed to do was not happening either.
        print(f"  loaded '{layer_name}': {len(gdf):,} rows")
        return gdf

    def iter_layer(
        self,
        layer_name: str,
        columns: Optional[List[str]] = None,
        bbox: Optional[Tuple[float, float, float, float]] = None,
        chunk_size: int = 250_000,
        where: Optional[str] = None,
    ):
        """Yield the layer in row chunks, normalized, so peak memory is one chunk not one layer.

        `get_layer` reads everything at once. With `use_arrow=True` that holds the Arrow table AND
        the pandas frame during conversion, so peak is roughly twice the final size: the 4.9M-row
        `streams` layer measures ~16.6 GB loaded, so ~33 GB while converting. On a 48 GB machine
        that sits close enough to the ceiling that the full build died four times mid-read, taking
        its own shell with it and still exiting 0.

        Chunked, peak is bounded by `chunk_size` regardless of layer size. A `bbox` read is already
        small, so it stays a single chunk.
        """
        path = self.path_of(layer_name)
        if bbox is not None or where is not None:
            yield self.get_layer(layer_name, columns=columns, bbox=bbox, where=where)
            return
        start, total = 0, 0
        while True:
            chunk = gpd.read_file(
                path,
                layer=layer_name,
                engine="pyogrio",
                use_arrow=True,
                columns=columns,
                rows=slice(start, start + chunk_size),
            )
            if len(chunk) == 0:
                break
            total += len(chunk)
            yield self._normalize_columns(chunk)
            if len(chunk) < chunk_size:
                break
            start += chunk_size
        print(f"  loaded '{layer_name}': {total:,} rows in chunks of {chunk_size:,}")

    def get_layers(
        self,
        layer_names: List[str],
        columns: Optional[List[str]] = None,
        bbox: Optional[Tuple[float, float, float, float]] = None,
        source_column: Optional[str] = "_source_layer",
    ) -> gpd.GeoDataFrame:
        """
        Loads and concatenates several layers that share a common schema into
        one GeoDataFrame — e.g. FWA's `lakes`/`wetlands`/`manmade` layers all
        carry WATERBODY_KEY, GNIS_NAME_1/2, WATERBODY_KEY_GROUP_CODE_50K, and
        WATERSHED_CODE_50K, but a given "lake" (by common name or by an
        external source's own type classification, e.g. FIDQ's waterbodyType
        "L") can physically live in any of the three depending on whether FWA
        classifies it as natural, wetland, or man-made (dammed lakes,
        reservoirs, urban ponds). Searching `lakes` alone silently misses
        those — this is the shared, multi-layer counterpart to `get_layer`
        for exactly that situation.

        :param columns: passed through to each per-layer `get_layer` call.
        :param source_column: name of a column stamped with the source layer
            name on every row, so a downstream consumer can tell which layer
            a match came from; pass None to omit it.
        """
        frames = []
        for name in layer_names:
            gdf = self.get_layer(name, columns=columns, bbox=bbox)
            if gdf.empty:
                continue
            if source_column:
                gdf = gdf.copy()
                gdf[source_column] = name
            frames.append(gdf)
        if not frames:
            empty_cols = list(columns or [])
            if source_column:
                empty_cols.append(source_column)
            return gpd.GeoDataFrame(columns=empty_cols)
        return gpd.GeoDataFrame(pd.concat(frames, ignore_index=True), crs=frames[0].crs)

    def get_features_by_attribute(
        self,
        layer_name: str,
        column: str,
        values: Union[List[str], str, int],
        ignore_geom: bool = False,
    ) -> Union[gpd.GeoDataFrame, pd.DataFrame]:
        """
        Pushes a SQL 'WHERE' clause directly to the GeoPackage for fast lookup.
        All columns are normalized to consistent Python types.

        :param column: The attribute column (e.g., 'GNIS_NAME' or 'LINEAR_FEATURE_ID')
        :param values: A single value or a list of values to search for.
        """
        path = self.path_of(layer_name)

        # Format the SQL WHERE clause
        if isinstance(values, (list, tuple, set)):
            if len(values) == 0:
                return gpd.GeoDataFrame() if not ignore_geom else pd.DataFrame()

            is_str = isinstance(list(values)[0], str)
            val_str = ", ".join(f"'{v}'" if is_str else str(v) for v in values)
            where_clause = f"{column} IN ({val_str})"
        else:
            is_str = isinstance(values, str)
            where_clause = (
                f"{column} = '{values}'" if is_str else f"{column} = {values}"
            )

        result = gpd.read_file(
            path,
            layer=layer_name,
            engine="pyogrio",
            use_arrow=True,
            where=where_clause,
            ignore_geometry=ignore_geom,
        )
        return self._normalize_columns(result)


# The three FWA reads the review app's split preview shares with the build (it may not import pipeline.atlas.build).

def get_lake_wbk_kind(fwa: FWADataAccessor, bbox=None) -> dict[str, str]:
    kind: dict[str, str] = {}
    for layer, k in (("lakes", "lake"), ("manmade_waterbodies", "manmade")):
        if fwa.has_layer(layer):
            gdf = fwa.get_layer(layer, columns=["WATERBODY_KEY"], bbox=bbox, geometry=False)
            for wbk in gdf["WATERBODY_KEY"]:
                if wbk:
                    kind.setdefault(str(wbk), k)
    return kind


def get_waterbody_polys(fwa: FWADataAccessor, wbks: set[str], bbox=None) -> dict:
    """wbk -> its (unioned) FWA polygon, for the given ``wbks`` across the lake/manmade/wetland layers.
    Isolated named lakes/reservoirs and wetlands never become graph nodes, so they carry no section
    geometry — this loads their OWN polygon so the registry can compute the MUs they intersect (a wbk
    can span several reaches; they're unioned). Only wbks in ``wbks`` are kept."""
    from shapely.ops import unary_union
    if not wbks:
        return {}
    parts: dict[str, list] = {}
    for layer in ("lakes", "manmade_waterbodies", "wetlands"):
        if not fwa.has_layer(layer):
            continue
        gdf = fwa.get_layer(layer, columns=["WATERBODY_KEY"], bbox=bbox)
        for row in gdf.itertuples():
            wbk = str(row.WATERBODY_KEY) if row.WATERBODY_KEY else ""
            if wbk in wbks and row.geometry is not None and not row.geometry.is_empty:
                parts.setdefault(wbk, []).append(row.geometry)
    return {w: (g[0] if len(g) == 1 else unary_union(g)) for w, g in parts.items()}


def get_area_polys(fwa: FWADataAccessor, area_specs, bbox=None) -> dict:
    """Load the admin/park polygon for each area_boundary split: ``area_name -> (Multi)Polygon``.
    ``area_specs`` = iterable of (layer, name_field, name_value), the layer a `SOURCE_LAYERS` name (an unknown one
    raises); one ``unary_union`` per matched name. Loaded within ``bbox`` (the build extent) — a park larger than the bbox is returned with
    full geometry for the features that intersect it, which is all the in-frame streams can cross."""
    from shapely.ops import unary_union
    out: dict = {}
    read: dict = {}      # (T1493 step 13) each (layer, field) read once per call, not once per spec (parks: 5 specs)
    for layer, field, value in area_specs:
        if not fwa.has_layer(layer) or value in out:
            continue
        if (layer, field) not in read:
            read[(layer, field)] = fwa.get_layer(layer, columns=[field], bbox=bbox)
        gdf = read[(layer, field)]
        polys = [g for v, g in zip(gdf[field], gdf.geometry)
                 if str(v) == value and g is not None and not g.is_empty]
        if polys:
            out[value] = unary_union(polys)
    return out
