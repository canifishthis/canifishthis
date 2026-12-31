"""`make rc`: ONE RELEASE CANDIDATE, ON DEMAND, ON THE MAC (T1493 step 8; plan § 3, G9, G13; spec-build-counter.md).

    python -m pipeline.rc [--dry-run] [--from STEP] [--build-number N]

It runs the existing release path in order and stops at the first step that fails, printing how to go on from there.
Every check stays in the script that owns it (preflight, CI, fast-fail, rc-check, R8, 16 KB, release-gate); this
file only orders them:

  feeds    deploy/staging/feeds.sh, only when app/workers/feeds moved since the last v* tag (before the data: the
           release's `pieces` check wants the worker first, docs/runbooks/release-by-hand.md Step 4)
  dataworker  `wrangler deploy -c deploy/staging/data.wrangler.toml`, only when the staging data worker's code or config
           moved since the last v* tag (DATA_WORKER). It was a hand step: rc.3 smoked with the old worker (T1478)
  release  python -m pipeline release --staging --push (stages 1-7; tags data/<r-id> and v<x.y.z>-rc.N at HEAD); its
           smoke leaves out the `noindex` checks, which need the site this rc has not deployed yet
  claim    ONE build number for both stores, above Play's and App Store Connect's live highest
           (pipeline/build_counter.py); `--no-asc-floor REASON` claims without asking App Store Connect, said
  gate, android, ios   (T1493, owner 2026-12-31: "Keep all tests, run steps side by side") both builds' prechecks and ONE
           fast-fail for the two (they ran the same one each), then three lanes at once, each with its own log in
           app/dist/rc/<rc>/:
             gate     scripts/release-gate.sh on the `n1_pixel` emulator, with no TESTBED_* / MAESTRO_* value left over from
                      another session (rc.4 lost 79 minutes to one)
             android  deploy/staging/build-apk.sh --play                     Play internal, staging data (rc.2 on: --same-version)
             ios      deploy/staging/build-ios-testflight.sh --no-distribute  TestFlight internal, staging data
           NOTHING IS UPLOADED BEFORE THE GATE PASSED: both builds stop before their upload (build-links.sh hold_for_gate)
           until <rc folder>/go.txt says PASS for this commit (gate.txt keeps the gate's own verdict, written only when the
           tested APK's stamp names this commit, clean). What finished is recorded there; a rerun (FROM=gate) does only the
           rest. FROM=android / FROM=ios start there, and the gate still runs first when it has no PASS
  notes    app/dist/rc/<rc>/what-to-test.txt: the feat / fix / perf subjects since the last v* tag, in plain words (no ticket
           ids, no commit prefixes), then set as the release notes of the Play INTERNAL track and the TestFlight build
           (internal testers). INTERNAL ONLY (owner 2026-12-10): play-upload.py --promote and testflight-distribute.mjs
           refuse these notes for closed testing / external; they need a notes file the owner approved (T1493 lane L)
  fixedin  docs/play-production-access/feedback-log.md: "Fixed in" of each feedback row whose ticket is DONE at this rc tag
           becomes `<version> (pending, in rc.N)` (pipeline/feedback_fixed_in.py); the file changes in the working tree
           and goes in the same push as build-apk's versionCode commit
  speed    (T1524) the speed bench on this commit's test-bed build (Mapbox, the fresh `n1_pixel` emulator, through
           scripts/heavy.sh), then app/tools/testbed/speed-report.mjs: every number checked against its sanity range, compared
           with the newest earlier release's report (10 % margin, owner 2026-12-11), speed-report.md + .json attached to the
           rc tag's GitHub release. A slower metric is flagged in the report, not a stop; nonsense is a stop. (T1569) Between
           the bench and the report, the Conditions open from a map tap (`cond-open`, the same build, its own session): a
           failure there is a WARNING, never a stop (the report then lacks `cond.*`, said as MISSING vs previous)
           It runs alone, after the builds are out: a busy Mac would spoil its numbers.
           (T1576) The bench ends with `storage-size`: the app's size on the phone after the fresh install (app, user data,
           cache, total), the report's size rows; a size over the margin is BIGGER, flagged like SLOWER
  site     (T1493) waits for the staging-deploy run the rc tag started on GitHub, and is red when it is: that run builds and
           deploys the site and runs the whole smoke, the `noindex` checks too (T1477, T1478). It takes about 90 minutes
           beside the steps above; the Mac used to build and deploy the same site again

The two builds get BUILD_NUMBER, EXPO_PUBLIC_APP_RC and EXPO_PUBLIC_DATA_RID (version-stamp.js). `--dry-run` runs each
step's own dry run and claims nothing. Never the parser (G13), never production (A7).
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from concurrent.futures import Future, ThreadPoolExecutor, wait
from pathlib import Path

from pipeline.common.curated import REPO_ROOT
from pipeline.common.safe_write import atomic_write

STEPS = ("feeds", "dataworker", "release", "claim", "gate", "android", "ios", "notes", "fixedin", "speed", "site")
RC_TAG = re.compile(r"^v\d+\.\d+\.\d+-rc\.\d+$")
DATA_TAG = re.compile(r"^data/(r-[0-9a-f]+)$")
DATA_TAG_WORDS = "data/r-* tag"  # path-label: a git tag name (data/<r-id>), not a path
#: build-apk.sh --play's versionCode commit changes only this file (the rc commit stays HEAD~1)
APP_JSON = "app/apps/mobile/app.json"
PKG = "ca.canifishthis.app"
#: (T1478 rc.3) what the staging data worker deploys from: data-worker.js, its config, and the one file it imports
DATA_WORKER = ("deploy/staging/data-worker.js", "deploy/staging/data.wrangler.toml", "app/packages/core/src/gaugeShards.ts")
#: the commit types a tester can notice (W48: the ones that bump the app)
TESTED = re.compile(r"^(feat|fix|perf)(?:\(([^)]*)\))?!?: (.+)$")


class Stop(Exception):
    """make rc stops here: the message says why and what to run next."""


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=REPO_ROOT, capture_output=True, text=True, check=True).stdout


def tags_at(rev: str = "HEAD") -> tuple[str | None, str | None]:
    """(the newest v*-rc.* tag at `rev`, the data r-id tagged at `rev`), each None when there is none."""
    tags = git("tag", "--points-at", rev).split()
    rcs = sorted((t for t in tags if RC_TAG.match(t)), key=lambda t: int(t.rsplit(".", 1)[1]))
    rids = [m.group(1) for t in tags if (m := DATA_TAG.match(t))]
    return (rcs[-1] if rcs else None), (sorted(rids)[-1] if rids else None)


def data_tag_behind(rev: str) -> str | None:
    """The r-id of the newest data/r-* tag at or behind `rev`: an app-only rc (a release rerun on the same data, only code
    picked since) tags its rc on the new HEAD, while the data tag stays on the commit its upload named."""
    got = subprocess.run(["git", "describe", "--tags", "--abbrev=0", "--match", DATA_TAG_WORDS.removesuffix(" tag"), rev], cwd=REPO_ROOT,
                         capture_output=True, text=True)
    m = DATA_TAG.match(got.stdout.strip()) if got.returncode == 0 else None
    return m.group(1) if m else None


def only_app_json(old: str, new: str) -> bool:
    """Do the two commits differ in app.json (build-apk.sh's versionCode commit) and in nothing else?"""
    got = subprocess.run(["git", "diff", "--name-only", old, new], cwd=REPO_ROOT, capture_output=True, text=True)
    return got.returncode == 0 and got.stdout.split() == [APP_JSON]


def rc_commit() -> tuple[str, str | None, str | None]:
    """(the commit the release tagged, its rc, its r-id): HEAD, or the commit under build-apk.sh's versionCode
    commits on top (each changes only app.json; two when an upload broke off and a new number was claimed); (HEAD, None, None)
    when none of them carries an rc tag. The commit is its sha:
    HEAD moves under make rc (that versionCode commit), the rc commit does not. The r-id is the data tag on that commit,
    or else (an app-only rc: the release rerun on the same data) the newest data tag behind it."""
    n = 0
    while True:
        rev = f"HEAD~{n}"
        tag, rid = tags_at(rev)
        if tag:
            return git("rev-parse", rev).strip(), tag, rid or data_tag_behind(rev)
        if not only_app_json(f"{rev}~1", rev):
            break
        n += 1
    return git("rev-parse", "HEAD").strip(), None, None


def play_highest(py: str) -> int:
    """Play's highest versionCode on any track (play-upload.py --max-version-code): the claim's floor. Not asked = stop."""
    got = subprocess.run([py, "deploy/staging/play-upload.py", "--package", PKG, "--max-version-code"], cwd=REPO_ROOT,
                         capture_output=True, text=True)
    out = got.stdout.strip()
    if got.returncode != 0 or not out.isdigit():
        raise Stop(f"could not ask Play for its highest versionCode (exit {got.returncode}: "
                   f"{(got.stderr.strip() or out)[-300:]}); nothing claimed. Fix it, then: make rc FROM=claim")
    return int(out)


def asc_highest(no_asc_floor: str | None) -> int:
    """App Store Connect's highest build (the iPhone's floor), or 0 with the escape's reason printed. Not asked = stop."""
    if no_asc_floor:
        print(f"make rc: App Store Connect NOT asked for its highest build (--no-asc-floor): {no_asc_floor}")
        return 0
    from pipeline import build_counter as bc
    try:
        return bc.asc_highest()
    except bc.Refused as e:
        raise Stop(f"{e}; nothing claimed. Fix it (or NO_ASC_FLOOR=\"<reason>\"), then: make rc FROM=claim") from None


def previous_tag(rev: str = "HEAD") -> str | None:
    """The nearest v* tag behind `rev`, not at `rev` (the last rc or release before this one); None when there is none."""
    skip = [a for t in git("tag", "--points-at", rev).split() for a in ("--exclude", t)]
    got = subprocess.run(["git", "describe", "--tags", "--abbrev=0", "--match", "v*", *skip, rev], cwd=REPO_ROOT,
                         capture_output=True, text=True)
    return got.stdout.strip() or None if got.returncode == 0 else None


#: the first words of the list: play-upload.py and testflight-distribute.mjs know these notes by them (internal only)
NOTES_HEAD = "What to test"
TICKET = re.compile(r"\bT\d+\b")


def plain(subject: str) -> str:
    """One commit subject as a short plain sentence for testers: no ticket ids, a capital first letter, a full stop."""
    s = re.sub(r"\(\s*(?:T\d+[\s,;/&+-]*)+\)", "", subject)       # "(T123)", "(T1, T2)"
    s = TICKET.sub("", s)
    s = re.sub(r"\s+([,.;:])", r"\1", re.sub(r"\s{2,}", " ", s)).strip(" ,;:-")
    return (s[:1].upper() + s[1:]).rstrip(".") + "." if s else ""


def what_to_test(subjects: list[str], since: str | None) -> str:
    """The testers' list: one plain line per feat / fix / perf subject, oldest first, no repeats."""
    lines: list[str] = []
    for s in subjects:
        m = TESTED.match(s.strip())
        if m and (text := plain(m.group(3))) and (line := f"- {text}") not in lines:
            lines.append(line)
    head = f"{NOTES_HEAD} (since {since or 'the first commit'}):"
    return "\n".join([head, *lines]) if lines else f"{head}\n- Nothing an angler sees: no new feature or fix."


def app_version() -> str:
    return json.loads((Path(REPO_ROOT) / APP_JSON).read_text())["expo"]["version"]


def paths_changed(since: str | None, *paths: str) -> bool:
    """Did any of `paths` change between the last v* tag and HEAD (True with no tag: a first rc deploys)?"""
    if since is None:
        return True
    return subprocess.run(["git", "diff", "--quiet", since, "HEAD", "--", *paths], cwd=REPO_ROOT).returncode != 0


def feeds_moved(since: str | None) -> bool:
    return paths_changed(since, "app/workers/feeds")


def plan(dry: bool, py: str, no_asc_floor: str | None = None) -> dict[str, list[str]]:
    """Each step's command (the dry run's form under --dry-run)."""
    d = ["--dry-run"] if dry else []
    asc = [f"--no-asc-floor={no_asc_floor}"] if no_asc_floor else []
    return {
        "feeds": ["bash", "deploy/staging/feeds.sh"],
        "dataworker": ["npx", "--prefix", "app", "wrangler", "deploy", "-c", "deploy/staging/data.wrangler.toml"],
        "release": [py, "-m", "pipeline", "release", "--staging", *(d or ["--push"])],
        "gate": ["bash", "scripts/release-gate.sh"],
        "android": ["bash", "deploy/staging/build-apk.sh", "--play", *d],
        "ci": [py, "scripts/ci_status.py"],
        "ios": ["bash", "deploy/staging/build-ios-testflight.sh", "--no-distribute", *asc, *d],
    }


def same_version(tag: str | None) -> list[str]:
    """(T1493) rc.2 and later of a version keep app.json's version, which Play builds already read from rc.1: build-apk's
    version check is told so, with the reason. rc.1 (a new version) and anything that is not an rc tag get no pass."""
    m = re.fullmatch(r"v(\d+\.\d+\.\d+)-rc\.(\d+)", tag or "")
    if m is None or int(m[2]) < 2:
        return []
    return [f"--same-version={m[0]}: a later rc of {m[1]} keeps the version Play builds read from rc.1"]


def push_line(branch: str, fixed_log: bool) -> str:
    """The push every real rc owes at its end: build-apk's versionCode commit (and the feedback log fixedin changed)."""
    return (f"git push origin {branch}   (build-apk's versionCode commit"
            + ("; docs/play-production-access/feedback-log.md changed too: commit it, same push" if fixed_log else "") + ")")


def speed_cmds(tag: str, dry: bool) -> tuple[list[str], list[str], list[str]]:
    """(T1524) the speed step's commands: the bench through heavy.sh (a fresh emulator, this commit's test-bed build) into
    app/dist/rc/<tag>/speed, ending with the app's size on the phone (T1576 `storage-size`); (T1569) the Conditions open from a map tap (`cond-open`) on the same APK into the same folder;
    then the report on it, attached to the tag's GitHub release (`--dry-run`: said, not sent)."""
    out = f"app/dist/rc/{tag}/speed"
    bench = ["bash", "scripts/heavy.sh", f"speed-{tag}", "30", "--", "bash", "app/tools/testbed/session.sh", "--build",
             "--max-min", "100", "--", "node", "app/tools/testbed/run.mjs", "tab-times", "speed", "storage-size", "--no-r2", "--out", out]
    cond = ["bash", "scripts/heavy.sh", f"speed-cond-{tag}", "30", "--", "bash", "app/tools/testbed/session.sh",
            "--max-min", "30", "--", "node", "app/tools/testbed/run.mjs", "cond-open", "--no-r2", "--out", out]
    rep = ["node", "app/tools/testbed/speed-report.mjs", "--run", out, "--tag", tag, "--publish", *(["--dry-run"] if dry else [])]
    return bench, cond, rep


def run(argv: list[str], env: dict[str, str] | None = None, log: Path | None = None) -> int:
    """One command; with `log` (a lane beside others) its output goes to that file instead of the terminal."""
    print(f"make rc: $ {' '.join(argv)}" + (f"   (log: {log})" if log else ""), flush=True)
    if log is None:
        return subprocess.run(argv, cwd=REPO_ROOT, env=env).returncode
    with open(log, "w", encoding="utf-8") as f:
        return subprocess.run(argv, cwd=REPO_ROOT, env=env, stdin=subprocess.DEVNULL, stdout=f, stderr=subprocess.STDOUT).returncode


#: the emulator of the gate and the speed bench: a fresh install each time (the kept one refuses the gate's `install`)
PHONE_AVD = "n1_pixel"
#: the lines of a failed lane's log printed when it ends (the whole log stays on disk)
LANE_TAIL = 40


def phone_env() -> dict[str, str]:
    """The environment of a test-bed run: this Mac's, without what another session's test bed left in it. Caught (1.1.0
    rc.4, 2026-12-31): a leftover TESTBED_SERIAL and MAESTRO_BIN pointed the gate at the wrong phone, 79 minutes lost."""
    left = sorted(k for k in os.environ if k.startswith(("TESTBED_", "MAESTRO_"))
                  or k in ("GATE_DIR", "EXPLORE_LOG", "HEAVY_LOCK", "CANIFISHTHIS_NO_R8"))
    if left:
        print(f"make rc: the test phone ignores what this shell has set: {', '.join(left)}", flush=True)
    return {**{k: v for k, v in os.environ.items() if k not in left}, "TESTBED_AVD": PHONE_AVD}


def fast_fail_bases() -> list[str | None]:
    """What one fast-fail for BOTH builds must be asked of, so that nothing either build would call changed is left out: the
    merge base of the last Play and the last TestFlight build's commits (build-apk.sh's fallback too: the last versionCode
    commit). Only one of them known: that one AND fast-fail's own default (None: all that is not on the trunk)."""
    from pipeline import build_counter as bc

    def here(sha: str) -> str:
        got = subprocess.run(["git", "rev-parse", "-q", "--verify", f"{sha}^{{commit}}"], cwd=REPO_ROOT, capture_output=True, text=True)
        return got.stdout.strip() if sha and got.returncode == 0 else ""

    play, ios = (here(p.read_text().strip()) if (p := Path(REPO_ROOT) / f).is_file() else ""
                 for f in ("app/dist/apk/last-play-sha", "app/dist/ios/last-sha"))
    code = bc.secrets_dir() / bc.STORE_LAST["android"]
    if not play and code.is_file() and (n := code.read_text().strip()).isdigit():
        play = git("log", "-1", "--format=%H", "-E", "--grep", rf"^(app|chore\(release\)): versionCode {n} for Google Play").strip()
    if play and ios:
        got = subprocess.run(["git", "merge-base", play, ios], cwd=REPO_ROOT, capture_output=True, text=True)
        return [got.stdout.strip()] if got.returncode == 0 else [play, ios]
    return [play or ios, None] if play or ios else [None]


#: the APK the gate builds and walks (session.sh, with none of the names phone_env drops); its stamp names what is in it
GATE_APK_STAMP = "app/tools/testbed/out/app-testbed-mapbox.apk.stamp.json"


def gate_tested(head: str) -> str | None:
    """None when the APK the gate just walked was built from `head`, clean; else what it was. The gate builds from the live
    checkout after its wait for a slot, so a commit or an edit made meanwhile would be what it tested."""
    f = Path(REPO_ROOT) / GATE_APK_STAMP
    if not f.is_file():
        return f"no {GATE_APK_STAMP}"
    stamp = json.loads(f.read_text(encoding="utf-8"))
    if stamp.get("commit") != head:
        return f"its APK is of commit {str(stamp.get('commit'))[:12]}, not {head[:12]}"
    return None if stamp.get("dirty") is False else f"its APK holds uncommitted edits: {', '.join(stamp.get('dirty_files') or ['?'])}"


def ios_files(number: int) -> list[list[str]]:
    """The version files of an iPhone build that is up (build-ios-testflight.sh's header, T888, T894): its two puts."""
    f = Path(REPO_ROOT) / "app/dist/ios/appstore.json"
    said = json.loads(f.read_text(encoding="utf-8")) if f.is_file() else {}
    if said.get("build") != number:
        raise Stop(f"build {number} is on TestFlight, but its version files are not out and app/dist/ios/appstore.json is not this build's: "
                   "see the header of deploy/staging/build-ios-testflight.sh (the puts); or make rc FROM=claim for a new build")
    return [["npx", "--prefix", "app", "wrangler", "r2", "object", "put", "--remote", f"bc-fishing-regulations-staging/app/ios/{name}", "--file",
             "app/dist/ios/appstore.json", "--content-type", "application/json", "--cache-control", "no-cache"]
            for name in (f"{said['version']}.json", "appstore.json")]


def play_file(number: int) -> None:
    """build-apk.sh --publish-only publishes app/dist/aab/play.json, written before the upload: it must be this build's."""
    f = Path(REPO_ROOT) / "app/dist/aab/play.json"
    if (json.loads(f.read_text(encoding="utf-8")) if f.is_file() else {}).get("build") != number:
        raise Stop(f"build {number} is on Play, but its version files are not out and app/dist/aab/play.json is not this build's: "
                   "make rc FROM=claim   (a new number for both)")


def broke_off(lane: str, number: int, log: Path) -> str | None:
    """What to do when `lane`'s upload began and is not recorded as done; None when it never began."""
    if lane == "ios":     # the store's number file is written after the upload: the build's own line says that it began
        if "build-ios-testflight: the release gate passed" not in (log.read_text(encoding="utf-8", errors="replace") if log.is_file() else ""):
            return None
        return (f"ios: the upload of build {number} began and did not finish. Look in App Store Connect: the build is there: make rc FROM=claim "
                f"(a new number for both); it is not: make rc FROM=gate BUILD_NUMBER={number}")
    from pipeline import build_counter as bc
    f = bc.secrets_dir() / bc.STORE_LAST["android"]      # W48: written just before the upload, so the number is spent
    last = f.read_text().strip() if f.is_file() else ""
    if not last.isdigit() or int(last) < number:
        return None
    return (f"android: the upload of build {number} began and did not finish. Look in Play Console: the build is there: "
            f"echo \"{git('rev-parse', rc_commit()[0]).strip()} {number}\" > {log.with_name('android.up')} && make rc FROM=gate BUILD_NUMBER={number} "
            "(only its version files are left); it is not: make rc FROM=claim (a new number for both)")


def _say(f: Path, text: str) -> None:
    """Write whole or not at all: a waiting build must never read half a verdict."""
    atomic_write(f, text + "\n")


def _said(f: Path) -> str:
    return f.read_text(encoding="utf-8").strip() if f.is_file() else ""


def phones(start: str, rev: str, tag: str, rid: str | None, number: int, cmds: dict[str, list[str]], runner) -> None:
    """(T1493) the release gate, the Play build and the TestFlight build side by side; no upload before the gate's PASS."""
    out = Path(REPO_ROOT) / "app" / "dist" / "rc" / tag
    out.mkdir(parents=True, exist_ok=True)
    slots = os.environ.get("HEAVY_MAX_SLOTS", "")
    if slots.isdigit() and int(slots) < 3:
        raise Stop(f"HEAVY_MAX_SLOTS={slots}: a finished build keeps its slot while it waits for the gate, so three are needed; unset it")
    verdict, go, up = out / "gate.txt", out / "go.txt", f"{rev} {number}"
    lanes = [s for s in ("android", "ios") if STEPS.index(s) >= STEPS.index(start) and _said(out / f"{s}.done") != up]
    for s in ("android", "ios"):
        if s not in lanes:
            print(f"make rc: {s}: " + (f"build {number} is up already ({out / s}.done): skipped" if _said(out / f"{s}.done") == up
                                       else f"skipped (FROM={start})"), flush=True)
    passed = _said(verdict) == f"PASS {rev}"
    # on the store already, but stopped after it (the version files): only that is done again, never the upload
    for s in [s for s in lanes if passed and _said(out / f"{s}.up") == up]:
        print(f"make rc: {s}: build {number} is on the store already: only its version files are done again", flush=True)
        if s == "android":
            play_file(number)
        for cmd in ([[*cmds["android"], "--publish-only"]] if s == "android" else ios_files(number)):
            if (code := runner(cmd)) != 0:
                raise Stop(_stopped(s, code, number, start))
        _say(out / f"{s}.done", up)
        lanes.remove(s)
    if not lanes:
        if not passed:
            raise Stop(f"the builds are recorded as up but {verdict} has no PASS for {rev[:12]}: read it before anyone tests them")
        return
    # HEAVY_LOCK would put all of them in one lane: a finished build would hold it while it waits for the gate behind it
    env = {k: v for k, v in os.environ.items() if k != "HEAVY_LOCK"}
    app_env = {**env, "EXPO_PUBLIC_APP_RC": tag, "EXPO_PUBLIC_DATA_RID": rid or "", "BUILD_NUMBER": str(number)}
    argv = {"gate": cmds["gate"], "android": cmds["android"] + same_version(tag), "ios": cmds["ios"]}
    # what stops a build in seconds is asked of both before anything long starts
    for s in lanes:
        if (code := runner([*argv[s], "--precheck"], app_env)) != 0:
            raise Stop(_stopped(s, code, number, start))
    if (code := runner(cmds["ci"], env)) != 0:      # each build asks again; asked here so a red CI costs no gate run
        raise Stop(f"stopped at CI (exit {code}); the lines above say why. Fix it, then: make rc FROM={start} BUILD_NUMBER={number}")
    # ONE fast-fail for both builds, on what changed since the older of the two last builds; each still asks CI itself
    ff_env = {k: v for k, v in env.items() if k not in ("FAST_FAIL_ONLY", "FAST_FAIL_BASE")}
    bases = fast_fail_bases()
    head = git("rev-parse", "HEAD").strip()
    if head != rev and not only_app_json(rev, head):      # a verdict on this HEAD would be written down as the rc's
        raise Stop(f"HEAD is {head[:12]}, more than the versionCode commit past {tag} ({rev[:12]}): nothing was built. Go back to the rc's "
                   f"commit, then: make rc FROM={start} BUILD_NUMBER={number}")
    for base in bases:
        if (code := runner(["bash", "scripts/fast-fail.sh"], {**ff_env, **({"FAST_FAIL_BASE": base} if base else {})})) != 0:
            raise Stop(f"stopped at fast-fail (exit {code}); the lines above say why. Fix it, then: make rc FROM={start} BUILD_NUMBER={number}")
    if git("rev-parse", "HEAD").strip() != head:
        raise Stop(f"HEAD moved while fast-fail ran: nothing was built. make rc FROM={start} BUILD_NUMBER={number}")
    ran = f"--no-fast-fail=make rc ran it once for both builds: passed at {head[:12]}, base {' and '.join(b[:12] if b else 'its default' for b in bases)}"
    started = out / "ios.started"
    started.unlink(missing_ok=True)
    go.unlink(missing_ok=True)               # what the builds of THIS run wait for
    if not passed:
        verdict.unlink(missing_ok=True)      # an older FAIL must not speak for this run
    app_env |= {"RC_GATE_HOLD": str(go), "RC_PID": str(os.getpid()), "RC_IOS_STARTED": str(started)}
    jobs = {**({} if passed else {"gate": (argv["gate"], phone_env())}), **{s: ([*argv[s], ran], app_env) for s in lanes}}
    print(f"make rc: {', '.join(jobs)} side by side; " + ("the gate passed already" if passed else
          "no build is uploaded before the gate has passed"), flush=True)
    codes: dict[str, int] = {}

    def lane(name: str) -> int:
        code = 1
        try:
            code = runner(jobs[name][0], jobs[name][1], log=out / f"{name}.log")
        finally:
            if name == "gate" and code == 0 and (why := gate_tested(head)):
                print(f"make rc: gate: it passed, but not on this rc: {why}", flush=True)
                code = 1
            if name == "gate":
                _say(verdict, f"{'FAIL' if code else 'PASS'} {rev}")
        if name != "gate" and code == 0:
            _say(out / f"{name}.done", up)
        log = out / f"{name}.log"
        if code and log.is_file():
            print("".join(f"  {ln}\n" for ln in log.read_text(encoding="utf-8", errors="replace").splitlines()[-LANE_TAIL:]), end="")
        print(f"make rc: {name}: {'passed' if code == 0 else f'FAILED (exit {code})'} (log: {log})", flush=True)
        return code

    with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
        futs: dict[str, Future] = {name: pool.submit(lane, name) for name in jobs}
        try:
            ok = "gate" not in futs or futs["gate"].result() == 0
            if ok and site_red(tag):
                print("make rc: the site's deploy of this rc on GitHub is red already: nothing is uploaded. Read it: "
                      f"gh run list --workflow staging-deploy.yml --branch {tag}   (its red jobs again: gh run rerun <id> --failed)", flush=True)
                ok = False
            # the Play upload commits the versionCode, which moves HEAD: the iPhone build must have taken its commit first
            while ok and "ios" in futs and not started.exists() and not futs["ios"].done():
                time.sleep(HOLD_POLL)
            _say(go, f"{'PASS' if ok else 'FAIL'} {rev}")
            wait(futs.values())
        except BaseException:            # Ctrl-C too: a build waiting for the verdict must not wait on
            if not go.exists():
                _say(go, f"FAIL {rev}")
            raise
        codes = {name: f.result() for name, f in futs.items()}
    if bad := [f"{name} (exit {code})" for name, code in codes.items() if code]:
        if broken := [why for n in ("android", "ios") if codes.get(n) and _said(out / f"{n}.up") != up
                      and (why := broke_off(n, number, out / f"{n}.log"))]:
            raise Stop(f"stopped at {', '.join(bad)}; the lines above say why. {' | '.join(broken)}"
                       + (" | If either store asks for FROM=claim, do that: the new number is for both" if len(broken) > 1 else ""))
        raise Stop(f"stopped at {', '.join(bad)}; the lines above say why. Fix it, then: make rc FROM=gate BUILD_NUMBER={number}   "
                   "(what finished is not done again)")


#: seconds between two looks for the iPhone build's start
HOLD_POLL = 2.0


def site_red(tag: str) -> bool:
    """Has the rc tag's site deploy failed already? Asked before the builds may upload (T1493: the Mac's own deploy and smoke
    used to stand there). Still running or not reachable is not red: the site step waits for it at the end, and is."""
    got = subprocess.run(["gh", "run", "list", "--workflow", "staging-deploy.yml", "--branch", tag, "--limit", "1",
                          "--json", "status,conclusion", "--jq", ".[] | .status + \" \" + .conclusion"], cwd=REPO_ROOT, capture_output=True, text=True)
    said = got.stdout.strip() if got.returncode == 0 else f"unreadable ({got.stderr.strip()[-120:]})"
    print(f"make rc: the site's deploy on GitHub so far: {said or 'no run yet'}", flush=True)
    return got.returncode == 0 and said.startswith("completed ") and said != "completed success"


def site_run(tag: str) -> str | None:
    """The newest staging-deploy run of `tag` on GitHub (its id), None when there is none."""
    got = subprocess.run(["gh", "run", "list", "--workflow", "staging-deploy.yml", "--branch", tag, "--limit", "1",
                          "--json", "databaseId", "--jq", ".[].databaseId"], cwd=REPO_ROOT, capture_output=True, text=True)
    if got.returncode != 0:
        raise Stop(f"stopped at site: GitHub was not reachable (exit {got.returncode}: {got.stderr.strip()[-200:]}). The builds are out. "
                   "Then: make rc FROM=site")
    return got.stdout.strip() or None


def rc(dry: bool = False, start: str = "feeds", number: int | None = None, py: str = ".venv/bin/python",
       runner=run, no_asc_floor: str | None = None) -> int:
    branch = git("rev-parse", "--abbrev-ref", "HEAD").strip()
    if not re.fullmatch(r"release/\d+\.\d+\.\d+", branch):
        raise Stop(f"HEAD is on '{branch}', not release/<x.y.z>: an rc is cut from a release branch "
                   "(make release prints the cut)")
    since, cmds, todo = previous_tag(), plan(dry, py, no_asc_floor), STEPS[STEPS.index(start):]
    if number is not None and STEPS.index(start) <= STEPS.index("claim"):
        raise Stop("--build-number is for a rerun from gate, android or ios (the number claimed before); a new rc claims its own")
    fixed_log = ran_phones = False
    tagged: tuple[str, str | None, str | None] | None = None   # read once, after the release tagged
    for step in todo:
        if step in ("gate", "android", "ios", "notes", "fixedin", "speed", "site") and tagged is None:
            tagged = rc_commit()
            if tagged[1]:
                print(f"make rc: {tagged[1]} at {tagged[0][:12]}, data {tagged[2] or 'none'}")
            if not dry and (tagged[1] is None or tagged[2] is None):
                missing = [n for n, v in (("v*-rc.* tag", tagged[1]), (DATA_TAG_WORDS, tagged[2])) if v is None]
                raise Stop("HEAD (nor HEAD~1 under one versionCode commit) carries no " + " and no ".join(missing)
                           + ": the release's stage 7 tags both (a data-only release has no app rc); make rc again")
        if step == "feeds":
            if not feeds_moved(since):
                print(f"make rc: feeds: app/workers/feeds unchanged since {since}: skipped")
            elif dry:
                print("make rc: feeds: [dry-run] would run deploy/staging/feeds.sh (it has no dry run)")
            elif (code := runner(cmds["feeds"])) != 0:
                raise Stop(_stopped("feeds", code, None))
        elif step == "dataworker":
            if not paths_changed(since, *DATA_WORKER):
                print(f"make rc: dataworker: the staging data worker unchanged since {since}: skipped")
            elif dry:
                print(f"make rc: dataworker: [dry-run] would run {' '.join(cmds['dataworker'])}")
            elif (code := runner(cmds["dataworker"])) != 0:
                raise Stop(_stopped("dataworker", code, None))
        elif step == "release":
            if (code := runner(cmds[step])) != 0:
                raise Stop(_stopped(step, code, None))
        elif step == "claim":
            from pipeline import build_counter as bc
            number, note = (bc.peek(bc.secrets_dir()) if dry else
                            bc.claim(bc.secrets_dir(), floor=max(play_highest(py), asc_highest(no_asc_floor))))
            print(*([note] if note else []), f"make rc: build number {number} for both stores"
                  + (" (peeked: a dry run claims nothing)" if dry else ""), sep="\n")
        elif step in ("gate", "android", "ios"):
            rev, tag, rid = tagged
            if dry:
                print(f"make rc: gate: [dry-run] would run (TESTBED_AVD={PHONE_AVD}): {' '.join(cmds['gate'])}" if step == "gate" else
                      f"make rc: {step}: [dry-run] beside the others, uploaded only after the gate's PASS", flush=True)
                if step != "gate" and (code := runner(cmds[step] + (same_version(tag) if step == "android" else []),
                                                       {**os.environ, "EXPO_PUBLIC_APP_RC": tag or "", "EXPO_PUBLIC_DATA_RID": rid or ""})) != 0:
                    raise Stop(_stopped(step, code, number))
                continue
            if ran_phones:
                continue
            if number is None:
                raise Stop(f"{step} needs the claimed build number: make rc FROM={step} BUILD_NUMBER=<n>")
            phones(step, rev, tag or "", rid, number, cmds, runner)
            ran_phones = True
        elif step == "notes":
            rev, tag, rid = tagged
            before = previous_tag(rev)
            text = what_to_test(git("log", "--no-merges", "--reverse", "--format=%s",
                                    *([f"{before}..HEAD"] if before else ["HEAD"])).splitlines(), before)
            if dry:
                print(f"make rc: [dry-run] what-to-test.txt would say:\n{text}")
            else:
                out = Path(REPO_ROOT) / "app" / "dist" / "rc" / str(tag)
                out.mkdir(parents=True, exist_ok=True)
                (out / "what-to-test.txt").write_text(text + "\n", encoding="utf-8")
                if number is None:
                    raise Stop("notes needs the claimed build number: make rc FROM=notes BUILD_NUMBER=<n>")
                version = app_version()
                for what, argv in (("Play internal", [py, "deploy/staging/play-upload.py", "--package", PKG, "--promote",
                                                      str(number), "--track", "internal", "--from-track", "internal",
                                                      "--notes-file", str(out / "what-to-test.txt")]),
                                   ("TestFlight internal", ["node", "deploy/staging/testflight-distribute.mjs",
                                                            "--internal-notes", str(out / "what-to-test.txt"),
                                                            "--version", version, "--build", str(number)])):
                    if (code := runner(argv)) != 0:
                        raise Stop(f"stopped at notes: {what} did not take the list (exit {code}); the lines above say why. "
                                   f"Fix it, then: make rc FROM=notes BUILD_NUMBER={number}")
                print(f"{text}\nmake rc: {tag} (data {rid}, build {number}): the list above is on Play internal and TestFlight "
                      f"internal ONLY (a promote to closed testing or external needs a notes file the owner approved); "
                      f"it is in {out / 'what-to-test.txt'}")
        elif step == "fixedin":
            from pipeline import feedback_fixed_in as ff
            changed, left = ff.apply(tagged[1] or "", REPO_ROOT, dry) if tagged[1] else ([], [])
            print(ff.report(tagged[1] or "no rc tag", changed, left, dry))
            fixed_log = bool(changed) and not dry
        elif step == "speed":
            tag = tagged[1]
            if tag is None:
                print("make rc: speed: [dry-run] no rc tag at HEAD (a dry run tags nothing): the commands below name <tag>")
            bench, cond, rep = speed_cmds(tag or "<tag>", dry)
            if dry:
                print(f"make rc: speed: [dry-run] would run (TESTBED_AVD={PHONE_AVD}): {' '.join(bench)}\n"
                      f"make rc: speed: [dry-run] then (a failure only warns): {' '.join(cond)}\n"
                      f"make rc: speed: [dry-run] then: {' '.join(rep)}")
            else:
                phone = phone_env()
                for what, argv, env in (("the bench", bench, phone), ("cond-open", cond, phone), ("the report", rep, None)):
                    if (code := runner(argv, env)) != 0 and what == "cond-open":
                        # (T1569 review) the Conditions open is a measurement, never a gate on the rc: said, and the report
                        # goes on without its numbers (each `cond.*` of the last report is said MISSING there)
                        print(f"make rc: speed: WARNING: cond-open failed (exit {code}); the lines above say why. The report "
                              "goes on without the Conditions open (its cond.* metrics MISSING vs previous)", flush=True)
                        continue
                    if code != 0:
                        # (T1524 review) the builds are out by now: the push the closing line names is still owed
                        raise Stop(f"stopped at speed: {what} failed (exit {code}); the lines above say why. The builds are "
                                   f"out: push now: {push_line(branch, fixed_log)}. Fix the bench, then: make rc FROM=speed")
        elif step == "site":
            tag = tagged[1]
            if dry:
                print("make rc: site: [dry-run] would wait for the rc tag's staging-deploy run on GitHub (it deploys the site and smokes it)")
                continue
            run_id = site_run(tag)
            if run_id is None:
                raise Stop(f"stopped at site: no staging-deploy run for {tag} on GitHub, so the site is not deployed. The builds are out. "
                           f"Start it: gh workflow run staging-deploy.yml --ref {tag} -f tag={tag}   then: make rc FROM=site")
            if (code := runner(["gh", "run", "watch", run_id, "--exit-status", "--interval", "60"])) != 0:
                raise Stop(f"stopped at site: the staging-deploy run {run_id} is not green (exit {code}). The builds are out: push now: "
                           f"{push_line(branch, fixed_log)}. Read it: gh run view {run_id} --log-failed; run its red jobs again: "
                           f"gh run rerun {run_id} --failed; then: make rc FROM=site")
    nxt = ("make rc   (this was a dry run: nothing was built, claimed, tagged or sent)" if dry else
           f"{push_line(branch, fixed_log)}, then install from Play internal and TestFlight and test; production is the "
           "owner's: make prod")
    print(f"next: {nxt}")
    return 0


def _stopped(step: str, code: int, number: int | None, start: str | None = None) -> str:
    """`start`: the step to go on from when it is not `step` (FROM=ios would leave an Android build out)."""
    again = f"make rc FROM={start or step}" + (f" BUILD_NUMBER={number}" if number is not None else "")
    return f"stopped at {step} (exit {code}); the lines above say why. Fix it, then: {again}"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.rc", description=__doc__.split("\n")[0])
    ap.add_argument("--dry-run", action="store_true", help="each step's own dry run; nothing built, claimed or sent")
    ap.add_argument("--from", dest="start", choices=STEPS, default="feeds", help="start at this step (a rerun)")
    ap.add_argument("--build-number", type=int, help="with --from gate|android|ios|notes: the number claimed before")
    ap.add_argument("--site-red", metavar="TAG", help="only ask GitHub: exit 1 when TAG's site deploy has failed (build-apk.sh --continue-kept)")
    ap.add_argument("--python", default=os.environ.get("PIPELINE_PY") or ".venv/bin/python")
    ap.add_argument("--no-asc-floor", metavar="REASON", default=os.environ.get("NO_ASC_FLOOR") or None,
                    help="claim without App Store Connect's highest (printed); NO_ASC_FLOOR (make passes it so)")
    a = ap.parse_args(argv)
    if a.site_red is not None:
        if not RC_TAG.match(a.site_red):      # an empty one must never fall through to a real rc
            ap.error(f"--site-red wants an rc tag, not '{a.site_red}'")
        return int(site_red(a.site_red))
    if a.no_asc_floor is not None and not a.no_asc_floor.strip():
        ap.error("--no-asc-floor needs a reason")
    try:
        return rc(a.dry_run, a.start, a.build_number, a.python, no_asc_floor=a.no_asc_floor)
    except Stop as e:
        print(f"make rc: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
