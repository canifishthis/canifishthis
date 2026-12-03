"""(T1333 step 5) THE ORPHAN GUARD: `data/source/pins.json` and the source files agree, checked from git alone (no data,
no hashing, so it runs in CI's no-data tier).

    1. every FILE dataset of `pipeline.common.sources` is in git or pinned (a fresh clone can have it), and its
       `<stem>.source.json` is in git;
    2. every pin names a FILE dataset (or a file in a pinned folder dataset), or is one of `NOT_A_DATASET`: no orphan
       pin survives the file it pinned;
    3. a pin's `layer_dates` are its sidecar's `layers` (what `source_pins pin` copies), and a pin has them exactly
       when its file has a sidecar of its own;
    4. a pin's url is the hash-keyed object `source_pins pin` uploads (`<BASE_URL>/source/<sha256[:16]>/<name>`).

Not checked: a file INSIDE a folder dataset (the 510 zips of `bc/bathymetry_vectors`, a page of `runtiming`): a dropped
or orphan pin there passes checks 1 and 2. The depth zips' pins are tied to their committed hash list by
`test_source_pins.py` (`test_every_depth_vector_zip_is_pinned_as_its_committed_hash`).

Before this, nothing tied the pins to the files: the pins review's five pin mutations survived every test. Each check
is proved to bite (`MUTATIONS`). An exception is named here with its reason, and an exception that no longer needs to
be one fails, so it is removed when it is fixed.
"""
from __future__ import annotations

import copy
import json
import subprocess
from pathlib import Path

import pytest

from pipeline.common import source_dates, sources
from pipeline.common.curated import ROOT, SOURCE
from pipeline.tools import source_pins as P

#: the source root as git names it (`data/source/`)
_PREFIX = Path(SOURCE._dir()).relative_to(ROOT).as_posix() + "/"

#: pins that are no `sources` dataset, each a build input of its own (bootstrap fetches every pin)
NOT_A_DATASET = {
    "basemap.pmtiles": "the RELEASED basemap (built from bc.pmtiles, `pipeline.deliver.tiles.basemap`): bootstrap "
                       "releases it as the live release's ground (T416)",
    "generated/regs/extraction/row_boxes.json": "a generated input no build stage makes (T416: the row highlight boxes)",
    "generated/regs/extraction/synopsis_raw_data.json": "a generated input no build stage makes (T416: the synopsis "
                                                        "extraction)",
}
#: FILE datasets neither in git nor pinned: a fresh clone has none of them, on purpose
UNPINNED = {
    "bathymetry_pdfs": "owner 2026-11-30 (T1333, the depth-vector pins): the survey chart PDFs are not read by the "
                       "build, so they stay unpinned (2,600 PDFs, served from R2: docs/runbooks/fresh-machine.md "
                       "section 7)",
}
#: pins whose url is not the hash-keyed object `source_pins pin` uploads
URL_NOT_BY_SHA = {
    "bc.pmtiles": "pinned 2026-07 at a fixed name on the data bucket (https://data.canifishthis.ca/bc.pmtiles, 404 "
                  "since 2026-11-25, T1120), never uploaded hash-keyed; making it so is a 4.4 GB upload "
                  "(`source_pins pin data/source/bc.pmtiles`), not a metadata fix",
}


def _repo() -> tuple[dict, set[str]]:
    """(the pins, every path git tracks under the source root, relative to it)."""
    out = subprocess.run(["git", "ls-files", "--", _PREFIX], cwd=ROOT, capture_output=True, text=True,
                         check=True).stdout.split()
    return P.load()["files"], {f[len(_PREFIX):] for f in out}


def _sidecar(rel: str) -> str:
    return source_dates.sidecar(Path(rel)).as_posix()


def _layers(rel: str) -> dict | None:
    """The `layers` of the sidecar beside the source file `rel` (`source_dates.read`: a malformed one raises, naming
    it)."""
    return source_dates.read(Path(SOURCE._dir()) / rel)


def problems(pins: dict, tracked: set[str], layers=_layers) -> list[str]:
    """Every way the pins and the files disagree (the module docstring's four checks), one line each."""
    files = {d.key: d.path for d in sources.DATASETS.values() if d.kind == sources.FILE}
    folders = {p for p in files.values() if not Path(p).suffix}          # `runtiming`, `bc/bathymetry_vectors`, …
    out = []

    def is_tracked(p: str) -> bool:
        return p in tracked or (p in folders and any(t.startswith(p + "/") for t in tracked))

    def is_pinned(p: str) -> bool:
        return p in pins or (p in folders and any(k.startswith(p + "/") for k in pins))

    # 1. a fresh clone has every dataset (in git or by its pin), and each dataset's sidecar is in git
    for key, p in sorted(files.items()):
        held = is_tracked(p) or is_pinned(p)
        if key in UNPINNED:
            if held:
                out.append(f"{key} ({p}): listed in UNPINNED but it is in git or pinned now: remove the exception")
        elif not held:
            out.append(f"{key} ({p}): neither in git nor pinned: a fresh clone cannot have it "
                       f"(`python -m pipeline.tools.source_pins pin data/source/{p}`)")
        if _sidecar(p) not in tracked:
            out.append(f"{key} ({p}): its sidecar {_sidecar(p)} is not in git")
    # 2. no orphan pin
    for k in sorted(pins):
        if k in NOT_A_DATASET or k in files.values() or any(k.startswith(f + "/") for f in folders):
            continue
        out.append(f"pin {k}: names no dataset of pipeline.common.sources (an orphan: the file it pinned is gone?)")
    for k in sorted(set(NOT_A_DATASET) - set(pins)):
        out.append(f"pin {k}: listed in NOT_A_DATASET but not pinned: remove the exception")
    # 3. layer dates: the sidecar's, exactly when the pinned file has a sidecar of its own
    for k, pin in sorted(pins.items()):
        if k.startswith(P.GENERATED_PREFIX):
            continue
        side = _sidecar(k)
        if side in tracked:
            want = layers(k)
            if pin.get("layer_dates") != want:
                out.append(f"pin {k}: layer_dates {pin.get('layer_dates')!r} != its sidecar {side}'s layers "
                           f"{want!r} (re-pin it, or copy the sidecar's layers into the pin)")
        elif "layer_dates" in pin:
            out.append(f"pin {k}: has layer_dates but its sidecar {side} is not in git")
    # 4. the url is the hash-keyed upload
    for k, pin in sorted(pins.items()):
        want = f"{P.BASE_URL}/source/{pin['sha256'][:16]}/{Path(k).name}"
        if k in URL_NOT_BY_SHA:
            if pin["url"] == want:
                out.append(f"pin {k}: listed in URL_NOT_BY_SHA but its url is hash-keyed now: remove the exception")
        elif pin["url"] != want:
            out.append(f"pin {k}: url {pin['url']} is not its sha's object {want}")
    for k in sorted(set(URL_NOT_BY_SHA) - set(pins)):
        out.append(f"pin {k}: listed in URL_NOT_BY_SHA but not pinned: remove the exception")
    return out


def test_the_pins_and_the_source_files_agree():
    pins, tracked = _repo()
    assert problems(pins, tracked) == []


def _drop_pin(pins, tracked):
    del pins["fwa/fwa.gpkg"]


def _orphan_pin(pins, tracked):
    pins["bc_fisheries_data.gpkg"] = copy.deepcopy(pins["fwa/fwa.gpkg"])


def _layer_date(pins, tracked):
    pins["fwa/fwa.gpkg"]["layer_dates"]["streams"]["date"] = "1999-01-01"


def _url_sha(pins, tracked):
    pins["hydat.sqlite3"]["url"] = f"{P.BASE_URL}/source/{'0' * 16}/hydat.sqlite3"


def _drop_sidecar(pins, tracked):
    tracked.discard("bc/dams.source.json")


#: the five pin mutations the pins review made (all survived every test then), each with the line it must raise
MUTATIONS = {
    "drop a pin": (_drop_pin, "fwa (fwa/fwa.gpkg): neither in git nor pinned"),
    "add an orphan pin": (_orphan_pin, "pin bc_fisheries_data.gpkg: names no dataset"),
    "change a layer date": (_layer_date, "pin fwa/fwa.gpkg: layer_dates"),
    "change a url's sha": (_url_sha, "pin hydat.sqlite3: url"),
    "drop a sidecar": (_drop_sidecar, "dams (bc/dams.gpkg): its sidecar bc/dams.source.json is not in git"),
}


@pytest.mark.parametrize("name", list(MUTATIONS))
def test_the_guard_bites(name):
    """Each mutation, made on a scratch copy of the pins and the tracked list, is refused naming what moved."""
    pins, tracked = _repo()
    pins, tracked = json.loads(json.dumps(pins)), set(tracked)
    mutate, line = MUTATIONS[name]
    mutate(pins, tracked)
    got = problems(pins, tracked)
    assert any(g.startswith(line) for g in got), got


def test_a_stale_exception_is_refused():
    """An exception fixed since is refused until it is removed (a named exception never outlives its reason)."""
    pins, tracked = _repo()
    pins = json.loads(json.dumps(pins))
    pin = pins["bc.pmtiles"]
    pin["url"] = f"{P.BASE_URL}/source/{pin['sha256'][:16]}/bc.pmtiles"
    assert problems(pins, tracked) == ["pin bc.pmtiles: listed in URL_NOT_BY_SHA but its url is hash-keyed now: "
                                       "remove the exception"]
