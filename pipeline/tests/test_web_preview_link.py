"""(T1493) web-preview.sh removes the untracked data/release symlink it makes, so scripts/before_pr.sh is not blocked."""
import os
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _git(cwd, *a):
    env = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
    subprocess.run(["git", *a], cwd=cwd, check=True, capture_output=True, env=env)


def test_the_release_link_is_gone_after_the_run(tmp_path):
    main = tmp_path / "main"
    (main / "app/tools/testbed").mkdir(parents=True)
    (main / "deploy/staging").mkdir(parents=True)
    (main / "data/release").mkdir(parents=True)
    (main / "app/dist/seo").mkdir(parents=True)
    (main / "app/dist/staging-site").mkdir(parents=True)
    (main / "app/dist/staging-site/index.html").write_text("x")
    shutil.copy(ROOT / "app/tools/testbed/web-preview.sh", main / "app/tools/testbed/web-preview.sh")
    stub = main / "deploy/staging/site-all.sh"
    stub.write_text('#!/bin/bash\n[ -L data/release ] || { echo "no link during the run" >&2; exit 9; }\n')
    stub.chmod(0o755)
    (main / ".gitignore").write_text("app/dist/\n")
    _git(main, "init", "-q")
    _git(main, "add", ".")
    _git(main, "commit", "-qm", "x")
    wt = tmp_path / "wt"
    _git(main, "worktree", "add", "-q", str(wt), "-b", "b")
    r = subprocess.run(["bash", "app/tools/testbed/web-preview.sh", "7", "--assemble-only"], cwd=wt, capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert "linked from" in r.stdout
    assert not (wt / "data/release").exists() and not (wt / "data/release").is_symlink()
