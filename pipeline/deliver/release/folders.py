"""WHICH RELEASE IS CURRENT, read from the release folders alone: `LATEST` and the `r-*` folders.

APART FROM `manifest` ON PURPOSE (T1493): the tiles stage asks for the live release (its archive's dictionary), and every
module a stage loads counts as its code, while `manifest` loads the source registry. Imported from here, a new credit
line reruns no tiles. `manifest` hands the same functions on."""
from __future__ import annotations

from pathlib import Path
from typing import List, Optional

LATEST = "LATEST"


def latest(release_root) -> Optional[Path]:
    """THE RELEASE ON DISK: the release `release_root/LATEST` names (T72), else — a root the release step never wrote
    a pointer into (a test's, an old checkout's) — the newest `r-*` folder holding a manifest (by the manifest's
    mtime; a release id is a content hash, so name order is arbitrary), or None when there is none. One answer for
    every reader that asks "which release is current" (publish, the curation-review tool's vintage, the fixture tools)."""
    root = Path(release_root)
    pointer = root / LATEST
    if pointer.is_file():
        named = root / pointer.read_text().strip()
        if not (named / "manifest.json").is_file():
            raise SystemExit(f"release: {pointer} names {named.name}, which has no manifest — re-run the release step")
        return named
    dirs = releases(root)
    return dirs[0] if dirs else None


def live(release_root) -> Path:
    """THE LIVE RELEASE, strictly (T560 item 6 / T601 item 2): the folder `release_root/LATEST` names, which must hold a
    manifest. No modified-time fallback — a reader that needs the live release raises, naming the cause, when there is
    no pointer or it names a pruned or half-copied folder (`latest` keeps its fallback for roots no release wrote)."""
    root = Path(release_root)
    pointer = root / LATEST
    if not pointer.is_file():
        raise SystemExit(f"release: no {pointer} — no release is live here (`python -m pipeline release --staging` "
                         "promotes one)")
    named = root / pointer.read_text(encoding="utf-8").strip()
    if not (named / "manifest.json").is_file():
        raise SystemExit(f"release: {pointer} names {named.name}, which has no manifest — re-run the release step")
    return named


def releases(release_root) -> List[Path]:
    """Every `r-*` folder under `release_root` holding a manifest, newest manifest first (the prune's order too)."""
    root = Path(release_root)
    dirs = [d for d in root.glob("r-*") if (d / "manifest.json").is_file()] if root.is_dir() else []
    return sorted(dirs, key=lambda d: ((d / "manifest.json").stat().st_mtime_ns, d.name), reverse=True)
