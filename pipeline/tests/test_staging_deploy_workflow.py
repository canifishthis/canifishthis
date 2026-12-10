"""(T1493 step 9, spec-staging-tags.md) the staging deploy workflow: only a tag or a dispatch starts it, its secrets sit in
the `staging` Environment (G12), it calls the deploy scripts rather than copying their checks, and it names no production."""
from __future__ import annotations

import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
TEXT = (ROOT / ".github/workflows/staging-deploy.yml").read_text()
WF = yaml.safe_load(TEXT)
ON = WF.get("on", WF.get(True))


def test_only_a_rc_tag_or_a_dispatch_starts_it():
    assert set(ON) == {"push", "workflow_dispatch"}
    assert ON["push"] == {"tags": ["v*-rc.*"]}


def test_every_job_that_reads_a_secret_is_in_the_staging_environment():
    for name, job in WF["jobs"].items():
        uses_secret = "secrets." in yaml.safe_dump(job)
        assert (job.get("environment") == "staging") == uses_secret, name
    assert "secrets." not in yaml.safe_dump({k: v for k, v in WF.items() if k != "jobs"})


def test_the_deploys_call_the_scripts_and_wait_for_the_tag_check():
    runs = {n: " ".join(s.get("run", "") for s in j["steps"]) for n, j in WF["jobs"].items()}
    assert "deploy/staging/feeds.sh" in runs["feeds-worker"] and "deploy/staging/site-all.sh" in runs["site"]
    assert not re.search(r"wrangler|vitest", "".join(runs.values())), "the scripts own those steps"
    assert "tag" in WF["jobs"]["feeds-worker"]["needs"] and "tag" in WF["jobs"]["site"]["needs"]
    assert "feeds-worker" in WF["jobs"]["site"]["needs"]


def test_the_deploys_run_the_tag_never_a_branch_and_no_production_is_named():
    for n in ("feeds-worker", "site"):
        assert WF["jobs"][n]["steps"][0]["with"]["ref"].startswith("refs/tags/"), n
    assert not re.search(r"deploy/prod|CONFIRM_PROD|canifishthis\.ca|bc-fishing-regulations(?!-staging)", TEXT)
    assert WF["concurrency"]["cancel-in-progress"] is False
