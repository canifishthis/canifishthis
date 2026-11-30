"""Vector tiles: geometry, identity and administrative geography. No regulation data.

    python -m pipeline.deliver.tiles --build data/generated/atlas/full --out data/generated/tiles

See layers.py for what ships and ladder.py for what appears at which zoom.
"""


def source_layers(defs: list[dict] | None = None) -> tuple[str, ...]:
    """(T1333) Every fetched source layer (`pipeline.common.curated.SOURCE_LAYERS` names) the tile step reads, sorted:
    each reader's own constant, so the stage key (`pipeline.build.tiles_key`, a `source:<file>` part per file these sit
    in) cannot miss a layer a reader opens. `defs`: the areas defs (default: the curated `area_closures.json`)."""
    from pipeline.deliver.tiles import basins, export, obstacles, tidal
    return tuple(sorted({export.MU_LAYER, export.PARCEL_LAYER, *export.DEPTH_OUTLINE_LAYERS, basins.LAYER, tidal.LAYER,
                         *obstacles.LAYERS, *export.admin_area_layers(defs)}))
