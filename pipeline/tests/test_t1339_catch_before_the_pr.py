"""(T1339) what T1337's first before_pr.sh found only after 19 minutes, caught cheaply.

  item 1  scripts/check-plain-imports.mjs: a plain-JS file under deploy/ (and what it imports) resolves every relative import
          as node does; fast-fail.sh runs it
  item 2  scripts/related_tests.py: a change to a file a deploy/ plain-node test imports selects that test (and the pytest
          file that wraps it); before_push.py runs it, with the import check, as its own step
  item 3  scripts/first_failure.py: the first failing test of a suite log and the line that reruns it, on before_pr.sh's FAIL line
"""
from __future__ import annotations

import importlib.util
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _load(name: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


RT, FF = _load("related_tests"), _load("first_failure")


def _imports(*files: Path) -> subprocess.CompletedProcess:
    return subprocess.run(["node", str(ROOT / "scripts/check-plain-imports.mjs"), *map(str, files)],
                          capture_output=True, text=True, timeout=30)


def test_an_extensionless_import_in_a_deploy_worker_fails_the_import_check(tmp_path):
    (tmp_path / "core.ts").write_text("export const x = 1;\n")
    (tmp_path / "deep.ts").write_text('import { y } from "./gone";\nexport const z = y;\n')
    good = tmp_path / "good.js"
    good.write_text('import { x } from "./core.ts";\nimport fs from "node:fs";\nimport type { T } from "./types";\nexport { x, fs };\n')
    assert _imports(good).returncode == 0
    bad = tmp_path / "bad.js"
    bad.write_text('import { x } from "./core";\n')                      # what T1337's data-worker.js did
    r = _imports(bad)
    assert r.returncode == 1 and 'bad.js:1 imports "./core"' in r.stderr, r.stderr
    deep = tmp_path / "deep_user.js"
    deep.write_text('import { z } from "./deep.ts";\n')                  # the miss is one file down
    r = _imports(deep)
    assert r.returncode == 1 and 'deep.ts:1 imports "./gone"' in r.stderr, r.stderr


def test_the_repos_deploy_workers_resolve_and_fast_fail_runs_the_check():
    assert _imports().returncode == 0
    assert "node scripts/check-plain-imports.mjs" in (ROOT / "scripts/fast-fail.sh").read_text()


def test_a_change_to_a_file_a_deploy_node_test_imports_selects_that_test_and_its_wrapper():
    for changed in ("deploy/staging/data-worker.js", "app/packages/core/src/gaugeShards.ts"):
        assert RT.node_tests_reaching([changed], ROOT) == ["deploy/staging/test-updates.test.mjs"], changed
        picked, said = RT.pytest_related([changed], ROOT)
        assert "pipeline/tests/test_trout_vectors.py" in picked, (changed, picked)
        assert any("plain-node test the change reaches" in s for s in said)
    assert RT.node_tests_reaching(["pipeline/regs/x.py"], ROOT) == []


def test_the_hook_runs_the_import_check_and_the_node_test_for_such_a_change():
    bp = _load("before_push")
    steps = bp.related_steps(["deploy/staging/data-worker.js"], "not slow", app=False, py=False)
    assert "node" in steps and bp.NODE_RELATED == steps["node"].name
    assert steps["node"].script.splitlines()[0] == "node scripts/check-plain-imports.mjs"
    assert "node --test deploy/staging/test-updates.test.mjs" in steps["node"].script
    assert bp.step_area(steps["node"]) == "pipeline"
    assert "node" not in bp.related_steps(["pipeline/regs/x.py"], "not slow", app=False, py=False)


def test_the_first_failing_test_and_its_rerun_line_are_named(tmp_path):
    tier = "....\nFAILED pipeline/tests/test_a.py::test_one - assert 1 == 2\nFAILED pipeline/tests/test_b.py::test_two\n"
    assert FF.first_failure("tier", tier) == ("pipeline/tests/test_a.py::test_one",
                                              ".venv/bin/python -m pytest -q -p no:cacheprovider --with-data pipeline/tests/test_a.py::test_one")
    app = " ✓ |logic| tools/ok.test.ts (3 tests)\n FAIL  |logic| tools/r8-report.test.ts > T1009 > a bundle\n"
    assert FF.first_failure("app", app) == ("tools/r8-report.test.ts", "pnpm -C app exec vitest run tools/r8-report.test.ts")
    assert FF.first_failure("tier", "all passed\n") is None
    log = tmp_path / "t.log"
    log.write_text(tier)
    r = subprocess.run([sys.executable, str(ROOT / "scripts/first_failure.py"), "tier", str(log)], capture_output=True, text=True)
    assert r.returncode == 0 and r.stdout.startswith("pipeline/tests/test_a.py::test_one :: ")
    assert 'first failing in the tier: $f' in (ROOT / "scripts/before_pr.sh").read_text()


def test_the_changed_area_guard_runs_through_heavy_sh():
    """(T1339 review) the guard runs pytest chunks and vitest: a heavy job, so it waits for heavy.sh like the suites
    (AGENTS 18). Mutation: the bare `before_push.py --changed --no-tier` guard fails this."""
    guards = [ln for ln in (ROOT / "scripts/before_pr.sh").read_text().splitlines() if "before_push.py --changed --no-tier" in ln]
    assert guards and all("scripts/heavy.sh" in ln.split("before_push.py")[0] for ln in guards), guards
