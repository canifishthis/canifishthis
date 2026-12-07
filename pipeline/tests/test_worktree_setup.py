"""(T1112) A fresh git worktree: `scripts/worktree-setup.sh` and the messages that name it. Each test can fail; the
mutation notes say what breaks it. The script runs against a throw-away git repo and worktree, with a fake `pnpm` first
on PATH (it records its arguments), so nothing here installs, reads a real token or touches the main checkout."""
from __future__ import annotations

import importlib.util
import os
import subprocess
import sys

import pytest

from pipeline import reports as R
from pipeline.common.curated import REPO_ROOT

SCRIPT = REPO_ROOT / "scripts" / "worktree-setup.sh"
_spec = importlib.util.spec_from_file_location("before_push_t1112", REPO_ROOT / "scripts" / "before_push.py")
BP = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = BP
_spec.loader.exec_module(BP)
TOKEN = "SECRET-TOKEN-VALUE"


def git(cwd, *a):
    subprocess.run(["git", *a], cwd=cwd, check=True, capture_output=True,
                   env={**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
                        "GIT_COMMITTER_EMAIL": "t@t"})


@pytest.fixture
def repos(tmp_path):
    main = tmp_path / "main"
    (main / "app" / "workers" / "feeds").mkdir(parents=True)
    (main / ".venv" / "bin").mkdir(parents=True)
    (main / ".venv" / "bin" / "python").write_text("#!/bin/sh\n")
    (main / "README").write_text("x")
    git(tmp_path, "init", "-q", str(main))
    git(main, "add", "README")
    git(main, "commit", "-q", "-m", "init")
    wt = tmp_path / "wt"
    git(main, "worktree", "add", "-q", "-b", "lane", str(wt))
    (wt / "app").mkdir(exist_ok=True)
    bin_ = tmp_path / "bin"
    bin_.mkdir()
    pnpm = bin_ / "pnpm"
    pnpm.write_text(f'#!/bin/sh\necho "$@" >> "{tmp_path}/pnpm.log"\nexit "${{FAKE_PNPM_RC:-0}}"\n')
    pnpm.chmod(0o755)
    return main, wt, tmp_path


def setup(cwd, tmp, **env):
    e = {**os.environ, "PATH": f"{tmp / 'bin'}:{os.environ['PATH']}", "TMPDIR": str(tmp), **env}
    p = subprocess.run(["bash", str(SCRIPT)], cwd=cwd, capture_output=True, text=True, env=e)
    return p.returncode, p.stdout + p.stderr


def snapshot(main):
    return {str(p.relative_to(main)): p.lstat().st_mtime_ns for p in main.rglob("*") if ".git" not in p.parts}


def test_a_fresh_worktree_gets_the_venv_the_tokens_the_hooks_and_the_install(repos):
    main, wt, tmp = repos
    feeds = main / "app/workers/feeds"
    (feeds / ".run-token").write_text(TOKEN)
    (feeds / ".run-token.prod").write_text(TOKEN)
    rc, out = setup(wt, tmp)
    assert rc == 0, out
    assert (wt / ".venv").is_symlink() and (wt / ".venv").resolve() == (main / ".venv").resolve()
    for t in (".run-token", ".run-token.prod"):
        link = wt / "app/workers/feeds" / t
        assert link.is_symlink() and link.read_text() == TOKEN                    # a link, never a copy
    assert subprocess.run(["git", "config", "core.hooksPath"], cwd=wt, capture_output=True,
                          text=True).stdout.strip() == ".githooks"
    assert "install --frozen-lockfile --prefer-offline" in (tmp / "pnpm.log").read_text()
    assert TOKEN not in out and "ready" in out                                    # the contents are never printed


def test_a_token_missing_in_the_main_checkout_is_skipped_not_invented(repos):
    main, wt, tmp = repos
    (main / "app/workers/feeds/.run-token").write_text(TOKEN)
    rc, out = setup(wt, tmp)
    assert rc == 0 and (wt / "app/workers/feeds/.run-token").is_symlink()
    assert not (wt / "app/workers/feeds/.run-token.prod").exists() and "skipped" in out


def test_a_second_run_changes_nothing_and_never_writes_into_main(repos):
    main, wt, tmp = repos
    (main / "app/workers/feeds/.run-token").write_text(TOKEN)
    setup(wt, tmp)
    before, cfg = snapshot(main), (main / ".git/config").read_text()
    rc, out = setup(wt, tmp)
    assert rc == 0 and out.count("already") >= 3 and "linked  " not in out
    assert snapshot(main) == before and (main / ".git/config").read_text() == cfg


def test_it_refuses_in_the_main_checkout(repos):
    main, wt, tmp = repos
    rc, out = setup(main, tmp)
    assert rc == 2 and "main checkout" in out and not (main / ".venv").is_symlink()


def test_a_wrong_venv_is_left_alone_and_the_next_steps_still_run(repos):
    main, wt, tmp = repos
    (wt / ".venv").mkdir()                                       # a real directory: never clobbered
    rc, out = setup(wt, tmp)
    assert rc == 1 and "FAILED  .venv" in out and not (wt / ".venv").is_symlink()
    assert (tmp / "pnpm.log").exists()                           # a failed step does not skip the install


def test_a_failed_install_is_loud(repos):
    main, wt, tmp = repos
    rc, out = setup(wt, tmp, FAKE_PNPM_RC="1")
    assert rc == 1 and "FAILED  pnpm" in out and "NOT ready" in out


def test_before_push_names_the_setup_command_when_the_venv_is_missing(tmp_path, monkeypatch, capsys):
    gone = tmp_path / ".venv" / "bin" / "python"
    msg = BP.interpreter_problem(str(gone))
    assert msg and "scripts/worktree-setup.sh" in msg and str(gone) in msg
    assert BP.interpreter_problem(str(SCRIPT)) is None           # an existing executable file runs
    monkeypatch.setattr(BP, "py", lambda: str(gone))
    assert BP.main(["--only", "feeds"], runner=lambda s: 0) == 2
    assert "scripts/worktree-setup.sh" in capsys.readouterr().err
    assert BP.main(["--list"]) == 0                              # listing the steps needs no interpreter


def test_fast_fail_names_the_setup_command_when_the_venv_is_missing(tmp_path):
    env = {k: v for k, v in os.environ.items() if k != "PIPELINE_PY"}
    p = subprocess.run(["bash", "-c", f"cd {tmp_path} && . {REPO_ROOT}/scripts/test-env.sh"], capture_output=True,
                       text=True, env=env)
    assert p.returncode == 1 and "scripts/worktree-setup.sh" in p.stderr


def test_reports_names_the_setup_command_when_a_token_is_missing(tmp_path, monkeypatch):
    monkeypatch.setattr(R, "REPO", tmp_path)
    monkeypatch.setitem(R.WORKERS, "prod", ("https://x.example", tmp_path / "t"))
    sec = R.worker_section("prod", "2026-11-01", {}, opener=lambda *a, **k: pytest.fail("no network"))
    assert sec.error and "no run token" in sec.error and "scripts/worktree-setup.sh" in sec.error


def test_the_first_run_sets_the_hooks_path_and_the_second_leaves_the_shared_config_alone(repos):
    main, wt, tmp = repos
    cfg = lambda: subprocess.run(["git", "config", "--get", "core.hooksPath"], cwd=wt, capture_output=True,
                                 text=True).stdout.strip()
    assert cfg() == ""
    rc, out = setup(wt, tmp)
    assert rc == 0 and cfg() == ".githooks" and "set     core.hooksPath" in out
    text = (main / ".git/config").read_text()
    rc, out = setup(wt, tmp)
    assert rc == 0 and "already core.hooksPath" in out and (main / ".git/config").read_text() == text


def test_a_bare_main_is_refused(tmp_path):
    bare = tmp_path / "bare.git"
    git(tmp_path, "init", "-q", "--bare", str(bare))
    seed = tmp_path / "seed"
    git(tmp_path, "init", "-q", str(seed))
    (seed / "f").write_text("x")
    git(seed, "add", "f")
    git(seed, "commit", "-q", "-m", "i")
    git(seed, "push", "-q", str(bare), "HEAD:refs/heads/main")
    wt = tmp_path / "wt"
    git(bare, "worktree", "add", "-q", str(wt), "main")
    rc, out = setup(wt, tmp_path)
    assert rc == 2 and "is a bare repository" in out and "FAILED" not in out
