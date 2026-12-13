# T1547 — build-apk.sh runs Gradle on whatever JAVA_HOME says

Status: IN REVIEW — fix built and tested; left: merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1547 | A JAVA_HOME Gradle cannot run (Temurin 27) gives way to Android Studio's JDK with a clear line; neither runs -> the precheck refuses | IN REVIEW | — | merge |

Source: v0.12.0-rc.2 Android build (2026-12-12): `~/.zshrc` set `JAVA_HOME` to Temurin 27 and Gradle 9.4.1 stopped with
"Unsupported class file major version 71". Built by hand with `JAVA_HOME` = Android Studio's JDK (Java 25). The owner
has since pointed `~/.zshrc` at the JBR. Asked (2026-12-13 handover): make build-apk refuse, or use the JBR, with a
clear message.

## Fix
`deploy/lib/java-home.sh` (`java_home_pick`), sourced by the two scripts that run `./gradlew`:
`deploy/staging/build-apk.sh` (and so `deploy/prod/build-apk.sh`) and `app/tools/testbed/session.sh`.
- A `JAVA_HOME` Gradle runs (Java 17-26, read from the JDK's `release` file) is kept.
- One it cannot run gives way to Android Studio's JDK, and the precheck says so:
  "JDK Java 25 (Android Studio's, …): JAVA_HOME was Java 27 at …, which Gradle cannot run (it runs Java 17-26); fix
  JAVA_HOME in ~/.zshrc to stop this line".
- Neither runs: build-apk's precheck FAILs naming the version and the range; the testbed session warns.
- `JAVA_GRADLE_MAX` is raised when Expo's template moves Gradle to a version that runs a newer Java.
Tests: `pipeline/tests/test_java_home.py`; the build scripts' scratch trees use a stand-in Java 21 JDK and no fallback,
so they behave the same on every machine.
