"""One reading of an Overpass answer (T561, T1713): whole, or an error. Used by every fetch from OpenStreetMap
(`data/fetch_data.py`, `pipeline.atlas.waters.added_streams.fetch_osm`)."""

from __future__ import annotations


class OverpassPartial(RuntimeError):
    """(T561) Overpass answered HTTP 200 but not in full: a `remark` (a runtime error — timeout, out of memory — after
    which `elements` holds only what was read so far) or no `elements` at all. Retried like a 503; never written."""


def overpass_answer(raw: dict, what: str) -> dict:
    """The answer, or OverpassPartial: Overpass reports a query that ran out of time or memory IN the 200 body (`remark`),
    with the elements read so far — a layer built from it silently loses whatever was not reached."""
    if not isinstance(raw, dict) or not isinstance(raw.get("elements"), list):
        raise OverpassPartial(f"Overpass answer for {what} has no `elements` list")
    if raw.get("remark"):
        raise OverpassPartial(f"Overpass answer for {what} is partial: remark {raw['remark']!r}")
    return raw
