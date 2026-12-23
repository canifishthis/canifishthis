"""(T1333 step 5) THE ORPHAN GUARD: `data/source/pins.json` and the source files agree, checked from git alone (no data,
no hashing, so it runs in CI's no-data tier).

    1. every FILE dataset of `pipeline.common.sources` is in git or pinned (a fresh clone can have it), and its
       `<stem>.source.json` is in git;
    2. every pin names a FILE dataset (or a file in a pinned folder dataset): no orphan pin survives the file it pinned,
       and nothing we make is pinned (T1383: our small files are in git, our build outputs are rebuilt);
    3. a pin's `layer_dates` are its sidecar's `layers` (what `source_pins pin` copies), and a pin has them exactly
       when its file has a sidecar of its own;
    4. a pin's url is the hash-keyed object `source_pins pin` uploads (`<BASE_URL>/source/<sha256[:16]>/<name>`, and
       `.zst` after it exactly when the pin says it is `stored` compressed, T1089).

Not checked: a file INSIDE a folder dataset (the 510 zips of `bc/bathymetry_vectors`, a page of `psf/run_timing`): a dropped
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
import sys
from pathlib import Path

import pytest

from pipeline.common import source_dates, sources
from pipeline.common.curated import ROOT, SOURCE
from pipeline.tools import source_pins as P

#: the source root as git names it (`data/source/`)
_PREFIX = Path(SOURCE._dir()).relative_to(ROOT).as_posix() + "/"

#: FILE datasets neither in git nor pinned: a fresh clone has none of them, on purpose (each with its reason)
UNPINNED: dict[str, str] = {}   # none now: the survey PDFs are pinned too (T1414, owner 2026-12-04)
#: pins whose url is not the hash-keyed object `source_pins pin` uploads. None now: `bc.pmtiles`, the last (no bucket
#: copy since 2026-11-25, T1383), was re-fetched from Protomaps and pinned hash-keyed by T1333 step 5 (2026-12-04)
URL_NOT_BY_SHA: dict[str, str] = {}
#: (T1382) pins whose file was renamed by the move into its publisher's folder, and the name its bytes were UPLOADED under:
#: the pin was re-keyed, never re-uploaded (the object's key is its sha, so nothing the bytes' address says changed)
UPLOADED_AS: dict[str, str] = {"protomaps/basemap.pmtiles": "bc.pmtiles",
                               "bc/steelhead_observations.json": "st_observations.json"}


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
        if k in files.values() or any(k.startswith(f + "/") for f in folders):
            continue
        out.append(f"pin {k}: names no dataset of pipeline.common.sources (an orphan: the file it pinned is gone?)")
    # 3. layer dates: the sidecar's, exactly when the pinned file has a sidecar of its own
    for k, pin in sorted(pins.items()):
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
        want = f"{P.BASE_URL}/source/{pin['sha256'][:16]}/{UPLOADED_AS.get(k, Path(k).name)}"
        if "stored" in pin:
            want += ".zst"
            s = pin["stored"]
            if s.get("codec") != P.ZSTD or not 0 < s.get("bytes", 0) < pin["bytes"]:
                out.append(f"pin {k}: stored {s!r} is not a zstd copy smaller than its {pin['bytes']} bytes")
        if k in URL_NOT_BY_SHA:
            if pin["url"] == want:
                out.append(f"pin {k}: listed in URL_NOT_BY_SHA but its url is hash-keyed now: remove the exception")
        elif pin["url"] != want:
            out.append(f"pin {k}: url {pin['url']} is not its sha's object {want}")
    for k in sorted(set(URL_NOT_BY_SHA) - set(pins)):
        out.append(f"pin {k}: listed in URL_NOT_BY_SHA but not pinned: remove the exception")
    for k in sorted(UPLOADED_AS):
        if k not in pins:
            out.append(f"pin {k}: listed in UPLOADED_AS but not pinned: remove the exception")
        elif Path(k).name == UPLOADED_AS[k]:
            out.append(f"pin {k}: listed in UPLOADED_AS under its own name: remove the exception")
    return out


def test_the_pins_and_the_source_files_agree():
    pins, tracked = _repo()
    assert problems(pins, tracked) == []


def _drop_pin(pins, tracked):
    del pins["fwa/fwa.gpkg"]


def _orphan_pin(pins, tracked):
    pins["bc_fisheries_data.gpkg"] = copy.deepcopy(pins["fwa/fwa.gpkg"])


def _pin_our_build_output(pins, tracked):
    pins["basemap.pmtiles"] = copy.deepcopy(pins["fwa/fwa.gpkg"])


def _layer_date(pins, tracked):
    pins["fwa/fwa.gpkg"]["layer_dates"]["streams"]["date"] = "1999-01-01"


def _url_sha(pins, tracked):
    pins["eccc/hydat.sqlite3"]["url"] = f"{P.BASE_URL}/source/{'0' * 16}/hydat.sqlite3"


def _stored_but_raw_url(pins, tracked):
    pins["eccc/hydat.sqlite3"]["url"] = pins["eccc/hydat.sqlite3"]["url"].removesuffix(".zst")
    pins["eccc/hydat.sqlite3"]["stored"] = {"codec": "zstd", "bytes": 1}


def _packed_url_not_stored(pins, tracked):
    pins["eccc/hydat.sqlite3"]["url"] = pins["eccc/hydat.sqlite3"]["url"].removesuffix(".zst") + ".zst"
    pins["eccc/hydat.sqlite3"].pop("stored", None)


def _stored_no_smaller(pins, tracked):
    pins["eccc/hydat.sqlite3"]["stored"] = {"codec": "zstd", "bytes": pins["eccc/hydat.sqlite3"]["bytes"]}


def _drop_sidecar(pins, tracked):
    tracked.discard("bc/dams.source.json")


#: the five pin mutations the pins review made (all survived every test then), and T1383's, each with the line it must
#: raise
MUTATIONS = {
    "drop a pin": (_drop_pin, "fwa (fwa/fwa.gpkg): neither in git nor pinned"),
    "add an orphan pin": (_orphan_pin, "pin bc_fisheries_data.gpkg: names no dataset"),
    # (T1383) the shipped basemap is our build output: rebuilt from protomaps/basemap.pmtiles, never pinned again
    "pin our build output": (_pin_our_build_output, "pin basemap.pmtiles: names no dataset"),
    "change a layer date": (_layer_date, "pin fwa/fwa.gpkg: layer_dates"),
    "change a url's sha": (_url_sha, "pin eccc/hydat.sqlite3: url"),
    # (T1089) `stored` and the url's .zst say the same thing, or a fetch hashes compressed bytes (or unpacks plain ones)
    "say compressed, name the plain file": (_stored_but_raw_url, "pin eccc/hydat.sqlite3: url"),
    "name the compressed file, do not say so": (_packed_url_not_stored, "pin eccc/hydat.sqlite3: url"),
    "a compressed copy no smaller": (_stored_no_smaller, "pin eccc/hydat.sqlite3: stored"),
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


def test_no_saved_salmon_explorer_page_is_in_git():
    """(T1831) The repo is public and PSF's permission does not cover its saved pages: git holds the parsed file and the
    fetch record only. A `.gitignore` line alone did not do it: git keeps a file it already tracks."""
    folder = sources.DATASETS["runtiming"].path + "/"
    assert sorted(f for f in _repo()[1] if f.startswith(folder)) == [folder + "fetched.json", folder + "timing.json"]


def test_a_stale_exception_is_refused(monkeypatch):
    """An exception fixed since is refused until it is removed (a named exception never outlives its reason)."""
    pins, tracked = _repo()
    pins = json.loads(json.dumps(pins))
    pins["eccc/hydat.sqlite3"]["url"] = f"{P.BASE_URL}/source/{pins['eccc/hydat.sqlite3']['sha256'][:16]}/hydat.sqlite3"
    pins["eccc/hydat.sqlite3"].pop("stored", None)
    monkeypatch.setattr(sys.modules[__name__], "URL_NOT_BY_SHA",
                        {"eccc/hydat.sqlite3": "no bucket copy", "gone.gpkg": "an exception for a pin since removed"})
    assert problems(pins, tracked) == [
        "pin eccc/hydat.sqlite3: listed in URL_NOT_BY_SHA but its url is hash-keyed now: remove the exception",
        "pin gone.gpkg: listed in URL_NOT_BY_SHA but not pinned: remove the exception"]
