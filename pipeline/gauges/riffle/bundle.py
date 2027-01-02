"""What RIFFLE learned, as one file: every table the daily run reads that is not today's weather or a gauge (T2174).

The bundle is made outside this repo, from the model's training data, and lies on R2 (`private/feeds/riffle/bundle.zip`): `tables.npz`
and one LightGBM text file per tree model. It is not in git: 12 MB, and it changes once a year.
"""

from __future__ import annotations

import io
import json
import zipfile
from functools import cached_property

import numpy as np

FORMAT = 3
NEAR = ("near_l1", "near_over", "near_over2", "near_q80", "near_sz", "wet_r80")  # up to NEAR_DAYS
FAR = ("far_l1", "far_over", "far_q80")
REST = ("gap", "level", "moved", "moved_over", "range_low", "range_high", "ice_chance", "ice_mid", "ice_low", "ice_high", "ice_over")  # gaps, levels, moved, ranges, ice
NEAR_DAYS = 4  # k: days after the last whole day. k = 1 is today
DAYS = 9


class Bundle:
    def __init__(self, tables: dict[str, np.ndarray], models: dict[str, str], names: list[str], version: str, ice: str):
        self.tables, self.texts, self.names, self.version, self.ice = tables, models, names, version, ice
        self.stations = [str(s) for s in tables["stations"]]
        self.rivers = len(self.stations)
        self._trees: dict[str, object] = {}

    def __getitem__(self, k: str) -> np.ndarray:
        return self.tables[k]

    @classmethod
    def load(cls, path: str) -> Bundle:
        with zipfile.ZipFile(path) as z:
            about = json.loads(z.read("about.json"))
            if about["format"] != FORMAT:
                raise ValueError(f"{path}: format {about['format']}, this code reads {FORMAT}")
            if "ice" not in about:
                raise ValueError(f"{path} knows no ice: the newer bundle of the same version must go up first (docs/runbooks/riffle.md)")
            with np.load(io.BytesIO(z.read("tables.npz"))) as t:
                tables = {k: (t[k].astype("f8") if t[k].dtype.kind == "f" else t[k]) for k in t.files}
            models = {n: z.read(f"{n}.txt").decode() for n in (*NEAR, *FAR, *REST)}
        return cls(tables, models, about["features"], about["version"], about["ice"])

    @cached_property
    def _basins(self):
        from scipy.sparse import csr_matrix

        n = len(self["band_cell"])
        return csr_matrix((self["band_weight"], (self["band_river"], np.arange(n))), (self.rivers, n))

    @cached_property
    def apart(self) -> tuple[np.ndarray, np.ndarray]:
        """Between every two rivers: kilometres, and how alike their size is (1 = the same)."""
        km = np.hypot((self["lat"][:, None] - self["lat"]) * 111, (self["lon"][:, None] - self["lon"]) * 72)
        return km, np.exp(-np.abs(np.log(self["area"])[:, None] - np.log(self["area"])) / 2)

    def basin(self, x: np.ndarray) -> np.ndarray:
        """Height bands to rivers."""
        return self._basins @ x

    def model(self, name: str):
        if name not in self._trees:
            import lightgbm as lgb

            self._trees[name] = lgb.Booster(model_str=self.texts[name])
        return self._trees[name]

    def cells(self, lat: np.ndarray, lon: np.ndarray, half_lat: float, half_lon: float) -> np.ndarray:
        """Weights (grid point, cell): the mean of the grid points round each map cell, else the nearest one."""
        la, lo = self["cell_lat"], self["cell_lon"]
        dy, dx = np.abs(lat[:, None] - la), np.abs(lon[:, None] - lo)
        m = ((dy <= half_lat)[:, None] & (dx <= half_lon)[None]).reshape(-1, len(la)).astype("f8")
        for i in np.flatnonzero(m.sum(0) == 0):
            m[np.argmin((dy[:, i][:, None] + dx[:, i][None]).ravel()), i] = 1
        return m / m.sum(0)
