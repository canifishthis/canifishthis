"""(T1393) A failed build check that is only a threshold keeps the build and may be continued; a hard one never.

  soft_gate     no tty: never waits, prints the continue command, rc 1; a tty: asks, then for a reason
  --continue-kept  uploads the kept AAB without a rebuild, the reason in the log and the email; a hard check still stops
"""
from __future__ import annotations

import json
import os
import pty
import shutil
import stat
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GATE = 'source deploy/lib/build-links.sh; soft_gate build-apk "R8 shrinking 62.6% is under its floor 75%" "CMD --continue-kept=\\"<why>\\""; echo "rc=$? reason=[$SOFT_REASON]"'


def _bash_plain(stdin):
    return subprocess.run(["bash", "-c", GATE], cwd=ROOT, stdin=stdin, capture_output=True, text=True, timeout=20)


def test_no_tty_never_prompts_and_prints_the_command():
    for stdin in (subprocess.DEVNULL, None):
        r = subprocess.run(["bash", "-c", GATE], cwd=ROOT, input="y\nbecause\n" if stdin is None else None,
                           stdin=stdin, capture_output=True, text=True, timeout=20)
        assert "rc=1 reason=[]" in r.stdout, r.stdout + r.stderr
        assert "Upload anyway" not in r.stdout + r.stderr
        assert 'CMD --continue-kept="<why>"' in r.stderr and "KEPT" in r.stderr


def _tty(answers: bytes) -> str:
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(ROOT)
        os.execvp("bash", ["bash", "-c", GATE])
    os.write(fd, answers)
    out = b""
    while True:
        try:
            chunk = os.read(fd, 4096)
        except OSError:
            break
        if not chunk:
            break
        out += chunk
    os.waitpid(pid, 0)
    return out.decode()


def test_a_tty_asks_then_wants_a_reason():
    assert "Upload anyway? [y/N]" in _tty(b"n\n")
    assert "rc=1 reason=[]" in _tty(b"n\n")
    assert "rc=0 reason=[Mapbox keeps more]" in _tty(b"y\nMapbox keeps more\n")
    assert "rc=1 reason=[]" in _tty(b"y\n\n")          # yes without a reason stops


# ── --continue-kept, against a scratch repo and stubs ──────────────────────────────────────────────────────────────
def _exe(p: Path, text: str) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text)
    p.chmod(p.stat().st_mode | stat.S_IXUSR)


def _tree(tmp_path: Path):
    t = tmp_path / "repo"
    for rel in ("deploy/staging/build-apk.sh", "deploy/lib/build-links.sh", "deploy/lib/gradle-watch.sh",
                "deploy/lib/java-home.sh", "scripts/ci_paths.py"):
        (t / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / rel, t / rel)
    log = tmp_path / "calls.log"
    _exe(t / ".venv/bin/python", f'#!/usr/bin/env bash\n[[ $1 == -c ]] && exit 0\n'
         f'[[ "$*" == *--max-version-code* ]] && {{ echo 5; exit 0; }}\n'
         f'[[ "$*" == *--rc-check* ]] && {{ echo "rc-check" >> "{log}"; echo "HEAD is v9.9.9-rc.1"; exit 0; }}\necho "play $*" >> "{log}"\n')
    _exe(tmp_path / "bin/npx", f'#!/usr/bin/env bash\n[[ "$*" == *whoami* ]] && {{ echo "You are logged in"; exit 0; }}\n'
         f'echo "wrangler $*" >> "{log}"\n')
    _exe(tmp_path / "bin/curl", f'#!/usr/bin/env bash\ncase "$*" in *play.json*) echo \'{{"version":"9.0.0","build":5}}\' ;;\n'
         f'  *notify*) echo "email $*" >> "{log}"; echo 200 ;; esac\n')
    _exe(tmp_path / "jdk/bin/keytool", '#!/usr/bin/env bash\n[[ "$*" == *-jarfile* ]] && echo "SHA256: ${KEY_SHA:-AA:BB}" || echo "SHA256: AA:BB"\n')
    (t / "scripts").mkdir(exist_ok=True)
    (t / "scripts/check-changelog.mjs").write_text('console.log("changelog: ok")\n')
    (t / "app/apps/mobile/mapbox-token.js").parent.mkdir(parents=True, exist_ok=True)
    (t / "app/apps/mobile/mapbox-token.js").write_text("exports.mapboxToken = () => 'pk.x';\n")
    (t / "app/apps/mobile/app.json").write_text(json.dumps(
        {"expo": {"version": "9.9.9", "android": {"versionCode": 3}, "ios": {"buildNumber": "3"}}}, indent=1) + "\n")
    (t / "app/node_modules").mkdir(parents=True)
    (t / "app/node_modules/.modules.yaml").write_text("x")
    (t / "app/workers/feeds").mkdir(parents=True)
    (t / "app/workers/feeds/.run-token").write_text("tok")
    (t / ".gitignore").write_text("/.venv\napp/**/dist/\napp/workers/feeds/.run-token\napp/node_modules\n")
    home = tmp_path / "home"
    sec = home / ".canifishthis"
    sec.mkdir(parents=True)
    (sec / "upload-keystore.properties").write_text(f"storeFile={sec}/ks\n")
    (sec / "ks").write_text("k")
    (sec / "upload_certificate.pem").write_text("c")
    (sec / "play-service-account.json").write_text("{}")
    (tmp_path / "sdk").mkdir()
    git = ["git", "-c", "user.email=t@t", "-c", "user.name=t"]
    subprocess.run([*git, "init", "-q"], cwd=t, check=True)
    subprocess.run([*git, "add", "-A"], cwd=t, check=True)
    subprocess.run([*git, "commit", "-qm", "one"], cwd=t, check=True)
    subprocess.run(["git", "update-ref", "refs/remotes/origin/main", "HEAD"], cwd=t, check=True)
    head = subprocess.run(["git", "rev-parse", "HEAD"], cwd=t, capture_output=True, text=True, check=True).stdout.strip()
    # the kept build: an AAB with Mapbox's library, its mapping, kept.json
    aab = t / "app/dist/aab/canifishthis-9.9.9-7-abc1234.aab"
    aab.parent.mkdir(parents=True)
    with zipfile.ZipFile(aab, "w") as z:
        z.writestr("base/lib/arm64-v8a/libmapbox-maps.so", "x")
    mapping = tmp_path / "r8-mapping.txt"
    mapping.write_text("a -> b:\n")
    import hashlib
    (aab.parent / "kept.json").write_text(json.dumps({
        "name": aab.name, "code": 7, "version": "9.9.9", "sha": "abc1234", "sha_full": head, "date": "2026-12-07",
        "notes": ["A change"], "env": "staging", "detail": "R8 shrinking 62.6% is under its floor 75%",
        "r8_scores": "R8 optimization 62%, shrinking 62.6%", "r8_mapping": str(mapping), "track": "alpha",
        "aab_sha256": hashlib.sha256(aab.read_bytes()).hexdigest(), "gate": ""}))
    env = {k: v for k, v in os.environ.items() if k not in ("CONFIRM_PROD", "BUILD_APK_INNER", "HEAVY_HELD")}
    # (T1547) a stand-in JDK Gradle can run, and no Android Studio JDK to fall back on: the same on every machine
    (tmp_path / "jdk").mkdir(exist_ok=True)
    (tmp_path / "jdk/release").write_text('JAVA_VERSION="21.0.5"\n')
    env.update(HOME=str(home), JAVA_HOME=str(tmp_path / "jdk"), JAVA_JBR=str(tmp_path / "no-jbr"),
               ANDROID_HOME=str(tmp_path / "sdk"),
               PATH=f"{tmp_path / 'bin'}{os.pathsep}{env.get('PATH', '')}", GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t",
               GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@t")

    def run(*args: str, **over: str):
        log.unlink(missing_ok=True)
        r = subprocess.run(["bash", str(t / "deploy/staging/build-apk.sh"), "--play", *args], env={**env, **over},
                           capture_output=True, text=True, timeout=90, cwd=t)
        return r, (log.read_text().splitlines() if log.exists() else [])
    run.tree = t
    return run


def test_continue_kept_uploads_the_kept_build_with_its_reason_and_without_a_rebuild(tmp_path):
    run = _tree(tmp_path)
    r, log = run("--continue-kept=Mapbox keeps more of its library")
    assert r.returncode == 0, r.stdout + r.stderr
    assert "SOFT CHECK OVERRIDDEN (R8 shrinking 62.6% is under its floor 75%): Mapbox keeps more of its library" in r.stdout
    assert any(ln.startswith("play") and "--aab" in ln and "canifishthis-9.9.9-7-abc1234.aab" in ln and "--mapping" in ln for ln in log), log
    email = [ln for ln in log if ln.startswith("email")]
    assert email and "Soft check overridden" in email[0] and "Mapbox keeps more" in email[0]
    assert not any("gradle" in ln or "prebuild" in ln for ln in log)
    subject = subprocess.run(["git", "log", "-1", "--format=%s"], cwd=run.tree, capture_output=True, text=True).stdout
    assert "versionCode 7 for Google Play" in subject            # the bump is committed only now
    assert not (run.tree / "app/dist/aab/kept.json").exists()    # one use


def test_continue_kept_still_stops_on_a_hard_check_and_a_moved_head(tmp_path):
    run = _tree(tmp_path)
    r, log = run("--continue-kept=why", KEY_SHA="CC:DD")         # not signed by the upload key
    assert r.returncode == 1 and "not signed by the upload key" in r.stderr
    assert not any(ln.startswith(("play", "email")) for ln in log) and "rc-check" in log   # (T1147) a store build asks
    assert "versionCode 7" not in subprocess.run(["git", "log", "-1", "--format=%s"], cwd=run.tree,
                                                 capture_output=True, text=True).stdout
    (run.tree / "x").write_text("1")
    subprocess.run(["git", "add", "x"], cwd=run.tree, check=True)
    subprocess.run(["git", "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "two"], cwd=run.tree, check=True)
    r, _ = run("--continue-kept=why")
    assert r.returncode == 1 and "HEAD is not" in r.stderr


def test_continue_kept_goes_to_the_track_the_build_was_kept_for(tmp_path):
    """(T1393 review) PLAY_TRACK=alpha, a soft failure, then the printed command (no PLAY_TRACK): the upload and the
    versionCode commit name alpha, not the default internal. A PLAY_TRACK naming another track, or a kept.json naming
    none, is refused before anything is committed or uploaded."""
    run = _tree(tmp_path)
    r, log = run("--continue-kept=why", PLAY_TRACK="internal")
    assert r.returncode == 1 and "built for Play track alpha, PLAY_TRACK says internal" in r.stderr
    assert not any(ln.startswith(("play", "email")) for ln in log)
    kj = run.tree / "app/dist/aab/kept.json"
    k = json.loads(kj.read_text())
    kj.write_text(json.dumps({x: v for x, v in k.items() if x != "track"}))
    r, log = run("--continue-kept=why")
    assert r.returncode == 1 and "names no Play track" in r.stderr and not any(ln.startswith("play") for ln in log)
    kj.write_text(json.dumps(k))
    r, log = run("--continue-kept=why")
    assert r.returncode == 0, r.stdout + r.stderr
    assert any(ln.startswith("play") and "--track alpha" in ln for ln in log), log
    subject = subprocess.run(["git", "log", "-1", "--format=%s"], cwd=run.tree, capture_output=True, text=True).stdout
    assert "Google Play alpha" in subject


def test_continue_kept_of_a_make_rc_build_waits_for_its_gate(tmp_path):
    """(T1493, W69 review) make rc prints this command while the release gate may still run or have failed: no way round it."""
    run = _tree(tmp_path)
    kj, gate = run.tree / "app/dist/aab/kept.json", tmp_path / "rc/gate.txt"
    gate.parent.mkdir()
    k = json.loads(kj.read_text())
    kj.write_text(json.dumps({x: v for x, v in k.items() if x != "gate"}))
    r, log = run("--continue-kept=why")
    assert r.returncode == 1 and "does not say whether make rc kept this build" in r.stderr
    kj.write_text(json.dumps({**k, "gate": str(gate)}))
    for verdict, said in ((None, "no verdict yet"), (f"FAIL {k['sha_full']}\n", "did not pass"), ("PASS 0123456789ab\n", "passed on 0123456789ab")):
        if verdict:
            gate.write_text(verdict)
        r, log = run("--continue-kept=why")
        assert r.returncode == 1 and said in r.stderr and not any("--aab" in ln or ln.startswith("email") for ln in log), r.stderr
    gate.write_text(f"PASS {k['sha_full']}\n")
    py = run.tree / ".venv/bin/python"
    stub = py.read_text()
    py.write_text(stub.replace("\n", '\n[[ "$*" == "-m pipeline.rc --site-red rc" ]] && exit 1\n', 1))
    r, log = run("--continue-kept=why")
    assert r.returncode == 1 and "site's deploy of this rc is red" in r.stderr and not any("--aab" in ln for ln in log)
    py.write_text(stub.replace("\n", '\n[[ "$*" == *--aab* ]] && exit 9\n', 1))
    r, log = run("--continue-kept=why")
    assert r.returncode == 9 and not (gate.parent / "android.up").exists()     # Play did not take it: not recorded as up
    subprocess.run(["git", "reset", "-q", "--hard", k["sha_full"]], cwd=run.tree, check=True)     # (the bump commit it made)
    kj.write_text(json.dumps({**k, "gate": str(gate)}))
    py.write_text(stub)
    r, log = run("--continue-kept=why")
    assert r.returncode == 0 and any("--aab" in ln for ln in log), r.stdout + r.stderr
    assert [(gate.parent / f"android.{x}").read_text() for x in ("up", "done")] == [f"{k['sha_full']} 7\n"] * 2    # make rc's rerun skips it


def test_a_kept_build_remembers_the_gate_of_its_make_rc(tmp_path):
    """play_keep itself, as the script holds it: with the gate's place left out, --continue-kept would wait for none."""
    sh = (ROOT / "deploy/staging/build-apk.sh").read_text()
    keep = sh[sh.index("play_keep() {"):sh.index("play_finish() {")]
    (tmp_path / "a.aab").write_text("x")
    env = dict(NAME="n.aab", CODE="7", VER="9.9.9", SHA="abc", SHA_FULL="abcdef", DATE="d", NOTES="[]", ENVWORD="staging", R8_SCORES="r",
               TRACK="internal", KEPT_R8_MAP="m", OUT=str(tmp_path / "out"), AAB=str(tmp_path / "a.aab"))
    for hold, gate in (("/x/rc/v1/go.txt", "/x/rc/v1/gate.txt"), ("", "")):
        subprocess.run(["bash", "-euo", "pipefail", "-c", keep + "play_keep why"], check=True, capture_output=True, timeout=20,
                       env={"PATH": os.environ["PATH"], **env, "RC_GATE_HOLD": hold})
        assert json.loads((tmp_path / "out/kept.json").read_text())["gate"] == gate


def test_continue_kept_needs_a_reason_and_a_kept_build(tmp_path):
    run = _tree(tmp_path)
    r, _ = run("--continue-kept")
    assert r.returncode == 2 and "needs a reason" in r.stderr
    (run.tree / "app/dist/aab/kept.json").unlink()
    r, _ = run("--continue-kept=why")
    assert r.returncode == 1 and "no build was kept" in r.stderr


def test_the_play_path_sorts_r8_soft_from_hard():
    code = "\n".join(ln for ln in (ROOT / "deploy/staging/build-apk.sh").read_text().splitlines() if not ln.lstrip().startswith("#"))
    assert "(( r8_rc != 0 && r8_rc != 3 ))" in code and "exit 1; fi" in code
    assert code.index("play_hard_checks \"$AAB\" || exit 1") < code.index("play_keep \"$SOFT_DETAIL\"") < code.index("soft_gate build-apk")


# ── (T1147) a build that goes to a store track always answers the rc check, whatever the branch ────────────────────────
def _rc_gate(tmp_path: Path, checkout: list[str], store: str, **env: str) -> subprocess.CompletedProcess:
    """Real git: a scratch repo, HEAD on `checkout`; build_check_rc <store> with a stub `.venv/bin/python` that logs the ask."""
    t = tmp_path / "r"
    (t / "deploy/lib").mkdir(parents=True)
    shutil.copy2(ROOT / "deploy/lib/build-links.sh", t / "deploy/lib/build-links.sh")
    _exe(t / ".venv/bin/python", f'#!/usr/bin/env bash\necho asked >> "{tmp_path}/asked"\necho "HEAD is v1-rc.1"\nexit ${{RC_RC:-0}}\n')
    git = ["git", "-c", "user.email=t@t", "-c", "user.name=t"]
    subprocess.run([*git, "init", "-q", "-b", "main"], cwd=t, check=True)
    subprocess.run([*git, "add", "-A"], cwd=t, check=True)
    subprocess.run([*git, "commit", "-qm", "one", "--allow-empty"], cwd=t, check=True)
    if checkout:
        subprocess.run([*git, "checkout", "-q", *checkout], cwd=t, check=True)
    (tmp_path / "asked").unlink(missing_ok=True)
    script = ('source deploy/lib/build-links.sh; NORC=${TEST_NORC:-}; ok() { echo "ok $*"; }; bad() { echo "FAIL $*"; }; '
              f'build_check_rc {store}')
    return subprocess.run(["bash", "-c", script], cwd=t, capture_output=True, text=True, timeout=30,
                          env={**os.environ, **env})


def test_a_store_build_asks_the_rc_check_on_a_detached_head_and_a_topic_branch(tmp_path):
    for n, co in enumerate((["--detach"], ["-b", "topic/x"])):
        r = _rc_gate(tmp_path / str(n), co, "1")
        assert (tmp_path / str(n) / "asked").exists(), r.stdout + r.stderr
        assert "ok release candidate: HEAD is v1-rc.1 (asked on" in r.stdout and "T1147" in r.stdout, r.stdout
    # a refusal there is a failed item naming the escape; the escape's reason goes on
    r = _rc_gate(tmp_path / "x", ["--detach"], "1", RC_RC="1")
    assert "FAIL release candidate: HEAD is v1-rc.1 (asked on" in r.stdout and "--no-rc-check=<reason> goes on" in r.stdout
    r = _rc_gate(tmp_path / "y", ["--detach"], "1", RC_RC="1", TEST_NORC="the owner's hotfix")
    assert "ok release candidate: SKIPPED (--no-rc-check): the owner's hotfix" in r.stdout


def test_a_build_that_uploads_nothing_still_skips_the_rc_check_off_a_release_branch(tmp_path):
    r = _rc_gate(tmp_path, ["-b", "topic/y"], "")
    assert "ok release candidate: not asked on topic/y" in r.stdout and not (tmp_path / "asked").exists(), r.stdout
