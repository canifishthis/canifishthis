"""(T1493 step 9, spec-staging-tags.md) the staging deploy workflow: only an rc tag, a push to main or a dispatch starts it, its secrets sit in
the `staging` Environment (G12), it calls the deploy scripts rather than copying their checks, and it names no production."""
from __future__ import annotations

import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
TEXT = (ROOT / ".github/workflows/staging-deploy.yml").read_text()
WF = yaml.safe_load(TEXT)
ON = WF.get("on", WF.get(True))


def test_only_a_rc_tag_a_push_to_main_or_a_dispatch_starts_it():
    assert set(ON) == {"push", "workflow_dispatch"}
    assert ON["push"] == {"tags": ["v*-rc.*"], "branches": ["main"],
                          "paths": ["app/**", "!app/workers/**", "deploy/staging/**", "deploy/lib/**",
                                    ".github/workflows/staging-deploy.yml"]}


def test_no_other_workflow_reaches_the_staging_secrets():
    """the Environment lets `main` in, so any workflow on main that named it could read its secrets"""
    named = {f.name for f in (ROOT / ".github/workflows").glob("*.yml")
             for j in yaml.safe_load(f.read_text())["jobs"].values()
             if "staging" in str(j.get("environment", ""))}
    assert named == {"staging-deploy.yml"}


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


def test_the_site_job_names_the_runners_chrome_for_the_smoke():
    """site.sh ends with the smoke, whose browser driver defaults to the Mac's Chrome path: unset, a deployed site ends red"""
    envs = [s["env"] for s in _steps("site") if re.search(r"site(-all)?\.sh", s.get("run", ""))]
    assert len(envs) == 2, "the pages (their first checks start Chrome, T1643) and the deploy"
    shots = yaml.safe_load((ROOT / ".github/workflows/store-shots.yml").read_text())["jobs"]["shoot"]["env"]
    for env in envs:
        assert env["CHROME"] == shots["CHROME"] == "/usr/bin/google-chrome" and env["CHROME_FLAGS"] == shots["CHROME_FLAGS"]


def test_a_finished_build_is_looked_for_before_the_pages_and_kept_before_the_deploy():
    """(T1643) kept only when it was built here; neither the fetch nor the keeping stops a deploy; no renaming of stored pages"""
    S = _steps("site")
    at = {k: next(i for i, s in enumerate(S) if k in s.get("run", "") + s.get("uses", "")) for k in
          ("ci-release.sh", "site-store.py find", "download-artifact", "site-all.sh", "upload-artifact", "staging/site.sh")}
    assert list(at.values()) == sorted(at.values()), at
    get, pages, keep = S[at["download-artifact"]], S[at["site-all.sh"]], S[at["upload-artifact"]]
    assert get["if"] == "steps.store.outputs.run != ''" and keep["if"] == "steps.pages.outputs.keep == 'true'"
    assert get["continue-on-error"] is True and keep["continue-on-error"] is True
    assert get["with"]["name"] == keep["with"]["name"] == "${{ steps.store.outputs.name }}"
    assert get["with"]["path"] == keep["with"]["path"] == "app/dist/site-store"
    assert pages["env"]["SITE_DAY"] == "${{ steps.store.outputs.day }}" and "secrets." not in yaml.safe_dump(pages)
    assert "relink" not in "".join(s.get("run", "") for s in S)


def _step_run(tmp_path, step, have=(), rc=0, **env):
    """a step's own shell, over stand-in scripts that say their name and end with `rc` (site-store.py) or 0"""
    root = tmp_path / "step"
    shutil.rmtree(root, ignore_errors=True)
    (root / "deploy/staging").mkdir(parents=True)
    (root / "bin").mkdir()
    (root / "store").mkdir()
    (root / "bin/python3").write_text(f'#!/bin/bash\necho "ran $*"; exit {rc}\n')
    for n in ("site.sh", "site-all.sh", *have):
        (root / "deploy/staging" / n).write_text(f'#!/bin/bash\necho "ran {n} $*"\n')
    for f in (*(root / "bin").iterdir(), *(root / "deploy/staging").iterdir()):
        f.chmod(0o755)
    (root / "out").write_text("")
    r = subprocess.run(["bash", "-eo", "pipefail", "-c", step["run"]], cwd=root, capture_output=True, text=True,
                       env={"PATH": f"{root / 'bin'}:/usr/bin:/bin", "GITHUB_OUTPUT": str(root / "out"), **env})
    return r.returncode, r.stdout.splitlines(), (root / "out").read_text()


def test_an_rc_tag_from_before_the_store_is_deployed_by_its_own_script(tmp_path):
    S = {s.get("id") or s.get("name"): s for s in _steps("site")}
    code, said, _ = _step_run(tmp_path, S["store"])
    assert code == 0 and said == ["::notice::this commit is from before T1643: no build is reused or stored"]
    assert _step_run(tmp_path, S["store"], ["site-store.py"])[1] == ["ran deploy/staging/site-store.py find"]
    assert S["pages"]["if"] == "steps.store.outputs.day != ''"
    deploy, keys = S["Deploy and smoke (deploy/staging/site.sh)"], {"CLOUDFLARE_API_TOKEN": "t", "CLOUDFLARE_ACCOUNT_ID": "a"}
    assert deploy["env"]["BUILT"] == "${{ steps.store.outputs.day }}"
    assert _step_run(tmp_path, deploy, BUILT="", **keys)[1] == ["ran site-all.sh "]
    assert _step_run(tmp_path, deploy, BUILT="2026-12-22", **keys)[1] == ["ran site.sh "]


def test_a_build_that_cannot_be_packed_is_still_deployed_and_that_is_said(tmp_path):
    pages = next(s for s in _steps("site") if s.get("id") == "pages")
    assert _step_run(tmp_path, pages, STORED="") == (0, ["ran site-all.sh --pages", "ran deploy/staging/site-store.py pack"], "keep=true\n")
    code, said, out = _step_run(tmp_path, pages, rc=1, STORED="7")
    assert (code, out, said[0]) == (0, "", "ran site-all.sh --pages --stored")
    assert said[-1] == "::warning::the finished build could not be packed (above): it is deployed, not stored"


def test_the_site_job_may_read_stored_builds_and_change_nothing():
    assert WF["jobs"]["site"]["permissions"] == {"contents": "read", "actions": "read"}


def test_the_token_is_checked_before_any_setup_and_an_rcs_site_needs_its_worker():
    """2026-12: all six runs died at feeds.sh's `secret list`, after the whole setup."""
    J = WF["jobs"]
    assert J["access"]["needs"] == "tag" and "if" not in J["access"], "asked while a release holds staging too"
    assert [s.get("uses", "").split("@")[0] for s in J["access"]["steps"]] == ["actions/checkout", ""], "no setup before it"
    assert J["access"]["steps"][1]["run"] == "deploy/staging/check-access.sh site feeds"
    assert J["feeds-worker"]["needs"] == ["tag", "access"] and J["feeds-worker"]["if"] == "needs.tag.outputs.rc == 'true'"
    assert J["site"]["needs"] == ["tag", "access", "feeds-worker"]
    assert J["site"]["if"] == ("!cancelled() && needs.tag.outputs.deploy == 'true' && needs.access.result == 'success' && "
                               "(needs.tag.outputs.rc != 'true' || needs.feeds-worker.result == 'success')")


def test_a_main_site_job_asks_again_when_its_turn_comes_before_any_secret_or_setup():
    """`Re-run failed jobs` reuses the tag job's old answer, and a release may have started since."""
    assert _steps("site")[0]["with"]["fetch-depth"] == 0
    assert _steps("site")[1] == {
        "name": "Main may still take staging (deploy/staging/ci-commit.sh, asked again now)",
        "if": "needs.tag.outputs.rc != 'true'", "run": "deploy/staging/ci-commit.sh still",
        "env": {"TAG": "", "HAND": "${{ github.event_name == 'workflow_dispatch' }}"}}


def test_the_deploys_run_the_guarded_sha_never_a_branch_and_no_production_is_named():
    for n in ("feeds-worker", "site"):
        assert WF["jobs"][n]["steps"][0]["with"]["ref"] == "${{ needs.tag.outputs.sha }}", n   # a sha, never a branch or a tag
    assert not re.search(r"deploy/prod|CONFIRM_PROD|canifishthis\.ca|bc-fishing-regulations(?!-staging)", TEXT)
    # a queue per deploy job, never cancelled half way; none on the whole run, where a later push to main would push a
    # waiting rc deploy out before ci-commit.sh could hold it back
    assert "concurrency" not in WF
    assert {n: j.get("concurrency") for n, j in WF["jobs"].items() if "concurrency" in j} == {
        "feeds-worker": {"group": "staging-deploy-feeds-worker", "cancel-in-progress": False},
        "site": {"group": "staging-deploy-site", "cancel-in-progress": False}}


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


def test_the_tag_job_asks_the_script_and_the_deploy_jobs_use_its_sha():
    tag = _steps("tag")
    assert tag[0]["with"] == {"ref": "${{ github.sha }}", "fetch-depth": 0}, "every tag and branch: the script reads them"
    assert tag[1]["run"] == "deploy/staging/ci-commit.sh"
    assert tag[1]["env"] == {"TAG": "${{ inputs.tag || (github.ref_type == 'tag' && github.ref_name) || '' }}",
                             "HAND": "${{ github.event_name == 'workflow_dispatch' }}"}
    assert WF["jobs"]["tag"]["outputs"] == {k: "${{ steps.t.outputs.%s }}" % k for k in ("sha", "rc", "deploy")}
    for n in ("feeds-worker", "site"):
        assert _steps(n)[0]["with"]["ref"] == "${{ needs.tag.outputs.sha }}", n


def test_the_staging_scripts_run_one_exact_wrangler():
    """an unpinned `npx wrangler` runs whatever npm published last, with the token in its env"""
    found = {f.name: re.findall(r"npx --prefix app wrangler(\S*)", (ROOT / "deploy/staging" / f.name).read_text())
             for f in (ROOT / "deploy/staging" / n for n in ("feeds.sh", "site.sh", "push-worker-secrets.sh"))}
    assert all(found.values()), found
    pins = {v for vs in found.values() for v in vs}
    assert len(pins) == 1 and re.fullmatch(r"@\d+\.\d+\.\d+", *pins), found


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


# ---- deploy/staging/ci-commit.sh, in a small git tree ---------------------------------------------------------------
def _tree(tmp_path):
    """main (two commits) and release/2.0.0 (one of its own), as the runner's checkout holds them; returns git and the shas"""
    env = {**os.environ, "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_SYSTEM": "/dev/null"}
    for k in ("AUTHOR", "COMMITTER"):
        env |= {f"GIT_{k}_NAME": "t", f"GIT_{k}_EMAIL": "t@t"}

    def git(*a):
        return subprocess.run(["git", *a], cwd=tmp_path, env=env, check=True, capture_output=True, text=True).stdout.strip()
    git("init", "-q")
    sha = {}
    for name, base in (("old", None), ("main", None), ("rel", "old"), ("stray", "old")):
        if base:
            git("checkout", "-q", "--detach", sha[base])
        _app(tmp_path, "2.0.0")
        git("add", "app")
        git("commit", "-q", "--allow-empty", "-m", name)
        sha[name] = git("rev-parse", "HEAD")
    git("update-ref", "refs/remotes/origin/main", sha["main"])
    git("update-ref", "refs/remotes/origin/release/2.0.0", sha["rel"])
    return git, sha


def _app(root, version):
    f = root / "app/apps/mobile/app.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps({"expo": {"version": version}}))


def _commit(tmp_path, tag="", hand="false", sha="", *args):
    out = tmp_path / "gh-output"
    out.write_text("")
    r = subprocess.run(["bash", str(ROOT / "deploy/staging/ci-commit.sh"), *args], cwd=tmp_path, capture_output=True, text=True,
                       env={**os.environ, "TAG": tag, "HAND": hand, "GITHUB_SHA": sha, "GITHUB_OUTPUT": str(out)})
    return r, dict(ln.split("=", 1) for ln in out.read_text().splitlines())


def test_an_rc_tag_on_main_or_a_release_branch_deploys_worker_and_site(tmp_path):
    git, sha = _tree(tmp_path)
    for n, at in (("v2.0.0-rc.1", "rel"), ("v2.0.0-rc.2", "old")):
        git("tag", "-a", "-m", "x", n, sha[at])
        r, out = _commit(tmp_path, tag=n, sha=sha["main"])
        assert r.returncode == 0, r.stderr
        assert out == {"sha": sha[at], "rc": "true", "deploy": "true"}


@pytest.mark.parametrize("tag,says", [
    ("v2.0.0-rc.9", "is on neither main nor a release/* branch"), ("v2.0.0-rc.8", "there is no tag v2.0.0-rc.8"),
    ("v2.0.0", "'v2.0.0' is not vX.Y.Z-rc.N"), ("main", "'main' is not vX.Y.Z-rc.N")])
def test_any_other_tag_is_refused(tmp_path, tag, says):
    git, sha = _tree(tmp_path)
    git("tag", "v2.0.0-rc.9", sha["stray"])
    git("tag", "v2.0.0", sha["main"])
    r, out = _commit(tmp_path, tag=tag, sha=sha["main"])
    assert r.returncode == 1 and says in r.stdout and out == {}


RC = "is being released (no v{} tag yet)"
BACK = "is not merged back into main (main is app 2.0.0)"


@pytest.mark.parametrize("tags,branches,held", [
    ([], [], ""), (["v2.0.0"], ["2.0.0"], ""), (["v1.9.0"], ["1.9.0", "data-2026-12-01"], ""),
    (["v1.9.0"], ["2.0.0"], "2.0.0 " + RC.format("2.0.0")),                      # cut, its rc tag not pushed yet
    (["v1.9.0", "v2.0.0-rc.1"], ["2.0.0"], "2.0.0 " + RC.format("2.0.0")), (["v2.0.0-rc.1"], [], "2.0.0 " + RC.format("2.0.0")),
    (["v1.9.0", "v1.10.0-rc.1"], [], "1.10.0 " + RC.format("1.10.0")),
    (["v2.0.0-rc.1", "v2.0.0"], ["2.0.0"], ""),
    (["v1.9.0-rc.6", "v2.0.0-rc.1", "v2.0.0"], ["1.9.0", "2.0.0"], ""),           # one that never shipped (0.12.0)
    (["v2.1.0-rc.1", "v2.1.0"], ["2.1.0"], "2.1.0 " + BACK),                      # shipped, main still the older app
])
def test_a_push_to_main_deploys_the_site_only_and_never_over_a_release_in_progress(tmp_path, tags, branches, held):
    git, sha = _tree(tmp_path)
    git("update-ref", "-d", "refs/remotes/origin/release/2.0.0")
    for t in tags:
        git("tag", t, sha["old"])
    for b in branches:
        git("update-ref", f"refs/remotes/origin/release/{b}", sha["rel"])
    r, out = _commit(tmp_path, sha=sha["main"])
    assert r.returncode == 0, r.stderr
    assert out == {"sha": sha["main"], "rc": "false", "deploy": "false" if held else "true"}
    said = f"{held}: staging keeps it, and main at {sha['main']} is not deployed"
    assert (f"::notice::{said}" in r.stdout.splitlines()) == bool(held)
    r, out = _commit(tmp_path, "", "false", sha["main"], "still")                 # the site job, when its turn comes
    assert (r.returncode, f"::error::{said}" in r.stdout.splitlines()) == ((1, True) if held else (0, False))
    r, out = _commit(tmp_path, "", "true", sha["main"], "still")                  # a person's choice goes through, said
    assert r.returncode == 0 and out["deploy"] == "true" and ("::warning::" + held in r.stdout and bool(held)) == bool(held)


def test_without_a_tag_only_a_commit_on_main_is_deployed(tmp_path):
    _, sha = _tree(tmp_path)
    r, out = _commit(tmp_path, sha=sha["rel"], hand="true")
    assert r.returncode == 1 and "is not on main" in r.stdout and out == {}


def test_a_site_older_than_the_releases_oldest_app_is_refused_before_the_build(tmp_path, capsys):
    from pipeline.deliver.release import site_gate
    m = tmp_path / "manifest.json"
    m.write_text(json.dumps({"data_release": "r-x", "minAppVersion": "2.0.0"}))
    argv = [str(m), "--building", str(tmp_path / "app/apps/mobile/app.json")]
    for v, code in (("1.10.0", 1), ("2.0.0", 0), ("2.1.0", 0)):
        _app(tmp_path, v)
        assert site_gate.main(argv) == code, v
        got = capsys.readouterr()
        assert f"site gate: this tree is app {v}; the release needs app >= 2.0.0" in got.out
        assert ("this tree's app is 1.10.0, older than 2.0.0 (the oldest app r-x lets apply it)" in got.err) == bool(code)
    # an unstamped release in a compression no recorded app reads: nothing says "too old", so it is refused by name
    m.write_text(json.dumps({"data_release": "r-x", "files": {"zz-new": {"format": "zz/1"}}, "basemap": {"codec": "no-such"}}))
    capsys.readouterr()
    assert site_gate.main(argv) == 1
    assert "no app this tree records reads tile compression no-such of r-x: the site would draw no map" in capsys.readouterr().err
    text = (ROOT / "deploy/staging/site-all.sh").read_text()
    call = ('[[ $BUILD_ONLY == 1 ]] || .venv/bin/python -m pipeline.deliver.release.site_gate "$D/manifest.json" '
            '--building app/apps/mobile/app.json\n')
    assert text.count(call) == 1 and text.index(call) < text.index("\n# 2. export")


# ---- deploy/staging/check-access.sh, against a stand-in curl --------------------------------------------------------
CURL = textwrap.dedent('''\
    #!/usr/bin/env python3
    import json, os, sys
    a = sys.argv[1:]
    with open(os.environ["ASKED"], "a") as f: f.write(json.dumps({"argv": a, "stdin": sys.stdin.read()}) + "\\n")
    refused = os.environ["REFUSE"] and os.environ["REFUSE"] in a[-1]
    if os.environ["REFUSE"] == "network": print("curl: (6) no host", file=sys.stderr); sys.exit(6)
    with open(a[a.index("-o") + 1], "w") as f:
        f.write(os.environ["ANSWER"] if refused else '{"success": true}')
    print(403 if refused else 200, end="")
    ''')
DENIED = json.dumps({"success": False, "errors": [{"code": 10000, "message": "Authentication error"}]})


def _access(tmp_path, *what, refuse="", body=DENIED, token="tok-secret"):
    (tmp_path / "bin").mkdir(exist_ok=True)
    (tmp_path / "bin/curl").write_text(CURL)
    (tmp_path / "bin/curl").chmod(0o755)
    asked = tmp_path / "asked"
    asked.write_text("")
    r = subprocess.run(["bash", str(ROOT / "deploy/staging/check-access.sh"), *what], capture_output=True, text=True,
                       env={**os.environ, "PATH": f"{tmp_path / 'bin'}:{os.environ['PATH']}", "ASKED": str(asked), "ANSWER": body,
                            "REFUSE": refuse, "CLOUDFLARE_API_TOKEN": token, "CLOUDFLARE_ACCOUNT_ID": "acc"})
    return r, [json.loads(ln) for ln in asked.read_text().splitlines()]


def test_the_token_check_asks_what_the_deploy_needs_and_never_shows_the_token(tmp_path):
    r, asked = _access(tmp_path, "site", "feeds")
    assert r.returncode == 0, r.stdout + r.stderr
    base = "https://api.cloudflare.com/client/v4/accounts/acc/"
    assert [a["argv"][-1] for a in asked] == [
        base + "workers/scripts/bc-fishing-regulations-staging/settings",
        base + "workers/domains/records?page=0&per_page=5&service=bc-fishing-regulations-staging&environment=production",
        base + "workers/scripts/bc-fishing-feeds-staging/secrets",
        base + "r2/buckets/bc-fishing-regulations-staging-backup/lifecycle"]
    assert {a["stdin"] for a in asked} == {'header = "Authorization: Bearer tok-secret"\n'}
    assert "tok-secret" not in r.stdout + r.stderr + json.dumps([a["argv"] for a in asked])
    assert len(_access(tmp_path, "site")[1]) == 2


@pytest.mark.parametrize("refuse,body,says", [
    ("secrets", DENIED, "the secret names of the feeds worker bc-fishing-feeds-staging: HTTP 403 Authentication error (code 10000)"),
    ("lifecycle", "<html>", "bc-fishing-regulations-staging-backup: HTTP 403 (no error list in the answer)"),
    ("network", "", "no answer from Cloudflare for the site worker")])
def test_a_refused_token_stops_the_run_and_names_what_it_cannot_read(tmp_path, refuse, body, says):
    r, asked = _access(tmp_path, "site", "feeds", refuse=refuse, body=body)
    assert r.returncode == 1 and says in r.stdout and "nothing was deployed" in r.stderr
    assert len(asked) == 4, "every question is asked, so one run names all that is missing"


def test_the_token_check_needs_a_token_and_a_known_target(tmp_path):
    r, asked = _access(tmp_path, "site", token="")
    assert r.returncode != 0 and "CLOUDFLARE_API_TOKEN is not set" in r.stderr and asked == []
    assert _access(tmp_path)[0].returncode == 2 and _access(tmp_path, "prod")[0].returncode == 2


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
    assert set(job["needs"]) == {"tag", "access", "feeds-worker", "site"}
    _gate_log_job_is_pinned(job, "staging-deploy")


def test_the_gate_log_checks_out_the_rc_commit_not_the_dispatching_branch():
    steps = _steps("gate-log")
    assert steps[0]["with"]["ref"] == "${{ needs.tag.outputs.sha || github.sha }}"
    env = next(s for s in steps if s.get("name") == "Gate log")["env"]
    assert env["GATE_SHA"] == "${{ needs.tag.outputs.sha }}"
    assert env["GATE_REF"] == ("${{ needs.tag.outputs.rc == 'true' && format('refs/tags/{0}', inputs.tag || github.ref_name)"
                               " || '' }}")


import pytest


@pytest.mark.parametrize("name,job_names", [("store-shots", {"shoot", "pr"}), ("feeds-hydat", {"hydat"}), ("feeds-runtiming", {"runtiming"}),
                                             ("feeds-synopsis", {"synopsis"}), ("feeds-riffle", {"riffle"})])
def test_the_other_manual_workflows_write_a_gate_log_with_no_environment_or_secret(name, job_names):
    wf = yaml.safe_load((ROOT / f".github/workflows/{name}.yml").read_text())
    job = wf["jobs"]["gate-log"]
    assert set(job["needs"]) == job_names
    _gate_log_job_is_pinned(job, name)
