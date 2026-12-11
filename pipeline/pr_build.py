"""`make pr-build PR=<n>`: ONE PULL REQUEST'S BUILD ON BOTH PHONES' INTERNAL TRACKS (T1493 plan § 4 step 8, § 7 answer 7).

    python -m pipeline.pr_build <PR> [--dry-run] [--from STEP --build-number N] [--no-asc-floor REASON]

Owner 2026-12-09: PR builds go to the Play **internal** track ("i am only person in internal") and TestFlight internal,
"install normally through tracks and show as an update", take the next number from the same rising counter
(pipeline/build_counter.py), are named like `0.12.1-pr735.1`, get NO git tag; the PR comment records build and commit.
rc builds stay `vX.Y.Z-rc.N` (pipeline/rc.py). On the Mac, on demand, never the parser, never production (A7).

First, every run (nothing claimed or sent yet):
  pr        `gh pr view`: open, into the trunk (scripts/ci_paths.py TRUNK), from this repo (never a fork's code under our
            signing keys), not from release/*, not by a bot (Dependabot: a person's PR only); its head commit
  ci        CI green on that head: scripts/ci_status.py --sha <head> --branch <head branch> --strict (running = stop)
  worktree  a temporary detached worktree at the fetched head (pull/<n>/head must be the sha gh named), refused when its
            build scripts do not know --pr-build (an older head's would drop it and upload as a normal staging build);
            scripts/worktree-setup.sh links .venv, keystore, node_modules; the build scripts build ITS committed HEAD.
            Removed at the end (never raising over the stop line; a failure is a WARNING), its data/sourcemaps/ copied
            back first; $TMPDIR/pr-build-* left over a day by a killed run are removed at the next start
Then, in order, stopping at the first failure with the command that goes on (`--from` resumes there):
  claim     ONE number for both stores, above Play's and App Store Connect's live highest; the label
            `<app.json version>-pr<N>.<k>`, k = the highest k of this PR's earlier builds + 1, read from the PR's own
            build comments by the gh login running this (the repo is public: anyone's marker is ignored); the comment is posted at once (label, build, commit), so a build
            that fails later still holds its k and its number (gaps are allowed, reuse never is: W48)
  android   deploy/staging/build-apk.sh --play --pr-build=<label>           Play internal, staging data
  ios       deploy/staging/build-ios-testflight.sh --no-distribute --pr-build=<label>   TestFlight internal
  done      the comment edited: both uploaded
  notes     TestFlight's "What to Test" for internal testers: the label and the PR's title (testflight-distribute.mjs
            --internal-notes; waits for Apple's processing). Play's notes were set at the upload.

What a PR build does NOT do (the build scripts' --pr-build, their headers): no commit anywhere (the versionCode bump stays
in the build's worktree), no tag, no play.json / app/ios/*.json (a later rc's guard and the release's notes), no
last-sha files, no email, no changelog or release-candidate check (each said). It does write play/<versionCode>.json
(one per build) and the two store counters (play-last-version-code, testflight-last-build: numbers only go up).
`--dry-run` runs each script's own dry run, peeks the number, posts nothing. A rerun (`--from`) takes only a number a
build comment of the PR records, unless `--unrecorded-build REASON` (UNRECORDED_BUILD) says why (its comment failed).
Escape reasons come from the environment (NO_ASC_FLOOR, UNRECORDED_BUILD): make never puts them on a shell line.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from pipeline.common.curated import REPO_ROOT

STEPS = ("claim", "android", "ios", "done", "notes")
APP_JSON = "app/apps/mobile/app.json"
#: the comment's first line: what a later build of the PR reads to count (k) and a rerun reads to find its label
MARK = re.compile(r"<!-- pr-build label=(\S+) build=(\d+) sha=([0-9a-f]{40}) -->")
LABEL = re.compile(r"^(\d+\.\d+\.\d+)-pr([1-9]\d*)\.([1-9]\d*)$")
#: the build scripts that know a PR build: a PR head older than lane P has scripts that would DROP an unknown
#: --pr-build (no `*)` arm) and make a normal staging upload (play.json, the iPhone's version files, the email)
SCRIPTS = ("deploy/staging/build-apk.sh", "deploy/staging/build-ios-testflight.sh")
PR_ARM = "--pr-build=*)"
#: the temporary worktrees' folders ($TMPDIR/pr-build-*); one older than a day is a run that never cleaned up
TMP_PREFIX = "pr-build-"
STALE_S = 24 * 3600


class Stop(Exception):
    """make pr-build stops here: the message says why and what to run next."""


def _run(argv: list[str], cwd: str | Path | None = None, stdin: str | None = None) -> str:
    got = subprocess.run(argv, cwd=cwd or REPO_ROOT, capture_output=True, text=True, input=stdin)
    if got.returncode != 0:
        raise Stop(f"`{' '.join(argv[:4])} …` failed (exit {got.returncode}): {(got.stderr.strip() or got.stdout.strip())[-400:]}")
    return got.stdout


def gh(*args: str, stdin: str | None = None) -> str:
    return _run(["gh", *args], stdin=stdin)


def trunk() -> str:
    sys.path.insert(0, str(Path(REPO_ROOT) / "scripts"))
    import ci_paths
    return ci_paths.TRUNK


def pr_facts(n: int) -> dict:
    return json.loads(gh("pr", "view", str(n), "--json",
                         "number,state,baseRefName,headRefName,headRefOid,isCrossRepository,title,url,author"))


def me() -> str:
    """The login gh is signed in as: the only author whose build comments count (the repo is public)."""
    login = gh("api", "user", "--jq", ".login").strip()
    if not login:
        raise Stop("gh api user named no login: gh auth status")
    return login


def check_pr(f: dict, base: str) -> None:
    if f["state"] != "OPEN":
        raise Stop(f"PR #{f['number']} is {f['state'].lower()}: a PR build is of an open PR")
    if f["baseRefName"] != base:
        raise Stop(f"PR #{f['number']} goes into {f['baseRefName']}, not {base}: a release branch's builds are `make rc`")
    if f["isCrossRepository"]:
        raise Stop(f"PR #{f['number']} comes from a fork: its code is never built under our signing keys")
    if f["headRefName"].startswith("release/"):
        raise Stop(f"PR #{f['number']} is from {f['headRefName']}: a release branch's builds are `make rc`")
    author = f.get("author") or {}
    login = str(author.get("login") or "")
    if author.get("is_bot") or login.endswith("[bot]") or login.startswith("app/"):
        raise Stop(f"PR #{f['number']} is by a bot ({login}): a PR build is of a person's PR (a dependency bump "
                   "reaches the phones through an rc)")


def pages(text: str) -> list[dict]:
    """`gh api --paginate`'s output: one JSON array per page, back to back; every item, in order."""
    dec, i, out = json.JSONDecoder(), 0, []
    while i < len(text):
        if text[i].isspace():
            i += 1
            continue
        page, i = dec.raw_decode(text, i)
        if not isinstance(page, list):
            raise Stop(f"GitHub's comments answer is not a list: {str(page)[:200]}")
        out.extend(page)
    return out


def earlier_builds(n: int, login: str) -> list[dict]:
    """This PR's build comments by `login` (anyone may comment on a public repo: only ours count), oldest first:
    {id, label, build, sha}."""
    got = []
    for c in pages(gh("api", "--paginate", f"repos/{{owner}}/{{repo}}/issues/{n}/comments")):
        if (c.get("user") or {}).get("login") == login and (m := MARK.search(c.get("body") or "")):
            got.append({"id": c["id"], "label": m.group(1), "build": int(m.group(2)), "sha": m.group(3)})
    return got


def next_label(version: str, n: int, earlier: list[dict]) -> str:
    """`<version>-pr<n>.<k>`, k one above every earlier k of this PR (whatever version they carried)."""
    ks = [int(m.group(3)) for e in earlier if (m := LABEL.match(e["label"])) and int(m.group(2)) == n]
    return f"{version}-pr{n}.{max(ks, default=0) + 1}"


def comment_body(label: str, number: int, sha: str, version: str, state: str) -> str:
    return (f"<!-- pr-build label={label} build={number} sha={sha} -->\n"
            f"**PR build `{label}`**: build {number} from commit `{sha[:12]}` ({sha}).\n\n"
            f"- Play internal: versionCode {number}, versionName `{label}`\n"
            f"- TestFlight internal: {version} ({number})\n\n"
            f"{state}\n\nNo git tag (a PR build; `make pr-build`, T1493). "
            "On the phone it installs from the Play Store / TestFlight as an update.")


def post_comment(n: int, body: str) -> int:
    return int(gh("api", f"repos/{{owner}}/{{repo}}/issues/{n}/comments", "--input", "-", "--jq", ".id",
                  stdin=json.dumps({"body": body})).strip())


def edit_comment(cid: int, body: str) -> None:
    gh("api", "-X", "PATCH", f"repos/{{owner}}/{{repo}}/issues/comments/{cid}", "--input", "-", "--silent",
       stdin=json.dumps({"body": body}))


def tmp_root() -> Path:
    return Path(tempfile.gettempdir())


def remove_stale_worktrees(now: float | None = None) -> None:
    """$TMPDIR/pr-build-* folders older than a day (a run killed before its cleanup): their worktree and folder go."""
    now = time.time() if now is None else now
    for d in sorted(tmp_root().glob(f"{TMP_PREFIX}*")):
        if d.is_dir() and now - d.stat().st_mtime > STALE_S:
            print(f"make pr-build: removing a stale PR-build worktree {d} (over a day old)")
            remove_worktree(d / "wt")


def make_worktree(n: int, sha: str) -> Path:
    """A detached worktree at the PR head whose build scripts know --pr-build, set up (scripts/worktree-setup.sh)."""
    _run(["git", "fetch", "-q", "origin", f"pull/{n}/head"])
    if (got := _run(["git", "rev-parse", "FETCH_HEAD"]).strip()) != sha:
        raise Stop(f"origin's pull/{n}/head is {got[:12]}, not the head {sha[:12]} gh named: the PR moved; run it again")
    wt = Path(tempfile.mkdtemp(prefix=f"{TMP_PREFIX}{n}-{sha[:7]}-", dir=tmp_root())) / "wt"
    _run(["git", "worktree", "add", "-q", "--detach", str(wt), sha])
    old = [s for s in SCRIPTS if PR_ARM not in ((wt / s).read_text(encoding="utf-8") if (wt / s).is_file() else "")]
    if old:
        remove_worktree(wt)
        raise Stop(f"the PR's head has {', '.join(old)} without --pr-build (older than make pr-build): its scripts would "
                   f"make a normal staging upload. Merge main into the PR, then run it again; nothing claimed")
    print(f"make pr-build: worktree {wt} at {sha[:12]}; setting it up (scripts/worktree-setup.sh)", flush=True)
    if (status := subprocess.run(["bash", "scripts/worktree-setup.sh"], cwd=wt).returncode) != 0:
        remove_worktree(wt)
        raise Stop(f"scripts/worktree-setup.sh failed in the PR's worktree (exit {status}, above); nothing claimed")
    return wt


def remove_worktree(wt: Path) -> None:
    """Copy its data/sourcemaps/ (the builds' Hermes maps, R8 mappings, dSYMs: crash symbolication) back, then remove
    it and the temporary folder around it (the TestFlight notes are there too). Never raises: it runs in a `finally`
    under a Stop whose resume line must reach the reader; what it could not do is printed as a WARNING, with the fix."""
    maps = wt / "data" / "sourcemaps"
    try:
        if maps.is_dir():
            shutil.copytree(maps, Path(REPO_ROOT) / "data" / "sourcemaps", dirs_exist_ok=True)
            print(f"make pr-build: kept the builds' source maps in {Path(REPO_ROOT) / 'data' / 'sourcemaps'}")
    except OSError as e:
        print(f"make pr-build: WARNING: the source maps in {maps} were NOT copied back ({e}); copy them by hand before "
              f"removing {wt.parent}", file=sys.stderr)
        return
    if wt.exists():
        got = subprocess.run(["git", "worktree", "remove", "--force", str(wt)], cwd=REPO_ROOT, capture_output=True, text=True)
        if got.returncode != 0:
            print(f"make pr-build: WARNING: git worktree remove {wt} failed ({got.stderr.strip()[-200:]}); removing the "
                  "folder and pruning", file=sys.stderr)
    shutil.rmtree(wt.parent, ignore_errors=True)
    subprocess.run(["git", "worktree", "prune"], cwd=REPO_ROOT, capture_output=True)
    if wt.parent.exists():
        print(f"make pr-build: WARNING: {wt.parent} is still there: rm -rf it and git worktree prune", file=sys.stderr)


def app_version(wt: Path) -> str:
    v = json.loads((wt / APP_JSON).read_text(encoding="utf-8"))["expo"]["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", v):
        raise Stop(f"the PR's {APP_JSON} version is {v!r}, not x.y.z")
    return v


def floor(py: str, no_asc_floor: str | None) -> int:
    """max(Play's live highest, App Store Connect's): the claim's floor. A store not asked = stop (nothing claimed)."""
    from pipeline import build_counter as bc
    try:
        play = bc.play_highest(py)
        if no_asc_floor:
            print(f"make pr-build: App Store Connect NOT asked for its highest build (--no-asc-floor): {no_asc_floor}")
            return play
        return max(play, bc.asc_highest())
    except bc.Refused as e:
        raise Stop(f"{e}; nothing claimed") from None


def plan(label: str, dry: bool, no_asc_floor: str | None) -> dict[str, list[str]]:
    d = ["--dry-run"] if dry else []
    asc = [f"--no-asc-floor={no_asc_floor}"] if no_asc_floor else []
    return {"android": ["bash", "deploy/staging/build-apk.sh", "--play", f"--pr-build={label}", *d],
            "ios": ["bash", "deploy/staging/build-ios-testflight.sh", "--no-distribute", f"--pr-build={label}", *asc, *d]}


def what_to_test(label: str, n: int, title: str) -> str:
    """TestFlight's internal "What to Test": testflight-distribute.mjs takes it only in this form (internal only)."""
    from pipeline.rc import plain
    words = plain(re.sub(r"^\w+(?:\([^)]*\))?!?:\s*", "", title)) or "No title."
    return f"What to test (PR build {label}, pull request #{n}):\n- {words}"


def run(argv: list[str], env: dict[str, str] | None = None, cwd: str | Path | None = None) -> int:
    print(f"make pr-build: $ {' '.join(argv)}", flush=True)
    return subprocess.run(argv, cwd=cwd or REPO_ROOT, env=env).returncode


def pr_build(n: int, dry: bool = False, start: str = "claim", number: int | None = None, py: str = ".venv/bin/python",
             no_asc_floor: str | None = None, runner=run, unrecorded: str | None = None) -> int:
    if (number is None) != (start == "claim"):
        raise Stop("--build-number goes with --from android|ios|done|notes (the number claimed before); a new build "
                   "claims its own")
    f = pr_facts(n)
    check_pr(f, trunk())
    sha = f["headRefOid"]
    again = lambda step, num: f"make pr-build PR={n} FROM={step} BUILD_NUMBER={num}"  # noqa: E731
    earlier = earlier_builds(n, me())
    if number is not None:
        mine = [e for e in earlier if e["build"] == number]
        if not mine and not unrecorded:
            raise Stop(f"build {number} is named by none of PR #{n}'s build comments (ours): a rerun takes the number "
                       f"its comment records. A number claimed whose comment failed: UNRECORDED_BUILD=\"<why>\" "
                       f"{again(start, number)}")
        if not mine:
            print(f"make pr-build: build {number} has no comment on PR #{n}; going on (UNRECORDED_BUILD): {unrecorded}")
        if mine and mine[-1]["sha"] != sha:
            raise Stop(f"build {number} was claimed for {mine[-1]['sha'][:12]}; the PR's head is now {sha[:12]}: "
                       f"that number is spent; a new build: make pr-build PR={n}")
    print(f"make pr-build: PR #{n} {f['title']!r}, head {sha[:12]} ({f['headRefName']})")
    if (status := runner([py, "scripts/ci_status.py", "--sha", sha, "--branch", f["headRefName"], "--strict"])) != 0:
        if not dry:
            raise Stop(f"CI is not green on {sha[:12]} (exit {status}, above): a PR build is of a green head; nothing claimed")
        print(f"make pr-build: [dry-run] WOULD STOP: CI is not green on {sha[:12]} (exit {status}, above)")
    remove_stale_worktrees()
    wt = make_worktree(n, sha)
    try:
        version = app_version(wt)
        cid = None
        if number is None:
            from pipeline import build_counter as bc
            try:
                number, note = bc.peek(bc.secrets_dir()) if dry else bc.claim(bc.secrets_dir(), floor=floor(py, no_asc_floor))
            except bc.Refused as e:
                raise Stop(f"{e}; nothing claimed") from None
            if note:
                print(note)
        elif mine:
            cid, label = mine[-1]["id"], mine[-1]["label"]
        if cid is None:
            label = next_label(version, n, earlier)
            body = comment_body(label, number, sha, version, "Building: Play internal, then TestFlight internal.")
            if dry:
                print(f"make pr-build: [dry-run] build {number} (peeked), label {label}; the PR comment would say:\n{body}")
            else:
                try:
                    cid = post_comment(n, body)
                except Stop as e:
                    raise Stop(f"build {number} is claimed but the PR comment failed ({e}); "
                               f"UNRECORDED_BUILD=\"the comment failed\" {again('android', number)}") from None
                print(f"make pr-build: build {number}, label {label}: on the PR (comment {cid})")
        if not LABEL.match(label) or not label.startswith(f"{version}-pr{n}."):
            raise Stop(f"label {label} is not {version}-pr{n}.<k> (the PR's app.json version moved since build {number}?): "
                       f"a new build: make pr-build PR={n}")
        cmds = plan(label, dry, no_asc_floor)
        todo = STEPS[STEPS.index(start):] if start != "claim" else STEPS[1:]

        def stopped(step: str, why: str) -> Stop:
            msg = f"stopped at {step} ({why}); the lines above say why. Fix it, then: {again(step, number)}"
            if cid is not None and not dry:
                try:
                    edit_comment(cid, comment_body(label, number, sha, version, f"**Stopped at {step}** ({why})."))
                except Stop as e:
                    msg += f" (the PR comment was not updated either: {e})"
            return Stop(msg)

        for step in todo:
            if step in ("android", "ios"):
                env = {**os.environ, "EXPO_PUBLIC_APP_RC": label}
                if not dry:
                    env["BUILD_NUMBER"] = str(number)
                if (status := runner(cmds[step], env, wt)) != 0:
                    raise stopped(step, f"exit {status}")
            elif step == "done":
                state = (f"On **Play internal** and **TestFlight internal** (after Apple's processing). "
                         f"Commit {sha}, build {number}.")
                if dry:
                    print(f"make pr-build: [dry-run] the comment would then say: {state}")
                else:
                    try:
                        edit_comment(cid, comment_body(label, number, sha, version, state))
                    except Stop as e:
                        raise Stop(f"both builds are up, but the PR comment was not updated ({e}); "
                                   f"{again('done', number)}") from None
            elif step == "notes":
                text = what_to_test(label, n, f["title"])
                if dry:
                    print(f"make pr-build: [dry-run] TestFlight internal What to Test would be:\n{text}")
                    continue
                out = wt.parent                  # the temporary folder: removed with the worktree
                (out / "what-to-test.txt").write_text(text + "\n", encoding="utf-8")
                if (status := runner(["node", "deploy/staging/testflight-distribute.mjs", "--internal-notes",
                                    str(out / "what-to-test.txt"), "--version", version, "--build", str(number)])) != 0:
                    raise Stop(f"stopped at notes: TestFlight did not take What to Test (exit {status}); the builds are up. "
                               f"{again('notes', number)}")
    finally:
        remove_worktree(wt)
    print(f"next: {'make pr-build PR=' + str(n) + '   (this was a dry run: nothing claimed, built or posted)' if dry else f'install {label} from Play internal / TestFlight (it shows as an update); the PR comment records it'}")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.pr_build", description=__doc__.split("\n")[0])
    ap.add_argument("pr", type=int, help="the pull request's number")
    ap.add_argument("--dry-run", action="store_true", help="each script's own dry run; nothing claimed, built or posted")
    ap.add_argument("--from", dest="start", choices=STEPS, default="claim", help="resume at this step (a rerun)")
    ap.add_argument("--build-number", type=int, help="with --from: the number claimed before")
    ap.add_argument("--python", default=os.environ.get("PIPELINE_PY") or ".venv/bin/python")
    # the escapes' reasons come from the environment too (make passes them so, never through a shell line)
    ap.add_argument("--no-asc-floor", metavar="REASON", default=os.environ.get("NO_ASC_FLOOR") or None,
                    help="claim without App Store Connect's highest (printed); NO_ASC_FLOOR")
    ap.add_argument("--unrecorded-build", metavar="REASON", default=os.environ.get("UNRECORDED_BUILD") or None,
                    help="with --from: a BUILD_NUMBER no build comment of the PR names (printed); UNRECORDED_BUILD")
    a = ap.parse_args(argv)
    for flag, v in (("--no-asc-floor", a.no_asc_floor), ("--unrecorded-build", a.unrecorded_build)):
        if v is not None and not v.strip():
            ap.error(f"{flag} needs a reason")
    try:
        return pr_build(a.pr, a.dry_run, a.start, a.build_number, a.python, a.no_asc_floor,
                        unrecorded=a.unrecorded_build)
    except Stop as e:
        print(f"make pr-build: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
