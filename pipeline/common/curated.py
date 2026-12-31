"""Where the data is — validated once, at import, by pydantic.

    from pipeline.common.curated import CURATED, SOURCE
    defs = load_split_defs(CURATED.waters.cuts)
    roster = SOURCE.hydrometric_stations

WHY A MODEL AND NOT `get_path("curated", "splits")`.

`ProjectConfig.get_path` returned `Path()` — the current directory — for a key that did not
exist. No exception, no warning (it raises now). Hand that to a loader and you get an empty list, and an
empty list of curated cuts looks exactly like a build with no cuts to make. That is not a
hypothetical: a `--splits` flag with no default silently dropped all 376 curated cuts from
three full builds, one of which was promoted, and nothing anywhere looked wrong.

pydantic's `FilePath` and `DirectoryPath` refuse to construct if the path is not there. So
the failure moves from "a quiet wrong answer, three builds later" to "the process will not
start, and it names the key". That is the entire argument for the dependency, and pydantic
is already in `requirements.txt` for the parsing models.

ONE SCHEMA FOR THE WHOLE FILE. `Config` covers every block of config.yaml, refuses an unknown key at every
level and has no field default and no `null`: `parse_config` is the one load path, the loaders here and
`project_config.get_config()` are views on it, and a bad key fails as "config.yaml: unknown key curated.waters.cutz" /
"config.yaml: missing key roots.source" (`ConfigError`).

THREE KINDS OF DATA, AND THE DIFFERENCE IS WHAT IT COSTS TO LOSE:

    source      fetched from an authority. Re-downloadable.
    generated   computed. Re-runnable.
    curated     human-owned. Not recreatable at any price.

The third splits again, and the split is what this module exists to make visible:

    authored    a person typed it — cuts, name_variants, added_lakes
    promoted    a machine produced it and a person APPROVED it — the gauge matches,
                added_streams. It LOOKS generated, which is exactly the danger: someone
                re-runs the generator "just to check" and destroys the review.

A CURATED PATH IS NEVER OVERRIDABLE BY AN ENVIRONMENT VARIABLE. That is the
`review_build` failure with a new coat of paint — the app rebuilt one directory and read
another and neither said so. There is one answer to "where is the curated data": its root is
`roots.curated` in `config.yaml`, and each file's name under it is declared HERE, on its field
(`At`). Generated paths work the same way, under `roots.generated` — see `GENERATED`.

WHAT LIVES WHERE. config.yaml holds the five roots and the one setting (`atlas_build`); every
file's name, what it is and who owns it are this module's (`At` on the field, the `#:` note above it). `parse_config`
puts the two together (`read_config`) before validating, so a name stated in both places, a key
in neither, or one missing is refused naming the key.

THE ONE EXCEPTION IS THE WHOLE TREE, NEVER A FILE. `CURATED_ROOT=<dir>` moves EVERY curated path under
`<dir>` (the layout of `data/curated`; `make_root` copies the live tree there): the review app's tests, a side
rebuild's app (`proposals.side_commands`) and the parity / gate side loads run on such a copy. One root means a
process reads all real files or all copies — the per-file overrides it replaced (`CURATION_MARKS`,
`CURATION_SPLITS_JSON`, `CURATION_ENTRIES_DIR`, `CURATION_DFO_DIR`, …) let a test or a side build read a mix
without noticing, so they are REFUSED when set (`RETIRED_ENV`), never ignored. The generated tree has the same
one exception, `GENERATED_ROOT=<dir>` (`make_generated_root`), and the review tool's per-file `CURATION_*`
overrides it replaced are refused the same way (`RETIRED_GENERATED_ENV`).
"""

from __future__ import annotations

import copy
import functools
import os
import shutil
import sqlite3
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Annotated

import yaml
from pydantic import (BaseModel, ConfigDict, DirectoryPath, FilePath, PrivateAttr, ValidationError, ValidationInfo,
                      field_validator, model_validator)

from pipeline import _trace

#: The repo root. `parents[2]` because this module sits at pipeline/common/ — it was
#: parents[1] when it lived at pipeline/, and the move silently repointed config.yaml at
#: pipeline/config.yaml, which does not exist. Exactly the class of bug this file prevents
#: everywhere else, so it gets an assertion rather than a comment.
ROOT = Path(__file__).resolve().parents[2]
assert (ROOT / "config.yaml").is_file(), f"repo root wrong: no config.yaml under {ROOT}"

#: THE repo root, for the handful of modules that legitimately need one. Import this instead
#: of counting `parents[N]` yourself: the count depends on how deep the module sits, so it
#: silently becomes wrong the moment a package moves — which is exactly what happened to
#: bundle/, tiles/ and parsing/ when they were grouped, and none of them raised.
REPO_ROOT = ROOT
CONFIG = ROOT / "config.yaml"


def _absolute(v: object) -> object:
    """Resolve against the repo root, so nothing depends on the current directory.

    `pipeline/regs/dfo_salmon/match.py` used a bare `Path("pipeline/atlas/splits.json")`, which worked
    only because everything happens to be run from the repo root. A path that is correct
    from one directory and silently wrong from another is the same class of bug as a
    missing one, and harder to see.
    """
    if isinstance(v, str):
        p = Path(v)
        return p if p.is_absolute() else ROOT / p
    return v


#: Every model of the file: immutable, and an UNKNOWN key refused (pydantic's default `extra="ignore"` dropped a
#: misspelt key without a word, and an optional field it was meant for silently became `None`). No field has a default
#: and none takes `null`: a key config.yaml does not state is a missing key, never "not built".
_STRICT = ConfigDict(frozen=True, extra="forbid")


@dataclass(frozen=True)
class At:
    """A file's or folder's NAME under the root of its tree (`TREES`), declared on its field:
    `cuts: Annotated[FilePath, At("waters/cuts.json")]`. Schema-side data, never a field default: `read_config` puts
    every name into the parsed file before validation, so the model still takes each value from its input, and a field
    with neither a name here nor a key in config.yaml is a missing key."""

    name: str


@dataclass(frozen=True)
class _Reads:
    """What a read of one node of the `curated:` / `generated:` tree records (`_trace.config_read`): its dotted
    key `at` with its value as `read_config` states it (`raw`, what `stepcache.config_now` digests), and the root it is
    joined to (`root`: `("roots.curated", value)`; None under `CURATED_ROOT`, whose root is no config value, as
    `SOURCE.under`)."""

    at: str
    raw: object
    root: tuple | None

    def leaf(self, name: str) -> None:
        _trace.config_read(f"{self.at}.{name}", self.raw[name])
        self.root_read()

    def whole(self) -> None:
        """The whole node: a consumer that takes every path under it (`model_dump`, iteration)."""
        _trace.config_read(self.at, self.raw)
        self.root_read()

    def root_read(self) -> None:
        if self.root is not None:
            _trace.config_read(*self.root)


class _Tree(BaseModel):
    """A node of the `curated:` / `generated:` tree that RECORDS EACH READ, so a build stage is keyed on the
    config values it reads (`CURATED.waters.cuts` records `curated.waters.cuts` + `roots.curated`), never on a whole
    block. The record is made per ACCESS, in the process that reads (the loaders are cached; validation at load is no
    read), and callers get the model itself: `isinstance`, pickling and equality are pydantic's. A sub-block is not a
    read (its leaves are); a method reads what it touches (`GENERATED.build()`: `atlas.builds`, and
    `atlas_build` when no name is given). Taking the whole node (`model_dump`, `model_dump_json`, iterating)
    records the whole node: `build.curated_digest` is the one whole-tree consumer on a stage's path. Bound by the loaders
    (`_bind`); an unbound model (another config file's, a test's) records nothing."""

    model_config = _STRICT

    _reads: _Reads | None = PrivateAttr(default=None)

    def __eq__(self, other: object) -> bool:
        """pydantic's equality, the record left out: a recording tree equals the same values unbound."""
        if not isinstance(other, _Tree):
            return NotImplemented

        def kept(m: _Tree) -> dict:
            return {k: v for k, v in (m.__pydantic_private__ or {}).items() if k != "_reads"}
        return type(self) is type(other) and self.__dict__ == other.__dict__ and kept(self) == kept(other)

    __hash__ = BaseModel.__hash__

    def __getattribute__(self, name: str):
        v = object.__getattribute__(self, name)
        if name[0] != "_" and name in type(self).__pydantic_fields__ and not isinstance(v, _Tree):
            private = object.__getattribute__(self, "__pydantic_private__")
            reads = private.get("_reads") if private else None
            if reads is not None:
                reads.leaf(name)
        return v

    def _whole(self) -> None:
        if self._reads is not None:
            self._reads.whole()

    def model_dump(self, *args, **kwargs):
        self._whole()
        return super().model_dump(*args, **kwargs)

    def model_dump_json(self, *args, **kwargs):
        self._whole()
        return super().model_dump_json(*args, **kwargs)

    def __iter__(self):
        self._whole()
        return super().__iter__()


def _bind(model: _Tree, at: str, raw: dict, root: tuple | None) -> _Tree:
    """`model` and every sub-block under it record their reads as `at.<key>` (`_Reads`)."""
    model._reads = _Reads(at, raw, root)
    for name in sorted(type(model).__pydantic_fields__):
        v = model.__dict__[name]
        if isinstance(v, _Tree):
            _bind(v, f"{at}.{name}", raw[name], root)
    return model


class ConfigError(ValueError):
    """config.yaml does not match `Config`: one line per offending key, named by its dotted path."""


#: THE JOIN RULE. Every path name (an `At`) is a name under the root of the block
#: it sits in: a `curated:` path under `roots.curated`, a `generated:` one under `roots.generated`, and so on for these
#: blocks; the roots themselves are relative to the repo root. `CURATED_ROOT` moves the curated root and nothing else.
TREES = ("source", "curated", "generated", "cache")


def _under(tree: str):
    """The validator of a `tree` block's path values: a name RELATIVE to `roots.<tree>` and inside it, joined to that
    root. An absolute name, or one that climbs out with `..`, would put a file outside the tree its writers and readers
    share; the root comes from the validation context (`roots`), which `parse_config` (or `CURATED_ROOT`) supplies."""
    def join(v: object, info: ValidationInfo) -> object:
        if not isinstance(v, str):
            return v                                # a sub-block's mapping: validated by its own model
        p = PurePosixPath(v)
        if not v.strip() or p.is_absolute() or ".." in p.parts or p == PurePosixPath("."):
            raise ValueError(f"a name under the {tree} root (roots.{tree}): relative to it and inside it")
        roots = (info.context or {}).get("roots")
        if roots is None:
            raise RuntimeError(f"a `{tree}:` path is joined to its root: validate config.yaml with `parse_config`")
        return Path(roots[tree]) / v
    join.__name__ = f"_under_{tree}"
    return join


class Waters(_Tree):
    """Curation that shapes the atlas itself, and the lists of waters (the naming: `*_calls` = the owner's per-item
    decisions, `*_waters` = a list of waters). Each key is its file's name."""

    model_config = _STRICT

    #: AUTHORED: every curated cut on a water (`cuts.json`, was `splits.json`); the atlas sectionizer applies them.
    cuts: Annotated[FilePath, At("waters/cuts.json")]
    #: AUTHORED: name variants on FWA waters, read by the atlas registry and the name matchers (`tools.mined_names`,
    #: the bathymetry and stocking proposals, `bathymetry.contours`).
    name_variants: Annotated[FilePath, At("waters/name_variants.json")]
    #: PROMOTED: name variants found in city layers, OSM, ECCC… that the owner accepted (auto rule or
    #: review mark); each name carries its real source. Written by `pipeline.tools.mined_names`.
    found_names: Annotated[FilePath, At("waters/found_names.json")]
    #: AUTHORED (T1259): FWA blue lines that belong to another water than FWA's codes give them (the Kitsumkalum's
    #: mouth braids): the atlas names them to that water (`graph.names.apply_line_owners`, the name-variant mechanism
    #: with validation) and checks they landed there (`check_line_owners`).
    line_owners: Annotated[FilePath, At("waters/line_owners.json")]
    #: AUTHORED (T1807): creeks the Freshwater Atlas draws in the wrong place, put right on its stream rows before the
    #: graph is built, each with the owner's words and the evidence (`graph.fwa_corrections`; first: Weaver Creek).
    fwa_corrections: Annotated[FilePath, At("waters/fwa_corrections.json")]
    #: AUTHORED: the owner's calls on single found-name candidates (accept / hold, a stored name, display),
    #: by candidate id — was `names.OWNER` in code. Read by `pipeline.regs.review.names`; an input to `mined_names`.
    found_name_calls: Annotated[FilePath, At("waters/found_name_calls.json")]
    #: AUTHORED: THE OWNER-DECIDED CONTINUATION LINKS (`water_continue`): `reviewed` ship, `refused` never, anything
    #: else the topology proposes is held for review (the owner's rule, `bundle.continuation.gate`).
    continuations: Annotated[FilePath, At("waters/continuations.json")]
    #: THE ONE TIDAL FILE (`tidal_limits.json`) — one row per ocean-entering water: its tidal limit at the
    #: `mouth` (an alias, no cut), on an existing `split`, a new `cut`, or the `whole` water. Written by
    #: `pipeline.tools.tidal_limits` (review write-through); read by the ATLAS only (`atlas.splits.tidal.load`), which
    #: writes `tidal.resolved.json`.
    tidal_limits: Annotated[FilePath, At("waters/tidal_limits.json")]
    #: The owner's rulings on single lines for the coast cut (cut at a measure / whole / fresh, each row
    #: `decided`), applied as written. Hand-written only; read by the ATLAS only (`build.cut_shores`).
    shore_held: Annotated[FilePath, At("waters/shore_held.json")]
    #: Pieces of the sea the Freshwater Atlas draws as unnamed lakes, each with its evidence and the owner's words
    #: (T1808). Hand-written only; read by the ATLAS only (`splits.sea_shapes`), which marks them tidal.
    sea_shapes: Annotated[FilePath, At("waters/sea_shapes.json")]
    #: Lake polygons of the Freshwater Atlas that are no water to fish (a swimming pool, a filled pond), each with its
    #: evidence and the owner's words (T1808). Hand-written only; read by the ATLAS only (`waters.not_water`).
    not_water: Annotated[FilePath, At("waters/not_water.json")]
    #: One row per `split` row of `tidal_limits`: is the boundary DFO-written (quoted from the
    #: cached DFO copies)? Only DFO-written splits have authority over the tidal cut; the rest are listed for the owner,
    #: never dropped. A sidecar because `tidal_limits` is rewritten from the marks with its own fields only. Read by the
    #: atlas (`splits.coast.load_authority`).
    #: Classified by Claude, each row cited; the owner may correct it.
    tidal_split_authority: Annotated[FilePath, At("waters/tidal_split_authority.json")]
    #: APPLIED: the owner-CONFIRMED slough / canal polygons, applied from the slough marks by
    #: `pipeline.tools.slough_calls`; the registry folds each into the one stream through it, else ignores it
    #: (`registry.flowing.fold_confirmed_sloughs`).
    slough_calls: Annotated[FilePath, At("waters/slough_calls.json")]
    #: AUTHORED (first case: Gagnon Creek): unnamed polygons the owner keeps as LAKES of their own: the
    #: registry's widening fold leaves them (`registry.flowing.load_pond_calls`); and (T1659) the ones he called the
    #: river, each joined to the stream it names (`load_river_calls`). Hand-written only.
    pond_calls: Annotated[FilePath, At("waters/pond_calls.json")]
    #: AUTHORED (T1923): the other names a water's page says ("Also called Jones Lake"), each read by a person, with the
    #: records that say it and B.C.'s depth chart where one does. `pipeline.deliver.bundle.other_names`.
    other_names: Annotated[FilePath, At("waters/other_names.json")]
    #: The retired slough review page's database — the owner's verdicts and free-text notes
    #: (`pipeline.regs.review.slough.page_note`). Was the slough page's dated marks file under `sloughs/`.
    slough_page_calls: Annotated[FilePath, At("waters/slough_page_calls.json")]
    #: THE OWNER'S KNOWN-STEELHEAD LIST (authored, his ruling) — rivers that are steelhead
    #: water though no row of the book says so. `pipeline.atlas.reach.steelhead.load_list`; a new generated list is
    #: accepted with `python -m pipeline.regs.steelhead.accept`.
    steelhead_waters: Annotated[FilePath, At("waters/steelhead_waters.json")]
    #: AUTHORED (T1250, RULINGS S14; T1257 grows it): THE STEELHEAD BARRIER LIST — water held out of "Pacific streams
    #: are steelhead water", `basin` and `upstream_of` rows. `pipeline.atlas.reach.steelhead.load_barriers`.
    steelhead_barriers: Annotated[FilePath, At("waters/steelhead_barriers.json")]
    #: AUTHORED (T1240, RULINGS T22; T1279 grows it): THE RIVERS WHOSE OUT-OF-PROVINCE FEEDERS ARE THEIR TRIBUTARIES —
    #: by FWA code; `pipeline.atlas.reach.border_rivers.load`, read by the tributary walk (`tributaries.border_mouths`).
    border_tributary_calls: Annotated[FilePath, At("waters/border_tributary_calls.json")]
    #: AUTHORED (T2140, RULINGS T29): THE CANALS A TRIBUTARY WALK MAY CLIMB THROUGH, by FWA blue line;
    #: `pipeline.atlas.reach.canal_passes.load`, read by the tributary walk (`tributaries.may_enter`).
    canal_passes: Annotated[FilePath, At("waters/canal_passes.json")]
    #: AUTHORED: blanket area closures — cut every stream crossing the polygon.
    area_closures: Annotated[FilePath, At("waters/area_closures.json")]
    #: AUTHORED: hand-drawn admin polygons — closure zones a regulation states as an AREA rather than a
    #: reach. Selected by an `area_closures.json` def that names it in `file` (instead of a fetched gpkg `layer`);
    #: see `load_area_polys`.
    added_areas: Annotated[FilePath, At("waters/added_areas.geojson")]
    #: (T1722) The National Wildlife Areas' outlines, one row per unit (Environment and Climate Change Canada's CPCAD, copied):
    #: selected by two `area_closures.json` defs (`file` + `where`), as `added_areas` is.
    wildlife_areas: Annotated[FilePath, At("waters/wildlife_areas.geojson")]
    #: AUTHORED: hand-drawn lake polygons, read by the atlas build.
    added_lakes: Annotated[FilePath, At("waters/added_lakes.geojson")]
    #: PROMOTED, not authored — 361 minted streams whose negative `blk` ids are a live ABI.
    #: Re-running `added_streams/build_dataset.py` remints them and strands every cut bound to the old ids.
    added_streams: Annotated[FilePath, At("waters/added_streams.json")]
    #: AUTHORED: the added-streams generator's hand fixes (a feature dropped by name or src_id, a name typo,
    #: a receiver override), read by the generator only (`added_streams.clean.calls`), never by the atlas build.
    added_stream_calls: Annotated[FilePath, At("waters/added_stream_calls.json")]
    #: The worklist for minting more added lakes (was `ungazetted.json`). No build reader BY DESIGN; the minting is a
    #: hand process. Checked by `check_curated --waters`; declared so a dead-file sweep cannot delete it.
    unmapped_waters: Annotated[FilePath, At("waters/unmapped_waters.json")]
    #: AUTHORED: the pieces the reach could not place that the owner ACCEPTED staying
    #: unplaced, one row per (entry or DFO place, rule, piece, reason). Any other unplaced piece stops the reach run
    #: (`pipeline.atlas.reach.build.unplaced_gate`); `proposed` rows are not accepted and stop it too.
    unplaced_piece_calls: Annotated[FilePath, At("waters/unplaced_piece_calls.json")]
    #: AUTHORED: the owner's calls on edge water the closure-area cutter leaves open (a boundary river drawn
    #: wiggling across the edge): `closed` (the cutter treats it as inside) or `open`, keyed by area + blue line +
    #: measure range. Only `accepted` rows are read (`splits.area_edge_calls`); the area-cut gate's G6 stops the
    #: build on any such stretch no accepted row covers, and on a stale row.
    area_edge_calls: Annotated[FilePath, At("waters/area_edge_calls.json")]
    #: AUTHORED (T1710): the failed points of a cut that stands on its other lines, each accepted by the owner with the
    #: reason the build must measure there. Read by `atlas.promote` alone (`splits.missed_point_calls`), never by the
    #: build; a failed point no `accepted` row names, and a stale row, refuse the promote.
    missed_point_calls: Annotated[FilePath, At("waters/missed_point_calls.json")]
    #: AUTHORED (T1242, owner 2026-11-27): the braid loops the map build never removes BY NAME (a book row or DFO place
    #: names them, or the owner holds them), one row per water with its blue lines and the row's own words. Read by
    #: the atlas build's loop pass (`graph.prune.loop_keeps`); a listed blue line the atlas lacks stops the build.
    loop_exemptions: Annotated[FilePath, At("waters/loop_exemptions.json")]
    #: AUTHORED (T806, T1382): channels drawn BY HAND for a recorded owner decision (today the Sheldens Creek estuary
    #: channel), one named line each, vertex order the flow (head first). Read by the added-streams generator
    #: (`added_streams.clean`); not a fetched source, so it is curated, not under the source root.
    manual_streams: Annotated[FilePath, At("waters/manual_streams.geojson")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class DfoSalmon(_Tree):
    """DFO salmon: the curated places DFO's rules bind to (`places/region-*.json`, was `regulations/entries/
    dfo_salmon/`) and the limits wording as a closed registry (`pipeline.regs.dfo_salmon.wording`), AUTHORED; the
    feeds worker reads synced copies (`pipeline.deliver.sync_inputs`)."""

    model_config = _STRICT

    #: The curated DFO locations, one file per region (item ids, extents); synced to the feeds worker as R2
    #: `private/feeds/dfo/entries/` (`pipeline.deliver.sync_inputs`).
    places: Annotated[DirectoryPath, At("dfo_salmon/places")]
    #: AUTHORED (templates reviewed by hand; `pipeline.regs.dfo_salmon.wording`); synced to R2
    #: `private/feeds/dfo/wording.json` (`pipeline.deliver.sync_inputs`), the feeds worker's ONLY copy.
    wording: Annotated[FilePath, At("dfo_salmon/wording.json")]
    #: AUTHORED: the DFO places that KEEP their tidal water, each with its stated reason;
    #: every other place has the run's tidal sections subtracted (`pipeline.atlas.reach.dfo_salmon.load_tidal_calls`).
    tidal_calls: Annotated[FilePath, At("dfo_salmon/tidal_calls.json")]
    #: AUTHORED: the places the page defaults and cascade scopes bind (`entries.load_scope_places`), read
    #: by the atlas promote guards too (`promote.curated_boundary_ids`: a moved cut it names stops the promote).
    scope_places: Annotated[FilePath, At("dfo_salmon/scope_places.json")]
    #: AUTHORED (T1645): DFO's fishery notices whose rules its region pages leave out, each approved by the owner
    #: (`pipeline.regs.dfo_salmon.notices`); synced to R2 `private/feeds/dfo/notices.json`
    notices: Annotated[FilePath, At("dfo_salmon/notices.json")]
    #: AUTHORED (T1645): where those notices hold when no place of a page does (`pipeline.regs.dfo_salmon.notice_places`):
    #: the reach run binds them, the bundle puts them first on their waters. The promote guards read it too, but a cut on an
    #: unnamed line (`blk:`) is on no registry item, so no guard sees that one move
    notice_places: Annotated[FilePath, At("dfo_salmon/notice_places.json")]
    #: REVIEWED: the closed areas the owner confirmed, one record per closed area of a DFO row's entry B (a stretch
    #: between two cuts, or a circle), written only by the review apply (`pipeline.regs.review.closed_areas`); the reach
    #: run binds the live ones and the bundle ships them. A plain `Path` ON PURPOSE: the key must be stated, the file
    #: MAY BE ABSENT (it is born with the owner's first confirm; a review copy with no marks has none).
    closed_areas: Annotated[Path, At("dfo_salmon/closed_areas.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class Review(_Tree):
    """The curation review's REVIEWED data: `marks` is the append-only store of every
    reviewer's mark (`pipeline.regs.review.marks`), checked in empty before the first mark.

    The marks are REVIEW STATE. No build reads them: what they decide lands in the curated files via the
    apply paths (`pipeline.regs.review.apply`, decisions held in memory), so the path is NOT required to exist here
    (a build runs with it absent); `marks.load` still raises on a missing store for its readers."""

    model_config = _STRICT

    #: REVIEWED: the reviewers' marks, append-only. A plain `Path` ON PURPOSE (the one curated file besides `closed`
    #: that may be absent): the key must be stated, the file need not exist.
    marks: Annotated[Path, At("review/marks.jsonl")]
    #: owner calls on PROPOSED splits the marks cannot carry (the store is append-only, never
    #: edited): a cut's confidence (`marks.ConfidenceOverride`). Meant to fold into `tidal_limits` later.
    proposal_overrides: Annotated[FilePath, At("review/proposal_overrides.json")]
    #: The CLOSED review domains (`pipeline.regs.review.closed`) — beside the marks, never required to exist
    #: (absent = nothing closed); the apply and the review app skip a domain listed here. A plain `Path` on purpose, as
    #: `marks`: the key must be stated, the file may be absent.
    closed: Annotated[Path, At("review/closed.json")]
    #: REVIEWED: the owner's carries, a DFO place's decision kept on while its binding is the one that decision made
    #: (`pipeline.regs.review.owner_carry`). A plain `Path`: the file MAY BE ABSENT (absent = nothing carried).
    owner_carries: Annotated[Path, At("review/owner_carries.json")]
    #: REVIEWED: the owner's check-again list, marks he wants to see again with why, who and when
    #: (`pipeline.regs.review.recheck`). A plain `Path`: the file MAY BE ABSENT (absent = nothing listed).
    recheck: Annotated[Path, At("review/recheck.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class Regulations(_Tree):
    """The synopsis corpus and the book. `synopsis` is the per-region rule corpus (was `entries/catalogue`) — the
    format `pipeline/docs/18-how-regulations-are-stored.md` describes: a rule is a TYPE plus named CONDITIONS and the
    label is generated."""

    model_config = _STRICT

    #: The parsed synopsis rows, one file per region.
    synopsis: Annotated[DirectoryPath, At("regulations/synopsis")]
    #: AUTHORED: a book water name -> the FWA water(s) it means (was `overrides.json`).
    book_name_links: Annotated[FilePath, At("regulations/book_name_links.json")]
    #: THE BOOK'S TEXT, transcribed verbatim (`definitions.md` p.80, `water-specific-tables.md`
    #: p.4, `licensing.md` pp.6-7, `region-*.md`): source text, read by the answers glossary.
    reference: Annotated[DirectoryPath, At("regulations/reference")]
    #: ACCEPTED: every printed-word read the reach made that matched on the accepted run; a listed read that
    #: stops matching stops the reach run (`pipeline.atlas.reach.word_reads`).
    word_reads: Annotated[FilePath, At("regulations/word_reads.json")]
    #: AUTHORED: the owner's rulings on the export's two closure scans, a dated water release / a water
    #: row's quota under a blanket closure (`pipeline.deliver.export.closures.under_closure_calls`).
    under_closure_calls: Annotated[FilePath, At("regulations/under_closure_calls.json")]
    #: AUTHORED, ACCEPTED ROWS ONLY: waters closed to fishing by a city, park board or other local authority, not
    #: by the synopsis (`region-*.json`, each entry a water's closure with its `authority` cited). A second ENTRY SOURCE
    #: beside `synopsis` (`parsing.io.entry_sources`); read and checked by `pipeline.regs.local_closures`.
    local_closures: Annotated[DirectoryPath, At("regulations/local_closures")]
    #: AUTHORED (T1801): the closed part of a lake as a shape, for a closure held on the lake as an undrawn part. A place,
    #: never a rule: the days are the rule's (`pipeline.deliver.closed_parts`). Drawn on the Game fish map only.
    closed_lake_parts: Annotated[FilePath, At("regulations/closed_lake_parts.geojson")]
    #: SOURCE TEXT (T1942): B.C.'s own list of classified waters (B.C. Reg. 125/90, Schedule A), copied from the law's page
    #: with its date (`python -m pipeline.regs.classified_law --read`), which holds the synopsis's classes against it.
    classified_waters_law: Annotated[FilePath, At("regulations/classified_waters_law.json")]
    #: MACHINE-MADE, ADOPTED (T1383): THE synopsis extraction the parsed entries were read from (`pdfplumber` over the
    #: synopsis PDF, `pipeline.regs.extraction.extract_synopsis`; no LLM). In git beside `synopsis`, not a bucket pin: a
    #: new book's extraction is adopted by copying it here (docs/runbooks/annual-synopsis.md step 9). A plain `Path`:
    #: the mini world's curated tree has none (nothing it builds reads it); a reader of a missing file fails loudly.
    synopsis_raw_data: Annotated[Path, At("regulations/synopsis_raw_data.json")]
    #: MACHINE-MADE (T1383): where each row of `synopsis_raw_data` is on its PDF page, the rules' book highlight
    #: (`python -m pipeline.regs.extraction.row_boxes`, cut from that very extraction). A plain `Path`, as
    #: `synopsis_raw_data`.
    row_boxes: Annotated[Path, At("regulations/row_boxes.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class Gauges(_Tree):
    """The gauge matching domain: a station id -> FWA keys, plus the hand review of it.

    `match_calls` is an INPUT to matching and is never written by a program. `matches` is
    regenerated wholesale. Two files rather than one is what makes a regenerate PHYSICALLY
    unable to harm the review — the safety is in the filesystem, not in code remembering."""

    model_config = _STRICT

    #: PROMOTED: a machine produced it and a person approved it; regenerated wholesale (only
    #: `pipeline.gauges.generate.promote` writes it).
    matches: Annotated[FilePath, At("gauges/matches.json")]
    #: AUTHORED: an INPUT to matching, never written by a program.
    match_calls: Annotated[FilePath, At("gauges/match_calls.json")]
    #: ECCC's stated water-body type is scraped SOURCE data: `SOURCE.station_waterbody_types`
    #: (`pipeline.gauges.generate.waterbody_type.TYPES_FILE`), not a curated key. The gauge review QUEUE
    #: (`candidates.json`) is machine output: `GENERATED.gauges.candidates`.
    #: AUTHORED — level stations the tide or a tidal river's backwater moves, each with its reason, joined
    #: with HYDAT's own tidal remarks by `pipeline.gauges.consume.tidal` into the bundle's `gauge.tidal`.
    tidal_stations: Annotated[FilePath, At("gauges/tidal_stations.json")]
    #: AUTHORED — level stations a LAKE below them backs up (a standing backwater), each naming the lake
    #: and quoting the HYDAT remark that says so, checked against the record by `pipeline.gauges.consume.tidal` into
    #: the bundle's `gauge.backwater`.
    backwater_stations: Annotated[FilePath, At("gauges/backwater_stations.json")]
    #: AUTHORED — parts of a cut lake whose level is not the lake's (below a narrows), each with its reason and source: they
    #: read no gauge of the other parts (`pipeline.gauges.consume.lake_parts`, T1858).
    own_level_parts: Annotated[FilePath, At("gauges/own_level_parts.json")]
    #: AUTHORED — gauges on a DIVERSION canal that speak for the river above its intake instead of the
    #: gauges named (the owner's ruling that a canal gauge also serves its river: `pipeline/docs/RULINGS.md` P54),
    #: checked against HYDAT by `pipeline.gauges.consume.diversion` into the bundle's `gauge.diversion` and the intake
    #: placement.
    diversion_stations: Annotated[FilePath, At("gauges/diversion_stations.json")]
    #: Gauges whose live level is on a different zero (datum) than their HYDAT record — one row per
    #: change, each `proposed` until the owner accepts it; only an ACCEPTED row with a known offset puts the record on
    #: today's zero (`pipeline.gauges.feed.datum`, read by `climatology`).
    datum_change_stations: Annotated[FilePath, At("gauges/datum_change_stations.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class RunTiming(_Tree):
    """Run timing: the authored curation (`run_calls.json`, was `review.json`). The parsed timings (`timing.json`, `pipeline/runtiming/
    timing.py`) are source data, `SOURCE.run_timing / "timing.json"`."""

    model_config = _STRICT

    #: AUTHORED, and short by design: run labels only where the CU names do not already separate two runs (most
    #: state their own), and `coverage_gaps`, the waters an angler will look up and find nothing for.
    run_calls: Annotated[FilePath, At("runtiming/run_calls.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class InSeason(_Tree):
    """The provincial in-season notices bound to waters (`notice_waters.json`, was `matches.json`;
    `pipeline.regs.inseason.matches`), AUTHORED — written by the review app's In-season tab or by hand, never by a
    generator. The owner's matches only: their resolved ranges are generated (`matches.resolved_path()`)."""

    model_config = _STRICT

    #: AUTHORED: an in-season feed row id -> the waters (extents) it applies to.
    notice_waters: Annotated[FilePath, At("inseason/notice_waters.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class Bathymetry(_Tree):
    """The lake bathymetry charts matched to lakes: the owner's accepted matches, frozen. Written ONLY by
    `python -m pipeline.bathymetry.accept`, one owner decision per row, from the proposals under `GENERATED.bathymetry`;
    the lake facts step of deliver reads them. The accepted PLACINGS of the vector depth sheets (T1267) are written ONLY by
    `python -m pipeline.bathymetry.placings`; the printed charts' depth units by a person reading them."""

    model_config = _STRICT

    #: PROMOTED (T1267): the vector depth sheets ACCEPTED onto their lakes, frozen: the fitter run of record's `high` /
    #: `high_stretched` placings plus every chart the owner marked right (his adjustment composed and kept as saved).
    #: Written ONLY by `python -m pipeline.bathymetry.placings` (through `curated_write`); an accepted row is never
    #: rewritten by a rerun. Nothing of a lake's depth ships without its row here (owner 2026-11-28).
    placings: Annotated[FilePath, At("bathymetry/placings.json")]
    #: AUTHORED (T1267): the depth unit each printed chart states, read off the PDF's title block by a person, for the
    #: sheets whose vector file says no units (the words read, where, the page). `placings` holds a sheet out until
    #: its row here names a unit.
    sheet_units: Annotated[FilePath, At("bathymetry/sheet_units.json")]
    #: AUTHORED (T1648): the lakes whose depth or clarity the Province's survey table files under another lake's number,
    #: or holds wrong, each row from the lake's own printed chart. Read by the water facts' lakes builder.
    lake_surveys: Annotated[FilePath, At("bathymetry/lake_surveys.json")]

    #: PROMOTED: chart -> lake matches the owner accepted (or refused, with the reason). A plain `Path`: the file MAY BE
    #: ABSENT until the first accept writes it.
    matches: Annotated[Path, At("bathymetry/matches.json")]
    #: PROMOTED: contour-map -> lake matches the owner accepted (`accept --set contours`). A plain `Path`: the file MAY
    #: BE ABSENT until the first accept writes it.
    contour_matches: Annotated[Path, At("bathymetry/contour_matches.json")]
    #: PROMOTED (T1912): the printed charts the app shows, each with its year, its unit and where its sheet lies on each of
    #: its lakes (`pipeline.bathymetry.chart_list`). A plain `Path`: the mini world's curated tree has none; the
    #: loader raises on a missing file.
    charts: Annotated[Path, At("bathymetry/charts.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class Stocking(_Tree):
    """Which lake each stocking record belongs to (T200): reviewed matches, frozen. No build stage reads them; the feeds
    worker reads its own copy (`pipeline.stocking.matches.for_worker`)."""

    model_config = _STRICT

    #: PROMOTED: lake code -> the lake, with its proof (`pipeline.stocking.matches`). A plain `Path`: the mini world's
    #: curated tree has none (nothing it builds reads it); the loader raises on a missing file.
    matches: Annotated[Path, At("stocking/matches.json")]

    _abs = field_validator("*", mode="before")(_under("curated"))


class Curated(_Tree):
    """Every path whose loss costs human time rather than CPU. Each group is a folder of that name under the curated
    root, and each path a name under that root (`TREES`).

    `base` is the root this tree was joined to: `roots.curated`, or the whole copy `CURATED_ROOT` names. It is not a
    key of config.yaml (stating `curated.base` is an unknown key); the validation context supplies it."""

    model_config = _STRICT

    waters: Waters
    regulations: Regulations
    review: Review
    gauges: Gauges
    runtiming: RunTiming
    inseason: InSeason
    dfo_salmon: DfoSalmon
    bathymetry: Bathymetry
    stocking: Stocking

    _base: Path = PrivateAttr()

    @model_validator(mode="after")
    def _joined_to(self, info: ValidationInfo) -> "Curated":
        self._base = Path(info.context["roots"]["curated"])
        return self

    @property
    def base(self) -> Path:
        """The curated root this tree was joined to (`roots.curated`, or the `CURATED_ROOT` copy). Records the root (no
        leaf): `make_root` copies the directory, whatever its keys name."""
        if self._reads is not None:
            self._reads.root_read()
        return self._base


class Roots(BaseModel):
    """THE ROOTS (config.yaml `roots:`): where each tree of data lives, relative to the repo root (or absolute). Every
    other path is a name under the root of its block (`TREES`), so moving a tree is one line of config.yaml."""

    model_config = _STRICT

    #: Fetched from an authority, re-downloadable. Read through `SOURCE` (`SOURCE.osm_places`,
    #: `SOURCE.layer("lakes")`).
    source: DirectoryPath
    #: Human-owned, not recreatable at any price. Read through `CURATED`.
    curated: DirectoryPath
    #: Computed, re-runnable. Created on demand: a fresh checkout has run nothing, so this must not require it. Read
    #: through `GENERATED`.
    generated: Path
    #: The shipped set, NOT a build artifact: only what an app downloads. Holds `<data_release>/`,
    #: `tiles/<tile_version>/` (the geometry-only atlas, the outside-BC mask, the map assets) and `basemap/`. Read as
    #: `ROOTS.release`.
    release: Path
    #: Gitignored machine state outside data/ (the DFO salmon page cache). Its paths are the `cache:` block.
    cache: Path

    _abs = field_validator("*", mode="before")(_absolute)


# ======================================================================================
# generated/ — everything a program writes
# ======================================================================================


class GeneratedAtlas(_Tree):
    """Graph builds: `full/`, plus any small named build (`--gnis` / `--bbox`, named by `--out`). Which build is the
    default is config.yaml's `atlas_build` (`Generated.build`)."""

    model_config = _STRICT

    #: Written by `pipeline.atlas.build --out`: `full/`, or a small named build (`--gnis` / `--bbox`, e.g. `adams/`);
    #: each holds graph.pkl, registry.json, geometries.pkl, item_points.json, splits.resolved.json.
    builds: Annotated[Path, At("atlas")]

    _abs = field_validator("*", mode="before")(_under("generated"))


class GeneratedRegs(_Tree):
    model_config = _STRICT

    #: The extractor's working output (`pipeline.regs.extraction.extract_synopsis` with no output named): `row_images/`,
    #: the row crops the review tool shows. The extraction itself is in git (`CURATED.regulations.synopsis_raw_data`, T1383).
    extraction: Annotated[Path, At("regs/extraction")]
    #: The LLM parse work dir: batches/, responses/, reviews/ (`pipeline.regs.parsing.io.default_work_dir`).
    parse: Annotated[Path, At("regs/parse")]
    #: The DFO salmon scrape: locations/, rules/, untangled/, and the typed feed (typed/).
    dfo_salmon: Annotated[Path, At("regs/dfo_salmon")]
    entries_backup: Annotated[Path, At("regs/entries_backup")]
    #: The export's data file (`pipeline.deliver.export`), `ui-rules-export.json`; its guide, answers and card check are
    #: written beside it.
    export: Annotated[Path, At("regs/ui-rules-export.json")]

    _abs = field_validator("*", mode="before")(_under("generated"))


class GeneratedGauges(_Tree):
    model_config = _STRICT

    #: The local dev feed: per-station JSON (`<station>.json`) plus `index.json`, `obs.json`, `clim.json`.
    feeds: Annotated[Path, At("gauges/feeds")]
    #: The matcher's RAW output (`pipeline.gauges.generate.match`), never the curated file: only
    #: `promote` writes `CURATED.gauges.matches`, and only after it has shown what would be demoted.
    match: Annotated[Path, At("gauges/match.json")]
    #: The REVIEW QUEUE — matches `pipeline.gauges.generate.promote` did not promote (an independent check
    #: disagreed), with their evidence. Written by promote beside the curated `matches`; committed (data/.gitignore)
    #: so `check_curated --ci` sees the queue in CI too. Machine output, so not curated.
    candidates: Annotated[Path, At("gauges/candidates.json")]
    #: The datum / relocation remarks HYDAT holds for the roster, parsed: PROPOSALS
    #: (`pipeline.tools.audit.datum_remarks`), never in effect; the curated rows are `CURATED.gauges.datum_change_stations`.
    #: Committed (data/.gitignore) because those curated rows cite it.
    datum_proposals: Annotated[Path, At("gauges/datum_proposals.json")]
    #: HYDAT's daily means per station (`pipeline.gauges.feed.hydat_daily`, one `<station>.json` each; the deploy
    #: scripts upload them as `feeds/hydat`). Static between HYDAT releases; its stale files are pruned.
    hydat_daily: Annotated[Path, At("gauges/hydat_daily")]

    _abs = field_validator("*", mode="before")(_under("generated"))


class Generated(_Tree):
    """Where computed data goes. Losing any of it costs CPU, never human time.

    Every field is a plain `Path`, not a `DirectoryPath`: a fresh checkout has run nothing,
    so requiring these to exist would make the config unloadable before the first build.
    That permissiveness is exactly what `output/` got wrong — a missing output directory was
    created on demand, so a build could write somewhere new and a reader could go on reading
    the old place, and neither would say so.

    The rule that replaces it is asymmetric, and it is the whole point of this class:

        a WRITER may create its directory      -> `mkdir(...)`
        a READER may not                       -> `require_build(...)`, which raises

    `require_build` names the command that produces what is missing, so the failure is one
    line and actionable instead of a FileNotFoundError three frames down naming a pickle.
    """

    model_config = _STRICT

    atlas: GeneratedAtlas
    #: The reach binding (`pipeline.atlas.reach`): rule -> sections, one directory per build.
    reaches: Annotated[Path, At("reaches")]
    #: A deliverable: the bundle stage's output (`pipeline.deliver.bundle`).
    bundle: Annotated[Path, At("bundle")]
    #: A deliverable: the tiles stage's output (`pipeline.deliver.tiles`).
    tiles: Annotated[Path, At("tiles")]
    #: (T1332) The facts stage's sidecar (`pipeline.atlas.water_facts`): the fetched per-water sources linked to the
    #: atlas's waters, one directory per atlas build (`water_facts.sqlite`, `report.json`); the deliver step packs it.
    water_facts: Annotated[Path, At("water_facts")]
    #: The added-streams review artifacts (`pipeline.atlas.waters.added_streams`): the mapcheck / verify_map html, the
    #: demo gpkg, the OSM candidates.
    added_streams: Annotated[Path, At("added_streams")]
    #: Ad-hoc candidate dumps from one-off audits, looked at once and thrown away; nothing downstream reads them. Kept
    #: out of the domain folders on purpose.
    scratch: Annotated[Path, At("scratch")]
    regs: GeneratedRegs
    gauges: GeneratedGauges
    #: The CU polygons `pipeline.runtiming.parse` stitches from the cached Explorer tiles (`cu_polygons.geojson`, read
    #: by `pipeline.runtiming.feed.release`, which `pipeline.deliver runtiming` runs) and the run-timing feed (`feed/`);
    #: re-runnable from `data/source/psf/run_timing/`.
    runtiming: Annotated[Path, At("runtiming")]
    #: `feed/matches.json`: what `pipeline.regs.inseason.publish` writes for the app. The local tile server serves
    #: `feed/` as `/feeds/inseason/`; in production it is R2 `feeds/inseason/`, beside the feeds worker's `index.json`
    #: (in dev `--feed` copies a captured `index.json` beside it). `resolved.json`: the curated matches resolved on a
    #: release (`pipeline.regs.inseason.resolve`), never committed.
    inseason: Annotated[Path, At("inseason")]
    #: The curation review's machine-written inputs (candidates, pre-verify, suggestions, the river-widening sample in
    #: `q154/`, the mined name candidates, the fix proposals of `regs.review.proposals`) — moved out of docs/; the
    #: review app and `regs/review/*` read them.
    #: Committed (data/.gitignore) because the review app reads them; nothing human-made lives here.
    review: Annotated[Path, At("review")]
    #: The slough finder's output (`slough-automark.json`, `candidates_v2.json.gz`) the slough review reads
    sloughs: Annotated[Path, At("sloughs")]
    #: The fix proposals' side rebuilds, one directory per proposal id + digest (`proposals.side_dir`): the
    #: patched curated copies, the side atlas, its reach run
    side: Annotated[Path, At("side")]
    #: The bathymetry PROPOSALS (`proposals.json`: charts, `contour_proposals.json`: contour maps), machine output
    #: rewritten freely by `pipeline.bathymetry.propose` / `contours`; the owner's accepts go to `CURATED.bathymetry`.
    bathymetry: Annotated[Path, At("bathymetry")]
    #: The FIDQ stocking PROPOSALS (`proposals.json`, `pipeline.stocking.propose`): evidence only, no accept reads them.
    stocking: Annotated[Path, At("stocking")]
    #: A copy of the regulations store kept only on request (`deliver all --debug-json`, or `deliver store` run alone):
    #: `regs.sqlite` (`pipeline.deliver.store.DEBUG_OUT`). Nothing reads it.
    debug: Annotated[Path, At("debug")]
    #: The release's shrunk copies of the synopsis PDF, cached by the source's digest
    #: (`pipeline.deliver.release.synopsis`).
    synopsis: Annotated[Path, At("synopsis")]
    #: The steelhead generator's output (`pipeline.regs.steelhead.known_waters`): the generated list
    #: `steelhead_waters.json` that `pipeline.regs.steelhead.accept` compares with the curated one, and its review csv.
    steelhead: Annotated[Path, At("steelhead")]
    #: (T1382) The B.C. outline made from the wildlife management units (`pipeline.atlas.splits.bc_boundary`): the
    #: drawing copy `bc_boundary.geojson`, the exact cache `bc_boundary.exact.wkb` (+ `.json`, its stamp) and the tile
    #: mask `bc_outside.geojson` (`pipeline.deliver.tiles.boundary`). Rebuilt from the units, never fetched.
    outline: Annotated[Path, At("outline")]
    #: The curated writer's backups and its log of who wrote what (`pipeline.common.curated_write`); a `CURATED_ROOT`
    #: copy keeps its own beside the copy instead.
    curated_writes: Annotated[Path, At("curated_writes")]

    #: Every field (a list of names left a new Path field relative, silently); `_absolute` passes the sub-blocks'
    #: dicts through untouched.
    _abs = field_validator("*", mode="before")(_under("generated"))

    #: config.yaml's `atlas_build`, set by `Config` (a setting, not a path of this tree: `build()` reads it)
    _atlas_build: str = PrivateAttr()

    # --- builds -----------------------------------------------------------------------

    def build(self, name: str | None = None) -> Path:
        """The path of a build. Does NOT check it exists — for writers and for messages. With no name: the default
        build, config.yaml's `atlas_build` (recorded as that key)."""
        builds = self.atlas.builds
        if name:
            return builds / name
        if self._reads is not None:
            _trace.config_read("atlas_build", self._atlas_build)
        return builds / self._atlas_build

    def require_build(self, name: str | None = None) -> Path:
        """The path of a build that must already be there, or raise saying how to make it."""
        p = self.build(name)
        if not p.is_dir():
            raise FileNotFoundError(
                f"no build at {p} — build it:\n"
                f"    PYTHONPATH=\"$PWD\" .venv/bin/python -m pipeline.atlas.build "
                f"--full --out {p}"
            )
        return p

    def registry(self, name: str | None = None) -> Path:
        """`registry.json` of a build that must already be there.

        This replaces `default_registry_path()`, which returned
        `output/pipeline/graph/registry.json` — a directory that never existed on disk — and
        was the declared default of seven parser tools.
        """
        return self.require_build(name) / "registry.json"

    def mkdir(self, key: str, *parts: str) -> Path:
        """The directory a declared key names (`parts` below it), created. For WRITERS only. A name that is no key of
        `generated:` is refused: every folder a program writes is declared."""
        p = getattr(self, key) if key in type(self).model_fields else None
        if not isinstance(p, Path):
            raise KeyError(f"`generated:` has no folder {key!r}: declare it (pipeline.common.curated, `At`)")
        p = p.joinpath(*parts)
        p.mkdir(parents=True, exist_ok=True)
        return p


# ======================================================================================
# source/ — the named source files
# ======================================================================================


class Source(BaseModel):
    """The source files that have a name of their own (`source:`), each RELATIVE to the source root (`roots.source`).
    Read them as `SOURCE.fwa` (a layer as `SOURCE.layer("lakes")`), never as a literal: one name per file, so the
    fetcher that writes a file and the readers that open it cannot disagree about where it is. Everything
    `data/fetch_data.py` writes lands under the source root: a fetcher that writes where no reader looks is how a
    freshness gate goes quiet about a file nobody is reading. Every other source file is still `SOURCE / "<file>"`.

    Every name is declared here (`At`); config.yaml states none (T1333 step 5 retired the one it stated, the one-file
    gpkg's, with the file). The validated model holds each one joined to the source root (`TREES`), so every path of
    the model is absolute and none resolves against the current directory. Fetched, so nothing here must exist: a CI
    runner has no gpkg, and a reader raises naming the file."""

    model_config = _STRICT

    #: The repo copy of the synopsis PDF, tracked in git: the edition the entries were read from (gov.bc.ca's
    #: revision of 2026-12-02, T1179). The page numbers, the synopsis period and the extractor read it.
    synopsis_pdf: Annotated[Path, At("bc_copyright/fishing_synopsis.pdf")]
    #: The Province's 2026-08 revision of the book, kept beside it for the extraction checks (T1190); nothing builds from it.
    synopsis_pdf_2026_08: Annotated[Path, At("bc_copyright/fishing_synopsis.2026-08.pdf")]
    #: `data/fetch_data.py`'s download and unzip directory (the FWA zips and their .gdb). Scratch: safe to delete.
    fetch_temp: Annotated[Path, At("temp_bc_data")]
    #: (T1267) The Province's 2001 vector depth files, one zip per sheet (`python -m pipeline.bathymetry.fetch_vectors`),
    #: git-ignored, each zip pinned (T1333). Read ONLY through `pipeline.bathymetry.vectors.zip_path`, which checks each
    #: zip against `bathymetry_vectors_sha256` and raises naming the file and the fetch command.
    bathymetry_vectors: Annotated[Path, At("bc/bathymetry_vectors")]
    #: (T1267) The committed sha256 of every vector zip a placing may read (`bathy-vector-hashes/1`): a build proves its
    #: input against it. (T1333) Beside its folder, as the folder's `<stem>.source.json` is.
    bathymetry_vectors_sha256: Annotated[Path, At("bc/bathymetry_vectors.sha256.json")]

    # (T1333) ONE FILE PER UPSTREAM DATASET, in a folder per publisher and licence: `fwa/` the Freshwater Atlas and
    # `bc/` the Province's other layers (both OGL-BC), `osm/` OpenStreetMap (ODbL), `parcelmap/` ParcelMap BC (OGL-BC),
    # `dfo/` DFO (OGL-Canada), `cwf/` the Canadian Wildlife Federation (CC BY-NC-SA 4.0), `weller/` Weller et al. (CC0),
    # `nrcan/` Natural Resources Canada (OGL-Canada).
    # Each file has its `<stem>.source.json` beside it (day, basis, rows per layer, and its `_licence`), its DATASETS
    # entry in `data/fetch_data.py` and its own pin. A layer is snake_case, a plural noun for what one feature is, and
    # no publisher or licence in its name (the folder says it); a file holding one dataset is named for its layer. Read
    # a layer as `SOURCE.layer("lakes")` (`SOURCE_LAYERS`), never by its file.
    #: The Freshwater Atlas (FWA_BC.zip + FWA_STREAM_NETWORKS_SP.zip): one publication, one day, one licence, so one
    #: file of six layers (`SOURCE_LAYERS`).
    fwa: Annotated[Path, At("fwa/fwa.gpkg")]
    #: The FWA coast the coast-crossing tidal cut reads (`pipeline.atlas.splits.coast`).
    fwa_coast: Annotated[Path, At("fwa/coast.gpkg")]
    #: BC Parks, ecological reserves and protected areas (TA_PARK_ECORES_PA_SVW).
    provincial_parks: Annotated[Path, At("bc/provincial_parks.gpkg")]
    #: The national parks in B.C. (CLAB_NATIONAL_PARKS; "Access Only" on its record, OGL-BC by the Province's word to the
    #: owner, 2026-11-30, an accepted risk).
    national_parks: Annotated[Path, At("bc/national_parks.gpkg")]
    #: Historic places (HIST_HISTORIC_ENVIRONMNT_PA_SV; Access Only on its record, OGL-BC as `national_parks`).
    historic_sites: Annotated[Path, At("bc/historic_sites.gpkg")]
    #: Wildlife management areas (TA_WILDLIFE_MGMT_AREAS_SVW).
    wildlife_management_areas: Annotated[Path, At("bc/wildlife_management_areas.gpkg")]
    #: The wildlife management units (WAA_WILDLIFE_MGMT_UNITS_SVW): the regions, and the B.C. outline (their union).
    wildlife_management_units: Annotated[Path, At("bc/wildlife_management_units.gpkg")]
    #: The bathymetric survey map sheets' footprints (BATH_SURVEY_MAP_SHEETS_SVW; Access Only on its record, OGL-BC as
    #: `national_parks`). Not `bc_bathymetry_sheets.json`, the sheets' catalogue.
    bathymetry_sheet_footprints: Annotated[Path, At("bc/bathymetry_sheet_footprints.gpkg")]
    #: (T218, in T1296) The Province's DIGITISED lake depth layer (BATH_LAKE_BATHYMETRIC_SP, "Bathymetric Maps of
    #: Surveyed Lakes"): nested depth slices, one polygon per depth per lake. Read ONLY through
    #: `pipeline.bathymetry.digitised`, which bands them on the lakes no vector chart covers.
    lake_depth_slices: Annotated[Path, At("bc/lake_depth_slices.gpkg")]
    #: DFO's Pacific Fishery Management Areas as GeoBC publishes them (DFO_PFMA_STAT_AREA_BDRY_SP; Access Only on its
    #: record, OGL-BC as `national_parks`). MANAGEMENT_AREA 0 is land and filler.
    fishery_management_areas: Annotated[Path, At("bc/fishery_management_areas.gpkg")]
    #: Provincial Obstacles to Fish Passage (FISS_OBSTACLES_PNT_SP).
    fiss_obstacles: Annotated[Path, At("bc/fiss_obstacles.gpkg")]
    #: BC Dams (WRIS_DAMS_PUBLIC_SVW): the crest lines.
    dams: Annotated[Path, At("bc/dams.gpkg")]
    #: PSCIS stream-crossing assessments (PSCIS_ASSESSMENT_SVW; Access Only on its record, OGL-BC by the owner's Q165).
    pscis_crossings: Annotated[Path, At("bc/pscis_crossings.gpkg")]
    #: (T1332) Known BC Fish Observations, whole (FISS_FISH_OBSRVTN_PNT_SP, ~382k points): the columns the species table
    #: reads, `fish_observations`.
    fish_observations: Annotated[Path, At("bc/fish_observations.gpkg")]
    #: (T1332) Lake Inventory Surveys (FISS_LAKE_SURVEYS_SVW): depths, Secchi, shoal, elevation, report link.
    lake_surveys: Annotated[Path, At("bc/lake_surveys.gpkg")]
    #: (T1332) Recreation Sites and Trails BC points (FTEN_REC_SITE_POINTS_SVW), WITHOUT the operator name and phone
    #: fields: a person's contact details never enter the repo.
    rec_sites: Annotated[Path, At("bc/rec_sites.gpkg")]
    #: (T1332) FWA obstructions (falls, rapids, dams; FWA_OBSTRUCTIONS_SP) with their own blue line and route measure.
    fwa_obstructions: Annotated[Path, At("bc/fwa_obstructions.gpkg")]
    #: (T1332) The BC Parks API, keyed by endpoint (facilities, activities, camping types, protected areas); a JSON of
    #: no layer. Fetched at build time only: the app never calls it.
    parks_api: Annotated[Path, At("bc/parks.json")]
    #: (T1332) An Overpass snapshot of B.C.'s slipways, piers, fishing platforms, marinas, campsites and waterfalls, every
    #: tag, the answer as returned (a JSON of no layer).
    access_points: Annotated[Path, At("osm/access_points.json")]
    #: (T1332) The Canadian Aquatic Barriers Database's B.C. fishways (GeoJSON; CC BY-NC-SA 4.0, publisher the Canadian
    #: Wildlife Federation).
    fishways: Annotated[Path, At("cwf/fishways.json")]
    #: (T1332) Weller et al. 2023, modelled stream thermalscapes (CC0; Zenodo 8048298 the host), zipped, read in place.
    thermalscapes: Annotated[Path, At("weller/thermalscapes.gdb.zip")]
    #: (T1332) The Province's salmon / steelhead habitat accessibility model (6.7 GB, bchamp object store), the zip's one
    #: member kept byte for byte. Its layer stays the Province's own `model_access` (renaming it would mean writing into
    #: the file), so it is not a `SOURCE_LAYERS` layer: read it by this field, the one file of the layout not named for
    #: its layer. The water facts and `regs.steelhead.known_waters` read it.
    habitat_access: Annotated[Path, At("bc/habitat_access.gpkg")]
    #: (T1647, owner 2026-12-23 "federal") Every Indian reserve in B.C. on the federal map (CLAB_INDIAN_RESERVES, 1,602;
    #: Open Government Licence – Canada): what the `indigenous_land` tint and tags are drawn from. No treaty land is in it.
    indian_reserves: Annotated[Path, At("nrcan/indian_reserves.gpkg")]
    #: OpenStreetMap boundary=aboriginal_lands (Overpass). (T1647) Only its lands that are not reserves are used.
    aboriginal_lands: Annotated[Path, At("osm/aboriginal_lands.gpkg")]
    #: OpenStreetMap land the public may not enter, or only with a permit (Overpass).
    restricted_access_areas: Annotated[Path, At("osm/restricted_access_areas.gpkg")]
    #: OpenStreetMap waterway=waterfall (Overpass).
    waterfalls: Annotated[Path, At("osm/waterfalls.gpkg")]
    #: ParcelMap BC's open parcel fabric, the noise classes dropped, dissolved to one polygon per OWNER_TYPE.
    parcels_by_owner_type: Annotated[Path, At("parcelmap/parcels_by_owner_type.gpkg")]
    #: DFO's tidal boundary, one polygon, built in the repo from DFO's pages (`data/build_tidal_boundary.py`).
    tidal_boundary: Annotated[Path, At("dfo/tidal_boundary.gpkg")]
    #: DFO's tidal-area pages as saved, in dated folders (`data/build_tidal_boundary.py` reads them).
    tidal_area_pages: Annotated[Path, At("dfo/tidal_area_pages")]
    #: (T1382) ECCC's hydrometric gauge roster (`data/fetch_data.py --layers hydrometric_stations`).
    hydrometric_stations: Annotated[Path, At("eccc/hydrometric_stations.json")]
    #: ECCC's own water body type of each gauge (`pipeline.gauges.generate.waterbody_type`).
    station_waterbody_types: Annotated[Path, At("eccc/station_waterbody_types.json")]
    #: HYDAT, the national daily-flow archive (SQLite), and the release date it was fetched at (`hydat.release`, beside it).
    hydat: Annotated[Path, At("eccc/hydat.sqlite3")]
    hydat_release: Annotated[Path, At("eccc/hydat.release")]
    #: The Protomaps BC extract, the basemap's SOURCE (`pipeline.deliver.tiles.basemap` builds the shipped basemap from it).
    basemap: Annotated[Path, At("protomaps/basemap.pmtiles")]
    #: OpenStreetMap places (the gazetteer search and the place tile layer read).
    osm_places: Annotated[Path, At("osm/places.json")]
    #: Hand-picked OpenStreetMap stream lines (the added-streams generator reads: Northrop Channel, Ruskin Channel).
    osm_streams: Annotated[Path, At("osm/streams.geojson")]
    #: The four cities' stream exports (the added-streams generator reads; one folder per city and licence).
    abbotsford_streams: Annotated[Path, At("abbotsford/streams.geojson")]
    burnaby_waterways: Annotated[Path, At("burnaby/waterways.geojson")]
    port_moody_streams: Annotated[Path, At("port_moody/streams.geojson")]
    squamish_watercourses: Annotated[Path, At("squamish/watercourses.geojson")]
    #: The Province's bathymetric survey charts: the WSA catalogue table, the sheet list and the PDFs.
    bathymetry_maps: Annotated[Path, At("bc/bathymetry_maps.csv")]
    bathymetry_sheets: Annotated[Path, At("bc/bathymetry_sheets.json")]
    bathymetry_pdfs: Annotated[Path, At("bc/bathymetry_pdfs")]
    #: The steelhead records of the Province's fish observations (SPECIES_CODE ST) and what was fetched
    #: (`pipeline.regs.steelhead.known_waters`).
    steelhead_observations: Annotated[Path, At("bc/steelhead_observations.json")]
    #: The saved Salmon Explorer pages and the run timings parsed from them (`pipeline.runtiming`; PSF's permission).
    run_timing: Annotated[Path, At("psf/run_timing")]

    _names = field_validator("*", mode="before")(_under("source"))


#: (T1333) EVERY LAYER OF THE FETCHED SOURCE FILES, and the `Source` field of the file that holds it: the one table a
#: reader finds a layer by (`SOURCE.layer`). A layer name is unique across the files.
SOURCE_LAYERS = {
    **{layer: "fwa" for layer in ("streams", "lakes", "wetlands", "manmade_waterbodies", "named_watersheds",
                                  "watershed_groups")},
    "river_polygons": "fwa_coast",
    "assessment_watersheds": "fwa_coast",
    **{layer: layer for layer in ("provincial_parks", "national_parks", "historic_sites", "wildlife_management_areas",
                                  "wildlife_management_units", "bathymetry_sheet_footprints", "lake_depth_slices",
                                  "fishery_management_areas", "indian_reserves", "fiss_obstacles", "dams", "pscis_crossings",
                                  "fish_observations", "lake_surveys", "rec_sites", "fwa_obstructions",
                                  "aboriginal_lands", "restricted_access_areas", "waterfalls", "parcels_by_owner_type",
                                  "tidal_boundary")},
}


# ======================================================================================
# the block read through `project_config.get_config()` (what each path is: its accessor there)
# ======================================================================================


class Cache(BaseModel):
    """Gitignored machine state outside data/, under `roots.cache` (`get_config().dfo_salmon_cache`)."""

    model_config = _STRICT

    #: DFO's saved salmon region pages: raw/ (the newest per region), history/ (every page fetched), manifest.json.
    dfo_salmon: Annotated[Path, At("dfo_salmon")]

    _abs = field_validator("*", mode="before")(_under("cache"))


class Config(BaseModel):
    """THE schema of config.yaml, every block, its files' names included (`At`). Parsed once per loader by
    `parse_config`; `load` / `load_generated` / `load_roots` and `project_config.get_config()` are views on it, so a key
    unknown or missing ANYWHERE stops every process that reads config, naming the key. The roots are validated first
    (`_validate_config`): every other path is joined to one of them."""

    model_config = _STRICT

    roots: Roots
    source: Source
    curated: Curated
    generated: Generated
    cache: Cache
    #: The atlas build the review app serves AND rebuilds into, and every reader's default (`GENERATED.build()`). One
    #: name, read by both: these were two independent hard-codings of "output/v2/full", and the app could rebuild one
    #: directory and read another with nothing saying so. A build NAME under `GENERATED.atlas.builds`, never a path.
    atlas_build: str

    @field_validator("atlas_build")
    @classmethod
    def _a_bare_build_name(cls, v: str) -> str:
        """A NAME of one directory under the builds (`"full"`): never empty, `.` / `..`, or a path (a `/` or `\\`)."""
        if v in ("", ".", "..") or "/" in v or "\\" in v:
            raise ValueError("a bare build name under GENERATED.atlas.builds (as \"full\"), never a path, `.`, `..` or "
                             "empty")
        return v

    @model_validator(mode="after")
    def _default_build(self) -> "Config":
        self.generated._atlas_build = self.atlas_build
        return self


def _names(model: type[BaseModel]) -> dict:
    """{key: name} of every field of `model` that declares its name (`At`), {key: {...}} for a sub-block's."""
    out = {}
    for key, f in model.model_fields.items():
        at = [m for m in f.metadata if isinstance(m, At)]
        if at:
            out[key] = at[0].name
        elif isinstance(f.annotation, type) and issubclass(f.annotation, BaseModel) and (sub := _names(f.annotation)):
            out[key] = sub
    return out


#: Every name the schema declares (`At`), as the nested mapping config.yaml once stated: what `read_config` adds to the
#: parsed file. Taken from the fields themselves, so a name cannot exist without its field.
NAMES = _names(Config)

#: Where files are declared now, said wherever config.yaml states a key in a block of the schema's names
DECLARE_HERE = ("a new file's name is declared in pipeline/common/curated.py: a field there with `At(\"<name>\")` and "
                "its note")


def _schema_only(model: type[BaseModel], at: tuple = ()) -> set[tuple]:
    """The dotted place of every block of `model` whose keys are ALL the schema's names (`At`): config.yaml has
    nothing of its own to state in one (`curated`, `generated.atlas`, `cache`, `source`)."""
    out = set()
    for key, f in model.model_fields.items():
        if isinstance(f.annotation, type) and issubclass(f.annotation, BaseModel):
            sub = _schema_only(f.annotation, (*at, key))
            out |= sub
            if all(any(isinstance(m, At) for m in g.metadata) or (*at, key, k) in sub
                   for k, g in f.annotation.model_fields.items()):
                out.add((*at, key))
    return out


#: The blocks config.yaml has no key of its own in (`_schema_only`): stated empty or null, each is refused by name
SCHEMA_ONLY = _schema_only(Config)


def _names_block(at: tuple) -> bool:
    """Is `at` a block the schema declares names in (`NAMES`)? An unknown key there is a file stated in the wrong place."""
    node = NAMES
    for k in at:
        if not isinstance(node, dict) or k not in node:
            return False
        node = node[k]
    return bool(at) and isinstance(node, dict)


def _config_side(model: type[BaseModel], at: tuple = ()) -> set[str]:
    """Every dotted key config.yaml itself states: each field with no `At` that is not a block (the roots,
    `atlas_build`), and each block that holds one (`roots`)."""
    out = set()
    for key, f in model.model_fields.items():
        if isinstance(f.annotation, type) and issubclass(f.annotation, BaseModel):
            if sub := _config_side(f.annotation, (*at, key)):
                out |= sub | {".".join((*at, key))}
        elif not any(isinstance(m, At) for m in f.metadata):
            out.add(".".join((*at, key)))
    return out


#: The keys config.yaml states (`_config_side`); every other key, a gone one included, is the schema's
CONFIG_SIDE = _config_side(Config)


def declared_in(key: str) -> str:
    """Where the dotted config key `key` is stated: `config.yaml` for one it states (`CONFIG_SIDE`, or `*`, the whole
    file), else `pipeline/common/curated.py`: a name the schema declares, a whole block of them, or a key gone since
    (config.yaml's keys are the few above; a renamed or deleted file name was the schema's)."""
    return CONFIG.name if key == "*" or key in CONFIG_SIDE else "pipeline/common/curated.py"


def _where(path: Path) -> str:
    return CONFIG.name if Path(path).resolve() == CONFIG.resolve() else str(path)


def _validate(model: type[BaseModel], blob: object, path: Path, prefix: tuple = (), note: str = "",
              roots: dict | None = None):
    """`model` validated from `blob`, or `ConfigError` with one line per offending key ("config.yaml: unknown key
    curated.waters.cutz", "... missing key roots.source", "... curated.gauges.matches is null"). `roots`: {tree:
    absolute root} each path is joined to (`TREES`)."""
    try:
        return model.model_validate(blob, context={"roots": roots})
    except ValidationError as e:
        lines = []
        for err in e.errors():
            at = tuple(str(k) for k in (*prefix, *err["loc"]))
            key = ".".join(at) or "(the file)"
            if err["type"] == "extra_forbidden":
                # in a block of the schema's names, an unknown key is a new file stated where files are no longer named
                lines.append(f"unknown key {key}" + (f" ({DECLARE_HERE})" if _names_block(at[:-1]) else ""))
            elif err["type"] == "missing":
                lines.append(f"missing key {key}")
            elif err.get("input", ...) is None:
                lines.append(f"{key} is null: state its value (a key is never `null` for \"not built\")")
            else:
                lines.append(f"{key}: {err['msg']} (got {err.get('input')!r})")
        where = _where(path)
        raise ConfigError("\n".join(f"{where}{note}: {line}" for line in lines)) from e


class _Duplicate(Exception):
    pass


class UniqueKeyLoader(yaml.SafeLoader):
    """`yaml.SafeLoader` that REFUSES a key stated twice in one mapping: PyYAML keeps the last one without a
    word, so a second `cuts:` under `curated.waters` silently repointed the cuts. Used by `read_yaml`, for every reader of
    config.yaml (`parse_config` and the build record's `stepcache.config_now`), so both read by the same rules."""

    def __init__(self, stream):
        super().__init__(stream)
        self._at: dict = {}                       # a mapping node -> its dotted place (parents are built first)

    def construct_mapping(self, node, deep=False):
        at, seen = self._at.get(node, ()), set()
        for k, v in node.value:
            key = self.construct_object(k, deep=True)
            if key in seen:
                raise _Duplicate(f"duplicate key {'.'.join(map(str, (*at, key)))} (line {k.start_mark.line + 1})")
            seen.add(key)
            if isinstance(v, yaml.MappingNode):
                self._at[v] = (*at, key)
        return super().construct_mapping(node, deep=deep)


def read_yaml(path: Path):
    """`path` parsed by `UniqueKeyLoader`, or `ConfigError` naming a duplicate key."""
    try:
        return yaml.load(Path(path).read_text(encoding="utf-8"), Loader=UniqueKeyLoader)
    except _Duplicate as e:
        raise ConfigError(f"{_where(path)}: {e}") from None


def _with_names(blob: dict, names: dict, path: Path, at: tuple = ()) -> dict:
    """`blob` with `names` added; a key stated in both is refused, naming it (each file has one name, in one place). A
    block stated empty or null where config.yaml has no key of its own (`SCHEMA_ONLY`) is refused by name: it states
    nothing, so it is a leftover or a mistake, never a choice. A block stated as anything but a mapping is refused."""
    out = dict(blob)
    for k, v in names.items():
        dotted, mine = ".".join((*at, k)), (*at, k) in SCHEMA_ONLY
        if k not in out:
            out[k] = copy.deepcopy(v)               # a reader's copy: editing it never edits `NAMES`
        elif isinstance(v, dict) and isinstance(out[k], dict) and (out[k] or not mine):
            out[k] = _with_names(out[k], v, path, (*at, k))
        elif isinstance(v, dict) and (out[k] is None or out[k] == {}):
            what = "null" if out[k] is None else "an empty block"
            raise ConfigError(f"{_where(path)}: {dotted} is {what}" + (
                ": remove it (every name in it is declared in pipeline/common/curated.py)" if mine else
                ": state its keys"))
        elif isinstance(v, dict):
            raise ConfigError(f"{_where(path)}: {dotted} is a block of keys, never a value (got {out[k]!r})")
        else:
            raise ConfigError(f"{_where(path)}: unknown key {dotted} (its name is declared in "
                              f"pipeline/common/curated.py, not in config.yaml)")
    return out


def read_config(path: Path | None = None) -> dict:
    """config.yaml parsed (`read_yaml`) with the schema's names added (`NAMES`): THE values every reader sees. The one
    source for the loaders (`parse_config`) and for a build stage's record (`stepcache.config_now` resolves a recorded
    key here), so a recorded `curated.waters.cuts` resolves to the name the loader joined."""
    path = path or CONFIG
    blob = read_yaml(path)
    if not isinstance(blob, dict):
        raise ConfigError(f"{_where(path)}: not a mapping of blocks (got {type(blob).__name__})")
    return _with_names(blob, NAMES, path)


def _validate_config(blob: dict, path: Path) -> Config:
    """`Config` from the parsed file: the roots first, since every other path is a name under one of them; a file whose
    roots are missing or wrong is refused on those alone (each other path would fail only for want of its root)."""
    if "roots" not in blob:
        raise ConfigError(f"{_where(path)}: missing key roots")
    roots = _validate(Roots, blob["roots"], path, ("roots",))
    return _validate(Config, blob, path, roots=roots.model_dump())


def parse_config(config: Path | None = None) -> tuple[dict, Config]:
    """(the parsed values, the validated `Config`) of config.yaml — THE one load path. The values (`read_config`: the
    file with the schema's names) are what the build's stage keys digest (`_config_read`); the model is what every
    reader gets. Not cached itself: each loader caches its own view (and `load_generated.__wrapped__()` reads the file
    afresh). No `.env` is read: a setting the pipeline needs at run time comes from the shell environment
    (docs/runbooks/fresh-machine.md section 10)."""
    path = config or CONFIG
    blob = read_config(path)
    return blob, _validate_config(blob, path)


#: THE sandbox — the one variable that moves curated data, and it moves ALL of it (module docstring).
ROOT_ENV = "CURATED_ROOT"

#: The per-file overrides `CURATED_ROOT` replaced, and the key each one repointed. Set (even empty) = refused:
#: honouring one would read a mix of real and copied files; ignoring one would run a "sandboxed" test on the
#: real files with nothing saying so.
RETIRED_ENV = {
    "CURATION_MARKS": "review.marks",
    "CURATION_SPLITS_JSON": "waters.cuts",
    "CURATION_ENTRIES_DIR": "regulations.synopsis",
    "CURATION_DFO_DIR": "dfo_salmon.places",
    "CURATION_INSEASON_MATCHES": "inseason.notice_waters",
    "CURATION_SLOUGH_PAGE_MARKS": "waters.slough_page_calls",
    "CURATION_ROW_BOXES": "regulations.row_boxes",
}


#: THE GENERATED SANDBOX (T1192): the one variable that moves generated data, and it moves ALL of it. Every
#: `GENERATED.<x>` (and `ROOTS.generated`) is the same name under `<dir>`, laid out as data/generated
#: (`make_generated_root` copies the parts a test needs). The review app's tests run on such a copy, so the tool reads
#: all its machine-written inputs from one tree, never a mix. The build products it SERVES (atlas, reach run, bundle,
#: tiles) move with it unless its vintage is named (`CURATION_BUILD` and the rest, `vintage.Target`). HONOURED ONLY BY A
#: PROCESS THAT OPTED IN (`allow_generated_root`: the review backend at start, the tests' helper); any other process that
#: finds it set refuses at its first generated read, so a build, a release, a deliver step or a gauge tool can never run
#: on the copy without a word. Refused inside a traced build stage (`PIPELINE_TRACE`) even then: a stage's key records
#: `roots.generated` as config.yaml states it. Side builds name their own directories (`--side`, `--out`) instead.
GENERATED_ROOT_ENV = "GENERATED_ROOT"

#: whether THIS process may honour `GENERATED_ROOT` (`allow_generated_root`)
_GENERATED_ROOT_ALLOWED = False


def allow_generated_root() -> None:
    """Opt this process in to `GENERATED_ROOT`. Called only by the review backend at start (`app.py`) and the tests'
    helper (`conftest.generated_root`); every other process refuses the variable."""
    global _GENERATED_ROOT_ALLOWED
    _GENERATED_ROOT_ALLOWED = True

#: The review tool's per-file overrides `GENERATED_ROOT` replaced (T1192), and the file each one repointed. Set (even
#: empty) = refused, as `RETIRED_ENV`.
RETIRED_GENERATED_ENV = {
    "CURATION_DFO_CLOSED_GEOMETRY": "GENERATED.review / dfo_closed_area_geometry.json",
    "CURATION_DFO_CLOSURES": "GENERATED.review / dfo_closure_entries.json",
    "CURATION_DFO_FIXES": "GENERATED.review / dfo_fix_proposals.json",
    "CURATION_DFO_PREVERIFY": "GENERATED.review / dfo-preverify.json",
    "CURATION_DFO_SUGGESTIONS": "GENERATED.review / dfo-suggestions.json",
    "CURATION_DFO_TYPED": "GENERATED.regs.dfo_salmon / typed",
    "CURATION_ENTRY_SPLIT_SUGGESTIONS": "GENERATED.review / entry-split-suggestions.json",
    "CURATION_INSEASON_FEED": "GENERATED.inseason / feed/index.json",
    "CURATION_NAME_CANDIDATES": "GENERATED.review / name-variants/candidates.json",
    "CURATION_PROPOSALS_DIR": "GENERATED.review / proposals",
    "CURATION_Q154_SAMPLE": "GENERATED.review / q154/sample.json",
    "CURATION_SLOUGH_AUTOMARK": "GENERATED.sloughs / slough-automark.json",
    "CURATION_SLOUGH_FINDER": "GENERATED.sloughs / candidates_v2.json.gz",
    "CURATION_T89_AWAITING_WATER": "GENERATED.review / t89-awaiting-water.json",
    "CURATION_TIDAL_CANDIDATES": "GENERATED.review / tidal/tidal-candidates.json",
    "CURATION_TIDAL_PASS2": "GENERATED.review / tidal/pass2/proposals.json",
    "CURATION_TIDAL_PREVERIFY": "GENERATED.review / tidal/tidal-preverify.json",
}

#: The one source-file override the review tool had (T1192): refused when set; a source file has no override at all.
#: (T1333 step 5) it named the one-file gpkg, split since: the tidal boundary is its own layer.
RETIRED_SOURCE_ENV = {"CURATION_TIDAL_GPKG": 'SOURCE.layer("tidal_boundary") (the FWA: SOURCE.fwa)'}


def refuse_retired_env() -> None:
    """Raise when a retired per-file override is set (`RETIRED_ENV`, `RETIRED_GENERATED_ENV`)."""
    for retired, what, root, how in ((RETIRED_ENV, "curated", ROOT_ENV, "make_root, T422"),
                                     (RETIRED_GENERATED_ENV, "generated", GENERATED_ROOT_ENV,
                                      "make_generated_root, T1192")):
        bad = sorted(k for k in retired if k in os.environ)
        if bad:
            raise RuntimeError(
                f"retired {what}-path override(s) set: " + ", ".join(f"{k} (was {retired[k]})" for k in bad)
                + f" — unset them; point {root} at a whole copy of the {what} tree instead "
                  f"(pipeline.common.curated.{how})")
    bad = sorted(k for k in RETIRED_SOURCE_ENV if k in os.environ)
    if bad:
        raise RuntimeError("retired source-file override(s) set: " + ", ".join(
            f"{k} (now {RETIRED_SOURCE_ENV[k]})" for k in bad) + " — unset them: a source file has no override")


def sandbox_root() -> Path | None:
    """The curated root `CURATED_ROOT` names, or None for the live tree. Refuses a retired override, an empty
    value and a root that is not a directory."""
    refuse_retired_env()
    v = os.environ.get(ROOT_ENV)
    if v is None:
        return None
    return _checked_root(v)


@functools.lru_cache(maxsize=16)
def _checked_root(v: str) -> Path | None:
    if not v.strip():
        raise RuntimeError(f"{ROOT_ENV} is set but empty — unset it for the live tree, or name a root")
    p = Path(v).resolve()
    if not p.is_dir():
        raise FileNotFoundError(f"{ROOT_ENV}={v}: no such directory (make one with curated.make_root)")
    return None if p == _load(None, None).base.resolve() else p


def load(config: Path | None = None) -> Curated:
    """The validated curated tree — the live one, or the whole copy `CURATED_ROOT` names. Cached, because
    validation stats every file.

    Raises `ConfigError` naming the offending key when a path is wrong, or a key is unknown, missing or `null`
    anywhere in config.yaml — which is the whole point, and is why nothing here has a fallback default.
    """
    return _load(config, sandbox_root())


def load_repo(config: Path | None = None) -> Curated:
    """The LIVE tree whatever `CURATED_ROOT` says — for the guards that must name the real files (a side copy is
    refused under it; a test checks the real tree was not written)."""
    return _load(config, None)


def _is_config(path: Path) -> bool:
    """Whether `path` is config.yaml: another config file (a test's) holds no config.yaml value, so its trees and reads
    record nothing."""
    return Path(path).resolve() == CONFIG.resolve()


def _config_read(path: Path, key: str, value) -> None:
    """The build's stage keys hold the config.yaml VALUES a stage reads, not the file
    (`pipeline._trace.config_read`); one value per read, never a block (`_Tree`, `SOURCE`, `ROOTS`)."""
    if _is_config(path):
        _trace.config_read(key, value)


@functools.lru_cache(maxsize=8)
def _load(config: Path | None, root: Path | None) -> Curated:
    """Loading records nothing (validation stats each file: no read by the stage); each read records itself (`_Tree`)."""
    path = config or CONFIG
    blob, cfg = parse_config(path)
    if root is None:
        tree, under = cfg.curated, ("roots.curated", blob["roots"]["curated"])
    else:
        # the sandbox moves ONE root: the same names, joined to the copy instead of `roots.curated` (no config value)
        tree, under = _validate(Curated, blob["curated"], path, ("curated",), note=f" (under {ROOT_ENV}={root})",
                                roots={"curated": root}), None
    return _bind(tree, "curated", blob["curated"], under) if _is_config(path) else tree


def make_root(dst: Path) -> Path:
    """A whole copy of THIS PROCESS'S curated tree at `dst` (created; existing files there are overwritten), for
    `CURATED_ROOT`: the live tree, or the copy `CURATED_ROOT` already names — a sandboxed process copies its own world,
    never reaches past it to the live files (one root, never a mix: a test run's sandbox). A copy, never links: a
    write through the sandbox must not reach a real file. Refuses a `dst` that overlaps the live tree or the copied one."""
    live = load_repo().base.resolve()
    src = Path(load().base).resolve()
    dst = Path(dst).resolve()
    for tree, what in ((live, "the live curated tree"), (src, "the curated tree it copies")):
        if dst == tree or tree in dst.parents or dst in tree.parents:
            raise ValueError(f"{dst} overlaps {what} ({tree}): a sandbox root goes elsewhere")
    shutil.copytree(src, dst, dirs_exist_ok=True)
    return dst


@functools.lru_cache(maxsize=2)
def _roots(config: Path | None = None) -> tuple[dict, Roots]:
    """(the parsed YAML, the validated roots) — untraced: `ROOTS` and `SOURCE` record what each read names."""
    blob, cfg = parse_config(config or CONFIG)
    return blob, cfg.roots


def load_roots(config: Path | None = None) -> Roots:
    """The validated roots (`roots:`), untraced: read them as `ROOTS.<name>`, which records the root it read."""
    return _roots(config)[1]


@functools.lru_cache(maxsize=2)
def load_generated(config: Path | None = None) -> Generated:
    """The generated tree config.yaml names: every path a name under `roots.generated`, whatever `GENERATED_ROOT`
    says (read `GENERATED` / `generated()`, which honour it)."""
    path = config or CONFIG
    blob, cfg = parse_config(path)
    if not _is_config(path):
        return cfg.generated
    return _bind(cfg.generated, "generated", blob["generated"], ("roots.generated", blob["roots"]["generated"]))


def generated_root() -> Path | None:
    """The generated root `GENERATED_ROOT` names, or None for config.yaml's. Refuses a retired override, an empty value,
    a root that is not a directory, and any moved root inside a traced build stage (`GENERATED_ROOT_ENV`)."""
    refuse_retired_env()
    v = os.environ.get(GENERATED_ROOT_ENV)
    if v is None:
        return None
    if not _GENERATED_ROOT_ALLOWED:
        raise RuntimeError(f"{GENERATED_ROOT_ENV}={v} is set: only the review tool and tests may move the generated "
                           "tree (curated.allow_generated_root). Unset it; a build, release or deliver step names its "
                           "directories with its own flags (--side, --out)")
    if os.environ.get("PIPELINE_TRACE") or _trace.directory() is not None:
        raise RuntimeError(f"{GENERATED_ROOT_ENV}={v} inside a traced build stage: the stage's key records "
                           "roots.generated from config.yaml, so it would be keyed on one tree while it reads and "
                           "writes another. Unset it; a side build names its directories (--side, --out)")
    return _checked_generated_root(v)


@functools.lru_cache(maxsize=16)
def _checked_generated_root(v: str) -> Path | None:
    if not v.strip():
        raise RuntimeError(f"{GENERATED_ROOT_ENV} is set but empty — unset it for the live tree, or name a root")
    p = Path(v).resolve()
    if not p.is_dir():
        raise FileNotFoundError(f"{GENERATED_ROOT_ENV}={v}: no such directory (make one with "
                                "curated.make_generated_root)")
    return None if p == _roots()[1].generated.resolve() else p


def generated(config: Path | None = None) -> Generated:
    """The generated tree: config.yaml's (`load_generated`), or the same names under the whole copy `GENERATED_ROOT`
    names. Cached per root."""
    root = generated_root()
    if root is None:                              # the no-argument call's cache entry: the tree every reader shares
        return load_generated() if config is None else load_generated(config)
    return _load_generated_under(config, root)


@functools.lru_cache(maxsize=8)
def _load_generated_under(config: Path | None, root: Path) -> Generated:
    """The generated block's names joined to `root` instead of `roots.generated` (no config value: recorded with no
    root, as `CURATED_ROOT`; a traced stage never gets here, `generated_root`)."""
    path = config or CONFIG
    blob, cfg = parse_config(path)
    tree = _validate(Generated, blob["generated"], path, ("generated",), note=f" (under {GENERATED_ROOT_ENV}={root})",
                     roots={"generated": root})
    tree._atlas_build = cfg.atlas_build
    return _bind(tree, "generated", blob["generated"], None) if _is_config(path) else tree


#: what `make_generated_root` never copies: the build products (gigabytes each; one atlas build is 10 GB) and the run-timing
#: base. A sandbox that needs a build names the one it serves (`CURATION_BUILD`, `vintage.Target`).
BUILD_PRODUCTS = ("atlas", "reaches", "bundle", "tiles", "water_facts", "side", "runtiming")


def _generated_names(block: dict, at: str = "") -> list[str]:
    """Every declared name of the `generated:` block (`"review"`, `"regs/extraction"`), relative to its root."""
    out = []
    for v in block.values():
        out += _generated_names(v, at) if isinstance(v, dict) else [f"{at}{v}"]
    return out


def make_generated_root(dst: Path, names: tuple[str, ...] = ()) -> Path:
    """A copy of the named parts of THIS PROCESS'S generated tree at `dst` (created), for `GENERATED_ROOT`: each name a
    path at or under a declared generated key (`"review/tidal"`, `"sloughs"`); no names = an empty tree a test writes its
    own inputs into. Never a build product (`BUILD_PRODUCTS`) and never an undeclared folder (`release/`,
    `deliver-cache/`). A copy, never links: a symbolic link in what it would copy is refused (a copied link would point
    back at a real file). Refuses a `dst` that overlaps the live tree or the copied one, and a name that is absent."""
    live = _roots()[1].generated.resolve()
    src = (generated_root() or live).resolve()
    dst = Path(dst).resolve()
    for tree, what in ((live, "the live generated tree"), (src, "the generated tree it copies")):
        if dst == tree or tree in dst.parents or dst in tree.parents:
            raise ValueError(f"{dst} overlaps {what} ({tree}): a sandbox root goes elsewhere")
    keys = [k for k in _generated_names(parse_config()[0]["generated"]) if k.split("/")[0] not in BUILD_PRODUCTS]
    for name in names:
        p = PurePosixPath(name)
        if p.is_absolute() or ".." in p.parts or not any(str(p) == k or str(p).startswith(k + "/") for k in keys):
            raise ValueError(f"{name!r}: not at or under a declared generated key, or a build product "
                             f"({', '.join(BUILD_PRODUCTS)}); copyable: {', '.join(sorted(keys))}")
        got = src / p
        if not (got.is_dir() or got.is_file()) or got.is_symlink():
            raise FileNotFoundError(f"{got}: not a file or folder in the generated tree (a link is never copied)")
        if got.is_dir() and (links := [x for x in got.rglob("*") if x.is_symlink()]):
            raise ValueError(f"{got} holds a symbolic link ({links[0]}): a sandbox copies files, never links")
    dst.mkdir(parents=True, exist_ok=True)
    for name in names:
        got = src / name
        if got.is_dir():
            shutil.copytree(got, dst / name, dirs_exist_ok=True)
        else:
            (dst / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(got, dst / name)
    return dst


class _Lazy:
    """`CURATED.waters.cuts` without paying validation at import of an unrelated module.

    Importing `pipeline.common.curated` must not stat twenty files just because something wanted a
    type from this module. The first ATTRIBUTE access loads and validates; everything after
    is cached.
    """

    def __init__(self, loader):
        self._loader = loader

    def __getattr__(self, name: str):
        return getattr(self._loader(), name)

    def __repr__(self) -> str:
        return f"<lazy {self._loader.__name__} {CONFIG}>"

    # --- so a lazy DIRECTORY behaves like the Path it stands for -----------------------
    #
    # `SOURCE` is meant to be usable anywhere a Path is. Without these, `str(SOURCE)` gives
    # the repr above and `Path(str(SOURCE))` silently becomes a relative path named
    # "<lazy ...>" — which is how the bundler ended up looking for its roster in a directory
    # that could never exist, and reporting success with five tables missing.

    def _dir(self):
        got = self._loader()
        return got.source if hasattr(got, "source") else got

    def __truediv__(self, other):
        """So `SOURCE / "roster.json"` reads naturally where SOURCE is a directory."""
        return self._dir() / other

    def __fspath__(self) -> str:
        return str(self._dir())

    def __str__(self) -> str:
        return str(self._dir())


#: The curated tree. Import this, not the loader.
CURATED = _Lazy(load)

@functools.lru_cache(maxsize=2)
def _source(config: Path | None = None) -> tuple[dict, Source]:
    """(the parsed YAML, the validated `source:` files) — untraced: `SOURCE` records what each read names."""
    blob, cfg = parse_config(config or CONFIG)
    return blob, cfg.source


def _root_read(name: str) -> Path:
    """`roots.<name>`, recorded (`_trace.config_read`) as the one config value it is."""
    blob, roots = _roots()
    _config_read(CONFIG, f"roots.{name}", blob["roots"][name])
    return getattr(roots, name)


class _SourceTree(_Lazy):
    """`SOURCE`: the source root (`SOURCE.osm_places`) and its named files (`SOURCE.fwa`, `Source`).

    A named file is the source root joined with its name. Each read records the two config values it is made of,
    `source.<name>` and `roots.source` (`_trace.config_read`), never the whole block: a stage that reads only the
    FWA is not keyed on the coast file. `SOURCE.under(d)` is the same names under another source tree (a scratch
    `source/` a test or the mini release writes, a `--source` flag): it records `source.<name>` alone."""

    def __init__(self, loader, root: Path | None = None):
        super().__init__(loader)
        self._root = root

    def __getattr__(self, name: str):
        if name.startswith("_"):
            raise AttributeError(name)
        blob, files = _source()
        if name not in Source.model_fields:
            raise AttributeError(f"`source:` names no {name!r} (it names {', '.join(Source.model_fields)}); "
                                 f"any other source file is SOURCE / \"<file>\"")
        _config_read(CONFIG, f"source.{name}", blob["source"][name])
        if self._root is not None:
            return self._root / blob["source"][name]          # the name, as `read_config` states it (validated)
        _root_read("source")
        return getattr(files, name)

    def layer(self, name: str) -> tuple[Path, str]:
        """(T1333) `(file, layer)` of a fetched source layer (`SOURCE_LAYERS`), the read recorded as its file's
        (`source.<field>`). An unknown layer raises, listing the known ones: never a guess at a file."""
        field = SOURCE_LAYERS.get(name)
        if field is None:
            raise KeyError(f"no source layer {name!r}: the layers are {', '.join(sorted(SOURCE_LAYERS))} "
                           f"(pipeline.common.curated.SOURCE_LAYERS)")
        return getattr(self, field), name

    def require(self, name: str) -> tuple[Path, str]:
        """`layer(name)` for a READER: its file must exist and hold the layer, or this raises naming the file and the
        commands that make it. Never a fallback to another file (W46). Both are FileNotFoundError, a missing input, so a
        caller that turns one into its 503 (the review backend) turns the other too."""
        path, layer = self.layer(name)
        fetch = (f"`python -m pipeline.tools.source_pins fetch` (the pinned copy) or "
                 f"`python data/fetch_data.py --layers {layer}` (upstream)")
        if not path.is_file():
            raise FileNotFoundError(f"source layer {layer!r}: {path} is missing; fetch it: {fetch}")
        db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        try:
            held = {r[0] for r in db.execute("SELECT table_name FROM gpkg_contents")}
        finally:
            db.close()
        if layer not in held:
            raise FileNotFoundError(f"source layer {layer!r}: {path} holds no such layer (it holds {', '.join(sorted(held))}); "
                              f"fetch it: {fetch}")
        return path, layer

    @property
    def is_configured(self) -> bool:
        """Is this the configured source root itself (`SOURCE`), and no scratch tree (`under`)?"""
        return self._root is None

    @property
    def outline_dir(self) -> Path:
        """(T1382) The folder of this tree's B.C. outline files (`bc_boundary.geojson`, its exact cache): made from the
        units layer, so they are built (`GENERATED.outline`) for the configured source root, and sit at the root of a
        scratch tree (`under`: a test's, the mini release's)."""
        return Path(self._root) if self._root is not None else Path(GENERATED.outline)

    def under(self, root: Path) -> "_SourceTree":
        """The named source files under `root` instead of the source root. The configured source root itself is
        `SOURCE`, not a scratch tree (T1546): its outline files are built (`outline_dir`, `data/generated/outline/`),
        and a default bundle build (`data_dir` = the source root) once wrote `bc_boundary.geojson` into `data/source/`."""
        if Path(root).resolve() == Path(_roots()[1].source).resolve():     # compared, not read: no `roots.source` key
            return _SourceTree(self._loader)
        return _SourceTree(self._loader, Path(root))

    def _dir(self):
        return self._root if self._root is not None else _root_read("source")


#: `SOURCE.hydrometric_stations`, `SOURCE.fwa` — fetched data, addressed through config so a
#: fetcher and a reader cannot disagree about where a file went.
SOURCE = _SourceTree(load_roots)


#: `GENERATED.tiles`, `GENERATED.require_build()` — computed data, addressed through config
#: so a writer and a reader cannot disagree about where a build went.
GENERATED = _Lazy(generated)


class _RootsView:
    """`ROOTS.release`: one root of `roots:`, absolute. Each read records that one value (`roots.<name>`), never the
    block. The curated tree is read through `CURATED` (its `base` honours `CURATED_ROOT`), the source tree through
    `SOURCE`, the generated tree through `GENERATED`; `ROOTS` is for a root with no tree model (`release`) and for the
    few that need a root itself (`ROOTS.generated`). `ROOTS.curated` is refused: `roots.curated` is the LIVE root even
    under `CURATED_ROOT`, a door to a mix of live and sandboxed files."""

    def __init__(self):
        self._loader = load_roots                     # the model it reads (as every lazy here holds its loader)

    def __getattr__(self, name: str):
        if name.startswith("_"):
            raise AttributeError(name)
        if name not in Roots.model_fields:
            raise AttributeError(f"config.yaml `roots:` names no {name!r} (it names {', '.join(Roots.model_fields)})")
        if name == "curated":
            raise AttributeError(f"ROOTS.curated is the live root whatever {ROOT_ENV} says: read CURATED.base: it "
                                 f"honours {ROOT_ENV}")
        if name == "generated" and (moved := generated_root()) is not None:
            return moved                              # the copy `GENERATED_ROOT` names: one answer, never a mix
        return _root_read(name)

    def __repr__(self) -> str:
        return f"<roots {CONFIG}>"


#: `ROOTS.release`, `ROOTS.generated` — the roots of config.yaml (`Roots`).
ROOTS = _RootsView()
