"""READING A LICENSED DATA FILE: the list beside its `_licence` record (`pipeline.common.licence` writes the record).

APART FROM THE SOURCE REGISTRY ON PURPOSE (T1493): the atlas and the tiles read such files, and every module a stage
loads counts as its code (`stepcache.traced_code`), so this module imports nothing of `pipeline.common.sources`. While
`entries` stood in `pipeline.common.licence`, one new credit line there asked for a whole new atlas."""
from __future__ import annotations

from typing import Any


def entries(doc: Any, key: str) -> list:
    """The list a licensed file holds under `key` (`{"_licence": ..., key: [...]}`). A bare list (the shape before the
    record, and a test's fixture) passes through. A dict without `key` raises: never an empty list."""
    if isinstance(doc, list):
        return doc
    if isinstance(doc, dict) and isinstance(doc.get(key), list):
        return doc[key]
    raise ValueError(f"expected a list, or a dict with a {key!r} list (a licensed file), got "
                     f"{type(doc).__name__}{' keys ' + str(sorted(doc)[:6]) if isinstance(doc, dict) else ''}")
