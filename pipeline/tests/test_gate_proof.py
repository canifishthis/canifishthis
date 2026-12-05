"""(T1422) what before_pr proved is not run again by the pre-push hook: only the same, clean, recent tree, and only
the tests before_pr's suites hold."""
from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
from pathlib import Path

from pipeline.common.curated import REPO_ROOT

ROOT = Path(REPO_ROOT)
sys.path.insert(0, str(ROOT / "scripts"))


def _load(name: str):
    spec = importlib.util.spec_from_file_location(f"t1422_{name}", ROOT / "scripts" / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


GP, BP = _load("gate_proof"), _load("before_push")


def _git(root: Path, *args: str) -> str:
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *args], cwd=root, check=True,
                          capture_output=True, text=True).stdout.strip()


def test_only_a_clean_tree_is_provable(tmp_path):
    _git(tmp_path, "init", "-q")
    (tmp_path / "a").write_text("1")
    _git(tmp_path, "add", "a")
    _git(tmp_path, "commit", "-qm", "a")
    assert GP.clean_tree(tmp_path) == _git(tmp_path, "rev-parse", "HEAD^{tree}")
    (tmp_path / "b").write_text("untracked")
    assert GP.clean_tree(tmp_path) is None
    (tmp_path / "b").unlink()
    (tmp_path / "a").write_text("2")
    assert GP.clean_tree(tmp_path) is None


def test_a_proof_is_its_tree_and_a_day_old_at_most(tmp_path, monkeypatch):
    monkeypatch.setenv(GP.ENV, str(tmp_path))
    mark = GP.record("abc")
    assert GP.proven("abc") and not GP.proven("def")
    assert not GP.proven("abc", now=mark.stat().st_mtime + GP.MAX_AGE_S)


def test_the_push_is_proven_only_when_it_sends_the_proven_tree(monkeypatch):
    monkeypatch.setattr(BP.gate_proof, "clean_tree", lambda: "T1")
    monkeypatch.setattr(BP.gate_proof, "proven", lambda tree: tree == "T1")
    trees = {"a" * 40: "T1", "b" * 40: "T2"}
    monkeypatch.setattr(BP, "_git", lambda *a, **k: trees[a[1].split("^")[0]] + "\n")
    line = "refs/heads/x {} refs/heads/x " + BP.ZERO
    assert BP.pushed_tree_proven([line.format("a" * 40)]) == "T1"
    assert BP.pushed_tree_proven([line.format("a" * 40), line.format("b" * 40)]) is None
    assert BP.pushed_tree_proven([line.format("b" * 40)]) is None
    assert BP.pushed_tree_proven([]) is None
    # git writes the local side as typed: `git push origin HEAD`, `HEAD~1:refs/heads/a`
    typed = "{} {} refs/heads/y " + BP.ZERO
    assert BP.pushed_tree_proven([typed.format("HEAD", "a" * 40)]) == "T1"
    assert BP.pushed_tree_proven([line.format("a" * 40), typed.format("HEAD~1", "b" * 40)]) is None
    assert BP.pushed_tree_proven(["refs/tags/v1 " + "b" * 40 + " refs/tags/v1 " + BP.ZERO, line.format("a" * 40)]) == "T1"
    monkeypatch.setattr(BP.gate_proof, "clean_tree", lambda: None)
    assert BP.pushed_tree_proven([line.format("a" * 40)]) is None


def test_only_what_before_pr_ran_is_left_out():
    """Mutation: add a static gate or the feeds worker to IN_BEFORE_PR -> fails."""
    steps = BP.plan(tier=False, areas={"app", "pipeline", "docs", "feeds-worker"})
    kept, gone = BP.without_proven(steps)
    assert set(gone) == {BP.SCANNERS, BP.NO_TIER, "docs: the ticket guard's tests and the start-here page (docs-ci)"}
    names = [s.name for s in kept]
    assert BP.COMMITS in names and "app gates (pnpm check:fast)" in names and "feeds worker tests" in names
    assert [n for n in names if n.startswith("CI: ")] == [s.name for s in steps if s.name.startswith("CI: ")]
    # the source scanners step goes, or keeps only the files pytest-chunked leaves out
    for s in kept:
        if s.name == BP.NO_TIER:
            assert [x for x in s.cmd if x.endswith(".py") and "test_" in x and BP.NOT_IN_TIER not in x] == []


def test_a_related_review_app_test_still_runs():
    """Only the files before_pr's tier left out run again; a step with none of them goes."""
    def step(*files):
        return BP.Step(BP.PY_RELATED, ("bash", "x", "--only", BP.RT.only_regex(list(files)), "--", "-q"))
    review = "pipeline/tests/test_curation_review_safety.py"
    assert (ROOT / review).is_file()
    kept, gone = BP.without_proven([step(review, "pipeline/tests/test_gate_proof.py")])
    assert gone == [BP.PY_RELATED] and [s.cmd for s in kept] == [step(review).cmd]
    assert BP.without_proven([step("pipeline/tests/test_gate_proof.py")]) == ([], [BP.PY_RELATED])


def test_before_pr_records_a_clean_pass_and_stops_on_a_red_guard(tmp_path):
    from pipeline.tests import title_check_stand_in
    env = {**os.environ, "BEFORE_PR_SELFTEST": "0 0", "BEFORE_PR_PATHS": "pipeline/x.py", "TMPDIR": str(tmp_path),
           "BEFORE_PR_PROOF_DIR": str(tmp_path / "proof"), "GATE_HISTORY": str(tmp_path / "history.tsv"),
           "PATH": f"{title_check_stand_in.bin_dir()}{os.pathsep}{os.environ['PATH']}"}
    old = tmp_path / "before-pr.old"
    old.mkdir()
    os.utime(old, (0, 0))

    def run(**more):
        return subprocess.run(["bash", str(ROOT / "scripts/before_pr.sh"), "--title", "ci: a title", "--number", "100"],
                              cwd=ROOT, env={**env, **more}, capture_output=True, text=True, timeout=60)

    ok = run()
    assert ok.returncode == 0, ok.stderr
    tree = GP.clean_tree(ROOT)
    marks = [p.name for p in (tmp_path / "proof").glob("*")]
    assert marks == ([tree] if tree else []), ok.stdout
    assert not old.exists()
    red = run(BEFORE_PR_SELFTEST_GUARDS="1")
    assert red.returncode == 1 and "before-pr: FAIL (guards: selftest guard" in red.stderr
    assert "selftest app" not in red.stdout and "the whole app suite" not in red.stdout
    lines = (tmp_path / "history.tsv").read_text().splitlines()
    assert [ln.split("\t")[4] for ln in lines] == ["PASS", "FAIL"]
