"""(T1493 lane L, spec-supply-chain.md) CI keys live in two GitHub Environments: `staging` (rc tags) and `feeds` (main only);
the feeds workflows read theirs from `feeds`, in the env of the step that reads them; the staging deploy pushes the worker's own
secrets from `staging`, from a 0600 file that is removed after."""
from __future__ import annotations

import os
import re
import stat
import subprocess
import textwrap
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
WF = ROOT / ".github/workflows"
FEEDS = {"feeds-hydat.yml": "hydat", "feeds-runtiming.yml": "runtiming", "feeds-synopsis.yml": "synopsis",
         "feeds-riffle.yml": "riffle"}


def _load(name):
    return yaml.safe_load((WF / name).read_text())


@pytest.mark.parametrize("name,job", FEEDS.items())
def test_the_feeds_jobs_read_their_keys_from_the_feeds_environment_one_step_at_a_time(name, job):
    wf = _load(name)
    on = wf.get("on", wf.get(True))
    assert set(on) == {"workflow_dispatch"}, "the worker dispatches these; no other trigger"
    # the job name stays (the worker dispatches by file); the only other job is the measuring `gate-log`, which has no
    # environment and no secret (tests/test_staging_deploy_workflow.py pins that)
    assert list(wf["jobs"]) == [job, "gate-log"]
    j = wf["jobs"][job]
    assert j["environment"] == "feeds"
    assert "secrets." not in yaml.safe_dump(j.get("env", {})), "a secret at job level reaches every step and action"
    readers = [s for s in j["steps"] if "secrets." in yaml.safe_dump(s)]
    assert readers, "the keys are read somewhere"
    for s in readers:
        assert "secrets." in yaml.safe_dump(s.get("env", {})) and "run" in s and "uses" not in s, s.get("name")
    # every step that calls aws or publish carries its keys
    for s in j["steps"]:
        if re.search(r"\baws s3\b|feed\.publish", s.get("run", "")):
            assert "AWS_ACCESS_KEY_ID" in s.get("env", {}) and "R2_ENDPOINT" in s["env"], s.get("name")
    assert "environment" not in yaml.safe_dump({k: v for k, v in wf.items() if k != "jobs"})


GUARD_KEYS = {"STAGING_ID": "s-id", "STAGING_KEY": "s-key", "PROD_ID": "p-id", "PROD_KEY": "p-key"}
STAGING = {"TARGET": "staging", "BUCKET": "bc-fishing-regulations-staging", "DATA": "https://data-staging.canifishthis.ca"}
PROD = {"TARGET": "production", "BUCKET": "bc-fishing-regulations", "DATA": "https://data.canifishthis.ca"}


@pytest.mark.parametrize("env,ok", [
    (STAGING, True), (PROD, True),
    (STAGING | {"PROD_ID": "", "PROD_KEY": ""}, True),
    (PROD | {"PROD_ID": ""}, False), (PROD | {"PROD_KEY": ""}, False), (PROD | {"PROD_ID": "s-id"}, False),
    (STAGING | {"STAGING_KEY": ""}, False),
    (STAGING | {"BUCKET": PROD["BUCKET"]}, False), (PROD | {"BUCKET": STAGING["BUCKET"]}, False),
    (PROD | {"DATA": STAGING["DATA"]}, False), (STAGING | {"TARGET": ""}, False), (STAGING | {"DAY": "today"}, False),
])
def test_riffles_guard_takes_a_target_only_with_its_own_bucket_site_and_keys(env, ok):
    """(T2192) an unset production key would silently read as staging's in the steps after it."""
    step = _load("feeds-riffle.yml")["jobs"]["riffle"]["steps"][0]
    assert set(step["env"]) == set(GUARD_KEYS)
    r = subprocess.run(["bash", "-e", "-c", step["run"]], env={"PATH": os.environ["PATH"], "DAY": "", **GUARD_KEYS, **env}, capture_output=True, text=True)
    assert (r.returncode == 0) is ok, r.stdout + r.stderr


def test_riffles_steps_take_productions_keys_for_production_alone():
    wf = _load("feeds-riffle.yml")
    steps = [s["env"] for s in wf["jobs"]["riffle"]["steps"] if "AWS_ACCESS_KEY_ID" in s.get("env", {})]
    assert len(steps) == 4
    for e in steps:
        for k, name in (("AWS_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID"), ("AWS_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY")):
            assert e[k] == f"${{{{ inputs.target == 'production' && secrets.PROD_{name} || secrets.{name} }}}}"
    job, target = wf["jobs"]["riffle"], wf.get("on", wf.get(True))["workflow_dispatch"]["inputs"]["target"]
    assert target["default"] == "staging", "staging's worker names no target"
    assert job["env"]["TARGET"] == "${{ inputs.target }}"
    for k in ("BUCKET", "DATA"):
        assert job["env"][k] == f"${{{{ inputs.target == 'production' && '{PROD[k]}' || '{STAGING[k]}' }}}}"
    guard = job["steps"][0]["env"]
    assert guard == {"STAGING_ID": "${{ secrets.R2_ACCESS_KEY_ID }}", "STAGING_KEY": "${{ secrets.R2_SECRET_ACCESS_KEY }}",
                     "PROD_ID": "${{ secrets.PROD_R2_ACCESS_KEY_ID }}", "PROD_KEY": "${{ secrets.PROD_R2_SECRET_ACCESS_KEY }}"}
    for s in job["steps"][1:]:
        for uri in re.findall(r"s3://[^/\"]+", s.get("run", "")):
            assert uri == "s3://$BUCKET", s.get("name")
    assert "inputs.target" in wf["concurrency"]["group"], "GitHub keeps one waiting run a queue: staging's would push production's out"


def test_the_feeds_workflow_step_names_the_worker_and_ci_paths_may_cite_stay():
    names = {n: [s.get("name") for s in _load(n)["jobs"][j]["steps"] if s.get("name")] for n, j in FEEDS.items()}
    assert "3/3 upload to R2 (feeds/live/clim.json, feeds/hydat/)" in names["feeds-hydat.yml"]
    assert "7/7 upload to R2 (files, then index.json last) — only a real change" in names["feeds-runtiming.yml"]
    assert "6/7 diff against the live run timing" in names["feeds-runtiming.yml"]
    assert "2/2 upload the result to R2 (private/feeds/synopsis/check.json)" in names["feeds-synopsis.yml"]


def test_the_staging_deploy_pushes_the_workers_own_secrets_in_a_step_of_their_own():
    job = _load("staging-deploy.yml")["jobs"]["feeds-worker"]
    assert job["environment"] == "staging"
    step = next(s for s in job["steps"] if "deploy/staging/push-worker-secrets.sh" in s.get("run", ""))
    assert step["env"]["REPORT_SALT"] == "${{ secrets.REPORT_SALT }}"
    assert step["env"]["NOTIFY_EMAIL_TO"] == "${{ secrets.NOTIFY_EMAIL_TO }}"
    others = "".join(yaml.safe_dump(s) for s in job["steps"] if s is not step)
    assert "REPORT_SALT" not in others and "NOTIFY_EMAIL_TO" not in others, "not in the env of feeds.sh (vitest, npx children)"
    assert "feeds.sh" not in step["run"]
    assert "push-worker-secrets" not in (ROOT / "deploy/staging/feeds.sh").read_text()
    assert "push-worker-secrets" not in (ROOT / "deploy/prod/feeds.sh").read_text(), "prod follows later (A7)"


# ---- deploy/staging/push-worker-secrets.sh against a stand-in npx ----------------------------------------------------
NPX = textwrap.dedent("""\
    #!/bin/bash
    # records what wrangler would see: its argv, the file's mode and body (kept in a copy)
    printf '%s\\n' "$@" > "$FAKE_OUT/argv"
    f=$(printf '%s\\n' "$@" | grep -A0 'worker-secrets' | head -1)
    stat -f %Lp "$f" 2>/dev/null > "$FAKE_OUT/mode" || stat -c %a "$f" > "$FAKE_OUT/mode"
    cp "$f" "$FAKE_OUT/body"; echo "$f" > "$FAKE_OUT/path"
    [[ -z ${FAKE_FAIL:-} ]]
    """)


def _push(tmp_path, **env):
    (tmp_path / "bin").mkdir(exist_ok=True)
    (tmp_path / "out").mkdir(exist_ok=True)
    (tmp_path / "tmp").mkdir(exist_ok=True)
    npx = tmp_path / "bin/npx"
    npx.write_text(NPX)
    npx.chmod(0o755)
    base = {k: v for k, v in os.environ.items() if k not in ("REPORT_SALT", "NOTIFY_EMAIL_TO")}
    e = {**base, "PATH": f"{tmp_path / 'bin'}:{os.environ['PATH']}", "FAKE_OUT": str(tmp_path / "out"),
         "TMPDIR": str(tmp_path / "tmp"), **env}
    return subprocess.run(["bash", str(ROOT / "deploy/staging/push-worker-secrets.sh")], env=e, capture_output=True, text=True)


def test_the_worker_secrets_go_through_a_private_file_that_is_removed_and_never_printed(tmp_path):
    r = _push(tmp_path, REPORT_SALT="s3cr3t-salt-value", NOTIFY_EMAIL_TO="me@example.test")
    assert r.returncode == 0, r.stderr
    out = tmp_path / "out"
    assert (out / "mode").read_text().strip() == "600"
    assert yaml.safe_load((out / "body").read_text()) == {"REPORT_SALT": "s3cr3t-salt-value", "NOTIFY_EMAIL_TO": "me@example.test"}
    argv = (out / "argv").read_text()
    assert "secret\nbulk" in argv and "bc-fishing" not in argv and "s3cr3t-salt-value" not in argv   # never in argv
    assert not Path((out / "path").read_text().strip()).exists() and not list((tmp_path / "tmp").iterdir())
    assert "s3cr3t-salt-value" not in r.stdout + r.stderr


@pytest.mark.parametrize("blank", [None, "", "  \n\t "])  # one unset or empty, the other set: refused
@pytest.mark.parametrize("missing", ["REPORT_SALT", "NOTIFY_EMAIL_TO"])
def test_a_missing_or_blank_worker_secret_stops_the_step_by_name_and_sends_nothing(tmp_path, missing, blank):
    env = {"REPORT_SALT": "x", "NOTIFY_EMAIL_TO": "y"}
    env.pop(missing)
    if blank is not None:
        env[missing] = blank
    r = _push(tmp_path, **env)
    assert r.returncode != 0 and f"{missing} is not set" in r.stderr
    assert not (tmp_path / "out/argv").exists()


def test_a_failed_bulk_push_fails_the_step_and_still_removes_the_file(tmp_path):
    r = _push(tmp_path, REPORT_SALT="x", NOTIFY_EMAIL_TO="y", FAKE_FAIL="1")
    assert r.returncode != 0 and "secret bulk failed" in r.stderr
    assert not list((tmp_path / "tmp").iterdir())


@pytest.mark.parametrize("empty", [False, True])
def test_both_secrets_unset_skips_the_push_with_a_warning_and_exits_0(tmp_path, empty):
    r = _push(tmp_path, **({"REPORT_SALT": "", "NOTIFY_EMAIL_TO": ""} if empty else {}))
    assert r.returncode == 0, r.stderr
    assert r.stdout.count("::warning::") == 1 and "keeps its current values" in r.stdout
    assert not (tmp_path / "out/argv").exists()           # wrangler never called


def test_one_set_and_the_other_blank_still_refuses_by_name(tmp_path):
    r = _push(tmp_path, REPORT_SALT="x", NOTIFY_EMAIL_TO="   ")
    assert r.returncode != 0 and "NOTIFY_EMAIL_TO is not set" in r.stderr
