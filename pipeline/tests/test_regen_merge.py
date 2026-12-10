"""(T1493 G18) scripts/regen-merge.sh: the merge=regen driver keeps ours without conflict markers and remembers the path;
--apply runs the generator once and clears the list; --check hands over to the emitters' own check."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "regen-merge.sh"


def _git(cwd: Path, *a: str) -> str:
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    return subprocess.run(["git", "-C", str(cwd), "-c", "user.email=t@t", "-c", "user.name=t", *a], capture_output=True,
                          text=True, env=env, check=True).stdout


def _repo(tmp: Path) -> Path:
    r = tmp / "r"
    r.mkdir()
    _git(r, "init", "-q", "-b", "main")
    (r / "scripts").mkdir()
    (r / "scripts" / "regen-merge.sh").write_text(SCRIPT.read_text())
    # the stand-in generator: writes the one generated file from its source, as `python -m pipeline.tools.emit` would
    gen = r / "gen.sh"
    gen.write_text('#!/bin/sh\n[ "$1" = "-m" ] && shift 2\ncat source.txt > out.generated.json\n')
    gen.chmod(0o755)
    (r / ".gitattributes").write_text("*.generated.json merge=regen\n")
    (r / "source.txt").write_text("base\n")
    (r / "out.generated.json").write_text("base\n")
    _git(r, "config", "merge.regen.driver", "bash scripts/regen-merge.sh %O %A %B %P")
    _git(r, "add", "-A")
    _git(r, "commit", "-qm", "base")
    return r


def test_two_branches_change_the_generated_file_and_the_merge_is_clean_then_regenerated(tmp_path):
    r = _repo(tmp_path)
    _git(r, "checkout", "-qb", "side")
    (r / "source.txt").write_text("side\n"); (r / "out.generated.json").write_text("side\n")
    _git(r, "commit", "-qam", "side")
    _git(r, "checkout", "-q", "main")
    (r / "source.txt").write_text("main\n"); (r / "out.generated.json").write_text("main\n")
    _git(r, "commit", "-qam", "main")
    # source.txt conflicts as text (a real conflict a person resolves); the generated file alone must not
    merged = subprocess.run(["git", "-C", str(r), "-c", "user.email=t@t", "-c", "user.name=t", "merge", "side"], capture_output=True, text=True)
    assert "CONFLICT" in merged.stdout and "out.generated.json" not in merged.stdout.replace("Auto-merging out.generated.json", "")
    assert "<<<<<<<" not in (r / "out.generated.json").read_text()
    pending = Path(_git(r, "rev-parse", "--absolute-git-dir").strip()) / "regen-pending"
    assert pending.read_text().split() == ["out.generated.json"]
    (r / "source.txt").write_text("resolved\n")
    out = subprocess.run(["bash", "scripts/regen-merge.sh", "--apply"], cwd=r, capture_output=True, text=True,
                         env={**os.environ, "PIPELINE_PY": str(r / "gen.sh")})
    assert out.returncode == 0, out.stderr
    assert (r / "out.generated.json").read_text() == "resolved\n"
    assert not pending.exists()
    assert "regen-merge: done" in out.stdout


def test_apply_with_nothing_pending_does_nothing_and_a_missing_python_keeps_the_list(tmp_path):
    r = _repo(tmp_path)
    assert subprocess.run(["bash", "scripts/regen-merge.sh", "--apply"], cwd=r, capture_output=True, text=True).stdout == ""
    pending = Path(_git(r, "rev-parse", "--absolute-git-dir").strip()) / "regen-pending"
    pending.write_text("out.generated.json\n")
    out = subprocess.run(["bash", "scripts/regen-merge.sh", "--apply"], cwd=r, capture_output=True, text=True,
                         env={**os.environ, "PIPELINE_PY": str(tmp_path / "none")})
    assert out.returncode == 1 and "make setup" in out.stderr and pending.exists()


def test_the_post_merge_and_post_rewrite_hooks_apply_the_pending_regen(tmp_path):
    """A plain `git merge` (no `make sync`) regenerates: the hooks call --apply, and it stays quiet when nothing is pending."""
    root = SCRIPT.parents[1]
    r = _repo(tmp_path)
    hooks = r / ".githooks"
    (hooks / "lib").mkdir(parents=True)
    for h in ("post-merge", "post-rewrite", "lib/regen-apply.sh", "lib/ledger-views.sh"):
        (hooks / h).write_text((root / ".githooks" / h).read_text())
        (hooks / h).chmod(0o755)
    _git(r, "config", "core.hooksPath", ".githooks")
    _git(r, "checkout", "-qb", "side")
    (r / "out.generated.json").write_text("side\n")
    _git(r, "commit", "-qam", "side")
    _git(r, "checkout", "-q", "main")
    (r / "out.generated.json").write_text("main\n")
    _git(r, "commit", "-qam", "main")
    env = {**{k: v for k, v in os.environ.items() if not k.startswith("GIT_")}, "PIPELINE_PY": str(r / "gen.sh")}
    m = subprocess.run(["git", "-C", str(r), "-c", "user.email=t@t", "-c", "user.name=t", "merge", "-q", "--no-edit", "side"],
                       capture_output=True, text=True, env=env)
    assert m.returncode == 0, m.stdout + m.stderr
    assert (r / "out.generated.json").read_text() == "base\n"      # the generator ran on the merged sources
    assert not (Path(_git(r, "rev-parse", "--absolute-git-dir").strip()) / "regen-pending").exists()
    # post-rewrite: a pending list left by a rebase is applied the same way
    (Path(_git(r, "rev-parse", "--absolute-git-dir").strip()) / "regen-pending").write_text("out.generated.json\n")
    (r / "source.txt").write_text("edited\n")
    pr = subprocess.run(["bash", ".githooks/post-rewrite", "amend"], cwd=r, capture_output=True, text=True, env=env)
    assert pr.returncode == 0 and (r / "out.generated.json").read_text() == "edited\n"
