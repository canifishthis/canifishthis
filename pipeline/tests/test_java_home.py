"""(T1547) The JDK Gradle runs on (`deploy/lib/java-home.sh`, sourced by build-apk.sh and the testbed's session.sh).

Caught on v0.12.0-rc.2 (2026-12-12): ~/.zshrc pointed JAVA_HOME at Temurin 27 and Gradle 9.4.1 stopped with "class file
major version 71". A JAVA_HOME Gradle cannot run now gives way to Android Studio's JDK with a line saying so; when that
one will not do either, the build refuses in its precheck, naming the version and the range.
"""

from __future__ import annotations

import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / "deploy/lib/java-home.sh"


def jdk(tmp: Path, name: str, version: str | None) -> Path:
    d = tmp / name
    d.mkdir()
    if version is not None:
        (d / "release").write_text(f'IMPLEMENTOR="x"\nJAVA_VERSION="{version}"\n')
    return d


def pick(java_home: Path | str | None, jbr: Path) -> tuple[int, dict[str, str]]:
    env = {"PATH": "/usr/bin:/bin", "JAVA_JBR": str(jbr)}
    if java_home is not None:
        env["JAVA_HOME"] = str(java_home)
    got = subprocess.run(["bash", "-c", 'source "$0"; java_home_pick; rc=$?; '
                          'printf "rc=%s\\nhome=%s\\nnote=%s\\nbad=%s\\nswitched=%s\\n" '
                          '"$rc" "$JAVA_HOME" "$JAVA_HOME_NOTE" "$JAVA_HOME_BAD" "$JAVA_HOME_SWITCHED"', str(LIB)],
                         env=env, capture_output=True, text=True, check=True)
    out = dict(ln.split("=", 1) for ln in got.stdout.splitlines())
    return int(out.pop("rc")), out


def test_a_jdk_gradle_runs_is_kept(tmp_path):
    t21, jbr = jdk(tmp_path, "t21", "21.0.5"), jdk(tmp_path, "jbr", "25.0.4.1")
    rc, out = pick(t21, jbr)
    assert (rc, out["home"], out["switched"], out["bad"]) == (0, str(t21), "", "")
    assert out["note"] == f"JDK Java 21 ({t21})"


def test_java_27_gives_way_to_android_studios_jdk_and_says_so(tmp_path):
    t27, jbr = jdk(tmp_path, "t27", "27"), jdk(tmp_path, "jbr", "25.0.4.1")
    rc, out = pick(t27, jbr)
    assert (rc, out["home"], out["switched"], out["bad"]) == (0, str(jbr), "1", "")
    assert out["note"] == (f"JDK Java 25 (Android Studio's, {jbr}): JAVA_HOME was Java 27 at {t27}, which Gradle cannot "
                           "run (it runs Java 17-26); fix JAVA_HOME in ~/.zshrc to stop this line")


def test_no_java_home_takes_android_studios_jdk(tmp_path):
    jbr = jdk(tmp_path, "jbr", "25.0.4.1")
    rc, out = pick(None, jbr)
    assert (rc, out["home"], out["switched"]) == (0, str(jbr), "")


def test_refused_when_neither_jdk_runs_gradle(tmp_path):
    t27, jbr = jdk(tmp_path, "t27", "27"), jdk(tmp_path, "jbr", "11.0.2")
    rc, out = pick(t27, jbr)
    assert (rc, out["home"], out["switched"]) == (1, str(t27), "")
    assert out["bad"].startswith(f"JAVA_HOME={t27} is Java 27: Gradle runs Java 17-26 (a newer one stops it with ")


def test_refused_when_there_is_no_jdk_at_all(tmp_path):
    rc, out = pick(tmp_path / "none", tmp_path / "no-jbr")
    assert rc == 1 and out["bad"].startswith(f"no JDK at JAVA_HOME={tmp_path / 'none'}: install Android Studio")


def test_an_old_style_version_reads_as_its_major(tmp_path):
    t8, jbr = jdk(tmp_path, "t8", "1.8.0_402"), jdk(tmp_path, "jbr", "25.0.4.1")
    rc, out = pick(t8, jbr)
    assert (rc, out["home"]) == (0, str(jbr)) and "JAVA_HOME was Java 8 at" in out["note"]


def test_both_gradle_scripts_source_it():
    """build-apk.sh refuses in its precheck; the testbed session warns; neither sets JAVA_HOME on its own any more."""
    apk = (ROOT / "deploy/staging/build-apk.sh").read_text()
    tb = (ROOT / "app/tools/testbed/session.sh").read_text()
    assert "source deploy/lib/java-home.sh" in apk and 'bad "$JAVA_HOME_BAD"' in apk
    assert 'source "$ROOT/deploy/lib/java-home.sh"' in tb
    for s in (apk, tb):
        assert "export JAVA_HOME=${JAVA_HOME:-" not in s
