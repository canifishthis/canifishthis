# shellcheck shell=bash
# (T1547) THE JDK GRADLE RUNS ON — SOURCED by deploy/staging/build-apk.sh and app/tools/testbed/session.sh (the two
# scripts that run ./gradlew).
#
#   java_home_pick    sets and exports JAVA_HOME: the caller's if Gradle can run it, else Android Studio's JDK (the JBR)
#                     with a line saying so in JAVA_HOME_NOTE (and JAVA_HOME_SWITCHED=1); JAVA_HOME_BAD names the problem
#                     when neither will do (returns 1)
#
# caught (v0.12.0-rc.2, 2026-12-12): ~/.zshrc set JAVA_HOME to Temurin 27, and Gradle 9.4.1 stopped in the build with
# "Unsupported class file major version 71" (71 = Java 27). Built by hand with JAVA_HOME = the JBR (Java 25).
#
# The range is Gradle's (the generated android/ project's wrapper, gradle-9.4.1): raise JAVA_GRADLE_MAX when Expo's
# template moves Gradle to a version that runs a newer Java.

JAVA_GRADLE_MIN=17
JAVA_GRADLE_MAX=25   # Java 25 built rc.2 (the JBR); raise only on proof
JAVA_JBR=${JAVA_JBR:-"/Applications/Android Studio.app/Contents/jbr/Contents/Home"}

# the major version of the JDK at $1 (its `release` file: JAVA_VERSION="25.0.4.1" -> 25; "1.8.0_x" -> 8), or empty
java_major() {
  local v
  v=$(sed -n 's/^JAVA_VERSION="\([^"]*\)".*/\1/p' "$1/release" 2>/dev/null | head -1)
  [[ $v == 1.* ]] && v=${v#1.}
  v=${v%%[!0-9]*}
  echo "$v"
}

java_gradle_runs() { local m; m=$(java_major "$1"); [[ -n $m ]] && (( m >= JAVA_GRADLE_MIN && m <= JAVA_GRADLE_MAX )); }

java_home_pick() {
  JAVA_HOME_NOTE= JAVA_HOME_BAD= JAVA_HOME_SWITCHED=
  local want=${JAVA_HOME:-$JAVA_JBR} m jm
  m=$(java_major "$want")
  if [[ -d $want ]] && java_gradle_runs "$want"; then
    export JAVA_HOME=$want
    JAVA_HOME_NOTE="JDK Java $m ($want)"
    return 0
  fi
  if [[ $want != "$JAVA_JBR" ]] && java_gradle_runs "$JAVA_JBR"; then
    jm=$(java_major "$JAVA_JBR")
    export JAVA_HOME=$JAVA_JBR JAVA_HOME_SWITCHED=1
    JAVA_HOME_NOTE="JDK Java $jm (Android Studio's, $JAVA_JBR): JAVA_HOME was ${m:+Java $m at }$want, which Gradle cannot run (it runs Java $JAVA_GRADLE_MIN-$JAVA_GRADLE_MAX); fix JAVA_HOME in ~/.zshrc to stop this line"
    return 0
  fi
  export JAVA_HOME=$want
  if [[ ! -d $want ]]; then
    JAVA_HOME_BAD="no JDK at JAVA_HOME=$want: install Android Studio, or set JAVA_HOME to a Java $JAVA_GRADLE_MIN-$JAVA_GRADLE_MAX JDK"
  else
    local what="a JDK whose version cannot be read (no release file)"; [[ -n $m ]] && what="Java $m"
    JAVA_HOME_BAD="JAVA_HOME=$want is $what: Gradle runs Java $JAVA_GRADLE_MIN-$JAVA_GRADLE_MAX (a newer one stops it with \"class file major version\"), and Android Studio's JDK at $JAVA_JBR is not one either: set JAVA_HOME to a Java $JAVA_GRADLE_MIN-$JAVA_GRADLE_MAX JDK"
  fi
  return 1
}
