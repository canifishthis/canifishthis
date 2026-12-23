"""A NAMED MARSH IS A LAKE (owner 2026-11-26, P9: "Treat marshes as lakes"; RULINGS K12).

FWA keeps marshes, swamps and bogs in its wetlands layer, so the registry made each named one an item of kind
`wetland`. The book has two kinds of water, streams and lakes, and no rule of it is written for a third: a rule
printed for lakes placed by `feature_types: [lake]` missed all of them (Zone A's bull trout limits, the lake bait
rule, the second line alone in a boat).

`item.kind` is the water kind, decided once, in the registry (AGENTS 55), so this is decided there too: after every
pass that can make a wetland polygon part of a stream (`flowing`, `lake_loops`), each water item still of kind
`wetland` becomes a `lake`. A slough drawn as a wetland is already a stream by then and is not touched.

NOT CHANGED: the graph node stays `wetland`, so the map draws the marsh in the wetland layer as before; and an UNNAMED
wetland is in no item (owner 2026-10-29: only named wetlands are waters of their own), so it keeps its node's kind.
"""
from __future__ import annotations

from dataclasses import replace

from pipeline.common.models import RegistryItem


def marshes_are_lakes(registry: dict[str, RegistryItem], report: dict | None = None) -> dict[str, RegistryItem]:
    """`registry` with every item of kind `wetland` turned into a `lake`. A new dict; idempotent.
    `report` gets `items`: the ids turned, sorted."""
    turned = sorted(i for i, it in registry.items() if it.kind == "wetland")
    if report is not None:
        report["items"] = turned
    return {**registry, **{i: replace(registry[i], kind="lake") for i in turned}}
