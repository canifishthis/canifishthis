"""(T1643) a finished website build is used again only when all that decides it is the same and every file is whole; otherwise a
full build, and the log says why."""
from __future__ import annotations

import importlib.util
import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "deploy/staging/site-store.py"
DAY, RID = "2026-12-22", "r-0123456789ab"


@pytest.fixture
def store(tmp_path, monkeypatch):
    """the script over a small repo that holds one finished build"""
    spec = importlib.util.spec_from_file_location("site_store", SCRIPT)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    root = tmp_path / "repo"
    env = {**os.environ, "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_SYSTEM": "/dev/null"}
    for k in ("AUTHOR", "COMMITTER"):
        env |= {f"GIT_{k}_NAME": "t", f"GIT_{k}_EMAIL": "t@t"}
    (root / "app").mkdir(parents=True)
    (root / "app/code.ts").write_text("1")
    (root / ".gitignore").write_text("dist/\ndata/\n")
    m.git = lambda *a: subprocess.run(["git", *a], cwd=root, env=env, check=True, capture_output=True)
    for a in (("init", "-q"), ("add", "."), ("commit", "-q", "-m", "one")):
        m.git(*a)
    for name, text in {"data/release/LATEST": RID + "\n", f"data/release/{RID}/manifest.json": "{}", "app/dist/web-staging/index.html": "app",
                       "app/dist/seo/water/a/index.html.gz": "rules of a", "app/dist/seo/snapshot.json": "{}"}.items():
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).write_text(text)
    monkeypatch.setattr(m, "ROOT", root)
    monkeypatch.setattr(m, "DIST", root / "app/dist")
    monkeypatch.setattr(m, "STORE", root / "app/dist/site-store")
    m.node = "v1"
    real = m.run
    monkeypatch.setattr(m, "run", lambda *c: (DAY if "--print-day" in c else m.node) if c[0] == "node" else real(*c))
    monkeypatch.setenv("HOME", str(tmp_path))
    for k in [k for k in os.environ if m.SETTINGS.match(k)]:
        monkeypatch.delenv(k)
    monkeypatch.setenv("GITHUB_REPOSITORY", "o/r")
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out"))
    return m


def _fresh_machine(m):
    for t in m.TREES:
        shutil.rmtree(m.DIST / t)


def test_the_same_inputs_use_the_stored_build_file_for_file(store, capsys):
    before = store.listing(store.DIST)
    store.pack(DAY)
    _fresh_machine(store)
    store.open_(DAY)
    assert store.listing(store.DIST) == before and len(before) == 3
    assert "site-store: the stored build is used: 3 files, every sha256 checked" in capsys.readouterr().out
    assert (store.STORE / "used").exists() and not (store.STORE / "open").exists()


def _commit(m):
    (m.ROOT / "app/code.ts").write_text("2")
    m.git("commit", "-qam", "two")


def _snapshot(m):
    (m.DIST / "seo-snapshots").mkdir()
    (m.DIST / "seo-snapshots/r-other.json").write_text("{}")


CHANGES = {
    "commit": _commit, "manifest": lambda m: (m.ROOT / f"data/release/{RID}/manifest.json").write_text('{"a":1}'),
    "tags or UTC day": lambda m: m.git("tag", "v1.1.0-rc.1"), "earlier builds": _snapshot, "settings": lambda m: setattr(m, "node", "v2")}


@pytest.mark.parametrize("what", [*CHANGES, "day", "environment", "release"])
def test_a_change_to_any_one_part_is_a_full_build_that_names_it(store, monkeypatch, capsys, what):
    name = store.name_of(store.decides(DAY))
    store.pack(DAY)
    _fresh_machine(store)
    day = "2026-12-23" if what == "day" else DAY
    if what == "environment":
        monkeypatch.setenv("EXPO_PUBLIC_APP_ENV", "other")
    elif what == "release":
        shutil.copytree(store.ROOT / f"data/release/{RID}", store.ROOT / "data/release/r-new")
        (store.ROOT / "data/release/LATEST").write_text("r-new")
    elif what != "day":
        CHANGES[what](store)
    assert store.name_of(store.decides(day)) != name
    with pytest.raises(SystemExit) as e:
        store.open_(day)
    said = {"environment": "settings"}.get(what, what)
    assert e.value.code == 3
    assert f"::warning::site-store: a full build: the stored one is not used: another {said}\n" in capsys.readouterr().out
    assert not (store.DIST / "seo").exists() and not (store.STORE / "used").exists()


def _damage(m, how):
    x = m.STORE / "x"
    subprocess.run(["mkdir", str(x)], check=True)
    subprocess.run(["tar", "-xf", str(m.STORE / "site.tar"), "-C", str(x)], check=True)
    page = x / "seo/water/a/index.html.gz"
    if how == "changed": page.write_text("rules of b")
    if how == "missing": page.unlink()
    if how == "extra": (x / "seo/water/b.gz").write_text("b")
    if how == "link": page.unlink(); page.symlink_to("../../snapshot.json")
    # COPYFILE_DISABLE: macOS tar otherwise adds a "._" file per path, which the store rightly counts as damage
    subprocess.run(["tar", "-cf", str(m.STORE / "site.tar"), "-C", str(x), "seo", "web-staging"], check=True,
                   env={**os.environ, "COPYFILE_DISABLE": "1"})
    shutil.rmtree(x)


@pytest.mark.parametrize("how,says", [
    ("changed", "1 file(s) are missing, extra or damaged: seo/water/a/index.html.gz"),
    ("missing", "1 file(s) are missing, extra or damaged: seo/water/a/index.html.gz"),
    ("extra", "1 file(s) are missing, extra or damaged: seo/water/b.gz"), ("link", "seo/water/a/index.html.gz is not a plain file"),
    ("cut short", ""), ("no list", "it could not be fetched"), ("list damaged", "")])
def test_a_damaged_store_is_a_full_build(store, capsys, how, says):
    store.pack(DAY)
    _fresh_machine(store)
    if how == "cut short":
        t = store.STORE / "site.tar"
        t.write_bytes(t.read_bytes()[:700])
    elif how == "no list": (store.STORE / "store.json").unlink()
    elif how == "list damaged": (store.STORE / "store.json").write_text('{"decides"')
    else: _damage(store, how)
    with pytest.raises(SystemExit) as e:
        store.open_(DAY)
    assert e.value.code == 3
    assert f"::warning::site-store: a full build: the stored one is not used: {says}" in capsys.readouterr().out
    assert not (store.DIST / "seo").exists()


def test_uncommitted_code_is_never_stored(store):
    (store.ROOT / "app/code.ts").write_text("edited")
    with pytest.raises(SystemExit, match="uncommitted changes"):
        store.pack(DAY)


# ---- find: which run's artifact may be used ---------------------------------------------------------------------------
def _github(m, monkeypatch, artifacts, run=None):
    r = {"path": m.WORKFLOW, "event": "push", "head_branch": "main", **(run or {})}

    def api(path):
        if path.startswith("runs/"):
            return r
        name = path.partition("?name=")[2].partition("&")[0]
        return {"artifacts": [a for a in artifacts if not name or a["name"] == name]}
    monkeypatch.setattr(m, "api", api)


def _artifact(name, id_=7, fork=False, expired=False, at="2026-12-22T01"):
    return {"name": name, "expired": expired, "created_at": at, "workflow_run": {"id": id_, "repository_id": 1, "head_repository_id": 2 if fork else 1}}


def _find(m):
    out = Path(os.environ["GITHUB_OUTPUT"])
    out.write_text("")
    m.find()
    return dict(ln.split("=", 1) for ln in out.read_text().splitlines())


def test_the_newest_stored_build_of_exactly_this_is_found(store, monkeypatch):
    name = store.name_of(store.decides(DAY))
    _github(store, monkeypatch, [_artifact(name, 7), _artifact(name, 8, at="2026-12-22T02")])
    assert _find(store) == {"name": name, "day": DAY, "run": "8"}
    _github(store, monkeypatch, [_artifact(name)], {"head_branch": "v1.1.0-rc.2", "event": "workflow_dispatch"})
    assert _find(store)["run"] == "7"


@pytest.mark.parametrize("artifact,run", [
    ({"fork": True}, {}), ({"expired": True}, {}), ({}, {"event": "pull_request"}), ({}, {"path": ".github/workflows/app-ci.yml"}),
    ({}, {"head_branch": "claude/x"}), ({}, {"head_branch": None})])
def test_a_build_stored_by_anything_but_the_staging_deploy_is_never_used(store, monkeypatch, artifact, run):
    _github(store, monkeypatch, [_artifact(store.name_of(store.decides(DAY)), **artifact)], run)
    assert _find(store)["run"] == ""


def test_the_log_says_why_there_is_none(store, monkeypatch, capsys):
    _github(store, monkeypatch, [])
    assert _find(store)["run"] == "" and "site-store: a full build: no finished build of exactly this is stored\n" in capsys.readouterr().out
    name = store.name_of(store.decides(DAY))
    other = "_".join(["site", "f" * 12, RID, "2026-12-21", "0" * 16])
    _github(store, monkeypatch, [_artifact(other)])
    _find(store)
    assert f"a full build: none is stored for exactly this; the newest ({other}) has another commit, day\n" in capsys.readouterr().out
    _github(store, monkeypatch, [_artifact(name[:-16] + "0" * 16)])
    _find(store)
    assert "has another setting, tag, manifest or earlier build\n" in capsys.readouterr().out

    def down(_):
        raise subprocess.CalledProcessError(1, "gh")
    monkeypatch.setattr(store, "api", down)
    assert _find(store)["run"] == "" and "::warning::site-store: a full build: GitHub could not be asked" in capsys.readouterr().out


# ---- site-all.sh: what --pages and --stored run -------------------------------------------------------------------------
def _site_all(tmp_path, *args, opened=0, chrome=0, **env):
    root = tmp_path / "all"
    shutil.rmtree(root, ignore_errors=True)
    for d in ("deploy/staging", "bin", f"data/release/{RID}", ".venv/bin", "app"):
        (root / d).mkdir(parents=True)
    shutil.copy(ROOT / "deploy/staging/site-all.sh", root / "deploy/staging")
    (root / f"data/release/{RID}/manifest.json").write_text("{}")
    (root / "data/release/LATEST").write_text(RID)
    log = root / "log"
    log.write_text("")
    stub = '#!/bin/bash\necho "$(basename "$0") $*" >> "$LOG"\n'
    for p, more in {"bin/node": f'[[ $* != *--chrome* ]] || exit {chrome}\n', "bin/pnpm": "mkdir -p app/dist/web-staging && echo app > app/dist/web-staging/index.html\n", "bin/python3": f"exit {opened}\n", "bin/git": "",
                    ".venv/bin/python": "", "deploy/staging/site.sh": ""}.items():
        (root / p).write_text(stub + more)
        (root / p).chmod(0o755)
    r = subprocess.run(["bash", "deploy/staging/site-all.sh", *args], cwd=root, capture_output=True, text=True,
                       env={"PATH": f"{root / 'bin'}:/usr/bin:/bin", "LOG": str(log), "GITHUB_ACTIONS": "true", **env})
    kinds = {"smoke-staging.mjs --chrome": "chrome", "--check-changes": "checks", "site-store.py open": "open", "export:web:staging": "export",
             "--threads auto": "pages", "site.sh": "deploy"}
    return r, [v for ln in log.read_text().splitlines() for k, v in kinds.items() if k in ln], log.read_text()


def test_pages_builds_and_deploys_nothing_and_the_plain_command_still_deploys(tmp_path):
    r, did, log = _site_all(tmp_path, "--pages", SITE_DAY=DAY)
    assert (r.returncode, did) == (0, ["chrome", "checks", "export", "pages"]), r.stderr
    assert f"--threads auto --date {DAY}\n" in log
    r, did, log = _site_all(tmp_path)
    assert (r.returncode, did) == (0, ["chrome", "checks", "export", "pages", "deploy"]), r.stderr
    assert "--threads auto\n" in log


def test_a_stored_build_stands_in_for_the_export_and_the_pages_only_when_it_opens(tmp_path):
    full = ["chrome", "checks", "open", "export", "pages"]
    for opened, code, want in ((0, 0, full[:3]), (3, 0, full), (1, 1, full[:3])):   # 1: the script itself broke
        r, did, _ = _site_all(tmp_path, "--pages", "--stored", opened=opened, SITE_DAY=DAY)
        assert (r.returncode, did) == (code, want), r.stderr
    for args in (("--stored",), ("--pages", "--stored"), ("--pages", "--relink")):
        assert _site_all(tmp_path, *args)[0].returncode == 2, args


def test_a_machine_without_chrome_stops_before_the_page_build(tmp_path):
    r, did, _ = _site_all(tmp_path, chrome=1)
    assert r.returncode == 1 and did == ["chrome"]
    assert "chrome" not in _site_all(tmp_path, "--dry-run")[1] and "chrome" not in _site_all(tmp_path, SMOKE="0")[1]
