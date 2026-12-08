"""(T1230) EVERY PACKAGE PIP WOULD INSTALL FOR requirements.txt IS PINNED IN constraints.txt.

`requirements.txt` says WHAT, `constraints.txt` says WHICH. A package pulled in by another (pymupdf -> pymupdf4llm ->
onnxruntime, ...) that has no pin resolves to whatever is newest that day, so two machines can differ. The closure is
walked offline from the installed metadata (`Requires-Dist`, markers and extras evaluated), so the check needs no
network; the venv it runs in was installed from the two files, so a package missing a pin is still in the closure.
"""
from __future__ import annotations

import re
from importlib import metadata
from pathlib import Path

from packaging.markers import Marker
from packaging.requirements import Requirement

ROOT = Path(__file__).resolve().parents[2]


def _norm(name: str) -> str:
    return re.sub(r"[-_.]+", "-", name).lower()


def pinned(text: str) -> set[str]:
    """The names a constraints file pins with `==`."""
    out = set()
    for line in text.splitlines():
        line = line.split("#")[0].strip()
        if "==" in line:
            out.add(_norm(line.split("==")[0].split("[")[0]))
    return out


def wanted(text: str) -> list[Requirement]:
    return [Requirement(l.split("#")[0].strip()) for l in text.splitlines() if l.split("#")[0].strip()]


def closure(roots: list[Requirement]) -> set[str]:
    """Every distribution the roots pull in (installed metadata; markers and extras evaluated), roots included."""
    seen: set[str] = set()
    todo = [(r.name, set(r.extras)) for r in roots]
    done: set[tuple[str, frozenset]] = set()
    while todo:
        name, extras = todo.pop()
        key = (_norm(name), frozenset(extras))
        if key in done:
            continue
        done.add(key)
        try:
            dist = metadata.distribution(name)
        except metadata.PackageNotFoundError:
            continue                    # not installed on this machine (a platform-only dependency)
        seen.add(_norm(name))
        for line in dist.requires or []:
            req = Requirement(line)
            if req.marker is not None and not any(req.marker.evaluate({"extra": e}) for e in (extras or {""})):
                continue
            todo.append((req.name, set(req.extras)))
    return seen


def test_every_package_pip_would_install_is_pinned():
    unpinned = closure(wanted((ROOT / "requirements.txt").read_text(encoding="utf-8"))) \
        - pinned((ROOT / "constraints.txt").read_text(encoding="utf-8"))
    assert not unpinned, f"in the install closure of requirements.txt but not pinned in constraints.txt: {sorted(unpinned)}"


def test_the_check_names_a_removed_pin():
    """mutation pin: the closure check fails when a pin is removed."""
    text = (ROOT / "constraints.txt").read_text(encoding="utf-8")
    cut = "\n".join(l for l in text.splitlines() if not l.startswith("onnxruntime=="))
    assert "onnxruntime==" in text
    missing = closure(wanted((ROOT / "requirements.txt").read_text(encoding="utf-8"))) - pinned(cut)
    assert "onnxruntime" in missing
