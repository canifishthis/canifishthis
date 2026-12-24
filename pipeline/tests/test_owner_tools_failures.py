"""(T1699) The owner's tools say a failed read, never "nothing there": the TestFlight feedback reader and the run-timing
workflow's sources step, each run for real over a stand-in for the outside service.
"""
from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path

import pytest
import yaml


def test_testflight_feedback_fails_when_apple_refuses_a_list(tmp_path):
    """(T1699) the real script: a refused list was an empty list and exit 0, so the report said "0 new" and moved on."""
    repo = Path(__file__).resolve().parents[2]
    (tmp_path / "key.mjs").write_text(
        "import { generateKeyPairSync } from 'node:crypto'; import { writeFileSync } from 'node:fs';"
        "writeFileSync(process.argv[2], generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' }));")
    subprocess.run(["node", str(tmp_path / "key.mjs"), str(tmp_path / "k.p8")], check=True)
    (tmp_path / "asc-api-key.json").write_text(json.dumps({"key_id": "K", "issuer_id": "I", "key_path": str(tmp_path / "k.p8")}))
    stub = tmp_path / "stub.mjs"

    def run(refuse: str):
        stub.write_text("globalThis.fetch = async (u) => String(u).includes('/v1/apps?') ? Response.json({ data: [{ id: '1' }] })"
                        f" : /{refuse}/.test(String(u)) ? Response.json({{ errors: [] }}, {{ status: 403 }}) : Response.json({{ data: [] }});")
        return subprocess.run(["node", "--import", stub.as_uri(), "deploy/staging/testflight-feedback.mjs", "--json"], cwd=repo,
                              env={**os.environ, "CANIFISHTHIS_SECRETS": str(tmp_path)}, capture_output=True, text=True)
    ok = run("nothing-refused")
    assert (ok.returncode, json.loads(ok.stdout)["crashes"]) == (0, [])
    bad = run("betaFeedbackCrashSubmissions")
    assert bad.returncode == 1
    assert bad.stderr.startswith("testflight-feedback: betaFeedbackCrashSubmissions: GET /v1/apps/1/betaFeedbackCrashSubmissions?limit=200 failed: ")


# ---- (T1699) the workflow's sources step: only a MISSING kept copy is fetched afresh ---------------------------------
@pytest.mark.parametrize("err,code,said", [
    ("fatal error: An error occurred (404) when calling the HeadObject operation: Key does not exist", 0, "sources: fetched afresh (no kept copy yet)"),
    ("fatal error: An error occurred (503) when calling the HeadObject operation: Service Unavailable", 1,
     "::error::the kept sources could not be read (above): nothing was fetched or replaced")])
def test_a_storage_error_is_not_a_missing_copy(tmp_path, err, code, said):
    repo = Path(__file__).resolve().parents[2]
    flow = yaml.safe_load((repo / ".github/workflows/feeds-runtiming.yml").read_text(encoding="utf-8"))
    step = next(s for j in flow["jobs"].values() for s in j["steps"] if str(s.get("name", "")).startswith("3/7 sources"))
    b, w = tmp_path / "bin", tmp_path / "w"
    b.mkdir()
    (w / "src").mkdir(parents=True)
    for name, body in (("aws", f"echo '{err}' >&2; exit 1"), ("python", f'echo "$*" >> "{tmp_path}/fetched"')):
        (b / name).write_text(f"#!/bin/bash\n{body}\n")
        (b / name).chmod(0o755)
    env = {**os.environ, "PATH": f"{b}:{os.environ['PATH']}", "W": str(w), "BUCKET": "b", "REFRESH": "false", "MAX_SRC_DAYS": "60", "R2_ENDPOINT": "x",
           "GITHUB_STEP_SUMMARY": str(tmp_path / "sum"), "GITHUB_ENV": str(tmp_path / "env")}
    r = subprocess.run(["bash", "-eo", "pipefail", "-c", step["run"]], env=env, capture_output=True, text=True)
    assert (r.returncode, r.stdout.strip().splitlines()[-1]) == (code, said), r.stderr
    assert (tmp_path / "fetched").exists() == (tmp_path / "env").exists() == (code == 0)
    assert code == 0 or err in r.stderr
