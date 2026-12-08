#!/usr/bin/env python3
"""THE TESTS A CHANGE REACHES (T1041), for the pre-push hook and the mutation report. Standard library only.

    python3 scripts/related_tests.py pytest PATH...   # the pipeline test files the changed paths reach, one per line
    python3 scripts/related_tests.py app PATH...      # the app files to hand `vitest related`, relative to app/

Why: two red CI runs on 2026-11-23 were checks the pre-push hook skipped. #63: a change in app/packages/core broke
ui-native tests (WaterScreen.tidal.test.tsx: fixtures with no `byKey`) — the hook ran only each changed file's sibling
test. #67: pipeline/deliver/answers/display/decided.py changed and test_local_closures.py, which imports it, failed in
the no-data tier the hook leaves to the PR.

THE APP: `vitest related <files>` follows vitest's own import graph, so a change in one package runs the tests of every
package that imports it. That is most of the suite for a core file (core's index re-exports it: ~550 of ~570 files,
~2 min here); it is the honest answer, not a cap. The feeds worker (its own vitest root) is the hook's "feeds worker
tests" step. A changed non-code file (a fixture, a .gz) has no import graph: listed, its readers left to the PR.

THE PIPELINE: the test files that import a changed module DIRECTLY (`import a.b` / `from a.b import c` / relative), and
changed test files themselves; then (T1041 review, 0.9.1) ONE LEVEL UP: the test files that import a module which
imports a changed one directly (a test of `mid` when `mid` imports the changed `leaf`), at most `PY_UP_CAP` of them. Not the transitive closure:
through the package `__init__`s it is ~400 of ~550 files for one leaf module (the whole tier, minutes), so a package
`__init__` is never the middle of a level-up (it re-exports into most of the tree) — each one skipped is named. The
level-up files come after every direct one and fill only the room left under the cap. A changed non-Python file under pipeline/ (a pinned JSON beside its
module) counts as a change to each module whose source names its file name; a changed scripts/*.py or *.sh (loaded by
path or run, never imported) reaches the test files that name its file name. A changed conftest.py is said, not
followed (it reaches every test under it: the tier's job). The list is capped at `PY_CAP` files IN ALL, direct
importers first (direct-import counts here: decided.py 5, salmon.py 27, common/curated.py 50 at 111 s), so the level-up
never makes the hook slower than the cap already allowed; past it, the rest are NAMED as left to `scripts/before_pr.sh`
and the PR's tier — never dropped quietly. The mutation report asks for the direct importers only (`depth=1`): each
mutant runs its whole test list.
"""
from __future__ import annotations

import ast
import configparser
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
#: the pipeline test files the hook runs at most, direct and one level up together (salmon.py's 27 direct importers:
#: 71 s here)
PY_CAP = 25
#: (T1041 review) of those, one level up at most: a leaf's level-up is often dozens of files (decided.py: 36, dfo
#: fetch.py: 57), and the hook must stay short (git holds its push connection open while it runs)
PY_UP_CAP = 10
#: what `vitest related` can follow (its import graph)
APP_CODE = re.compile(r"\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$")


def testpaths(root: Path = ROOT) -> list[str]:
    """pytest.ini's testpaths (the folders the tier collects)."""
    c = configparser.ConfigParser()
    if not c.read(root / "pytest.ini"):
        raise SystemExit(f"related-tests: no pytest.ini at {root}")
    return c["pytest"]["testpaths"].split()


def _module(rel: str) -> str:
    parts = list(Path(rel).with_suffix("").parts)
    return ".".join(parts[:-1] if parts[-1] == "__init__" else parts)


def _is_test(rel: str, tps: list[str]) -> bool:
    return Path(rel).name.startswith("test_") and any(rel.startswith(t.rstrip("/") + "/") for t in tps)


def import_graph(root: Path = ROOT) -> tuple[dict[str, str], dict[str, set[str]]]:
    """(module -> repo-relative path, module -> the modules that import it directly) over pipeline/**/*.py. A name
    imported is resolved to the deepest module it names (`from a.b import c`: a.b.c when that is a module, else a.b)."""
    mods = {_module(str(p.relative_to(root))): str(p.relative_to(root)) for p in (root / "pipeline").rglob("*.py")}
    rev: dict[str, set[str]] = {}
    for name, rel in mods.items():
        try:
            tree = ast.parse((root / rel).read_text(encoding="utf-8"))
        except SyntaxError as e:
            raise SystemExit(f"related-tests: {rel} does not parse ({e}): fix it first") from e
        pkg = name if rel.endswith("__init__.py") else name.rpartition(".")[0]
        named: set[str] = set()
        for n in ast.walk(tree):
            if isinstance(n, ast.Import):
                named |= {a.name for a in n.names}
            elif isinstance(n, ast.ImportFrom):
                base = n.module or ""
                if n.level:
                    up = pkg.split(".")
                    up = up[:len(up) - (n.level - 1)] if n.level > 1 else up
                    base = ".".join([*up, base] if base else up)
                named |= {base, *(f"{base}.{a.name}" for a in n.names)}
        for g in named:
            while g and g not in mods:
                g = g.rpartition(".")[0]
            if g and g != name:
                rev.setdefault(g, set()).add(name)
    return mods, rev


# (T1339 item 2) a plain-node test under deploy/ (`*.test.mjs`) runs files under PLAIN node (no bundler): the ones it imports,
# and what those import, are what a change reaches. caught (T1337): data-worker.js gained an import plain node could not
# resolve and no cheap tier ran the node test that loads it (it sat in the full pipeline tier, 18 minutes in).
_NODE_IMPORT = re.compile(r"""(?:^|[\n;])\s*(?:import(?!\s+type\b)(?:[\s\S]*?\sfrom)?|export(?!\s+type\b)[^;'"`]*?\sfrom)\s*["']([^"']+)["']"""
                          r"""|\bimport\(\s*["']([^"']+)["']\s*\)""")


def node_closure(rel: str, root: Path = ROOT) -> set[str]:
    """Every repo file `rel` reaches through relative imports (itself included), as repo-relative paths."""
    seen: set[str] = set()
    todo = [rel]
    while todo:
        cur = todo.pop()
        if cur in seen:
            continue
        seen.add(cur)
        f = root / cur
        if not f.is_file() or f.suffix not in (".js", ".mjs", ".ts", ".mts"):
            continue
        for m in _NODE_IMPORT.finditer(f.read_text(encoding="utf-8")):
            spec = m.group(1) or m.group(2)
            if spec.startswith("."):
                todo.append(Path(os.path.normpath(f.parent / spec)).relative_to(root).as_posix())
    return seen


def node_tests_reaching(paths: list[str], root: Path = ROOT) -> list[str]:
    """The plain-node tests under deploy/ (`*.test.mjs`) that are, or import (through any depth), a changed path."""
    changed = set(paths)
    return sorted(t.relative_to(root).as_posix() for t in (root / "deploy").rglob("*.test.mjs")
                  if node_closure(t.relative_to(root).as_posix(), root) & changed)


def pytest_related(paths: list[str], root: Path = ROOT, cap: int = PY_CAP, depth: int = 2,
                   up_cap: int = PY_UP_CAP) -> tuple[list[str], list[str]]:
    """(the test files to run, what was chosen and why, one line each) for these changed paths. `depth` 2 (the hook):
    the direct importers, then one level up; 1 (the mutation report): the direct importers only."""
    tps = testpaths(root)
    mods, rev = import_graph(root)
    by_path = {p: m for m, p in mods.items()}
    said: list[str] = []
    changed_tests = sorted(p for p in paths if _is_test(p, tps) and (root / p).is_file())
    sources: set[str] = set()
    named: set[str] = set()                  # tests that name a changed script by its file name
    for p in paths:
        if Path(p).name == "conftest.py" and (p == "conftest.py" or p.startswith("pipeline/")):
            said.append(f"{p}: a conftest reaches every test under it — left to the tier (scripts/before_pr.sh, CI)")
        elif p.startswith("scripts/") and Path(p).suffix in (".py", ".sh"):
            if not (root / p).is_file():
                said.append(f"{p}: deleted — its tests run in the tier (scripts/before_pr.sh, CI)")
                continue
            # a script is loaded by path (spec_from_file_location) or run, never imported: the tests naming it
            readers = sorted(rel for m, rel in mods.items() if _is_test(rel, tps)
                             and Path(p).name in (root / rel).read_text(encoding="utf-8"))
            named |= set(readers)
            said.append(f"{p}: named by {len(readers)} test file(s)")
        elif not p.startswith("pipeline/") or _is_test(p, tps):
            continue
        elif p.endswith(".py"):
            if p in by_path:
                sources.add(by_path[p])
            else:
                said.append(f"{p}: deleted — the tests that imported it fail to import (the tier, scripts/before_pr.sh)")
        elif (root / p).is_file():
            readers = sorted(m for m, rel in mods.items() if Path(p).name in (root / rel).read_text(encoding="utf-8"))
            sources |= set(readers)
            said.append(f"{p}: read by {', '.join(readers) or 'no pipeline module that names it'}")
        else:
            said.append(f"{p}: deleted — its readers' tests run in the tier (scripts/before_pr.sh, CI)")
    for nt in node_tests_reaching(paths, root):          # (T1339) a plain-node test the change reaches, and its pytest wrappers
        readers = sorted(rel for m, rel in mods.items() if _is_test(rel, tps) and Path(nt).name in (root / rel).read_text(encoding="utf-8"))
        named |= set(readers)
        said.append(f"{nt}: a plain-node test the change reaches; named by {len(readers)} pipeline test file(s)")
    importers = sorted(({mods[i] for s in sources for i in rev.get(s, ()) if _is_test(mods[i], tps)} | named)
                       - set(changed_tests))
    picked = changed_tests + importers
    if sources:
        said.append(f"{len(sources)} changed pipeline module(s): {len(importers)} test file(s) import one directly")
    if sources and depth >= 2:
        mids = {i for s in sources for i in rev.get(s, ()) if not _is_test(mods[i], tps)} - sources
        inits = sorted(m for m in mids if mods[m].endswith("__init__.py"))
        follow = mids - set(inits)
        up = sorted({mods[t] for m in follow for t in rev.get(m, ()) if _is_test(mods[t], tps)} - set(picked))
        picked += up[:up_cap]
        said.append(f"one level up: {len(up)} more test file(s) import one of the {len(follow)} module(s) that import "
                    f"a changed one" + (f"; {min(len(up), up_cap)} taken (at most {up_cap}), {len(up) - up_cap} left to "
                                        f"scripts/before_pr.sh and the PR's tier: "
                                        f"{', '.join(Path(x).name for x in up[up_cap:up_cap + 8])}"
                                        f"{' …' if len(up) > up_cap + 8 else ''}" if len(up) > up_cap else ""))
        if inits:
            said.append(f"one level up, not followed through {len(inits)} package __init__(s) (they re-export into most "
                        f"of the tree; the tier's job): {', '.join(inits[:6])}{' …' if len(inits) > 6 else ''}")
    if changed_tests:
        said.append(f"{len(changed_tests)} changed test file(s)")
    if len(picked) > cap:
        left = picked[cap:]
        said.append(f"CAPPED at {cap} of {len(picked)} test files (direct importers first): {len(left)} left to "
                    f"scripts/before_pr.sh and the PR's tier: {', '.join(Path(x).name for x in left[:8])}"
                    f"{' …' if len(left) > 8 else ''}")
        picked = picked[:cap]
    return picked, said


def app_related(paths: list[str], root: Path = ROOT) -> tuple[list[str], list[str]]:
    """(the changed app code files, relative to app/, for `vitest related`; what was left out and why)."""
    files, other, gone, said = [], [], [], []
    for p in paths:
        if not p.startswith("app/") or "/node_modules/" in p or p.startswith("app/workers/"):
            continue
        if not APP_CODE.search(p):
            other.append(p)
        elif (root / p).is_file():
            files.append(p[len("app/"):])
        else:
            gone.append(p)
    if gone:
        said.append(f"{len(gone)} app code file(s) deleted (no graph to follow; their importers changed too, and the "
                    f"typecheck in check:fast finds a stale import): {', '.join(gone[:6])}{' …' if len(gone) > 6 else ''}")
    if other:
        said.append(f"{len(other)} changed app file(s) that are not code (no import graph; their readers run on the "
                    f"PR): {', '.join(other[:6])}{' …' if len(other) > 6 else ''}")
    return sorted(files), said


def only_regex(files: list[str]) -> str:
    """scripts/pytest-chunked.sh `--only`: exactly these paths (grep -E over `find`'s output)."""
    return "^(" + "|".join(re.escape(f) for f in files) + ")$"


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) >= 1 and argv[0] in ("pytest", "app"):
        got, said = (pytest_related if argv[0] == "pytest" else app_related)(argv[1:])
        for ln in said:
            print(f"related-tests: {ln}", file=sys.stderr)
        print("\n".join(got))
        return 0
    print(__doc__.split("\n\n")[1], file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
