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


def test_the_deploys_run_the_guarded_sha_never_a_branch_and_no_production_is_named():
    for n in ("feeds-worker", "site"):
        assert WF["jobs"][n]["steps"][0]["with"]["ref"] == "${{ needs.tag.outputs.sha }}", n   # a sha, never a branch or a tag
    assert not re.search(r"deploy/prod|CONFIRM_PROD|canifishthis\.ca|bc-fishing-regulations(?!-staging)", TEXT)
    assert WF["concurrency"]["cancel-in-progress"] is False


# ---- the workflow's text: no secret at job level, nothing spliced into shell, one resolved sha ----------------------
def _steps(job):
    return WF["jobs"][job]["steps"]


def test_no_expression_in_a_run_block_and_no_or_true():
    for n, j in WF["jobs"].items():
        for s in j["steps"]:
            assert "${{" not in s.get("run", ""), (n, s.get("name"))
    assert not re.search(r"\|\|\s*true", TEXT)


def test_a_secret_is_in_a_step_env_never_a_job_env():
    for n, j in WF["jobs"].items():
        assert "env" not in j, n
        for s in j["steps"]:
            if "secrets." in yaml.safe_dump(s):
                assert "secrets." in yaml.safe_dump(s.get("env", {})) and "run" in s, (n, s)
            if s.get("uses", "").startswith(("actions/", "./")):
                assert "secrets." not in yaml.safe_dump(s), (n, s)
    # only feeds.sh reads the run token
    assert "STAGING_RUN_TOKEN" not in yaml.safe_dump(WF["jobs"]["site"])


def test_the_tag_job_guards_and_the_deploy_jobs_use_its_sha():
    tag = "".join(st.get("run", "") for st in _steps("tag"))
    assert r"-rc\.[0-9]+$" in tag and "merge-base --is-ancestor" in tag and "refs/remotes/origin/release/" in tag
    assert WF["jobs"]["tag"]["outputs"]["sha"] == "${{ steps.t.outputs.sha }}"
    for n in ("feeds-worker", "site"):
        assert "tag" in WF["jobs"][n]["needs"] and "tag" in WF["jobs"]
        assert _steps(n)[0]["with"]["ref"] == "${{ needs.tag.outputs.sha }}", n


# ---- deploy/staging/ci-release.sh, against a stand-in rclone and a small release ------------------------------------
import gzip, hashlib, json, os, shutil, subprocess, textwrap  # noqa: E402

import pytest  # noqa: E402

RCLONE = textwrap.dedent('''\
    #!/usr/bin/env python3
    import json, os, shutil, sys
    R = os.environ["FAKE_R2"]
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    loc = lambda s: os.path.join(R, s.split("bc-fishing-regulations-staging/", 1)[1])
    if a[0] == "cat": sys.stdout.write(open(loc(a[1])).read())
    elif a[0] == "copy": shutil.copytree(loc(a[1]), a[2], dirs_exist_ok=True)
    elif a[0] == "lsjson":
        p = loc(a[2] if a[1] == "--stat" else a[1])
        if not os.path.exists(p): sys.exit("not found")
        print(json.dumps({"Size": os.path.getsize(p)}))
    ''')


def _world(tmp_path):
    root, r2, rid = tmp_path / "repo", tmp_path / "r2", "r-0123456789ab"
    (root / "deploy/staging").mkdir(parents=True)
    shutil.copy(Path(__file__).resolve().parents[2] / "deploy/staging/ci-release.sh", root / "deploy/staging")
    (r2 / "release" / rid).mkdir(parents=True)
    (r2 / "release/basemap").mkdir()
    (tmp_path / "bin").mkdir()
    (tmp_path / "bin/rclone").write_text(RCLONE)
    (tmp_path / "bin/rclone").chmod(0o755)
    raw = b'{"a":1}' * 50
    gz = gzip.compress(raw)
    pdf = b"%PDF-fake"
    (r2 / "release" / rid / "core.gz").write_bytes(gz)
    (r2 / "release" / rid / "wd.json.gz").write_bytes(gz)
    (r2 / "release" / rid / "syn.pdf").write_bytes(pdf)
    (r2 / "release/basemap/b.pmtiles").write_bytes(b"x" * 9)
    sha = hashlib.sha256(raw).hexdigest()
    m = {"data_release": rid,
         "files": {"core": {"url": f"{rid}/core.gz", "gz": len(gz), "bytes": len(raw), "sha256": sha}},
         "water_digests": {"url": f"{rid}/wd.json.gz", "bytes": len(raw), "sha256": sha},
         "synopsis": {"url": f"{rid}/syn.pdf", "bytes": len(pdf), "sha256": hashlib.sha256(pdf).hexdigest()},
         "basemap": {"url": "basemap/b.pmtiles", "bytes": 9, "sha256": "0" * 64}}
    (r2 / "release/manifest.json").write_text(json.dumps(m))
    return root, r2, rid, m


def _run(tmp_path, root, r2):
    env = {**os.environ, "PATH": f"{tmp_path / 'bin'}:{os.environ['PATH']}", "FAKE_R2": str(r2)}
    return subprocess.run(["bash", str(root / "deploy/staging/ci-release.sh")], env=env, capture_output=True, text=True)


def _put(r2, m):
    (r2 / "release/manifest.json").write_text(json.dumps(m))


def test_ci_release_accepts_a_matching_release(tmp_path):
    root, r2, rid, _ = _world(tmp_path)
    r = _run(tmp_path, root, r2)
    assert r.returncode == 0, r.stderr
    assert (root / "data/release/LATEST").read_text().strip() == rid and "basemap" in r.stdout


@pytest.mark.parametrize("what", ["hash", "size", "gz size", "missing", "bad id", "synopsis hash", "water digests hash",
                                  "basemap size", "basemap missing"])
def test_ci_release_refuses_a_release_that_does_not_match(tmp_path, what):
    root, r2, rid, m = _world(tmp_path)
    d = r2 / "release" / rid
    if what == "hash": m["files"]["core"]["sha256"] = "f" * 64
    if what == "size": m["files"]["core"]["bytes"] += 1
    if what == "gz size": m["files"]["core"]["gz"] += 1
    if what == "missing": (d / "core.gz").unlink()
    if what == "bad id": m["data_release"] = "../etc"
    if what == "synopsis hash": m["synopsis"]["sha256"] = "f" * 64
    if what == "water digests hash": m["water_digests"]["sha256"] = "f" * 64
    if what == "basemap size": m["basemap"]["bytes"] = 10
    if what == "basemap missing": (r2 / "release/basemap/b.pmtiles").unlink()
    _put(r2, m)
    r = _run(tmp_path, root, r2)
    assert r.returncode != 0 and "ci-release" in r.stderr + r.stdout, what


CHECKOUT = "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1"
UPLOAD = "actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9"


def _gate_log_job_is_pinned(job, area):
    """no environment, no secret of any spelling (`secrets.X`, `secrets['X']`, `toJSON(secrets)`), read-only permissions,
    and EXACTLY these three steps: an extra step or an unpinned action fails."""
    assert job["if"] == "always()" and "environment" not in job
    assert job["permissions"] == {"contents": "read", "actions": "read"}
    assert not re.search(r"\bsecrets\b", yaml.safe_dump(job)), "a gate-log job reads no secret"
    steps = job["steps"]
    assert [s.get("uses") for s in steps] == [CHECKOUT, None, UPLOAD]
    assert steps[1]["run"] == f"GATE_TREE=$(git rev-parse 'HEAD^{{tree}}') python3 scripts/gate_log.py ci-run {area}"
    assert all("run" not in s for s in (steps[0], steps[2]))


def test_the_gate_log_job_measures_every_run_and_holds_no_secret_or_environment():
    job = WF["jobs"]["gate-log"]
    assert set(job["needs"]) == {"tag", "feeds-worker", "site"}
    _gate_log_job_is_pinned(job, "staging-deploy")


def test_the_gate_log_checks_out_the_rc_commit_not_the_dispatching_branch():
    steps = _steps("gate-log")
    assert steps[0]["with"]["ref"] == "${{ needs.tag.outputs.sha || github.sha }}"
    env = next(s for s in steps if s.get("name") == "Gate log")["env"]
    assert env["GATE_SHA"] == "${{ needs.tag.outputs.sha }}" and "refs/tags/" in env["GATE_REF"]


import pytest


@pytest.mark.parametrize("name,job_names", [("store-shots", {"shoot", "pr"}), ("feeds-hydat", {"hydat"}), ("feeds-runtiming", {"runtiming"}),
                                             ("feeds-synopsis", {"synopsis"})])
def test_the_other_manual_workflows_write_a_gate_log_with_no_environment_or_secret(name, job_names):
    wf = yaml.safe_load((ROOT / f".github/workflows/{name}.yml").read_text())
    job = wf["jobs"]["gate-log"]
    assert set(job["needs"]) == job_names
    _gate_log_job_is_pinned(job, name)
