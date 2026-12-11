"""(T1493) deploy/staging/r2-lifecycle.sh: staging bucket only, dry by default, idempotent, one rule for pr-shots/ at 14 days."""
import os
import stat
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "deploy/staging/r2-lifecycle.sh"


def _run(tmp_path, listing, *args, **env):
    fake = tmp_path / "wrangler"
    fake.write_text(f'#!/bin/bash\necho "$@" >> "{tmp_path}/calls"\n[ "$4" = list ] && echo \'{listing}\'\nexit 0\n')
    fake.chmod(fake.stat().st_mode | stat.S_IEXEC)
    return subprocess.run(["bash", str(SCRIPT), *args], capture_output=True, text=True, env={**os.environ, "WRANGLER": str(fake), **env})


def _calls(tmp_path):
    f = tmp_path / "calls"
    return f.read_text().splitlines() if f.exists() else []


def test_default_run_changes_nothing_and_names_the_command(tmp_path):
    r = _run(tmp_path, "no rules")
    assert r.returncode == 0 and "Would run" in r.stdout
    assert all(" add " not in c for c in _calls(tmp_path))


def test_apply_adds_the_staging_rule_once(tmp_path):
    r = _run(tmp_path, "no rules", "--apply")
    assert r.returncode == 0, r.stderr
    adds = [c for c in _calls(tmp_path) if "lifecycle add" in c]
    assert adds == ["r2 bucket lifecycle add bc-fishing-regulations-staging pr-shots-14d pr-shots/ --expire-days 14 -y"]
    again = _run(tmp_path, "pr-shots-14d pr-shots/ 14", "--apply")
    assert "already on" in again.stdout
    assert len([c for c in _calls(tmp_path) if "lifecycle add" in c]) == 1


def test_another_bucket_is_refused(tmp_path):
    r = _run(tmp_path, "x", "--apply", BUCKET_OVERRIDE="bc-fishing-regulations")
    assert r.returncode == 2 and _calls(tmp_path) == []
