"""Every layer must actually emit the feature id its contract declares.

THE SEAM NOBODY WAS CHECKING. `app/tools/tile-contract.test.ts` compares the style to the
contract. `test_tiles.py` compares layers.py to areas.json. Nothing compared the EXPORTER
to either, so `export_admin` wrote `id` where the contract says `area_id`, `_writer`
silently dropped it as an unknown attribute, and six admin layers shipped with no feature
id at all — `indigenous_land.geojsonl` has `"properties": {}` on every feature.

A feature with no id cannot be addressed by `setFeatureState`, so a park closure could
never be coloured. Nothing errors. The map is simply, quietly, wrong.
"""

from __future__ import annotations

import inspect
import re

from pipeline.deliver.tiles import basins as B
from pipeline.deliver.tiles import export as E
from pipeline.deliver.tiles import obstacles as O
from pipeline.deliver.tiles import tidal as TID
from pipeline.deliver.tiles.layers import ALL, BY_NAME


def _emitted_prop_keys(fn) -> set[str]:
    """The literal dict keys each `write(...)` call in `fn` passes as properties."""
    src = inspect.getsource(fn)
    keys: set[str] = set()
    # every `"key":` inside the source — deliberately generous, since a MISSING key is the
    # failure and a spurious extra one is caught by the allowlist test below.
    for m in re.finditer(r'"([a-z_0-9]+)"\s*:', src):
        keys.add(m.group(1))
    return keys


EXPORTERS = {
    "stream": E.export_streams, "under_lake": E.export_streams,
    "lake": E.export_waterbodies, "wetland": E.export_waterbodies,
    "park": E.export_admin, "eco_reserve": E.export_admin, "wma": E.export_admin,
    "indigenous_land": E.export_admin, "no_access": E.export_admin,
    "watershed": E.export_admin, "mu": E.export_admin, "region": E.export_admin,
    "sign_zone": E.export_admin,
    "hazard_area": E.export_admin,
    "parcel": E.export_admin,
    "place": E.export_places, "depth_contour": E.export_contours,
    "outside": E.export_outside,
    # The field lives in its own module because it is neither water nor administrative
    # geography — it is the ground a reading is a claim about. See tiles/basins.py.
    "basin": B.export_basins,
    # (T173) the record is built by `obstacles.build`; `export_obstacles` writes it through `_writer`
    "obstacle": O.build,
    # (T166) the DFO tidal polygon + the removed tidal pieces' footprints (`tiles/tidal.py`)
    "tidal_water": TID.export_tidal,
}


def test_every_layer_emits_its_declared_feature_id():
    missing = []
    for spec in ALL:
        if spec.decorative:
            continue          # drawn and nothing else; see LayerSpec.decorative
        fn = EXPORTERS.get(spec.name)
        if fn is None:
            missing.append(f"{spec.name}: no exporter is mapped in this test")
            continue
        feature_id = spec.attrs[0]
        if feature_id not in _emitted_prop_keys(fn):
            missing.append(
                f"{spec.name}: contract feature id {feature_id!r} is never written by "
                f"{fn.__name__} — _writer will drop it and the layer ships with no id")
    assert not missing, "\n".join(missing)


def test_writer_drops_anything_not_declared():
    """The allowlist is what made the bug silent, so pin that it IS an allowlist."""
    src = inspect.getsource(E._writer)
    assert "k in allowed" in src, (
        "_writer no longer filters to spec.attrs; if it started passing unknown keys "
        "through, a typo'd feature id would reach the tile and this whole class of bug "
        "would change shape rather than disappear")


def test_the_contract_names_a_feature_id_for_every_layer():
    for spec in ALL:
        assert spec.attrs or spec.decorative, f"{spec.name} declares no attributes at all"
        assert BY_NAME[spec.name] is spec
